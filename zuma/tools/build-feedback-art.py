"""Build the gameplay feedback atlas with Pillow and two local font files."""

from argparse import ArgumentParser
from math import cos, exp, hypot, radians, sin
from pathlib import Path
from random import Random

from PIL import Image, ImageDraw, ImageFilter, ImageFont


ATLAS_SIZE = (1024, 576)
LIGHT_SIZE = 192
CHARGE_SIZE = 104


def alpha_layer(source, color, opacity=255):
    layer = Image.new('RGBA', source.size, color)
    layer.putalpha(source.point(lambda value: value * opacity // 255))
    return layer


def text_tile(size, text, font, palette, thickness, tracking=0):
    result = Image.new('RGBA', size)
    positions = []
    advance = 0
    for letter in text:
        positions.append(advance)
        advance += font.getlength(letter) + tracking
    x = (size[0] - advance + tracking) / 2
    _, top, _, bottom = font.getbbox(text, anchor='ls')
    y = (size[1] - top - bottom) / 2 - 2

    def mask(stroke=0, dy=0):
        coverage = Image.new('L', size)
        draw = ImageDraw.Draw(coverage)
        for letter, offset in zip(text, positions):
            draw.text((x + offset, y + dy), letter, font=font, anchor='ls', fill=255, stroke_width=stroke)
        return coverage

    outline = thickness + 3
    result.alpha_composite(alpha_layer(mask(outline + 1, 3), '#150d09', 172))
    result.alpha_composite(alpha_layer(mask(outline), '#21150d'))
    result.alpha_composite(alpha_layer(mask(thickness + 1), palette[0]))
    coverage = mask(thickness)
    gradient = Image.new('RGBA', size)
    draw = ImageDraw.Draw(gradient)
    stops = [(0.0, palette[1]), (0.39, palette[2]), (0.53, palette[3]), (0.74, palette[4]), (1.0, palette[5])]
    for row in range(size[1]):
        t = min(1, max(0, (row - y - top) / (bottom - top)))
        for (a, start), (b, end) in zip(stops, stops[1:]):
            if t <= b:
                ratio = (t - a) / (b - a)
                fill = tuple(round(c + (d - c) * ratio) for c, d in zip(start, end))
                draw.line((0, row, size[0], row), fill=fill)
                break
    gradient.putalpha(coverage)
    result.alpha_composite(gradient)
    return result


def light_tile(kind):
    size = (LIGHT_SIZE, LIGHT_SIZE)
    result = Image.new('RGBA', size)
    center = LIGHT_SIZE / 2 - 0.5

    def layer(color, profile):
        coverage = Image.new('L', size)
        coverage.putdata([
            round(255 * min(1, max(0, profile((x - center) / center, (y - center) / center))))
            for y in range(LIGHT_SIZE) for x in range(LIGHT_SIZE)
        ])
        result.alpha_composite(alpha_layer(coverage, color))

    def oval(x, y, width, height):
        return hypot(x / width, y / height)

    def glow(x, y, width, height):
        r = oval(x, y, width, height)
        return max(0, (exp(-4.25 * r * r) - exp(-4.25)) / (1 - exp(-4.25)))

    def star(x, y, width, height):
        x, y = abs(x) / width, abs(y) / height
        return 1 - (x ** 0.48 + y ** 0.48)

    if kind == 'guide':
        layer('#f5a620', lambda x, y: 0.69 * glow(x, y, 1, 0.86))
        layer('#ffd66a', lambda x, y: 0.9 * glow(x, y, 0.69, 0.50))
        layer('#ffcc58', lambda x, y: 9 * star(x, y, 0.80, 0.58))
        layer('#fff1b3', lambda x, y: 8 * star(x, y, 0.65, 0.46))
        layer('#fff3b5', lambda x, y: glow(x, y, 0.35, 0.37))
        layer('#fffdf0', lambda x, y: 3.2 * (1 - oval(x, y, 0.18, 0.20)))
    elif kind == 'trail':
        layer('#f6a52b', lambda x, y: 0.62 * glow(x, y, 1, 0.75))
        layer('#ffd76a', lambda x, y: 0.85 * glow(x, y, 0.70, 0.50))
        layer('#fff8ca', lambda x, y: 3 * (1 - oval(x, y, 0.24, 0.18)))
    elif kind == 'prop':
        def outline(x, y, spread):
            radius = hypot(x, y)
            fade = min(1, max(0, (1 - radius) / 0.10))
            return fade * exp(-((radius - 0.81) / spread) ** 2)

        layer('#351d12', lambda x, y: 0.86 * outline(x, y, 0.15))
        layer('#ffbc53', lambda x, y: 0.55 * glow(x, y, 1, 1))
        layer('#f79a37', lambda x, y: 0.72 * outline(x, y, 0.095))
        layer('#fff1af', lambda x, y: 0.97 * outline(x, y, 0.048))
    else:
        layer('#efb047', lambda x, y: 0.54 * glow(x, y, 0.86, 0.86))
        layer('#f6c863', lambda x, y: 8 * star(x, y, 0.82, 0.82))
        layer('#fff7d0', lambda x, y: 8 * star(x, y, 0.66, 0.66))
    return result


def lightning_charge(frame):
    size = (CHARGE_SIZE, CHARGE_SIZE)
    center = (CHARGE_SIZE - 1) / 2
    rng = Random(396 + frame)
    angle = radians((21, -23, 62, 138, 36, -57)[frame])
    c, s = cos(angle), sin(angle)

    def point(x, y):
        return center * (1 + c * x - s * y), center * (1 + s * x + c * y)

    main = [(x, rng.uniform(-0.22, 0.22))
            for x in (-0.88, -0.63, -0.46, -0.22, -0.08, 0.12, 0.30, 0.55, 0.85)]
    branches = [
        [main[2], (-0.40, -0.31), (-0.22, -0.40), (-0.31, -0.59), (-0.13, -0.76)],
        [main[6], (0.40, 0.28), (0.24, 0.41), (0.42, 0.52), (0.34, 0.73)],
        [main[4], (-0.12, 0.26), (-0.32, 0.36), (-0.40, 0.54)],
    ]

    def arcs(width, branch_width, branch_alpha=255):
        mask = Image.new('L', size)
        draw = ImageDraw.Draw(mask)
        for branch in branches:
            draw.line([point(*p) for p in branch], fill=branch_alpha, width=branch_width, joint='curve')
        draw.line([point(*p) for p in main], fill=255, width=width, joint='curve')
        return mask

    result = Image.new('RGBA', size)
    field = Image.new('L', size)
    field.putdata([
        round(130 * max(0, 1 - ((x - center) ** 2 + (y - center) ** 2) / center ** 2) ** 1.2)
        for y in range(CHARGE_SIZE) for x in range(CHARGE_SIZE)
    ])
    result.alpha_composite(alpha_layer(field, '#382ca8'))
    result.alpha_composite(alpha_layer(arcs(13, 8).filter(ImageFilter.GaussianBlur(6)), '#4c6eff', 229))
    result.alpha_composite(alpha_layer(arcs(8, 5).filter(ImageFilter.GaussianBlur(2)), '#629dff', 226))
    result.alpha_composite(alpha_layer(arcs(5, 3, 205), '#73bcff'))
    result.alpha_composite(alpha_layer(arcs(3, 2, 172), '#e5f9ff'))

    sparks = Image.new('L', size)
    draw = ImageDraw.Draw(sparks)
    for x, y in (point(0.63, -0.38), point(-0.56, 0.41), point(0.10, -0.66)):
        radius = rng.uniform(0.9, 1.7)
        draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill=208)
    result.alpha_composite(alpha_layer(sparks, '#bce5ff'))
    return result


def streak_band():
    tile = Image.new('RGBA', (640, 144))
    draw = ImageDraw.Draw(tile)
    for x in range(640):
        taper = max(0, 1 - abs(x - 319.5) / 313) ** 0.65
        spread = 45 + taper * 19
        top, bottom = 72 - spread, 72 + spread
        for y in range(144):
            shade = max(0, 1 - abs(y - 72) / spread)
            tile.putpixel((x, y), (19, 32 + int(15 * shade), 22 + int(9 * shade), round(245 * taper * shade ** 0.13)))
        rim_alpha = int(225 * taper ** 0.38)
        draw.line((x, top, x, top + 2), fill=(227, 183, 96, rim_alpha))
        draw.line((x, bottom - 2, x, bottom), fill=(162, 108, 49, rim_alpha))
    return tile


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('latin_font', help='Bold font for the numerals and English headings')
    parser.add_argument('chinese_font', help='Simplified Chinese font with a medium or bold weight')
    parser.add_argument('--output', type=Path, default=Path('assets/resources/gameplay-ui/feedback.png'))
    args = parser.parse_args()

    gold = ('#8d501c', (255, 250, 218), (255, 232, 155), (242, 187, 80), (216, 140, 42), (255, 215, 124))
    jade = ('#38634d', (248, 255, 226), (220, 252, 197), (163, 225, 162), (106, 176, 125), (213, 247, 189))
    atlas = Image.new('RGBA', ATLAS_SIZE)
    digits = ImageFont.truetype(args.latin_font, 82)
    for index, glyph in enumerate('0123456789+×'):
        atlas.alpha_composite(text_tile((80, 112), glyph, digits, gold, 1), (index * 80, 0))
    chinese = ImageFont.truetype(args.chinese_font, 72)
    english = ImageFont.truetype(args.latin_font, 57)
    for left, width, text, font, palette, tracking in [
        (0, 192, '连消', chinese, gold, 7),
        (192, 296, 'COMBO', english, gold, 1),
        (488, 192, '连击', chinese, jade, 7),
        (680, 296, 'CHAIN', english, jade, 2),
    ]:
        atlas.alpha_composite(text_tile((width, 96), text, font, palette, 1, tracking), (left, 120))
    for index, kind in enumerate(('guide', 'trail', 'spark', 'prop')):
        atlas.alpha_composite(light_tile(kind), (index * LIGHT_SIZE, 224))
    for index in range(6):
        atlas.alpha_composite(lightning_charge(index), (792 + index % 2 * 112, 224 + index // 2 * 112))
    atlas.alpha_composite(streak_band(), (0, 424))
    atlas.save(args.output, optimize=True)


if __name__ == '__main__':
    main()
