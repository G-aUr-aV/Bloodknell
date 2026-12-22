"""Encode the in-engine captures from scripts/capture.mjs as H.264/AAC.
Every displayed frame comes directly from the Chromium capture. The sound
edit uses the corresponding in-game events over a single continuous score.
"""
from fractions import Fraction
from pathlib import Path
from functools import lru_cache
import json
import av
import numpy as np
from scipy.signal import resample_poly

root = Path(__file__).resolve().parent.parent
media = root/'.tmp'/'reel'
timeline = json.loads((media/'timeline.json').read_text())
fps = timeline['fps']
segments = timeline['segments']
count = sum(c['count'] for c in segments)
rate = 48000
samples = round(rate * count / fps)
mix = np.zeros((2, samples),dtype=np.float64)


@lru_cache(None)
def decode(key):
    with av.open(str(root/'assets'/'audio'/(key+'.mp3'))) as container:
        stream = container.streams.audio[0]
        chunks = [f.to_ndarray() for f in container.decode(audio=0)]
        return np.concatenate(chunks,axis=1), stream.cctx.rate


def layer(start, key, gain, pitch=1, pan=0):
    y,sr=decode(key)
    ratio=Fraction(rate / (sr*pitch)).limit_denominator(640)
    track=resample_poly(y,ratio.numerator,ratio.denominator,axis=1)
    offset=round(rate*start)
    n=min(track.shape[1],samples-offset)
    if n<1:return
    mix[:,offset:offset+n]+=track[:,:n]*gain*np.sqrt([[1-pan],[1+pan]])


layer(0,'drums',.375)
t=0
for segment in segments:
    print(segment['name'],t, 'frames',segment['count'],'cues',len(segment['events']),flush=True)
    for when,kind,key,level,pitch,*position in segment['events']:
        gain = .98 if kind=='v' else .6
        layer(t+when,key,gain*level,pitch,*position)
    t+=segment['count']/fps
mix[:,-int(rate*.42):]*=np.linspace(1,0,int(rate*.42))
mix=(.96*np.tanh(mix*1.55)).astype(np.float32)
print('Soundtrack RMS',20*np.log10(np.std(mix)),'dB',flush=True)

def frames():
    for segment in segments:
        for i in range(segment['count']):
            yield media/segment['name']/('{:04}.jpg'.format(i))


target=root/'release'/'Bloodknell-Gameplay.mp4'
with av.open(str(target),'w',options={'movflags':'+faststart'}) as out:
    out.metadata['title']='Bloodknell — Miri and Sena'
    out.metadata['comment']='In-game footage from six local versus matches with staged inputs.'
    video=out.add_stream('libx264',rate=fps)
    video.cctx.width=timeline['width']
    video.cctx.height=timeline['height']
    video.cctx.pix_fmt='yuv420p'
    video.cctx.options={'crf':'19','preset':'fast','threads':'6','maxrate':'12000k','bufsize':'14000k','g':'180'}
    audio=out.add_stream('aac',rate=rate,layout='stereo')
    audio.cctx.bit_rate=192000
    decoder=av.CodecContext.create('mjpeg','r')
    pos=0

    for i,path in enumerate(frames()):
        frame=decoder.decode(av.Packet(path.read_bytes()))[0]
        assert (frame.width,frame.height)==(video.cctx.width,video.cctx.height)
        frame.pict_type = av.video.frame.PictureType.NONE
        frame.key_frame = False
        frame.pts=i
        frame.time_base=Fraction(1,fps)
        for packet in video.encode(frame):
            out.mux(packet)
        while pos<min((i+1)*rate//fps,samples):
            audio_samples=np.ascontiguousarray(mix[:,pos:pos+1024])
            a=av.AudioFrame.from_ndarray(audio_samples,format='fltp',layout='stereo')
            a.pts=pos
            a.time_base=Fraction(1,rate)
            a.sample_rate=rate
            pos+=audio_samples.shape[1]
            for packet in audio.encode(a):
                out.mux(packet)
    for packet in video.encode(None):
        out.mux(packet)
    for packet in audio.encode(None):
        out.mux(packet)

with av.open(str(target)) as result:
    assert result.streams.video[0].frames==count
    assert abs(result.duration / av.time_base - count/fps)<.05
    assert sum(1 for frame in result.decode(video=0))==count
with av.open(str(target)) as result:
    pcm=np.concatenate([f.to_ndarray() for f in result.decode(audio=0)],axis=1)
    assert abs(pcm.shape[1]-samples)<1025
    assert np.mean(pcm**2)>.001
    print('Verified',count,'frames and',pcm.shape[1],'audio samples,',round(count/fps,2),'s,',round(target.stat().st_size/1048576,2),'MiB')
