"""Extract a phase-aligned, stable combustion cycle from the selected B field recording."""
from pathlib import Path
import json
import wave
import numpy as np

root = Path(__file__).resolve().parents[2]
rate = 32000
with wave.open(str(Path(__file__).with_name('aston-martin-0600.wav'))) as file:
    source_rate = file.getframerate(); original = np.frombuffer(file.readframes(file.getnframes()), '<i2').astype(float) / 32768
frequency = 163.75
phase = lambda t: 100*t + 25.5*t*t
times = np.arange(round(.60*rate))/rate
source_time = (-100+np.sqrt(10000+102*(phase(.95)+times*frequency)))/51
data = np.interp(source_time*source_rate, np.arange(len(original)), original)
data -= data.mean()
expected = round(rate/frequency)
periods = np.arange(expected-12,expected+13)
scores = [np.dot(data[:-p],data[p:])/np.sqrt(np.dot(data[:-p],data[:-p])*np.dot(data[p:],data[p:])) for p in periods]
period = int(periods[np.argmax(scores)])
template = data[10*period:11*period].copy(); template /= max(1e-8,np.linalg.norm(template))
cycles=[]
for start in range(period,len(data)-period-16,period):
    options=[]
    for shift in range(-12,13):
        segment=data[start+shift:start+shift+period]
        score=np.dot(segment,template)/max(1e-8,np.linalg.norm(segment))
        options.append((score,segment))
    cycle=max(options,key=lambda item:item[0])[1].copy();cycle-=cycle.mean()
    cycle/=max(1e-8,np.sqrt(np.mean(cycle*cycle)));cycles.append(cycle)
carrier=np.mean(cycles,axis=0)
# Retain recorded harmonic shape while removing wind, speech and unrelated nonperiodic noise.
spectrum=np.fft.rfft(carrier);spectrum[np.fft.rfftfreq(period,1/rate)>3400]=0;spectrum[0]=0
carrier=np.fft.irfft(spectrum,n=period)
carrier*=min(.14/np.sqrt(np.mean(carrier*carrier)),.6/max(abs(carrier)))
seam=int(np.argmin(abs(carrier-np.roll(carrier,1))+.05*abs(carrier)));carrier=np.roll(carrier,-seam)
loop=np.tile(carrier,80)
def write(path,values):
    path.parent.mkdir(parents=True,exist_ok=True)
    with wave.open(str(path),'wb') as output:
        output.setparams((1,2,rate,len(values),'NONE','not compressed'));output.writeframes(np.round(values*32767).astype('<i2').tobytes())
write(root/'assets/resources/audio/engine-clean.wav',loop)
reference=rate/period*22
(root/'assets/scripts/EngineSample.ts').write_text('// Generated from B by tools/audio/build_clean_engine.py.\nexport const engineReferenceRpm = '+str(round(reference,6))+';\n',encoding='utf8')
for variant,cutoff in [('warm',3000),('clear',4800)]:
    position=np.arange(4*rate)*1.45
    demo=np.interp(position%len(loop),np.arange(len(loop)),loop)
    bins=np.fft.rfft(demo);frequencies=np.fft.rfftfreq(len(demo),1/rate)
    bins*=1/np.sqrt(1+(frequencies/cutoff)**8)
    demo=np.fft.irfft(bins,n=len(demo));demo[:640]*=np.linspace(0,1,640);demo[-640:]*=np.linspace(1,0,640)
    write(root/('output/sound-library/audio/engine-'+variant+'-demo.wav'),demo)
report={'source':'B / Joseph SARDIN / Acceleration Aston Martin / CC0','sourceRange':[.95,1.55],
        'cyclesAveraged':len(cycles),'cycleSamples':period,'sampleRate':rate,'referenceRpm':reference,
        'duration':len(loop)/rate,'rms':float(np.sqrt(np.mean(loop*loop))),'peak':float(max(abs(loop))),
        'cycleRmsSpread':float(np.std(np.sqrt(np.mean(loop.reshape(-1,period)**2,axis=1))))}
assert report['cycleRmsSpread']<1e-10 and report['peak']<=.601
Path(__file__).with_name('clean-engine-manifest.json').write_text(json.dumps(report,indent=2),encoding='utf8');print(json.dumps(report))
