"""Prepare the CC0 FunWithSound fanfare at a gentle game volume, keeping its complete musical cadence."""
from pathlib import Path
import wave,json
import numpy as np
root=Path(__file__).resolve().parents[2]
source=Path(__file__).with_name('sources')/'victory-fanfare-456966-decoded.wav'
with wave.open(str(source)) as f:
    original_rate=f.getframerate(); data=np.frombuffer(f.readframes(f.getnframes()),'<i2').astype(float)/32768
rate=32000
data=np.interp(np.arange(round(len(data)*rate/original_rate))*original_rate/rate,np.arange(len(data)),data)
audible=np.flatnonzero(abs(data)>.003)
data=data[max(0,int(audible[0]) - round(.02*rate)):min(len(data),int(audible[-1])+round(.16*rate))]
reports=[]
for name,cutoff in [('victory-fanfare',4600),('victory-fanfare-warm',3100)]:
    bins=np.fft.rfft(data); frequencies=np.fft.rfftfreq(len(data),1/rate)
    bins*=1/np.sqrt(1+(frequencies/cutoff)**10)
    sound=np.fft.irfft(bins,n=len(data));sound-=sound.mean()
    sound*=min(.125/np.sqrt(np.mean(sound**2)),.62/max(abs(sound)))
    attack=round(.012*rate);release=round(.16*rate)
    sound[:attack]*=np.linspace(0,1,attack);sound[-release:]*=np.linspace(1,0,release)
    for folder in [root/'assets/resources/audio',root/'output/sound-library/audio']:
        with wave.open(str(folder/(name+'.wav')),'wb') as f:
            f.setparams((1,2,rate,len(sound),'NONE','not compressed'));f.writeframes(np.round(sound*32767).astype('<i2').tobytes())
    reports.append({'name':name,'duration':len(sound)/rate,'peak':float(max(abs(sound))),'rms':float(np.sqrt(np.mean(sound**2)))})
Path(__file__).with_name('victory-fanfare-manifest.json').write_text(json.dumps(reports,indent=2),encoding='utf8')
print(json.dumps(reports))
