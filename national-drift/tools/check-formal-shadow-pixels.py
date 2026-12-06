import json
import sys
from pathlib import Path
from PIL import Image, ImageChops

folder = Path(sys.argv[1] if len(sys.argv) > 1 else 'output/release/car-order/game')
proof = json.loads((folder / 'check.json').read_text(encoding='utf-8'))
shadows = proof.get('formalShadows') or proof['firstWin']['formalShadows']
assert shadows['defaultOn'] and shadows['rectangleNodesAbsent']
first = Image.open(folder / 'formal-shadows-on.png').convert('RGB')
second = Image.open(folder / 'formal-shadows-off.png').convert('RGB')
assert first.size == second.size
road = (89, 111, 104)
count = sum(old == road and all(new[i] < old[i] - 3 for i in range(3))
            for new, old in zip(first.getdata(), second.getdata()))
assert count > 100, count
assert shadows['on']['draws'] > shadows['off']['draws']
assert shadows['on']['textureSize'] == shadows['off']['textureSize']
result = {'darkenedRoadPixels': count, 'projectionDefaultOn': True,
          'on': shadows['on'], 'off': shadows['off'], 'dimensions': list(first.size)}
(folder / 'shadow-pixel-check.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
print(json.dumps(result))
