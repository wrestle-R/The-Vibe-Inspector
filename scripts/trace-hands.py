"""Trace Duncan's existing visible hands into CSS paint paths.

Requires Pillow and vtracer 1.0. Originals are read-only. Both contours and
finger separators come from the hanging and open hands on 02-reactions.
Their silhouettes become leather gloves without changing the hand poses.
"""
import json
from math import cos, radians, sin
from pathlib import Path
import re
from xml.etree import ElementTree

from PIL import Image, ImageChops, ImageDraw, ImageFilter
import vtracer

ROOT = Path(__file__).resolve().parents[1]
INK = '#28201d'
GLOVE = '#9b7655'   # Brown leather, matching Duncan's boots and straps.
SHADOW = '#654b37'
RESOLUTION = 4
SIZE = (112 * RESOLUTION, 112 * RESOLUTION)
ORIGIN = (56, 28)


def trace(source, box, seed, root, scale, mirror, angle, axis, target):
    image = Image.open(ROOT / source).convert('RGB').crop(box)
    width, height = image.size
    skin = {i for i, (r, g, b) in enumerate(image.get_flattened_data())
            if r - g > 15 and g - b > 12 and r > 205 and g > 145}
    # Nearby olive fabric can share the threshold. Keep only the hand.
    first = (seed[1] - box[1]) * width + seed[0] - box[0]
    assert first in skin
    component = [first]
    skin.remove(first)
    for i in component:
        x, y = i % width, i // width
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            n = ny * width + nx
            if 0 <= nx < width and 0 <= ny < height and n in skin:
                skin.remove(n)
                component.append(n)
    component = set(component)
    original = Image.new('L', image.size)
    original.putdata([255 if i in component else 0 for i in range(width * height)])

    # Normalize into rig units before tracing. This keeps ink weight the same
    # on both hands even though the source drawings have different scales.
    c, s = cos(radians(angle)), sin(radians(angle))
    ox, oy = ORIGIN
    affine = (mirror * c / (RESOLUTION * scale), mirror * s / (RESOLUTION * scale),
              root[0] - box[0] - mirror * (c * ox + s * oy) / scale,
              -s / (RESOLUTION * scale), c / (RESOLUTION * scale),
              root[1] - box[1] + (s * ox - c * oy) / scale)
    mask = original.transform(SIZE, Image.Transform.AFFINE, affine, Image.Resampling.BICUBIC)
    mask = mask.point(lambda p: 255 if p >= 128 else 0).filter(ImageFilter.MedianFilter(3))

    dx, dy = cos(radians(axis)), sin(radians(axis))
    pixels = mask.load()
    for y in range(SIZE[1]):
        for x in range(SIZE[0]):
            px, py = x / RESOLUTION - ox, y / RESOLUTION - oy
            along, across = px * dx + py * dy, px * dy - py * dx
            # Fit the glove wrist inside the unchanged cuff. Preserve the palm
            # and every finger beyond the first six units of the wrist.
            if along < -3 or (along < 6 and abs(across) > 2.8 + max(0, along) * .25):
                pixels[x, y] = 0

    def point(across, along):
        return ((ox + dx * along + dy * across) * RESOLUTION,
                (oy + dy * along - dx * across) * RESOLUTION)

    ImageDraw.Draw(mask).polygon([point(a, l) for a, l in
                                 [(-2.8, -3), (2.8, -3), (2.8, 7), (-2.8, 7)]], fill=255)
    # Both sides and the hidden base of the wrist receive the same 2-unit ink.
    silhouette = mask.filter(ImageFilter.MaxFilter(17))
    drawing = Image.new('RGBA', SIZE, INK)
    drawing.paste(GLOVE, (0, 0, *SIZE), mask)
    shifted = Image.new('L', SIZE)
    shifted.paste(mask, (-5, -3))
    shadow = ImageChops.subtract(mask, shifted)
    wrist_shadow = Image.new('L', SIZE)
    ImageDraw.Draw(wrist_shadow).polygon([point(a, l) for a, l in
                                          [(-5, -3), (5, -3), (5, 1.5), (-5, 1.5)]], fill=255)
    shadow = ImageChops.lighter(shadow, ImageChops.multiply(mask, wrist_shadow))
    drawing.paste(SHADOW, (0, 0, *SIZE), shadow)
    drawing.putalpha(silhouette)
    config = vtracer.Config(filter_speckle=8, color_precision=8,
                            layer_difference=1, length_threshold=3,
                            corner_threshold=80, path_precision=2)
    svg = ElementTree.fromstring(vtracer.convert_pixels(drawing.tobytes(), *SIZE, config))
    paths = []
    for element in svg:
        if not element.tag.endswith('}path'):
            continue
        offset = [float(n) for n in re.findall(r'-?[\d.]+', element.attrib.get('transform', ''))] or [0, 0]
        commands = []
        for command, coordinates in re.findall(r'([a-zA-Z])([^a-zA-Z]*)', element.attrib['d']):
            numbers = [float(n) for n in re.findall(r'-?(?:\d*\.)?\d+', coordinates)]
            assert command.upper() in ('M', 'L', 'C', 'Q', 'Z'), command
            output = []
            for x, y in zip(numbers[::2], numbers[1::2]):
                if command.isupper():
                    x += offset[0] + (target[0] - ox) * RESOLUTION
                    y += offset[1] + (target[1] - oy) * RESOLUTION
                output.extend((x / RESOLUTION, y / RESOLUTION))
            commands.append(command + ' '.join(f'{n:.2f}'.rstrip('0').rstrip('.') for n in output))
        paths.append([element.attrib['fill'], ''.join(commands)])
    return paths


hands = {
    'near': trace('artwork/duncan-25/02-reactions.png', (268, 355, 324, 434),
                  (294, 380), (294, 365), .42, -1, -20, 70, (31, 159)),
    'far': trace('artwork/duncan-25/02-reactions.png', (1050, 160, 1160, 244),
                 (1100, 205), (1073, 214), .34, 1, 65, 65, (123, 161)),
}
(ROOT / 'extension' / 'hand-art.js').write_text(
    '// Glove contours traced from Duncan’s reference sheets by scripts/trace-hands.py.\n' +
    'export const handArt = ' + json.dumps(hands, separators=(',', ':')) + ';\n', encoding='utf-8')
