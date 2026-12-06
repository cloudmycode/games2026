"""Check the rendered water border while the orthographic camera moves."""
from pathlib import Path
import json, math
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1]
folder = root / 'output/review/windmill-v3'
frames = sorted((folder / 'after-canal').glob('canal-motion-*.png'))
assert len(frames) == 16
tops, widths = [], []
for file in frames:
    rgb = np.array(Image.open(file).convert('RGB'), dtype=float)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    water = (g > r * 1.05) & (b > r * 1.2) & (g > 110) & (b > 110)
    edges = []
    for x in range(200, 700, 3):
        ys = np.flatnonzero(water[250:450, x]) + 250
        assert len(ys) > 55, (file.name, x, len(ys))
        edges.append((ys[0], ys[-1] - ys[0] + 1))
    tops.append(float(np.median([e[0] for e in edges])))
    widths.append(float(np.median([e[1] for e in edges])))

pixel_step = .09 * 43 / math.hypot(43, 26) * 720 / 42
residual = np.array(tops) + np.arange(16) * pixel_step
assert np.ptp(widths) <= 1.01, widths
assert np.ptp(residual) <= 1.2, residual.tolist()

def saturation(file):
    rgb = np.array(Image.open(file).convert('RGB'), dtype=float)[80:260, 120:700]
    return float(np.mean((rgb.max(axis=2) - rgb.min(axis=2)) / np.maximum(1, rgb.max(axis=2))))

before = saturation(folder / 'before-canal/canal-motion-00.png')
after = saturation(folder / 'after-canal/canal-motion-00.png')
assert after > before + .05, (before, after)
result = {'frames': len(frames), 'waterWidthPixels': widths,
          'edgeResidualPixels': float(np.ptp(residual)),
          'widthVariationPixels': float(np.ptp(widths)),
          'beforeSaturation': before, 'afterSaturation': after,
          'movingBorderStable': True}
(folder / 'canal-pixel-check.json').write_text(json.dumps(result, indent=2), encoding='utf8')
print(json.dumps(result))
