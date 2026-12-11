"""Build an unsigned Firefox add-on archive from the runtime files only."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
source = root / 'extension'
manifest = json.loads((source / 'manifest.json').read_text(encoding='utf-8'))
destination = root / 'dist' / f"trial-of-seven-vibes-{manifest['version']}.zip"
destination.parent.mkdir(exist_ok=True)
with ZipFile(destination, 'w', compression=ZIP_DEFLATED) as archive:
    for file in sorted(source.rglob('*')):
        if file.is_file() and not any(part.startswith('.') for part in file.relative_to(source).parts):
            archive.write(file, file.relative_to(source).as_posix())
with ZipFile(destination) as archive:
    assert archive.testzip() is None
    assert 'manifest.json' in archive.namelist()
print(destination)
