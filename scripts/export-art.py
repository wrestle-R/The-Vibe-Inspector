"""Export individual popup poses from the original Duncan illustration sheets."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'artwork'
OUT = ROOT / 'extension' / 'assets'

POSES = {
    'ready': ('duncan-refined-reference.png', (490, 0, 1170, 650)),
    'scan': ('duncan-25/01-inspection.png', (402, 140, 819, 650)),
    'quiet': ('duncan-25/02-reactions.png', (423, 0, 730, 650)),
    'alert': ('duncan-25/01-inspection.png', (90, 650, 665, 1300)),
    'joust': ('duncan-25/04-joust.png', (742, 469, 1253, 1005)),
    'rest': ('duncan-25/02-reactions.png', (575, 740, 1080, 1300)),
}


def extract(sheet, box):
    rgb = Image.open(ART / sheet).convert('RGB').crop(box)
    # Only remove the nearly white area connected to the outside of the crop.
    background = rgb.convert('L').point(lambda value: 255 if value >= 233 else 0)
    background = padded(background)
    ImageDraw.floodfill(background, (0, 0), 128)
    alpha = background.crop((1, 1, rgb.width + 1, rgb.height + 1)).point(
        lambda value: 0 if value == 128 else 255
    )
    rgb.putalpha(alpha)
    return rgb.crop(alpha.getbbox())


def padded(mask):
    expanded = Image.new('L', (mask.width + 2, mask.height + 2), 255)
    expanded.paste(mask, (1, 1))
    return expanded


def main():
    for name, (sheet, box) in POSES.items():
        pose = extract(sheet, box)
        pose.thumbnail((490, 490), Image.Resampling.LANCZOS)
        output = ART / ('cutouts' if name in ('ready', 'joust') else 'references')
        output.mkdir(exist_ok=True)
        output.mkdir(parents=True, exist_ok=True)
        pose.save(output / f'duncan-{name}.webp', quality=91, method=6)

    helmet = extract('duncan-25/02-reactions.png', (891, 26, 999, 153))
    for size in (16, 32, 48, 96):
        canvas = Image.new('RGBA', (size, size))
        shield = ImageDraw.Draw(canvas)
        shield.rounded_rectangle((0, 0, size - 1, size - 1), radius=round(size * .22), fill='#20392d')
        helmet_icon = helmet.copy()
        helmet_icon.thumbnail((round(size * .76), round(size * .76)), Image.Resampling.LANCZOS)
        canvas.alpha_composite(helmet_icon, ((size - helmet_icon.width) // 2, (size - helmet_icon.height) // 2))
        canvas.save(OUT / f'icon-{size}.png')


if __name__ == '__main__':
    main()
