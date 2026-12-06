"""Prepare the user-selected public explosion preview at the existing quiet mix level."""
from pathlib import Path
import hashlib,json,uuid,wave
import numpy as np
root=Path(__file__).resolve().parents[2]
with wave.open(str(root/'tools/audio/sources/aigei-vehicle-blast-62319622-decoded.wav')) as f:
    rate=f.getframerate();samples=np.frombuffer(f.readframes(f.getnframes()),'<i2').astype(float)/32768
active=np.flatnonzero(abs(samples)>.002)
samples=samples[max(0,int(active[0])-int(rate*.004)):][:int(rate*3.2)]
samples=np.interp(np.arange(round(len(samples)*32000/rate))*rate/32000,np.arange(len(samples)),samples)
samples*=min(1,.48/max(abs(samples)))
samples[:96]*=np.linspace(0,1,96);samples[-9600:]*=np.linspace(1,0,9600)
report=[]
for name,gain in [('vehicle-blast-aigei',1),('vehicle-blast-aigei-soft',.72)]:
    sound=samples*gain;data=np.round(sound*32767).astype('<i2').tobytes()
    for folder in [root/'assets/resources/audio',root/'output/sound-library/audio']:
        target=folder/(name+'.wav')
        with wave.open(str(target),'wb') as f:f.setparams((1,2,32000,len(sound),'NONE','not compressed'));f.writeframes(data)
        meta=target.with_suffix('.wav.meta')
        if folder.parent.name=='resources' and not meta.exists():
            meta.write_text(json.dumps({'ver':'1.0.0','importer':'audio-clip','imported':True,'uuid':str(uuid.uuid4()),'files':['.json','.wav'],'subMetas':{},'userData':{'downloadMode':0}},indent=2),encoding='utf-8')
    report.append({'name':name,'seconds':len(sound)/32000,'peak':float(max(abs(sound))),'rms':float(np.sqrt(np.mean(sound**2))),'bytes':len(data)+44,'sha256':hashlib.sha256(data).hexdigest()})
(root/'tools/audio/selected-blast-manifest.json').write_text(json.dumps({'sourceMaterialId':'62319622','files':report},indent=2),encoding='utf-8')
print(json.dumps(report))
