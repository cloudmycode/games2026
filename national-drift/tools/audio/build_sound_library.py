"""Prepare gentle game SFX and the complete listening library (Python + NumPy).

Source recordings, licenses and download hashes are kept in sources/sources.json.
Freesound public MP3 previews were decoded without changing pitch into *-decoded.wav.
"""
from pathlib import Path
import json
import wave
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
SOURCES = Path(__file__).with_name('sources')
GAME = ROOT / 'assets/resources/audio'
PREVIEW = ROOT / 'output/sound-library/audio'
PREVIEW.mkdir(parents=True, exist_ok=True)
RATE = 32000
report = []

def read(path):
    with wave.open(str(path)) as source:
        channels, width, rate = source.getnchannels(), source.getsampwidth(), source.getframerate()
        data = source.readframes(source.getnframes())
    if width == 2:
        data = np.frombuffer(data, '<i2').astype(float) / 32768
    elif width == 3:
        b = np.frombuffer(data, np.uint8).reshape(-1, 3).astype(np.int32)
        data = b[:, 0] + (b[:, 1] << 8) + (b[:, 2] << 16)
        data[data >= 8388608] -= 16777216
        data = data.astype(float) / 8388608
    else:
        raise ValueError((path, width))
    data = data.reshape(-1, channels).mean(axis=1)
    return np.interp(np.arange(round(len(data) * RATE / rate)) * rate / RATE, np.arange(len(data)), data)

def lowpass(data, cutoff):
    axis = np.arange(129) - 64
    kernel = 2 * cutoff / RATE * np.sinc(2 * cutoff / RATE * axis) * np.hanning(129)
    return np.convolve(data, kernel / kernel.sum(), mode='same')

