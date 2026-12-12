"""Stage the sample popup and unsigned add-on download for Next.js."""
from pathlib import Path
from shutil import copy2, copytree, ignore_patterns, rmtree
from subprocess import check_output
from sys import executable
from tempfile import TemporaryDirectory

website = Path(__file__).resolve().parents[1]
repo = website.parent
public = website / 'public'
extension = repo / 'extension'


def package(*options):
    return Path(check_output([executable, repo / 'scripts' / 'package.py', *options], text=True).strip())


archive = package()
chrome_archive = package('--chrome')

with TemporaryDirectory(dir=website) as temporary:
    popup = Path(temporary) / 'popup'
    popup.mkdir()
    for name in ('popup-view.js', 'popup.css', 'inspection.js', 'verdict.js', 'roasts.js',
                 'collect.js', 'rig.js', 'rig.css', 'companion.css', 'rig-jump.css',
                 'rig-art.js', 'costume-art.js', 'companion.js'):
        copy2(extension / name, popup / name)
    copytree(extension / 'assets', popup / 'assets', ignore=ignore_patterns('duncan-egg.webp'))
    copy2(website / 'scripts' / 'sample.js', popup / 'sample.js')

    markup = (extension / 'popup.html').read_text(encoding='utf-8')
    entry = 'src="popup.js"'
    if markup.count(entry) != 1:
        raise ValueError('Expected one Firefox popup entry point to replace for the website demo')
    (popup / 'index.html').write_text(markup.replace(entry, 'src="sample.js"'), encoding='utf-8')
    if (public / 'popup').exists():
        rmtree(public / 'popup')
    popup.rename(public / 'popup')

copy2(archive, public / 'trial-of-seven-vibes.zip')
copy2(chrome_archive, public / 'trial-of-seven-vibes-chrome.zip')
