"""Compare a frozen real race with model projection enabled/disabled."""
import json
from pathlib import Path
from PIL import Image, ImageChops

folder = Path('output/car-trial/verification')
proof = json.loads((folder / 'check.json').read_text(encoding='utf-8'))
assert proof['carShadows']['kind'] == 'model-planar'
first = Image.open(folder / 'car-shadows-on.png').convert('RGB')
second = Image.open(folder / 'car-shadows-off.png').convert('RGB')
assert first.size == second.size
diff = ImageChops.difference(first, second)
width, height = first.size
pixels = list(diff.getdata())
changed = sum(max(pixel) > 8 for pixel in pixels[width * 80:])
road = (89, 111, 104)
road_shadow = sum(old == road and all(new[i] < old[i] - 3 for i in range(3))
                  for new, old in zip(first.getdata(), second.getdata()))
result = {'kind': 'model-planar', 'changedPixelsBelowHeader': changed,
          'darkenedRoadPixels': road_shadow,
          'dimensions': [width, height], 'bounds': diff.getbbox(),
          'textureBytesOff': proof['carShadows']['memoryOff']['textureSize'],
          'textureBytesOn': proof['carShadows']['memoryOn']['textureSize']}
assert changed > 500, result
assert road_shadow > 500, result
assert result['textureBytesOff'] == result['textureBytesOn'], result
(folder / 'shadow-pixel-check.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
print(json.dumps(result))
