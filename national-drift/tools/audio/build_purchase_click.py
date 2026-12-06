"""Keep only the mechanical opening of the licensed register foley, before its bell starts."""
from pathlib import Path
import hashlib
import json
import wave
import numpy as np

root = Path(__file__).resolve().parents[2]
source = root / 'tools/audio/sources/cash-register-794903-decoded.wav'
with wave.open(str(source)) as audio:
    source_rate = audio.getframerate()
    raw = np.frombuffer(audio.readframes(audio.getnframes()), '<i2').astype(float) / 32768

start, end, rate = .004, .185, 32000
excerpt = raw[round(start * source_rate):round(end * source_rate)]
samples = np.interp(np.arange(round(len(excerpt) * rate / source_rate)) * source_rate / rate,
                    np.arange(len(excerpt)), excerpt)
reports = []
for name, cutoff in [('purchase-click', 4200), ('purchase-click-soft', 3000)]:
    padding = round(.04 * rate)
    padded = np.pad(samples, (padding, padding))
    spectrum = np.fft.rfft(padded)
    frequencies = np.fft.rfftfreq(len(padded), 1 / rate)
    high_pass = 1 / np.sqrt(1 + (135 / np.maximum(frequencies, 1)) ** 4)
    low_pass = 1 / np.sqrt(1 + (frequencies / cutoff) ** 8)
    sound = np.fft.irfft(spectrum * high_pass * low_pass, n=len(padded))[padding:-padding]
    sound -= sound.mean()
    sound *= min(.07 / np.sqrt(np.mean(sound ** 2)), .40 / max(abs(sound)))
    attack, release = round(.002 * rate), round(.025 * rate)
    sound[:attack] *= np.linspace(0, 1, attack)
    sound[-release:] *= np.linspace(1, 0, release)
    data = np.round(sound * 32767).astype('<i2').tobytes()
    for folder in [root / 'assets/resources/audio', root / 'output/sound-library/audio']:
        with wave.open(str(folder / (name + '.wav')), 'wb') as audio:
            audio.setparams((1, 2, rate, len(sound), 'NONE', 'not compressed'))
            audio.writeframes(data)
    reports.append({'name': name, 'seconds': len(sound) / rate, 'bytes': len(data) + 44,
                    'peak': float(max(abs(sound))), 'rms': float(np.sqrt(np.mean(sound ** 2))),
                    'sourceSeconds': [start, end], 'sha256': hashlib.sha256(data).hexdigest()})
(root / 'tools/audio/purchase-click-manifest.json').write_text(json.dumps(reports, indent=2), encoding='utf-8')
print(json.dumps(reports))
