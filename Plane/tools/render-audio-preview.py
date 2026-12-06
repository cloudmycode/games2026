"""Standalone audio revision for listening only. Never writes to game resources.

Requires numpy, soundfile, mido, imageio-ffmpeg and the official FluidSynth binary.
The original score uses GeneralUser GS instruments; attribution is exported with it.
"""
from pathlib import Path
import hashlib
import json
import subprocess

import imageio_ffmpeg
import mido
import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'artwork/audio-preview-v2'
WORK = OUT / 'source'
TOOLS = Path('E:/Develop/Game/Tools/audio-preview')
SYNTH = TOOLS / 'fluidsynth/fluidsynth-v2.6.2-win10-x64-cpp11/bin/fluidsynth.exe'
SOUNDFONT = TOOLS / 'GeneralUser-GS.sf2'
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
SR = 44100
TPB = 960
BPM = 84
BEAT = 60 / BPM
RNG = np.random.default_rng(112026)
WORK.mkdir(parents=True, exist_ok=True)

PROTECTED = [ROOT / 'assets/scripts/DockAudio.ts', ROOT / 'tools/render-audio.py',
             *sorted((ROOT / 'assets/resources/audio').glob('*'))]
before = {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest()
          for p in PROTECTED if p.is_file()}


def make_midi(name, tracks, end_beat, bpm=BPM):
    midi = mido.MidiFile(ticks_per_beat=TPB)
    meta = mido.MidiTrack()
    meta.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(bpm)))
    meta.append(mido.MetaMessage('time_signature', numerator=4, denominator=4))
    midi.tracks.append(meta)
    for channel, program, volume, pan, notes in tracks:
        track = mido.MidiTrack()
        for message in [mido.Message('program_change', channel=channel, program=program),
                        mido.Message('control_change', channel=channel, control=7, value=volume),
                        mido.Message('control_change', channel=channel, control=10, value=pan),
                        mido.Message('control_change', channel=channel, control=91, value=24),
                        mido.Message('control_change', channel=channel, control=93, value=0)]:
            track.append(message)
        events = []
        for start, pitch, duration, velocity in notes:
            events.append((round(start * TPB), 1, mido.Message('note_on', channel=channel,
                                                             note=pitch, velocity=velocity)))
            events.append((round((start + duration) * TPB), 0, mido.Message('note_off', channel=channel,
                                                                          note=pitch, velocity=0)))
        at = 0
        for tick, _, message in sorted(events, key=lambda e: (e[0], e[1])):
            track.append(message.copy(time=tick - at))
            at = tick
        track.append(mido.MetaMessage('end_of_track', time=max(0, round(end_beat * TPB) - at)))
        midi.tracks.append(track)
    path = WORK / f'{name}.mid'
    midi.save(path)
    wav = WORK / f'{name}-render.wav'
    subprocess.run([str(SYNTH), '-ni', '-C', '0', '-R', '1', '-r', str(SR), '-g', '.60',
                    '-o', 'synth.reverb.room-size=0.32', '-o', 'synth.reverb.damp=0.65',
                    '-o', 'synth.reverb.level=0.14', '-T', 'wav', '-O', 'float',
                    '-F', str(wav), str(SOUNDFONT), str(path)], check=True, capture_output=True)
    return sf.read(wav, dtype='float32')[0]


def put(target, sound, when=0, gain=1):
    sound = np.asarray(sound, dtype=np.float32)
    if sound.ndim == 1:
        sound = np.column_stack((sound, sound))
    start = round(when * SR)
    end = min(len(target), start + len(sound))
    if end > start:
        target[start:end] += sound[:end - start] * gain


