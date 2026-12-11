"""Exercise the packaged add-on in a fresh Firefox session with local fixtures."""
import argparse
import base64
import functools
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from time import monotonic, sleep
import urllib.request
import urllib.error

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--firefox', type=Path, help='Firefox binary (defaults to geckodriver discovery)')
parser.add_argument('--driver-port', type=int, default=4444, help='Local geckodriver port')
parser.add_argument('--output', type=Path, default=root / 'artifacts' / 'native')
options = parser.parse_args()
driver = f'http://127.0.0.1:{options.driver_port}'
manifest = json.loads((root / 'extension' / 'manifest.json').read_text(encoding='utf-8'))
addon = root / 'dist' / f"vibe-inspector-{manifest['version']}.zip"
if not addon.is_file():
    parser.error('Build the add-on first with python3 scripts/package.py')
server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(SimpleHTTPRequestHandler, directory=root / 'tests/fixtures'))
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'

def wd(path, data=None, method=None):
    req = urllib.request.Request(driver + path, data=None if data is None else json.dumps(data).encode(),
                                 headers={'Content-Type': 'application/json'}, method=method)
    try:
        with urllib.request.urlopen(req, timeout=25) as response:
            return json.load(response)['value']
    except urllib.error.HTTPError as error:
        raise RuntimeError(error.read().decode()) from error

firefox_options = {'args': ['-headless']}
if options.firefox:
    firefox_options['binary'] = str(options.firefox)
session = wd('/session', {'capabilities': {'alwaysMatch': {
    'browserName': 'firefox', 'moz:firefoxOptions': firefox_options,
}}})
path = '/session/' + session['sessionId']

def js(code, *args):
    return wd(path + '/execute/sync', {'script': code, 'args': args})

def popup(code):
    result = wd(path + '/execute/async', {'script': """
        const done = arguments[arguments.length - 1];
        const popupBrowser = Array.from(document.querySelectorAll('browser'))
          .find(browser => browser.currentURI?.spec?.endsWith('/popup.html'));
        if (!popupBrowser?.browsingContext?.currentWindowGlobal) { done(null); return; }
        const actor = popupBrowser.browsingContext.currentWindowGlobal.getActor('MarionetteCommands');
        actor.executeScript(arguments[0], [], {sandboxName: null, newSandbox: true, timeout: 5000})
          .then(done, error => done({ webdriverError: String(error) }));
    """, 'args': [code]})
    if isinstance(result, dict) and 'webdriverError' in result:
        raise RuntimeError(result['webdriverError'])
    return result

def click(selector):
    result = wd(path + '/execute/async', {'script': """
        const done = arguments[arguments.length - 1];
        const popupBrowser = Array.from(document.querySelectorAll('browser'))
          .find(browser => browser.currentURI?.spec?.endsWith('/popup.html'));
        const actor = popupBrowser.browsingContext.currentWindowGlobal.getActor('MarionetteCommands');
        actor.findElement('css selector', arguments[0], {timeout: 1000}).then(element =>
          actor.clickElement(element, {toJSON: () => ({'moz:webdriverClick': true})})
        ).then(() => done(true), error => done(String(error)));
    """, 'args': [selector]})
    assert result is True, result

def capture(name):
    data = wd(path + '/execute/async', {'script': """
        const done = arguments[arguments.length - 1];
        const browser = Array.from(document.querySelectorAll('browser'))
          .find(browser => browser.currentURI?.spec?.endsWith('/popup.html'));
        const {width, height} = browser.getBoundingClientRect();
        const rect = new DOMRect(0, 0, width, height);
        browser.browsingContext.currentWindowGlobal.drawSnapshot(rect, 2, '#f8f7ed').then(bitmap => {
          const canvas = document.createElementNS('http://www.w3.org/1999/xhtml', 'canvas');
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          canvas.getContext('2d').drawImage(bitmap, 0, 0);
          done(canvas.toDataURL().split(',')[1]);
        }, error => done(String(error)));
    """, 'args': []})
    options.output.mkdir(parents=True, exist_ok=True)
    (options.output / (name + '.png')).write_bytes(base64.b64decode(data, validate=True))

def eventually(operation, expected):
    until = monotonic() + 4
    while monotonic() < until:
        if (value := operation()) == expected:
            return value
        sleep(.08)
    raise AssertionError(f'Expected {expected!r}; got {value!r}')

try:
    installed = wd(path + '/moz/addon/install', {'path': str(addon), 'temporary': True})
    assert installed == 'vibe-inspector@vibe-inspector.local', installed
    pages = [(base + '/vibes.html', '100'), (base + '/quiet.html', '0'), ('about:preferences', None)]
    for url, expected in pages:
        wd(path + '/moz/context', {'context':'content'})
        wd(path + '/url', {'url': url})
        wd(path + '/moz/context', {'context':'chrome'})
        print(js("""
            const id = 'vibe-inspector_vibe-inspector_local-browser-action';
            CustomizableUI.addWidgetToArea(id, CustomizableUI.AREA_NAVBAR);
            const button = CustomizableUI.getWidget(id).forWindow(window).node;
            button.querySelector(".unified-extensions-item-action-button").dispatchEvent(new window.CustomEvent("command", { bubbles: true, cancelable: true }));
            return [button.id, gBrowser.selectedBrowser.currentURI.spec];
        """), flush=True)
        eventually(lambda: popup('return document.body?.dataset.state'), 'ready' if expected is not None else 'blocked')
        if expected == '100':
            capture('ready')
        if expected is not None:
            click("#inspect")
            eventually(lambda: popup("return document.querySelector('#report').hidden ? document.body.dataset.state : document.querySelector('#points').textContent;"), expected)
        if expected == '100':
            capture('result')
            click('#copy')
            eventually(lambda: popup("return document.querySelector('#copy').textContent"), 'Copied')
            print('actual toolbar clipboard: copied', flush=True)
        print('actual toolbar popup:', url, expected if expected is not None else 'blocked', flush=True)
        js("document.getElementById('customizationui-widget-panel')?.hidePopup(); return true;")
finally:
    try:
        wd(path, method='DELETE')
    finally:
        server.shutdown()
        server.server_close()
