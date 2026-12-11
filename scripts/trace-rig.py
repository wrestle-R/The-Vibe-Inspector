"""Regenerate the CSS paint paths from the two original character poses.

Requires Pillow and vtracer 1.0. The tracer is used at build time only. The browser
paints each color with a CSS clip-path and moves the groups at their joints.
"""
import json
from pathlib import Path
import re
from xml.etree import ElementTree

from PIL import Image, ImageChops, ImageDraw, ImageFilter
import vtracer

ROOT = Path(__file__).resolve().parents[1]
HEIGHT = 380
TRACE_SCALE = 2


def scaled_path(path, transform):
    offset = [float(n) for n in re.findall(r'-?(?:\d*\.)?\d+', transform or '')] or (0, 0)
    parts = []
    for command, coordinates in re.findall(r'([a-zA-Z])([^a-zA-Z]*)', path):
        numbers = [float(n) for n in re.findall(r'-?(?:\d*\.)?\d+', coordinates)]
        for i, number in enumerate(numbers):
            axis = 1 if command.upper() == 'V' else 0 if command.upper() == 'H' else i % 2
            if command.isupper():
                number += offset[axis]
            numbers[i] = number / TRACE_SCALE
        parts.append(command + ' '.join(f'{n:.2f}'.rstrip('0').rstrip('.') for n in numbers))
    return ''.join(parts)


def discard_small_islands(mask, area):
    pixels = mask.load()
    occupied = {(x, y) for y in range(mask.height) for x in range(mask.width) if pixels[x, y]}
    while occupied:
        component = [occupied.pop()]
        for x, y in component:
            for neighbor in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                if neighbor in occupied:
                    occupied.remove(neighbor)
                    component.append(neighbor)
        if len(component) < area:
            for x, y in component:
                pixels[x, y] = 0
    return mask


def trace(source, width, pieces, simplify_coat=False):
    size = (width * TRACE_SCALE, HEIGHT * TRACE_SCALE)
    image = Image.open(ROOT / source).convert('RGBA').resize(size, Image.Resampling.LANCZOS)
    silhouette = image.getchannel('A').point(lambda a: 255 if a >= 128 else 0)
    outside_ink = ImageChops.subtract(silhouette, silhouette.filter(ImageFilter.MinFilter(3)))
    image.paste((37, 30, 26, 255), mask=outside_ink)
    config = vtracer.Config(filter_speckle=5, color_precision=6, layer_difference=20,
                            length_threshold=3.8, corner_threshold=75, path_precision=2)
    eye_detail = vtracer.Config(filter_speckle=2, color_precision=8, layer_difference=9,
                                length_threshold=2.2, corner_threshold=72, path_precision=2)
    coat_detail = vtracer.Config(filter_speckle=8, color_precision=6, layer_difference=25,
                                 length_threshold=3.8, corner_threshold=75, path_precision=2)
    result = {}
    remaining = silhouette.copy()
    for name, points in pieces:
        region = Image.new('L', size)
        if points:
            ImageDraw.Draw(region).polygon([(x * TRACE_SCALE, y * TRACE_SCALE) for x, y in points], fill=255)
            region = ImageChops.multiply(region, remaining)
            remaining = ImageChops.subtract(remaining, region)
        else:
            region = remaining
        # Consecutive parts share a little of the same ink. This avoids a bright hairline
        # where two antialiased clips meet and keeps the contact edges covered when flexed.
        overlap = 11 if name.endswith(('-hoof', '-boot')) else 5
        region = ImageChops.multiply(region.filter(ImageFilter.MaxFilter(overlap)), silhouette)
        if name in ('left-thigh', 'left-knee', 'torso'):
            region = discard_small_islands(region, 18)
        part = image.copy()
        part.putalpha(region)
        profile = config
        if name == 'head' or name.endswith('-eyes'):
            profile = eye_detail
        elif simplify_coat and name not in ('visor', 'rider', 'lance-pauldron'):
            # Collapse small shading clusters on the horse while keeping the face, visor
            # and shield detail. The gallop has fewer paint layers to move each frame.
            profile = coat_detail
        svg = ElementTree.fromstring(vtracer.convert_pixels(part.tobytes(), *size, profile))
        result[name] = [
            [element.attrib['fill'], scaled_path(element.attrib['d'], element.attrib.get('transform'))]
            for element in svg if element.tag.endswith('}path')
        ]
        if not result[name]:
            raise ValueError(f'Empty art layer {name}')
    return result


