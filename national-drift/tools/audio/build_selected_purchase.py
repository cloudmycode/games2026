"""Prepare the user-selected public preview without changing its rhythm."""
from pathlib import Path
import hashlib
import json
import shutil
import uuid
import wave
import numpy as np

root = Path(__file__).resolve().parents[2]
source = root / 'tools/audio/sources/aigei-009-spend-money-decoded.wav'
with wave.open(str(source)) as audio:
    source_rate = audio.getframerate()
    samples = np.frombuffer(audio.readframes(audio.getnframes()), '<i2').astype(float) / 32768

rate = 32000
samples = np.interp(np.arange(round(len(samples) * rate / source_rate)) * source_rate / rate,
                    np.arange(len(samples)), samples)
# Keep the complete 0.59-second preview; only set a restrained peak and soften edges.
samples *= min(1.0, .48 / max(abs(samples)))
samples[:32] *= np.linspace(0, 1, 32)
samples[-320:] *= np.linspace(1, 0, 320)
reports = []
for name, gain in [('purchase-aigei009', 1.0), ('purchase-aigei009-soft', .72)]:
    sound = samples * gain
    data = np.round(sound * 32767).astype('<i2').tobytes()
    for folder in [root / 'assets/resources/audio', root / 'output/sound-library/audio']:
        target = folder / (name + '.wav')
        with wave.open(str(target), 'wb') as audio:
            audio.setparams((1, 2, rate, len(sound), 'NONE', 'not compressed'))
            audio.writeframes(data)
        if folder.name == 'audio' and folder.parent.name == 'resources':
            meta = target.with_suffix('.wav.meta')
            if not meta.exists():
                meta.write_text(json.dumps({'ver': '1.0.0', 'importer': 'audio-clip', 'imported': True,
                    'uuid': str(uuid.uuid4()), 'files': ['.json', '.wav'], 'subMetas': {},
                    'userData': {'downloadMode': 0}}, indent=2) + '\n', encoding='utf8')
    reports.append({'name': name, 'seconds': len(sound) / rate, 'bytes': len(data) + 44,
                    'peak': float(max(abs(sound))), 'rms': float(np.sqrt(np.mean(sound ** 2))),
                    'sha256': hashlib.sha256(data).hexdigest()})

shutil.copy2(root / 'tools/audio/sources/aigei-009-spend-money.mp3',
             root / 'output/sound-library/audio/purchase-009-original.mp3')
(root / 'tools/audio/selected-purchase-manifest.json').write_text(
    json.dumps(reports, indent=2) + '\n', encoding='utf8')
print(json.dumps(reports))
