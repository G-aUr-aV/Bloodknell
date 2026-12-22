"""The score and Foley master. Synthesized locally from oscillators and noise.
Rebuild with Python, NumPy, SciPy and lameenc. No sound libraries or samples.
"""
import numpy as np, lameenc
from scipy.signal import butter,sosfilt,fftconvolve
from pathlib import Path
base=Path(__file__).resolve().parent.parent/'assets'/'audio'
sr=32000
rng=np.random.default_rng(4479)
twopi=2*np.pi

def time(length):return np.arange(round(length*sr))/sr
def osc(f,t):return np.sin(twopi*f*t)
def down(t,start,end,rate):return np.sin(twopi*(end*t+(start-end)*(1-np.exp(-rate*t))/rate))
def noise(t,lo=150,hi=15500):
    z=sosfilt(butter(2,[lo,hi],fs=sr,btype='bandpass',output='sos'),rng.normal(size=len(t)))
    return z/(np.std(z)+1e-6)
def env(t,a,h,d):
    return np.minimum(t/a,1)*np.exp(-np.maximum(0,t-a-h)*d)*np.minimum(1,(t[-1]-t)/.045)
def reverb(y,duration,wet,decay=4):
    t=time(duration)
    ir=noise(t,115,4100)*np.exp(-t*decay)
    ir[:850]=0
    ir/=np.sqrt(np.sum(ir**2))
    z=fftconvolve(y,ir)
    return y+z[:len(y)]*wet

def save(name,y,rate=96,volume=.90):
    y=np.tanh(y*1.22)
    y*=volume/np.max(np.abs(y))
    encoder=lameenc.Encoder();encoder.set_bit_rate(rate);encoder.set_channels(y.ndim);encoder.set_in_sample_rate(sr);encoder.set_quality(2)
    data=encoder.encode(np.int16(y*32767).tobytes())+encoder.flush()
    (base/(name+'.mp3')).write_bytes(data)
    print(name,round(len(y)/sr,2),round(len(data)/1024),round(np.std(y),3),flush=True)

def gong(freq,duration):
    t=time(duration);y=t*0
    for k,v,d in [(1,.8,1.8),(1.008,.42,1.4),(2.01,.35,2),(2.98,.27,1.2),(3.51,.31,2.7),(5.425,.1,3.5),(7.1,.14,3.85),(9.73,.055,5),(13.67,.09,5)]:
        y+=osc(k*freq,t)*v*env(t,.004,.025,d*2.85/duration)
    return y
def taiko(freq):
    t=time(1.4)
    body=down(t,freq*2.45,freq,52)+osc(freq*1.51,t)*.29+osc(freq*2.86,t)*.18
    click=noise(t,88,2400)*np.exp(-68*t)
    return body*env(t,.001,.009,5.25)+.16*click+.48*noise(t,65,333)*env(t,.001,.003,24)
def hit(heavy):
    t=time(1.12)
    body=down(t,206 if heavy else 253,47 if heavy else 73,37)*env(t,.0005,.012,10 if heavy else 19)
    y=body*.92
    for offset,lo,hi,decay,amp in [(0,4000,12000,138,.3),(.006,850,6540,57,.46),(.021,240,880,40,.68),(.048,1600,4360,90,.17),(.065,210,435,18,.21)]:
        y+=np.roll(noise(t,lo,hi)*env(t,.0008,.002,decay)*amp,round(offset*sr))
    return reverb(np.tanh(y*1.62),.83,.18)
save('thud',hit(False))
save('crack',hit(True))
save('gong',reverb(gong(130.83,4.2),2,.39,2.9))
save('tap',taiko(129)*1.4)
save('lock',taiko(60))
t=time(.97)
save('clang',reverb(.48*gong(594,.97)+noise(t,950,9290)*env(t,.001,.002,41)*.43+down(t,176,91,45)*np.exp(-14*t),.4,.16))
save('select',gong(784,.42))
for name,dur in [('swing',.28),('gust',.69),('wind',1.1)]:
    t=time(dur);a=t/dur
    y=(noise(t,251,1280)*.39+noise(t,1170,6260)*.19+noise(t,95,400))*(np.sin(a*np.pi)**3)
    y+=osc(372-147*a,t)*np.sin(a*np.pi)**3*.15
    save(name,y)
t=time(1.37)
save('shatter',reverb((noise(t,780,7100)*(.13+.11*osc(27,t))+noise(t,70,510)*.32+down(t,92,28,9))*env(t,.004,0,5),1.25,.3))
# Two plucked strings, bowed air, low drum, bronze and a short pitched pipe.
def note(m):return 440*2**((m-69)/12)
def pluck(m):
    t=time(1.35);f=note(m)
    y=sum(osc(f*k*(1+.00034*k*k),t)*np.exp(-t*(2+1.4*k))*v for k,v in enumerate([0,1,.47,.22,.17,.088,.04,.077,.038,.031]) if k)
    return (y+noise(t,1455,4310)*.15*np.exp(-118*t))*env(t,.001,.01,.68)
