"""Build seamless, pitch-stabilised engine layers from the selected CC0 B recording.

Run with Python + NumPy. The original recording is kept alongside this script.
No oscillators or unrelated car recordings are mixed into the resulting layers.
"""
import hashlib
import json
from pathlib import Path
import wave

import numpy as np


ROOT = Path(__file__).resolve().parents[2]
SOURCE = Path(__file__).with_name('aston-martin-0600.wav')
EXPECTED_SHA = 'e63e3160ba88112e6d8f78bb89413078b28701b80c79541147b9d7a02d201fe0'
assert hashlib.sha256(SOURCE.read_bytes()).hexdigest() == EXPECTED_SHA
with wave.open(str(SOURCE)) as recording:
    assert recording.getnchannels() == 1 and recording.getsampwidth() == 2
    rate = recording.getframerate()
    original = np.frombuffer(recording.readframes(recording.getnframes()), '<i2').astype(np.float64) / 32768

# Remove DC, wind rumble, and content above the new sample rate's useful bandwidth.
def lowpass(cutoff, taps=255):
    axis = np.arange(taps) - (taps - 1) / 2
    kernel = 2 * cutoff / rate * np.sinc(2 * cutoff / rate * axis) * np.hanning(taps)
    return kernel / kernel.sum()

original -= original.mean()
original = np.convolve(original, lowpass(12000), mode='same') - np.convolve(original, lowpass(45, 2049), mode='same')

def average(data, width):
    pad = np.pad(data, (width // 2, width - width // 2 - 1), mode='edge')
    total = np.r_[0., np.cumsum(pad)]
    return (total[width:] - total[:-width]) / width

target_rate = 32000
layers = [('engine-idle', .22, .84), ('engine-cruise', .85, 1.65), ('engine-fast', 1.65, 2.55)]
report = []
for name, start, end in layers:
    # The recording's firing ridge rises approximately 100 + 51*t Hz in this region.
    # Resampling along integrated firing phase removes the repeated acceleration sweep.
    center = (start + end) / 2
    frequency = 100 + 51 * center
    phase = lambda t: 100 * t + 25.5 * t * t
    length = (phase(end) - phase(start)) / frequency
    output_time = np.arange(round(length * target_rate)) / target_rate
    phase_time = phase(start) + output_time * frequency
    source_time = (-100 + np.sqrt(10000 + 102 * phase_time)) / 51
    data = np.interp(source_time * rate, np.arange(len(original)), original)
    # Flatten the approaching car's recorded volume envelope, leaving pedal dynamics to the game.
    envelope = np.sqrt(average(data * data, round(.080 * target_rate)) + 1e-8)
    gain = average(np.clip(.16 / envelope, .25, 5), round(.045 * target_rate))
    data *= gain
    fade = round(.055 * target_rate)
    curve = np.sin(np.linspace(0, np.pi / 2, fade)) ** 2
    join = data[-fade:] * (1 - curve) + data[:fade] * curve
    data = np.r_[data[fade:-fade], join]
    data -= data.mean()
    data *= min(.16 / np.sqrt(np.mean(data * data)), .72 / np.max(np.abs(data)))
    # Start the circular buffer at a quiet, low-slope sample rather than a transient.
    candidates = round(.040 * target_rate)
    seam = np.abs(data[:candidates] - np.roll(data, 1)[:candidates]) + .05 * np.abs(data[:candidates])
    data = np.roll(data, -int(np.argmin(seam)))
    pcm = np.round(data * 32767).astype('<i2')
    path = ROOT / 'assets/resources/audio' / (name + '.wav')
    with wave.open(str(path), 'wb') as output:
        output.setparams((1, 2, target_rate, len(pcm), 'NONE', 'not compressed'))
        output.writeframes(pcm.tobytes())
    item = {'name': name, 'sourceSeconds': [start, end], 'referenceRpm': round(frequency * 22, 2),
            'seconds': len(pcm) / target_rate, 'rms': float(np.sqrt(np.mean(data * data))),
            'peak': float(np.max(np.abs(data))), 'dc': float(np.mean(data)),
            'seamStep': float(abs(data[0] - data[-1])), 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}
    assert item['peak'] <= .721 and item['rms'] > .09 and item['seamStep'] < .05, item
    report.append(item)

manifest = {'selected': 'B', 'sourceTitle': 'Acceleration Aston Martin', 'author': 'Joseph SARDIN / BigSoundBank',
            'sourceUrl': 'https://bigsoundbank.com/acceleration-aston-martin-s0600.html',
            'license': 'CC0', 'licenseUrl': 'https://bigsoundbank.com/licenses.html', 'sourceSha256': EXPECTED_SHA,
            'sampleRate': target_rate, 'processing': ['DC/wind removal', 'firing-phase pitch stabilisation',
                'recorded approach envelope reduction', '55 ms seam overlap', 'RMS/headroom normalisation'], 'layers': report}
Path(__file__).with_name('engine-b-manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps(manifest, ensure_ascii=False, indent=2))
