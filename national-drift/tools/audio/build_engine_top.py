"""Keep the previous B recordings intact; derive only a shorter, levelled top-speed loop."""
from pathlib import Path
import hashlib
import json
import wave
import numpy as np

root = Path(__file__).resolve().parents[2]
source = root / 'assets/resources/audio/engine-fast.wav'
expected = 'd3b7fee568dda341268d87a7bfdaac080beaa9b0a00b6acba74380d0946494a0'
assert hashlib.sha256(source.read_bytes()).hexdigest() == expected
with wave.open(str(source)) as f:
    rate = f.getframerate()
    recorded = np.frombuffer(f.readframes(f.getnframes()), '<i2').astype(float) / 32768
reference = 4556.2
length = round(rate / (reference / 22) * 32)
fade = round(.008 * rate)
best = None
for start in range(round(.08*rate), round(.53*rate), 32):
    data = recorded[start:start+length+fade].copy()
    if len(data) != length+fade:
        continue
    score = np.mean((data[:fade]-data[-fade:])**2) + .1*np.var(data.reshape(-1)[:length]**2)
    if best is None or score < best[0]: best = (score, start, data)
_, start, data = best
curve = np.sin(np.linspace(0, np.pi/2, fade))**2
data = np.r_[data[fade:-fade], data[-fade:]*(1-curve)+data[:fade]*curve]
# Preserve recorded grain, unlike averaging all combustion cycles into one waveform.
width = round(.012 * rate)
square = np.r_[data[-width:], data*data, data[:width]]
square[:width] = data[-width:]**2; square[-width:] = data[:width]**2
envelope = np.sqrt(np.convolve(square, np.ones(width)/width, mode='same')[width:-width]+1e-9)
data *= np.clip(.155/envelope, .5, 2)
data -= data.mean(); data *= min(.155/np.sqrt(np.mean(data*data)), .65/max(abs(data)))
seam = int(np.argmin(abs(data-np.roll(data,1))+.05*abs(data)))
data = np.roll(data,-seam)

def write(path, values):
    path.parent.mkdir(parents=True,exist_ok=True)
    with wave.open(str(path),'wb') as out:
        out.setparams((1,2,rate,len(values),'NONE','not compressed'))
        out.writeframes(np.round(values*32767).astype('<i2').tobytes())

write(root/'assets/resources/audio/engine-top.wav',data)
for variant, cutoff in [('warm',3800),('clear',5200)]:
    t = np.arange(4*rate)*1.16
    demo = np.interp(t%len(data),np.arange(len(data)),data)
    bins=np.fft.rfft(demo); frequencies=np.fft.rfftfreq(len(demo),1/rate)
    bins*=1/np.sqrt(1+(frequencies/cutoff)**8)
    demo=np.fft.irfft(bins,n=len(demo));demo[:640]*=np.linspace(0,1,640);demo[-640:]*=np.linspace(1,0,640)
    write(root/('output/sound-library/audio/engine-'+variant+'-demo.wav'),demo)
window = round(.025*rate)
running = np.sqrt(np.convolve(np.tile(data,3)**2,np.ones(window)/window,mode='same')[len(data):2*len(data)])
report={'source':'previous B engine-fast.wav','sourceSha256':expected,'referenceRpm':reference,'sampleRate':rate,
        'previousDuration':len(recorded)/rate,'duration':len(data)/rate,'rms':float(np.sqrt(np.mean(data**2))),
        'runningRmsVariation':float(np.std(running)/np.mean(running)),'peak':float(max(abs(data))),'sourceOffset':start/rate}
assert report['duration']<.20 and report['runningRmsVariation']<.05
Path(__file__).with_name('engine-top-manifest.json').write_text(json.dumps(report,indent=2),encoding='utf8')
print(json.dumps(report))
