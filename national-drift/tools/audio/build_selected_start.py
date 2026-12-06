"""Split the chosen public F1 preview into cues synchronized by the race clock."""
from pathlib import Path
import hashlib
import json
import uuid
import wave
import numpy as np

root = Path(__file__).resolve().parents[2]
with wave.open(str(root / 'tools/audio/sources/aigei-f1-start-98447142-decoded.wav')) as audio:
    source_rate = audio.getframerate()
    source = np.frombuffer(audio.readframes(audio.getnframes()), '<i2').astype(float) / 32768

rate = 32000
samples = np.interp(np.arange(round(len(source) * rate / source_rate)) * source_rate / rate,
                    np.arange(len(source)), source)
samples *= min(1.0, .46 / max(abs(samples)))
tick = samples[:rate].copy()
go = samples[3 * rate:].copy()
for cue in [tick, go]:
    cue[:32] *= np.linspace(0, 1, 32)
    cue[-320:] *= np.linspace(1, 0, 320)
sequence = np.concatenate([tick, tick, tick, go])
reports = []
for name, sound in [('start-f1-tick', tick), ('start-f1-go', go), ('start-f1-sequence', sequence)]:
    data = np.round(sound * 32767).astype('<i2').tobytes()
    folders = [root / 'output/sound-library/audio']
    if name != 'start-f1-sequence':
        folders.append(root / 'assets/resources/audio')
    for folder in folders:
        target = folder / (name + '.wav')
        with wave.open(str(target), 'wb') as audio:
            audio.setparams((1, 2, rate, len(sound), 'NONE', 'not compressed'))
            audio.writeframes(data)
        if folder.parent.name == 'resources':
            meta = target.with_suffix('.wav.meta')
            if not meta.exists():
                meta.write_text(json.dumps({'ver': '1.0.0', 'importer': 'audio-clip', 'imported': True,
                    'uuid': str(uuid.uuid4()), 'files': ['.json', '.wav'], 'subMetas': {},
                    'userData': {'downloadMode': 0}}, indent=2) + '\n', encoding='utf8')
    reports.append({'name': name, 'seconds': len(sound) / rate, 'bytes': len(data) + 44,
                    'peak': float(max(abs(sound))), 'rms': float(np.sqrt(np.mean(sound ** 2))),
                    'sha256': hashlib.sha256(data).hexdigest()})
(root / 'tools/audio/selected-start-manifest.json').write_text(
    json.dumps({'onsets': [0, 1, 2, 3], 'tickHz': 263, 'goHz': 1049, 'files': reports}, indent=2) + '\n', encoding='utf8')
print(json.dumps(reports))