knight = trace('artwork/references/duncan-quiet.webp', 137, [
    ('jaw', [(45, 53), (56, 53), (59, 49), (87, 49), (87, 73), (53, 73), (51, 64)]),
    ('head', [(0, 0), (137, 0), (137, 73), (75, 76), (72, 82), (49, 82), (45, 74), (0, 73)]),
    ('left-boot', [(0, 317), (68, 317), (68, 380), (0, 380)]),
    ('right-boot', [(68, 316), (137, 316), (137, 380), (68, 380)]),
    ('left-knee', [(41, 256), (49, 253), (57, 254), (63, 260), (63, 271),
                   (59, 278), (51, 282), (42, 279), (37, 272), (37, 263)]),
    ('right-knee', [(80, 253), (90, 251), (97, 253), (101, 260), (101, 267),
                    (97, 274), (89, 277), (81, 277), (75, 271), (74, 263)]),
    ('left-shin', [(0, 271), (68, 271), (68, 318), (0, 318)]),
    ('right-shin', [(68, 269), (137, 269), (137, 317), (68, 317)]),
    ('left-thigh', [(37, 231), (53, 229), (62, 234), (63, 263), (35, 266)]),
    ('right-thigh', [(77, 239), (91, 237), (99, 232), (103, 263), (98, 271), (73, 271)]),
    ('torso', None),
])

mounted = trace('artwork/cutouts/duncan-joust.webp', 275, [
    ('visor-eyes', [(148, 81), (160, 79), (176, 81), (190, 88), (188, 98), (174, 94), (148, 92)]),
    ('visor', [(144, 64), (201, 64), (200, 117), (185, 122), (154, 120), (144, 116)]),
    ('lance-pauldron', [(124, 114), (138, 113), (149, 121), (145, 134),
                        (133, 139), (122, 133), (117, 126)]),
    ('lance-arm', [(0, 0), (134, 0), (134, 112), (147, 125), (138, 138), (115, 120), (0, 123)]),
    ('rider', [(134, 0), (275, 0), (275, 183), (231, 190), (214, 215),
               (199, 230), (180, 245), (170, 245), (160, 231), (150, 206),
               (145, 190), (119, 187), (123, 174), (137, 168), (141, 141),
               (132, 135), (112, 122), (134, 120)]),
    ('tail', [(224, 203), (275, 199), (275, 344), (242, 344), (242, 294), (238, 266), (234, 232)]),
    ('fore-near-hoof', [(0, 357), (86, 357), (94, 380), (0, 380)]),
    ('fore-far-hoof', [(86, 358), (126, 358), (126, 380), (94, 380)]),
    ('rear-far-hoof', [(126, 357), (204, 357), (200, 380), (126, 380)]),
    ('rear-near-hoof', [(204, 358), (246, 358), (246, 380), (200, 380)]),
    ('fore-near-shin', [(0, 319), (87, 319), (94, 380), (0, 380)]),
    ('fore-far-shin', [(87, 319), (126, 319), (126, 380), (94, 380)]),
    ('rear-far-shin', [(126, 321), (203, 321), (200, 380), (126, 380)]),
    ('rear-near-shin', [(203, 321), (245, 321), (245, 380), (200, 380)]),
    ('fore-near-thigh', [(58, 249), (79, 251), (87, 263), (86, 290), (85, 302),
                         (87, 317), (68, 320), (69, 302), (65, 284), (60, 271)]),
    ('fore-far-thigh', [(85, 254), (113, 254), (116, 283), (115, 298), (118, 306),
                        (114, 322), (93, 320), (91, 301), (88, 282), (82, 269)]),
    ('rear-far-thigh', [(174, 293), (191, 279), (201, 310), (204, 328), (173, 328)]),
    ('rear-near-thigh', [(194, 280), (233, 274), (244, 322), (201, 324), (203, 306)]),
    ('nitpick-eyes', [(8, 154), (49, 154), (53, 164), (47, 178), (11, 176), (7, 168)]),
    ('muzzle', [(0, 124), (60, 124), (92, 135), (111, 167), (124, 188),
                (123, 210), (111, 225), (107, 242), (75, 255), (52, 250), (0, 250)]),
    ('saddle', None),
], simplify_coat=True)

shield = trace('artwork/cutouts/duncan-joust.webp', 275, [
    ('shield-art', [(150, 130), (195, 127), (217, 133), (240, 150), (238, 197),
                    (214, 223), (180, 248), (166, 245), (147, 212), (148, 156)]),
])
data = json.dumps({'knight': knight, 'mounted': mounted, 'shield': shield}, separators=(',', ':'))
(ROOT / 'extension/rig-art.js').write_text(
    '// Generated from the original artwork by scripts/trace-rig.py.\n'
    + 'export const rigArt = ' + data + ';\n', encoding='utf-8',
)
