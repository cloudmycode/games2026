"""A clear mechanical bolt cue from the project's existing CC0 recorded reload source."""
from pathlib import Path
import wave, json, uuid, hashlib
import numpy as np
root = Path(__file__).resolve().parents[2]
rate = 32000
with wave.open(str(root/'tools/audio/sources/reload-815879-decoded.wav')) as f:
    sr = f.getframerate()
    raw = np.frombuffer(f.readframes(f.getnframes()), '<i2').astype(float).reshape(-1, f.getnchannels()).mean(axis=1)/32768
raw = raw[round(sr*1.05):round(sr*1.85)]
samples = np.interp(np.arange(round(len(raw)*rate/sr))*sr/rate, np.arange(len(raw)), raw)
# Remove handling rumble and bring out the mechanical transients without changing their natural timing.
samples -= np.convolve(samples, np.ones(65)/65, mode='same')*.72
samples = np.sign(samples)*np.abs(samples)**.82
samples *= .80/max(abs(samples))
samples[:96] *= np.linspace(0,1,96)
samples[-1280:] *= np.linspace(1,0,1280)
pcm = np.round(samples*32767).astype('<i2').tobytes()
for folder in [root/'assets/resources/audio', root/'output/sound-library/audio']:
    folder.mkdir(parents=True,exist_ok=True)
    target = folder/'sniper-bolt.wav'
    with wave.open(str(target),'wb') as f:
        f.setparams((1,2,rate,len(samples),'NONE','not compressed'))
        f.writeframes(pcm)
    meta = target.with_suffix('.wav.meta')
    if folder.parent.name == 'resources' and not meta.exists():
        meta.write_text(json.dumps({'ver':'1.0.0','importer':'audio-clip','imported':True,'uuid':str(uuid.uuid4()),'files':['.json','.wav'],'subMetas':{},'userData':{'downloadMode':0}},indent=2),encoding='utf8')
report = {'source':'tools/audio/sources/reload-815879-decoded.wav','sourceLicense':'CC0 (existing source manifest)','trim':[1.05,1.85],'seconds':len(samples)/rate,'peak':float(max(abs(samples))),'sha256':hashlib.sha256(pcm).hexdigest()}
(root/'tools/audio/sniper-bolt-manifest.json').write_text(json.dumps(report,indent=2),encoding='utf8')
print(json.dumps(report))
