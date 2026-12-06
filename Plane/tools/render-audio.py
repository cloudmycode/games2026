"""Install the approved v2 listening masters as production game audio.

The music uses the unfaded loop master, not the fade-out listening sample.
Requires numpy, soundfile and imageio-ffmpeg. To regenerate the authored score,
use render-audio-preview.py with FluidSynth and GeneralUser GS installed.
"""
from pathlib import Path
import json
import shutil
import subprocess

import imageio_ffmpeg
import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[1]
PREVIEW = ROOT / 'artwork/audio-preview-v2'
OUTPUT = ROOT / 'assets/resources/audio'
master = PREVIEW / 'source/HarborStroll-loop-master.wav'
music, rate = sf.read(master, dtype='float32')
assert rate == 44100 and music.ndim == 2
assert .10 < float(np.sqrt(np.mean(music ** 2))) < .16

# Preserve the asset UUID under the approved track's resource name.
old_meta = OUTPUT / 'HarborBreeze.mp3.meta'
new_meta = OUTPUT / 'HarborStroll.mp3.meta'
if old_meta.exists() and not new_meta.exists():
    old_meta.rename(new_meta)
old_music = OUTPUT / 'HarborBreeze.mp3'
if old_music.exists():
    old_music.unlink()

ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
subprocess.run([ffmpeg, '-y', '-loglevel', 'error', '-i', str(master), '-c:a', 'libmp3lame',
                '-b:a', '192k', '-write_xing', '1', str(OUTPUT / 'HarborStroll.mp3')], check=True)
for approved, game in [
    ('03-Ship-Arrival', 'ShipArrival'),
    ('04-Ship-Departure', 'ShipDeparture'), ('05-Victory-Four-Horns', 'Victory'),
]:
    shutil.copyfile(PREVIEW / f'{approved}.mp3', OUTPUT / f'{game}.mp3')

# Two short, rounded car beeps replace the earlier starter motor.
old_car_meta = OUTPUT / 'CarStart.mp3.meta'
new_car_meta = OUTPUT / 'CarBeep.mp3.meta'
if old_car_meta.exists() and not new_car_meta.exists():
    old_car_meta.rename(new_car_meta)
old_car = OUTPUT / 'CarStart.mp3'
if old_car.exists():
    old_car.unlink()
beep = np.zeros(round(.46 * rate), dtype=np.float32)
for start, duration in [(.018, .135), (.225, .155)]:
    t = np.arange(round(duration * rate)) / rate
    tone = .75 * np.sin(2 * np.pi * 660 * t) + .25 * np.sin(2 * np.pi * 880 * t)
    tone += .09 * np.sin(2 * np.pi * 1320 * t)
    envelope = np.minimum(1, t / .009) * np.minimum(1, (duration - t) / .026)
    offset = round(start * rate)
    beep[offset:offset + len(tone)] += tone * envelope
beep *= .60 / max(1e-8, float(np.max(np.abs(beep))))
beep = np.column_stack((beep, beep))
beep_master = ROOT / 'artwork/Car-Double-Beep.wav'
sf.write(beep_master, beep, rate, subtype='PCM_24')
subprocess.run([ffmpeg, '-y', '-loglevel', 'error', '-i', str(beep_master), '-c:a', 'libmp3lame',
                '-b:a', '192k', '-write_xing', '1', str(OUTPUT / 'CarBeep.mp3')], check=True)

credits = (PREVIEW / 'CREDITS.txt').read_text(encoding='utf-8')
credits = credits.replace('listening drafts only; not installed in the game.',
                          'approved masters installed in the game; music uses the unfaded loop master.')
credits += '\nCar audio updated to an original two-beep cue; the previous starter motor is no longer used.\n'
(ROOT / 'artwork/Audio-Credits.txt').write_text(credits, encoding='utf-8')
report = {}
for asset in ['HarborStroll', 'CarBeep', 'ShipArrival', 'ShipDeparture', 'Victory']:
    raw = subprocess.check_output([ffmpeg, '-v', 'error', '-i', str(OUTPUT / f'{asset}.mp3'),
                                   '-f', 'f32le', '-ar', str(rate), '-ac', '2', '-'])
    pcm = np.frombuffer(raw, dtype='<f4').reshape(-1, 2)
    peak = float(np.max(np.abs(pcm)))
    if not np.isfinite(pcm).all() or peak >= .98:
        raise RuntimeError(f'Invalid or clipped production audio: {asset}')
    report[asset] = {'seconds': round(len(pcm) / rate, 3), 'peak': round(peak, 4),
                     'rms': round(float(np.sqrt(np.mean(pcm ** 2))), 4)}
    if asset == 'HarborStroll':
        report[asset]['loop_join_delta'] = round(float(np.max(np.abs(pcm[-1] - pcm[0]))), 6)
print(json.dumps(report, indent=2))