def bowed(m,dur):
    t=time(dur);f=note(m);y=t*0
    for j in range(5):
        g=f*rng.uniform(.993,1.006)
        w=twopi*g*t+.11*np.sin(t*31+rng.random()*7)+rng.random()*twopi
        for k in range(1,10):y+=np.sin(w*k)/k**1.38/4
    return y*env(t,.087*dur,.48*dur,4.2/dur)*np.minimum(1,(t[-1]-t)/(.2*dur))
def pipe(m,dur):
    t=time(dur);f=note(m)
    phase=twopi*f*(t+.0015*np.exp(-t*21))+.13*osc(4.9,t)
    y=.65*np.sin(phase)+.28*np.sin(2*phase)+.09*noise(t,1050,3110)+.043*np.sin(3*phase)
    return y*env(t,.109,.29*dur,3/dur)*np.minimum(1,(t[-1]-t)/(.28*dur))
def drumline():
    t=time(.37)
    return (noise(t,735,6910)*.42+osc(172,t)+osc(344,t)*.24)*env(t,.001,0,18)
def music(name,bpm,shift):
    fight=name!='menu'
    beat=60/bpm;bars=16
    length=round(bars*4*beat*sr)
    out=np.zeros((length+sr*8,2))
    def add(sig,n,v,pan=0):
        start=round(n*beat*sr)
        out[start:start+len(sig)]+=np.stack([sig*v*(1-pan)**.5,sig*v*(1+pan)**.5],axis=1)
    drums=[taiko(i) for i in [57,88,107,76]]
    metal=drumline()
    hats=noise(time(.12),6450,12410)*env(time(.12),.0005,0,42)
    seq=[38,38,36,36,34,34,33,33,38,38,41,41,34,36,33,33]
    melody=[62,65,67,69,72,74,77,79,81]
    for bar in range(bars):
        b=bar*4;root=seq[bar]+shift
        odd=bar%2
        add(bowed(root,beat*4.4),b,.24)
        add(bowed(root+7,beat*4.4),b,.08,-.23)
        add(bowed(root+24 if bar%4<2 else root+19,beat*4.38),b,.094,.36)
        if bar%4==0:add(gong(note(50+shift),4.5),b,.13,.19)
        if fight:
            # Bass ostinato, offset paired drums, and strings in contrary motion.
            for j in [0,.75,1.5,2,2.75,3.5]:
                bass=root+(12 if j in [.75,2.75] else 0)
                add(pluck(bass),b+j,.14 if j in [0,2] else .108)
                add(bowed(bass+12,.29),b+j,.106,-.17)
            for j in [0,1.5,2,3.25] if odd else [0,.75,2.5,3.5]:
                add(drums[0 if j==0 else 3],b+j,.56 if j==0 else .41)
            for j in [1,3]:add(metal,b+j,.199,.13)
            for j in range(8):add(hats,b+j*.5,.026 if j%2 else .043,-.2)
            for j in [0,.5,1.75,2.75,3.5]:
                if rng.random()<.23:continue
                add(drums[1+int(rng.random()*2)],b+j,.19,rng.uniform(-.52,.52))
            if bar%4==3:
                for j in range(6):add(drums[j%3],b+3.25+j*.125,.12+j*.052,j*.125-.5)
        else:
            if not odd:add(drums[0],b,.38)
            if bar%4==3:
                add(drums[1],b+2.5,.15,-.27);add(drums[3],b+3,.22,.12)
        if bar%4 in [0,1,3]:
            pattern=[(0,0),(.75,2),(1.5,1),(2,3),(3,4),(3.5,5)] if odd else [(0,5),(.5,4),(1.5,3),(2.75,1),(3,0)]
            if bar%4==3:pattern=pattern[1:4]
            for j,k in pattern:
                m=melody[(k+(bar//4)%3)%8]+shift
                add(pluck(m),b+j,.116 if fight else .102,-.37)
                add(pluck(m-12),b+j+.32,.045,.4)
        if bar in (2,6,10,14):
            for j,k,d in [(0,1,1.5),(1.45,3,.65),(2,2,1.2),(3,1,.75),(3.5,0,2.7)]:
                add(pipe(melody[k+int(bar==10)]+shift,d*beat),b+j,.085 if fight else .109,.15)
    out[:len(out)-length]+=out[length:]
    out=out[:length]
    for i in range(2):
        t=time(2.5)
        ir=noise(t,100,4382)*np.exp(-t*3.2)
        ir/=np.sqrt((ir**2).sum())
        out[:,i]+=np.fft.irfft(np.fft.rfft(out[:,i])*np.fft.rfft(ir,n=length),n=length)*.26
    save(name,out,128,.89)
music('menu',74,0)
music('drums',123,0)
music('pass',134,3)
