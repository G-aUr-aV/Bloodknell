"""Short, original cues for the eight fighting styles.

Run as part of the audio studio pipeline. One cue is repitched differently
for each fighter's three specials, assist, and ceremonial strike.
"""
from pathlib import Path

import lameenc
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

out = Path(__file__).resolve().parent.parent/'assets'/'audio'
sr = 32000
rng = np.random.default_rng(782)
t = np.arange(sr)/sr

def noise(lo, hi):
    z = sosfilt(butter(2, [lo, hi], fs=sr, btype='bandpass', output='sos'),rng.normal(size=sr))
    return z/np.std(z)

def pitch(a, b, k):
    return np.sin(2*np.pi*(b*t+(a-b)*(1-np.exp(-k*t))/k))

def shape(attack, fall):
    return np.minimum(t/attack,1)*np.exp(-np.maximum(0,t-attack)*fall)*np.minimum(1,(1-t)/.11)

def delay(y, sec):
    i = int(sr*sec)
    return np.pad(y[:len(y)-i],(i,0))

def ring(freq):
    return sum(pitch(freq*n,freq*n,1)*scale*shape(.004,5+j*2)
               for j,(n,scale) in enumerate([(1,1),(1.011,.45),(2.77,.25),(4.62,.18)]))

def save(key,y):
    ir = noise(200,4200)*np.exp(-t*8)
    ir[:702] = 0
    ir /= np.linalg.norm(ir)
    y = y + fftconvolve(y,ir)[:len(y)]*.25
    y = np.tanh(y/np.max(np.abs(y))*1.42)*np.minimum(1,(1-t)/.068)*.86
    enc=lameenc.Encoder()
    enc.set_bit_rate(96)
    enc.set_channels(1)
    enc.set_in_sample_rate(sr)
    enc.set_quality(2)
    audio=enc.encode(np.int16(y*32767).tobytes())+enc.flush()
    (out/(key+'Skill.mp3')).write_bytes(audio)
    print(key,len(audio),round(np.std(y),3))

# Smothered flame followed by a rising gust of embers.
save('yara',(.44*noise(700,3600)+noise(70,390)+.9*pitch(350,64,33))*shape(.073,10)+
     noise(1300,8200)*shape(.139,7)**1.7*(.18+.14*np.sin(2*np.pi*t*32)))
# A rolling wave and spray, with irregular peaks.
save('izen',(noise(70,960)+noise(2400,5500)*.28)*shape(.18,5)*(.7+.18*pitch(19,4,10))+
    .46*pitch(372,75,19)*shape(.137,8))
# A chain drops onto an anvil.
clank = (.34*ring(475)+.4*ring(629)+noise(1156,5220))*shape(.001,35)
save('bram',clank+delay(clank,.054)*.68+delay(clank,.126)*1.5+
    (2.3*pitch(182,48,37)+noise(70,600))*shape(.125,9)+.64*delay(ring(153),.117))
# Twin knife glints.
cut = (noise(1580,7100)*.6+.49*pitch(2700,1300,18))*shape(.035,26)
save('vela',cut+delay(cut,.116)+.53*delay(ring(925),.119)+.54*noise(134,1220)*shape(.069,9))
# Two lacquered tonfa knocks, alternating low and high.
def stick(f):
    return (1.1*pitch(f*1.23,f,60)+.61*pitch(f*2.45,f*2.45,30)+
            .26*noise(300,5400))*shape(.002,32)
save('miri',stick(428)+delay(stick(641),.094)+.38*delay(ring(1084),.117)+
    .29*noise(271,1500)*shape(.113,14))
# Staff whip, then a fall of ice crystals.
ice = sum(delay(ring(f), i*.034+.063)*.22 for i,f in enumerate([1047,1397,2093]))
save('sena',ice+(.51*pitch(330,130,33)+noise(180,2400))*shape(.056,15)+
     .5*delay(stick(361),.173))
# Two foot passes and a short electric crackle.
save('kavi',noise(282,1680)*shape(.06,23)+.74*delay(noise(220,2553)*shape(.06,16),.121)+
    .48*noise(510,7300)*shape(.183,11)*np.maximum(0,pitch(94,27,14)))
# An open, descending dyad with a rising breath underneath.
save('nima',ring(587)+delay(ring(392),.12)+noise(380,2730)*shape(.21,8)*.4+
    pitch(120,585,13)*shape(.179,12)*.54)
