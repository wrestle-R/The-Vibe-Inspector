"""Build the unsigned Firefox ZIP or the unpacked Chrome distribution."""
import argparse
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--chrome', action='store_true', help='Package the Chrome version')
options = parser.parse_args()
root = Path(__file__).resolve().parents[1]
source = root / 'extension'
manifest = json.loads((source / 'manifest.json').read_text(encoding='utf-8'))
# Keep source art for the rig fixtures without shipping unused poses to every user.
fixture_only = {'assets/duncan-egg.webp', 'rig-gaits.css', 'rig-guard.css', 'guard-art.js', 'hand-art.js'}
suffix = '-chrome' if options.chrome else ''
destination = root / 'dist' / f"trial-of-seven-vibes-{manifest['version']}{suffix}.zip"
destination.parent.mkdir(exist_ok=True)
with ZipFile(destination, 'w', compression=ZIP_DEFLATED) as archive:
    for file in sorted(source.rglob('*')):
        relative = file.relative_to(source)
        if relative.as_posix() in fixture_only or not file.is_file() or any(part.startswith('.') for part in relative.parts):
            continue
        if options.chrome and relative.as_posix() == 'manifest.json':
            manifest.pop('browser_specific_settings')
            archive.writestr('manifest.json', json.dumps(manifest, indent=2) + '\n')
        else:
            archive.write(file, relative.as_posix())
with ZipFile(destination) as archive:
    assert archive.testzip() is None
    assert 'manifest.json' in archive.namelist()
print(destination)