def prepare(data, cutoff=4500, loop=False, target=.14):
    data = lowpass(data - np.mean(data), cutoff)
    if loop:
        fade = min(round(.055 * RATE), len(data) // 8)
        curve = np.sin(np.linspace(0, np.pi / 2, fade)) ** 2
        data = np.r_[data[fade:-fade], data[-fade:] * (1 - curve) + data[:fade] * curve]
        seam = np.argmin(np.abs(data[:1200] - np.roll(data, 1)[:1200]) + .05 * np.abs(data[:1200]))
        data = np.roll(data, -int(seam))
    else:
        attack = min(round(.002 * RATE), len(data) // 6)
        release = min(round(.035 * RATE), len(data) // 4)
        data[:attack] *= np.linspace(0, 1, attack)
        data[-release:] *= np.linspace(1, 0, release)
    data *= min(target / max(.0001, np.sqrt(np.mean(data * data))), .65 / max(.0001, np.max(np.abs(data))))
    return data

def write(name, data, game=True):
    pcm = np.round(np.clip(data, -.99, .99) * 32767).astype('<i2')
    for folder in ([GAME, PREVIEW] if game else [PREVIEW]):
        with wave.open(str(folder / (name + '.wav')), 'wb') as output:
            output.setparams((1, 2, RATE, len(pcm), 'NONE', 'not compressed')); output.writeframes(pcm.tobytes())
    report.append({'resource': name, 'seconds': len(data) / RATE, 'rms': float(np.sqrt(np.mean(data * data))), 'peak': float(max(abs(data)))})

def shot(file, seconds, cutoff=4300):
    data = read(SOURCES / file)
    step = round(.01 * RATE)
    rms = np.array([np.sqrt(np.mean(data[i:i+step] ** 2)) for i in range(0, len(data), step)])
    active = np.where(rms > max(rms) * .16)[0]
    start = max(0, (active[0] if len(active) else 0) * step - round(.004 * RATE))
    return prepare(data[start:start+round(seconds*RATE)], cutoff=cutoff, target=.13)

for name, file, seconds, cutoff in [
    ('gunshot-ak', 'ak47-decoded.wav', .22, 3800), ('gunshot-m12', 'm12-decoded.wav', .23, 4200),
    ('shotgun-xtr', 'shotgun-xtr.wav', .48, 4000), ('shotgun-field', 'shotgun-field.wav', .48, 4600),
    ('grenade-m203', 'm203-decoded.wav', .40, 3200), ('grenade-m32', 'm32-decoded.wav', .55, 3300),
    ('blast-m67', 'm67-decoded.wav', .50, 3200), ('blast-field', 'blast-near.wav', .32, 3000)]:
    write(name, shot(file, seconds, cutoff))

for name, file, start, end, cutoff in [('tyres-rubber', 'tyre-one.wav', .15, 1.55, 2600), ('tyres-track', 'tyre-three.wav', .65, 1.85, 3300)]:
    data = read(SOURCES / file)[round(start*RATE):round(end*RATE)]
    write(name, prepare(data, cutoff=cutoff, loop=True, target=.12))

for name, original, cutoff, duration in [('nitro-soft','nitro',2400,.65),('nitro-air','nitro',3900,.8),
    ('impact-soft','impact',2300,.22),('impact-metal','impact',4200,.24),('award-soft','award',2800,.8),
    ('award-bright','award',4400,1.0),('cue-soft','cue',2000,.15),('cue-clear','cue',3600,.15)]:
    write(name, prepare(read(GAME/(original+'.wav'))[:round(duration*RATE)], cutoff=cutoff, target=.12))

def tone(frequency, seconds, brass=False):
    t = np.arange(round(seconds * RATE)) / RATE
    phase = 2 * np.pi * (frequency*t + (.6 if brass else 0) * (1-np.cos(t*2*np.pi*5)) / (2*np.pi*5))
    data = np.sin(phase)
    if brass:
        for harmonic, level in [(2,.48),(3,.25),(4,.13),(5,.07)]: data += level*np.sin(harmonic*phase)
    attack = round((.022 if brass else .007)*RATE); release = round((.09 if brass else .02)*RATE)
    data[:attack] *= np.sin(np.linspace(0,np.pi/2,attack))**2
    data[-release:] *= np.cos(np.linspace(0,np.pi/2,release))**2
    return data

for variant, frequency in [('soft',520),('classic',660)]:
    tick=prepare(tone(frequency,.115),cutoff=2500,target=.15)
    go=prepare(tone(frequency*1.5,.32),cutoff=2800,target=.15)
    write('start-'+variant+'-tick',tick);write('start-'+variant+'-go',go)
    sequence=np.zeros(round(3.5*RATE))
    for i in range(3):sequence[i*RATE:i*RATE+len(tick)]+=tick
    sequence[3*RATE:3*RATE+len(go)]+=go
    write('start-'+variant+'-sequence',sequence,game=False)

for variant, pitch in [('brass',392),('warm',330)]:
    first=tone(pitch,.19,True);second=tone(pitch*4/3,.40,True)
    sequence=np.zeros(round(.72*RATE));sequence[:len(first)]+=first;offset=round(.255*RATE);sequence[offset:offset+len(second)]+=second
    write('victory-'+variant,prepare(sequence,cutoff=2500,target=.12))

# The engine reference keeps B's original acceleration recording; runtime uses its three prepared layers.
for variant, cutoff in [('warm',3000),('clear',5200)]:
    write('engine-'+variant+'-demo',prepare(read(Path(__file__).with_name('aston-martin-0600.wav')),cutoff=cutoff,target=.12),game=False)

assert all(item['peak'] <= .651 for item in report)
assert all(item['rms'] > .008 for item in report)
manifest={'prepared':'2026-11-11','scope':'Quiet game mix and all-sound selection page','sources':json.loads((SOURCES/'sources.json').read_text(encoding='utf8')),'files':report}
Path(__file__).with_name('quiet-sound-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
print('Prepared',len(report),'sounds; peak <= .65; authentic weapon/brake sources kept with license metadata.')