def finish(signal, rms=.20, peak=.87):
    if signal.ndim == 1:
        signal = np.column_stack((signal, signal))
    n = min(330, len(signal) // 2)
    signal[:n] *= np.linspace(0, 1, n)[:, None]
    signal[-n:] *= np.linspace(1, 0, n)[:, None]
    # Gentle saturation provides audible midrange without transient clipping.
    signal = np.tanh(signal * 1.15)
    active = np.mean(signal ** 2, axis=1) > .00005
    current = float(np.sqrt(np.mean(signal[active] ** 2))) if active.any() else 1
    signal *= rms / max(current, 1e-8)
    maximum = float(np.max(np.abs(signal)))
    if maximum > peak:
        signal *= peak / maximum
    return signal.astype(np.float32)


def export(name, signal):
    maximum = float(np.max(np.abs(signal)))
    if maximum > .88:
        signal = signal * (.88 / maximum)
    wav = OUT / f'{name}.wav'
    sf.write(wav, signal, SR, subtype='PCM_24')
    mp3 = OUT / f'{name}.mp3'
    subprocess.run([FFMPEG, '-y', '-loglevel', 'error', '-i', str(wav), '-c:a', 'libmp3lame',
                    '-b:a', '192k', '-write_xing', '1', str(mp3)], check=True)
    decoded = subprocess.check_output([FFMPEG, '-v', 'error', '-i', str(mp3), '-f', 'f32le',
                                      '-ar', str(SR), '-ac', '2', '-'])
    check = np.frombuffer(decoded, dtype='<f4').reshape(-1, 2)
    if not np.isfinite(check).all() or float(np.max(np.abs(check))) >= .98:
        raise RuntimeError(f'Clipping or invalid samples in {mp3}')
    report[name] = {'seconds': round(len(check) / SR, 3), 'peak': round(float(np.max(np.abs(check))), 4),
                    'rms': round(float(np.sqrt(np.mean(check ** 2))), 4), 'file': str(mp3)}


report = {}
# A A B A: a clearly repeated four-bar melody, regular 4/4 guitar pulse and no competing pad/arpeggios.
A = [
    [(0, 76, 1), (1, 79, 1), (2, 81, .5), (2.5, 79, .5), (3, 76, 1)],
    [(0, 77, 1), (1, 81, 1), (2, 79, 1), (3, 76, 1)],
    [(0, 76, 1), (1, 74, 1), (2, 72, 2)],
    [(0, 74, 1), (1, 76, 1), (2, 79, 2)],
]
B = [
    [(0, 81, 1), (1, 84, 1), (2, 83, 1), (3, 81, 1)],
    [(0, 81, 1), (1, 79, 1), (2, 77, 2)],
    [(0, 77, 1), (1, 76, 1), (2, 74, 2)],
    [(0, 79, 1), (1, 76, 1), (2, 74, 1), (3, 79, 1)],
]
melody = A + A + B + A[:2] + [
    [(0, 74, 1), (1, 79, 1), (2, 81, .5), (2.5, 79, .5), (3, 74, 1)],
    [(0, 76, 1), (1, 74, 1), (2, 72, 2)],
]
C = (48, [52, 55, 60])
F = (41, [53, 57, 60])
G = (43, [50, 55, 59])
AM = (45, [52, 57, 60])
DM = (50, [53, 57, 62])
harmony = [C, F, C, G, C, F, C, G, AM, F, DM, G, C, F, G, C]
lead, guitar, bass = [], [], []
for repeat in range(3):
    for bar, phrase in enumerate(melody):
        offset = (repeat * 16 + bar) * 4
        for beat, pitch, duration in phrase:
            lead.append((offset + beat, pitch, duration * .86, 72 if beat == 0 else 66))
        root, chord = harmony[bar]
        for beat in (0, 2):
            for i, pitch in enumerate(chord):
                guitar.append((offset + beat + .022 * i, pitch, 1.25, 61 if beat == 0 else 54))
        for beat, pitch in [(1, chord[1]), (3, chord[0])]:
            guitar.append((offset + beat, pitch, .70, 47))
        bass.append((offset, root, 1.72, 65))
        bass.append((offset + 2, root + 7 if bar != 15 else root, 1.65, 54))

rendered = make_midi('HarborStroll-OriginalScore', [
    (0, 73, 91, 66, lead),    # sampled flute: one clear melodic voice
    (1, 24, 79, 53, guitar),  # nylon guitar: regular harmonic pulse
    (2, 32, 74, 64, bass),    # upright bass: two gentle beats per bar
], 16 * 4 * 3 + 3)
one_cycle = round(16 * 4 * BEAT * SR)
loop = rendered[one_cycle:2 * one_cycle].copy()
loop = finish(loop, .132, .76)
sf.write(WORK / 'HarborStroll-loop-master.wav', loop, SR, subtype='PCM_24')
preview = loop.copy()
fade = round(1.4 * SR)
preview[-fade:] *= np.linspace(1, 0, fade)[:, None]
export('01-Harbor-Stroll-BGM', preview)


def motor(duration, start, end):
    t = np.arange(round(duration * SR)) / SR
    speed = start + (end - start) * (1 - np.exp(-5 * t / duration))
    phase = 2 * np.pi * np.cumsum(speed * (1 + .012 * np.sin(2 * np.pi * 21 * t))) / SR
    body = sum(g * np.sin((i + 1) * phase) for i, g in enumerate([.18, .39, .32, .24, .19, .15, .10, .07]))
    pulse = .78 + .22 * np.sin(2 * np.pi * (19 * t + 4 * t * t))
    envelope = np.minimum(1, t / .035) * np.minimum(1, (duration - t) / .20)
    return body * pulse * envelope


car = motor(.88, 62, 145)
t = np.arange(len(car)) / SR
starter = RNG.normal(0, 1, len(t)) * np.exp(-t * 65) * .08
car = finish(car + starter, .235, .87)
export('02-Car-Start', car)


def horn(duration, fundamental):
    t = np.arange(round(duration * SR)) / SR
    phase = 2 * np.pi * fundamental * (t + .00055 * np.sin(2 * np.pi * 4.4 * t))
    tone = sum(g * np.sin(h * phase + .02 * np.sin(2 * np.pi * 7.2 * t))
               for h, g in [(1, .34), (2, .44), (3, .30), (4, .20), (5, .11), (6, .055)])
    tone += .24 * np.sin(2 * np.pi * fundamental * 1.499 * t)
    envelope = np.minimum(1, t / .085) * np.minimum(1, (duration - t) / min(.19, duration / 3))
    return tone * envelope


arrival = np.zeros((round(1.70 * SR), 2), dtype=np.float32)
put(arrival, horn(.37, 185), .05, .55)
put(arrival, horn(.56, 185), .52, .54)
put(arrival, motor(1.48, 105, 65), .15, .35)
arrival = finish(arrival, .22, .87)
export('03-Ship-Arrival', arrival)

departure = np.zeros((round(2.0 * SR), 2), dtype=np.float32)
put(departure, horn(1.24, 155.56), .06, .65)
put(departure, motor(1.65, 66, 118), .32, .31)
t = np.arange(round(1.55 * SR)) / SR
wake = RNG.normal(0, 1, len(t))
wake = np.convolve(wake, np.ones(23) / 23, mode='same')
put(departure, wake * np.sin(np.pi * t / 1.55) ** 1.5, .40, .10)
departure = finish(departure, .225, .87)
export('04-Ship-Departure', departure)

# Four clearly separated horn attacks: three short G fanfares, then a long C resolution.
sections, trumpets, trombones, drums = [], [], [], []
for i, (when, duration) in enumerate([(0.08, .18), (.39, .18), (.70, .20), (1.04, 1.18)]):
    chord = [55, 59, 62] if i < 3 else [60, 64, 67]
    for pitch in chord:
        sections.append((when * 2, pitch, duration * 2, 90 if i < 3 else 96))
    trumpets.append((when * 2, 67 if i < 3 else 72, duration * 2, 100))
    trombones.append((when * 2, 43 if i < 3 else 48, duration * 2, 82))
    drums.append((when * 2, 41 if i < 3 else 36, .12, 68))
victory = make_midi('Four-Horn-Victory-OriginalScore', [
    (0, 61, 96, 57, sections),
    (1, 56, 100, 68, trumpets),
    (2, 57, 84, 64, trombones),
    (9, 0, 72, 64, drums),
], 6.4, bpm=120)
victory = finish(victory[:round(3.2 * SR)], .255, .88)
export('05-Victory-Four-Horns', victory)

# A single ordered reel keeps A/B listening quick; gaps separate the four actions.
reel = np.zeros((round(12.5 * SR), 2), dtype=np.float32)
put(reel, car, .35)
put(reel, arrival, 2.1)
put(reel, departure, 4.8)
put(reel, victory, 8.2)
export('06-Sound-Effects-Reel', reel)

# Context preview: low BGM, actions above it, and a clean drop under the fanfare.
context = np.zeros((round(18 * SR), 2), dtype=np.float32)
context[:] = loop[:len(context)] * .50
put(context, car, 2.5)
put(context, arrival, 5.3)
put(context, departure, 8.5)
duck_start = round(12.7 * SR)
context[duck_start:round(16 * SR)] *= .22
put(context, victory, 12.8)
context[-round(.6 * SR):] *= np.linspace(1, 0, round(.6 * SR))[:, None]
export('07-Gameplay-Mix-Preview', context)

credits = '''Tide Dock audio revision 2 — listening drafts only; not installed in the game.

Harbor Stroll: original 16-bar AABA melody and arrangement, C major, 84 BPM.
Victory: original four-hit brass fanfare (three short attacks, one long resolution).
Car and vessel sounds: original procedural sound design.
Sampled instruments: GeneralUser GS v2.0.3 by S. Christian Collins.
Author: https://www.schristiancollins.com/generaluser
Instrument bank: https://github.com/mrbumpy409/GeneralUser-GS
License: https://github.com/mrbumpy409/GeneralUser-GS/blob/main/documentation/LICENSE.txt
Offline renderer: FluidSynth 2.6.2, LGPL. Not bundled with the game or previews.

The SoundFont is not redistributed here. Its license allows private and commercial music creation.
'''
(OUT / 'CREDITS.txt').write_text(credits, encoding='utf-8')
after = {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest()
         for p in PROTECTED if p.is_file()}
if before != after:
    raise RuntimeError('Production game audio changed during preview rendering')
(OUT / 'preview-manifest.json').write_text(json.dumps({
    'integrated': False, 'bpm': BPM, 'form': 'AABA, 16 bars',
    'audio': report, 'production_audio_unchanged': before == after,
    'protected_sha256': before,
}, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps({'audio': report, 'production_audio_unchanged': before == after}, indent=2))
