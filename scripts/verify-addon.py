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
parser.add_argument('--upgrade-from', type=Path, help='Previously packaged add-on to upgrade in place')
parser.add_argument('--check-site', action='store_true', help='Inspect the built website in dist/site')
parser.add_argument('--legacy-corpus', type=Path, help='Inspect the public pages in this JSON file')
parser.add_argument('--archive', type=Path, help='ZIP to install instead of the current build')
parser.add_argument('--quiet-verdict', help='Require this verdict on every successfully tested legacy page')
parser.add_argument('--output', type=Path, default=root / 'artifacts' / 'native')
options = parser.parse_args()
driver = f'http://127.0.0.1:{options.driver_port}'
manifest = json.loads((root / 'extension' / 'manifest.json').read_text(encoding='utf-8'))
addon = (options.archive or root / 'dist' / f"trial-of-seven-vibes-{manifest['version']}.zip").resolve()
if not addon.is_file():
    parser.error('Build the add-on first with python3 scripts/package.py')
if options.check_site and not (root / 'dist' / 'site' / 'index.html').is_file():
    parser.error('Build the website first with python3 scripts/build-site.py')
server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(SimpleHTTPRequestHandler, directory=root))
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
fixtures = base + '/tests/fixtures'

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
capabilities = {'browserName': 'firefox', 'moz:firefoxOptions': firefox_options}
if options.legacy_corpus:
    capabilities['pageLoadStrategy'] = 'eager'
session = wd('/session', {'capabilities': {'alwaysMatch': capabilities}})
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

def install(archive):
    installed = wd(path + '/moz/addon/install', {'path': str(archive), 'temporary': True})
    assert installed == 'vibe-inspector@vibe-inspector.local', installed


def open_toolbar_popup(url):
    wd(path + '/moz/context', {'context': 'content'})
    wd(path + '/url', {'url': url})
    wd(path + '/moz/context', {'context': 'chrome'})
    return js("""
        const id = 'vibe-inspector_vibe-inspector_local-browser-action';
        CustomizableUI.addWidgetToArea(id, CustomizableUI.AREA_NAVBAR);
        const button = CustomizableUI.getWidget(id).forWindow(window).node;
        const action = button.querySelector('.unified-extensions-item-action-button');
        action.dispatchEvent(new window.CustomEvent('command', { bubbles: true, cancelable: true }));
        return [button, action].flatMap(node => ['label', 'tooltiptext', 'aria-label'].map(attribute => node.getAttribute(attribute)));
    """)


def close_toolbar_popup():
    js("document.getElementById('customizationui-widget-panel')?.hidePopup(); return true;")


