"""Offline studio process. Render the original dialogue to short mono MP3 files."""
import json, subprocess, sys
from pathlib import Path
import numpy as np
import onnxruntime as ort
from phonemizer.backend import EspeakBackend
import lameenc
from scipy.signal import resample_poly, sosfilt, butter

root = Path(__file__).resolve().parent.parent
model = Path(sys.argv[1])
vocab = json.loads((model/'tokenizer.json').read_text())['model']['vocab']
voices = {
 'ann':('am_fenrir',1.02,82), 'yara':('af_kore',1.04,94),
 'izen':('bm_george',1.04,90),'vela':('bf_emma',1.07,94),
 'bram':('am_michael',1.08,85),'sena':('af_sky',1.01,95),
 'miri':('af_heart',1.12,102),'kavi':('bm_fable',1.09,106),
 'nima':('bf_emma',.95,86)
}
phonemize={l:EspeakBackend(l,with_stress=True,preserve_punctuation=True) for l in ['en-us','en-gb']}
script=json.loads(subprocess.check_output(['node','--input-type=module','-e',
  "import {voiceLines} from './src/story.js'; console.log(JSON.stringify(voiceLines))"],cwd=root))
opts=ort.SessionOptions()
opts.intra_op_num_threads=4
opts.inter_op_num_threads=1
session=ort.InferenceSession(str(model/'model_quantized.onnx'),opts)
for key,(who,line) in script.items():
    if len(sys.argv)>2 and key not in sys.argv[2:]:
        continue
    voice,speed,pitch=voices[who]
    words=line.replace('Izen','Eye zen').replace('Nima','Neema').replace('Kavi','Kah vee').replace('Miri','Meeree').replace('Sena','Say na').replace('Vela','Vell ah').replace('Yara','Yah ra')
    ipa=phonemize['en-us' if voice.startswith('a') else 'en-gb'].phonemize([words])[0].strip()
    for key1,value in zip('aɪ aʊ eɪ ɔɪ oʊ əʊ tʃ dʒ ɝ ɚ ɬ ɐ r x'.split(),'I W A Y O Q ʧ ʤ ɜɹ əɹ l ə ɹ k'.split()):
        ipa=ipa.replace(key1,value)
    tokens=[vocab[x] for x in ipa if x in vocab]
    style=np.fromfile(model/(voice+'.bin'),np.float32).reshape(-1,256)[[len(tokens)-1]]
    y=session.run(None,{'input_ids':np.array([[0,*tokens,0]],np.int64),'style':style,
                        'speed':np.array([speed],np.float32)})[0].flatten()
    spoken=np.where(abs(y)>.007)[0]
    y=y[max(0,spoken[0]-700):spoken[-1]+1200]
    y=resample_poly(y,100,pitch)
    y=sosfilt(butter(2,55,fs=24000,btype='highpass',output='sos'),y)
    # A faint detuned double gives the keeper and the disembodied referee their timbre.
    if who in ['ann','izen']:
        dry=y
        y=y*.9
        for delay,size,vol in [(400,104,.27),(950,98,.12)]:
            y+=np.pad(resample_poly(dry,size,100),(delay,len(y)))[:len(y)]*vol
    y=np.tanh(y*min(5,.15/np.sqrt(np.mean(y*y))))*.93
    enc=lameenc.Encoder()
    enc.set_bit_rate(64)
    enc.set_channels(1)
    enc.set_in_sample_rate(24000)
    enc.set_quality(2)
    out=enc.encode((y*32767).astype(np.int16).tobytes())+enc.flush()
    (root/'assets/audio'/(key+'.mp3')).write_bytes(out)
    print(key,round(len(y)/24000,2),flush=True)
