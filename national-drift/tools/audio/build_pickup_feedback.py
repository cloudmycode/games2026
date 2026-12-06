"""Short recorded reload and quiet designed upgrade cues for distinct supply pickups."""
from pathlib import Path
import wave,json,uuid,hashlib
import numpy as np
root=Path(__file__).resolve().parents[2];rate=32000
with wave.open(str(root/'tools/audio/sources/reload-815879-decoded.wav')) as f:
    sr=f.getframerate();raw=np.frombuffer(f.readframes(f.getnframes()),'<i2').astype(float)/32768
# Keep the final bolt / seating action, without playing a long complete reload sequence.
raw=raw[int(sr*1.05):int(sr*1.85)]
reload=np.interp(np.arange(round(len(raw)*rate/sr))*sr/rate,np.arange(len(raw)),raw)
reload*=min(1,.45/max(abs(reload)));reload[:96]*=np.linspace(0,1,96);reload[-1280:]*=np.linspace(1,0,1280)
upgrade=np.zeros(round(rate*.52))
for start,freq in [(0,523.25),(.10,659.25),(.20,1046.50)]:
    t=np.arange(round(rate*.29))/rate;env=np.minimum(1,t/.006)*np.exp(-t*13)*(1-t/.29)
    tone=(np.sin(2*np.pi*freq*t)+.18*np.sin(2*np.pi*freq*2*t))*env
    offset=round(start*rate);upgrade[offset:offset+len(tone)]+=tone
upgrade*=.38/max(abs(upgrade));report=[]
for name,samples in [('pickup-ammo-reload',reload),('pickup-ammo-reload-soft',reload*.70),('pickup-repair-upgrade',upgrade),('pickup-repair-upgrade-soft',upgrade*.70)]:
    pcm=np.round(samples*32767).astype('<i2').tobytes()
    for folder in [root/'assets/resources/audio',root/'output/sound-library/audio']:
        target=folder/(name+'.wav')
        with wave.open(str(target),'wb') as f:f.setparams((1,2,rate,len(samples),'NONE','not compressed'));f.writeframes(pcm)
        meta=target.with_suffix('.wav.meta')
        if folder.parent.name=='resources' and not meta.exists():meta.write_text(json.dumps({'ver':'1.0.0','importer':'audio-clip','imported':True,'uuid':str(uuid.uuid4()),'files':['.json','.wav'],'subMetas':{},'userData':{'downloadMode':0}},indent=2),encoding='utf-8')
    report.append({'name':name,'seconds':len(samples)/rate,'peak':float(max(abs(samples))),'bytes':len(pcm)+44,'sha256':hashlib.sha256(pcm).hexdigest()})
(root/'tools/audio/pickup-feedback-manifest.json').write_text(json.dumps({'reloadSource':'https://freesound.org/people/qubodup/sounds/815879/','reloadLicense':'CC0','upgradeSource':'project-designed three-note ascending cue','files':report},indent=2),encoding='utf-8')
print(json.dumps(report))