def run_legacy_corpus():
    wd(path + '/window/rect', {'width': 1366, 'height': 900})
    wd(path + '/timeouts', {'pageLoad': 11000, 'script': 5000})
    results = []
    for page in json.loads(options.legacy_corpus.read_text(encoding='utf-8')):
        row = {**page}
        results.append(row)
        try:
            url = page['url']
            open_toolbar_popup(base + url if url.startswith('/') else url)
            eventually(lambda: popup('return document.body?.dataset.state'), 'ready')
            click('#inspect')
            eventually(lambda: popup("""
                const state = document.body.dataset.state;
                return state === 'result' || state === 'error';
            """), True)
            report = popup("""
                return {
                    state: document.body.dataset.state,
                    score: Number(document.querySelector('#points').textContent),
                    verdict: document.querySelector('#verdict').textContent,
                    message: document.querySelector('#message').textContent,
                    clues: Array.from(document.querySelectorAll('#evidence li strong'), node => node.textContent)
                };
            """)
            if report['state'] == 'error':
                row['error'] = report['message']
            else:
                row.update({key: report[key] for key in ('score', 'verdict', 'clues')})
        except (AssertionError, RuntimeError) as error:
            row['error'] = str(error)[:260]
        finally:
            wd(path + '/moz/context', {'context': 'chrome'})
            close_toolbar_popup()
            wd(path + '/moz/context', {'context': 'content'})
            row['finalUrl'] = wd(path + '/url')
            row['title'] = wd(path + '/title')
        print(f"{page['name']}: {row.get('score', 'unavailable')} {row.get('verdict', row.get('error', ''))}", flush=True)

    tested = [row for row in results if 'score' in row]
    options.output.mkdir(parents=True, exist_ok=True)
    destination = options.output / 'legacy-results.json'
    destination.write_text(json.dumps({
        'build': addon.name, 'firefox': session['capabilities']['browserVersion'], 'results': results,
    }, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print(f'Tested {len(tested)}/{len(results)} pages. Results: {destination}', flush=True)
    if options.quiet_verdict:
        assert tested and all(row['verdict'] == options.quiet_verdict and row['score'] < 25 for row in tested)


try:
    if options.legacy_corpus:
        install(addon)
        run_legacy_corpus()
        raise SystemExit(0)

    if options.upgrade_from:
        install(options.upgrade_from.resolve())
        open_toolbar_popup(fixtures + '/vibes.html')
        eventually(lambda: popup('return document.body?.dataset.state'), 'ready')
        click('.mascot-setting')
        eventually(lambda: popup("return document.querySelector('#mascot').checked"), False)
        close_toolbar_popup()

    install(addon)
    if options.upgrade_from:
        open_toolbar_popup(fixtures + '/vibes.html')
        eventually(lambda: popup('return document.title'), 'Trial of Seven Vibes')
        assert popup("return document.querySelector('#mascot').checked") is False
        click('.mascot-setting')
        eventually(lambda: popup("return document.querySelector('#mascot').checked"), True)
        close_toolbar_popup()
        print('Upgrade preserved the Duncan setting and add-on ID.', flush=True)

    pages = [(fixtures + '/vibes.html', '100'), (fixtures + '/quiet.html', '0'), ('about:preferences', None)]
    for url, expected in pages:
        titles = open_toolbar_popup(url)
        assert 'Trial of Seven Vibes' in titles, titles
        eventually(lambda: popup('return document.body?.dataset.state'), 'ready' if expected is not None else 'blocked')
        assert popup("return document.querySelector('h1').textContent") == 'Trial of Seven Vibes'
        if expected == '100':
            capture('ready')
            assert popup("return document.querySelector('#mascot').checked") is True
        if expected == '0':
            assert popup("return document.querySelector('#mascot').checked") is False
            assert popup("return document.querySelector('#portrait').getClientRects().length") == 0
        if expected is not None:
            click("#inspect")
            eventually(lambda: popup("return document.querySelector('#report').hidden ? document.body.dataset.state : document.querySelector('.score-number').textContent;"), expected + '%')
        if expected == '100':
            dimensions = popup("const rect = document.body.getBoundingClientRect(); return [rect.width, rect.height]")
            assert dimensions[0] <= 270 and dimensions[1] <= 291, dimensions
            capture('result')
            click('#copy')
            eventually(lambda: popup("return document.querySelector('#copy').textContent"), 'Copied')
            print('actual toolbar clipboard: copied', flush=True)
            click('.mascot-setting')
            eventually(lambda: popup("return document.querySelector('#mascot').checked"), False)
            assert popup("return document.querySelector('#portrait').getClientRects().length") == 0
            assert popup("return document.querySelector('.score-number').textContent") == '100%'
            capture('mascot-off')
        print('actual toolbar popup:', url, expected if expected is not None else 'blocked', flush=True)
        close_toolbar_popup()
    open_toolbar_popup(fixtures + '/layout-only.html')
    eventually(lambda: popup('return document.body?.dataset.state'), 'ready')
    click('#inspect')
    eventually(lambda: popup("return document.querySelector('#verdict').textContent"), 'Case dismissed')
    assert popup("return document.querySelector('.score-number').textContent") == '16%'
    close_toolbar_popup()
    print('The layout-only control was dismissed.', flush=True)
    if options.check_site:
        open_toolbar_popup(base + '/dist/site/')
        eventually(lambda: popup('return document.body?.dataset.state'), 'ready')
        click('#inspect')
        eventually(lambda: popup("return document.querySelector('#verdict').textContent"), 'Russel doesnt vibecode')
        assert popup("return document.querySelector('#message').textContent") == '"Please dont doubt the Goats ability. Nitpick has declined to testify."'
        assert popup("return document.querySelector('.score-number').textContent").endswith('%')
        capture('easter-egg')
        print('The installed add-on found the landing-page Easter egg.', flush=True)
finally:
    try:
        wd(path, method='DELETE')
    finally:
        server.shutdown()
        server.server_close()
