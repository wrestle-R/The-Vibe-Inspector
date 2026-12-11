"""Build the self-contained static website and its Firefox download."""
from pathlib import Path
from shutil import copy2, copytree, rmtree
from subprocess import check_output
from sys import executable
from tempfile import TemporaryDirectory

root = Path(__file__).resolve().parents[1]
destination = root / 'dist' / 'site'

package = Path(check_output([executable, root / 'scripts' / 'package.py'], text=True).strip())
with TemporaryDirectory(dir=destination.parent) as temporary:
    stage = Path(temporary) / 'site'
    popup = stage / 'popup'
    popup.mkdir(parents=True)
    copy2(package, stage / 'trial-of-seven-vibes.zip')

    for name in ('index.html', 'site.css', 'site.js'):
        copy2(root / 'site' / name, stage / name)

    copytree(root / 'site' / 'assets', stage / 'assets')

    extension = root / 'extension'
    for name in ('popup-view.js', 'popup.css', 'inspection.js', 'verdict.js', 'roasts.js', 'collect.js',
                 'rig.js', 'rig.css', 'rig-gaits.css', 'rig-jump.css', 'rig-guard.css',
                 'rig-art.js', 'hand-art.js', 'guard-art.js', 'companion.js'):
        copy2(extension / name, popup / name)
    copytree(extension / 'assets', popup / 'assets')
    copy2(root / 'site' / 'sample.js', popup / 'sample.js')

    markup = (extension / 'popup.html').read_text(encoding='utf-8')
    entry = 'src="popup.js"'
    if markup.count(entry) != 1:
        raise ValueError('Expected one Firefox popup entry point to replace for the website demo')
    (popup / 'popup.html').write_text(markup.replace(entry, 'src="sample.js"'), encoding='utf-8')
    if destination.exists():
        rmtree(destination)
    stage.rename(destination)

print(destination / 'index.html')
