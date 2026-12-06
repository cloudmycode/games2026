"""Build five shared, level-matched 96 kbps MP3s from the recorded CC0 sources."""
from pathlib import Path
import hashlib
import json
import re
import subprocess
import uuid
import numpy as np
import imageio_ffmpeg

root = Path(__file__).resolve().parents[2]
sources = root / 'tools/audio/sources/music'
game = root / 'assets/resources/music'
preview = root / 'output/music-audition/audio'
game.mkdir(parents=True, exist_ok=True)
preview.mkdir(parents=True, exist_ok=True)
ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
records = json.loads((root / 'output/music-audition/sources.json').read_text(encoding='utf8'))
report = []

def run(args):
    return subprocess.run([ffmpeg, '-hide_banner', '-nostdin', '-y'] + args,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)

for record in records:
    name = record['id']
    source = sources / record['file']
    metadata = subprocess.run([ffmpeg, '-hide_banner', '-i', str(source)], capture_output=True).stderr.decode('utf8', 'replace')
    match = re.search(r'Duration: (\d+):(\d+):([\d.]+)', metadata)
    duration = int(match[1]) * 3600 + int(match[2]) * 60 + float(match[3])
    start = 45 if name == 'chase' else 0
    duration = 90 if name == 'chase' else duration
    inputs = ['-ss', str(start), '-i', str(source), '-t', str(duration), '-vn']
    tone = 'highpass=f=45,lowpass=f=13000'
    measured = run(inputs + ['-af', tone + ',loudnorm=I=-18:TP=-6:LRA=9:print_format=json', '-f', 'null', '-'])
    measured = json.loads(re.findall(r'\{[^{}]+\}', measured.stderr.decode('utf8', 'replace'))[-1])
    normalize = 'loudnorm=I=-18:TP=-6:LRA=9:linear=true:' + ':'.join([
        'measured_I=' + measured['input_i'], 'measured_TP=' + measured['input_tp'],
        'measured_LRA=' + measured['input_lra'], 'measured_thresh=' + measured['input_thresh'],
        'offset=' + measured['target_offset']])
    target = game / (name + '.mp3')
    filters = tone + ',' + normalize + ',afade=t=in:d=0.025,afade=t=out:st=' + str(duration - .08) + ':d=0.08'
    run(inputs + ['-af', filters, '-ac', '2', '-ar', '32000', '-c:a', 'libmp3lame', '-b:a', '96k',
                  '-map_metadata', '-1', '-metadata', 'title=' + name, '-metadata', 'artist=' + record['author'],
                  '-metadata', 'comment=CC0 source: ' + record['source'], str(target)])
    meta = target.with_suffix('.mp3.meta')
    if not meta.exists():
        meta.write_text(json.dumps({'ver': '1.0.0', 'importer': 'audio-clip', 'imported': True,
            'uuid': str(uuid.uuid4()), 'files': ['.json', '.mp3'], 'subMetas': {},
            'userData': {'downloadMode': 0}}, indent=2) + '\n', encoding='utf8')
    decoded = run(['-i', str(target), '-ac', '2', '-ar', '32000', '-f', 'f32le', '-']).stdout
    pcm = np.frombuffer(decoded, '<f4')
    excerpt_start = {'hot-roadway': 30, 'as-fast-as-you-can': 4, 'chase': 0,
                     'racing-game-menu': 8, 'pure-raceway': 12}[name]
    run(['-ss', str(excerpt_start), '-i', str(target), '-t', '28', '-af', 'afade=t=in:d=0.1,afade=t=out:st=27.7:d=0.3',
         '-ac', '2', '-ar', '32000', '-c:a', 'libmp3lame', '-b:a', '96k', str(preview / (name + '.mp3'))])
    old = preview / (name + '.wav')
    if old.exists():
        archive = root / 'tools/audio/experiments/music-previews-wav'
        archive.mkdir(parents=True, exist_ok=True)
        old.replace(archive / old.name)
    report.append({**record, 'seconds': len(pcm) / 64000, 'gameBytes': target.stat().st_size,
        'gameSha256': hashlib.sha256(target.read_bytes()).hexdigest(), 'peak': float(np.max(np.abs(pcm))),
        'rms': float(np.sqrt(np.mean(pcm ** 2))), 'bitrate': 96000, 'rate': 32000, 'channels': 2,
        'sourceStart': start, 'previewBytes': (preview / (name + '.mp3')).stat().st_size})
    print(name, round(report[-1]['seconds'], 3), target.stat().st_size, flush=True)

(root / 'tools/audio/music-pool-manifest.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
(root / 'output/music-audition/game-tracks.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
print('Total game music bytes:', sum(r['gameBytes'] for r in report))
