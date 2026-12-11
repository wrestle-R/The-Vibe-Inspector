import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { collectPage } from '../extension/collect.js';

const require = createRequire(import.meta.url);
const { firefox } = require(process.env.VIBE_PLAYWRIGHT_MODULE || 'playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const output = process.argv[2] || 'artifacts/latest';
const server = spawn('python3', ['-u', '-m', 'http.server', '0', '--bind', '127.0.0.1'], { cwd: root });
let browser;
try {
  const port = await new Promise((resolve, reject) => {
    server.stdout.once('data', data => resolve(data.toString().match(/port (\d+)/)[1]));
    server.once('error', reject);
    server.once('exit', code => reject(new Error('Fixture server exited with code ' + code)));
  });
  const base = 'http://127.0.0.1:' + port;
  browser = await firefox.launch({ executablePath: process.env.VIBE_FIREFOX || undefined });
  const page = await browser.newPage({ viewport: { width: 930, height: 760 } });
  await page.goto(base + '/tests/fixtures/vibes.html');
  const loud = await page.evaluate(collectPage);
  assert.deepEqual(loud.counts, { gradients: 1, glass: 1, pills: 3, cards: 3, sparkles: 1, phrases: 3, ctas: 2 });
  await page.goto(base + '/tests/fixtures/quiet.html');
  const quiet = await page.evaluate(collectPage);
  assert(Object.values(quiet.counts).every(value => value === 0));

  await mkdir(output, { recursive: true });
  const errors = [];
  const requests = [];
  const popup = await browser.newPage({ viewport: { width: 388, height: 690 }, deviceScaleFactor: 2 });
  popup.on('pageerror', error => errors.push(error.message));
  popup.on('request', request => requests.push(request.url()));
  await popup.addInitScript(({ loud, quiet }) => {
    const params = new URLSearchParams(location.search);
    const mode = params.get('mode');
    const hostname = mode === 'long' ? 'an-unreasonably-long-website-name-for-a-knight.example' : 'court.example';
    const tab = mode === 'blocked'
      ? { id: 8, url: 'about:preferences' }
      : { id: 8, url: 'https://' + hostname + '/private' };
    let runs = 0;
    const browser = {
      tabs: { query: async () => [tab] },
      scripting: { executeScript: async () => {
        runs++;
        if (mode === 'loading') await new Promise(() => {});
        if (mode === 'error' && runs === 1) throw new Error('Permission denied');
        const outcome = ['quiet', 'long'].includes(mode) ? quiet : loud;
        return [{ result: { ...outcome, hostname } }];
      } },
    };
    Object.defineProperty(window, 'browser', { value: browser, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async value => { window.__copied = value; },
    } });
  }, { loud, quiet });

  const screenshot = async (name, clip = true) => {
    await popup.evaluate(() => document.fonts.ready);
    if (clip) {
      const bounds = await popup.locator('body').boundingBox();
      await popup.screenshot({ path: output + '/' + name + '.png', clip: { x: 0, y: 0, width: Math.ceil(bounds.width), height: Math.min(690, Math.ceil(bounds.height)) } });
    } else {
      await popup.screenshot({ path: output + '/' + name + '.png', fullPage: true });
    }
  };
  const verify = async (selector, expected) => assert.equal(await popup.locator(selector).innerText(), expected);
  const open = mode => popup.goto(base + '/extension/popup.html?mode=' + mode);

  await open('loud');
  await popup.getByRole('button', { name: 'Inspect this page' }).waitFor();
  await screenshot('ready');
  await popup.locator('#about summary').click();
  await popup.getByText('How Duncan decides').waitFor();
  await screenshot('help');
  await popup.keyboard.press('Escape');
  assert.equal(await popup.locator('#about').getAttribute('open'), null);

  await popup.getByRole('button', { name: 'Inspect this page' }).click();
  await popup.getByRole('button', { name: 'Inspect again' }).waitFor();
  await verify('#points', '100');
  await screenshot('result');
  await popup.locator('#clues summary').click();
  assert.equal(await popup.locator('#evidence li').count(), 7);
  await screenshot('clues', false);
  await popup.getByRole('button', { name: 'Copy report' }).click();
  await verify('#feedback', 'Report copied.');
  assert.match(await popup.evaluate(() => window.__copied), /100\/100.*\n/);
  await screenshot('copied', false);
  await popup.getByRole('button', { name: 'Inspect again' }).click();
  await verify('#points', '100');

  await open('quiet');
  await popup.getByRole('button', { name: 'Inspect this page' }).click();
  await verify('#points', '0');
  await popup.locator('#clues summary').click();
  await popup.getByText('Duncan didn’t find any', { exact: false }).waitFor();
  await screenshot('quiet');

  await open('loading');
  await popup.getByRole('button', { name: 'Inspect this page' }).click();
  await verify('#inspect', 'Inspecting…');
  await screenshot('loading');

  await open('error');
  await popup.getByRole('button', { name: 'Inspect this page' }).click();
  await verify('#verdict', 'Inspection interrupted');
  await screenshot('error');
  await popup.getByRole('button', { name: 'Try again' }).click();
  await verify('#points', '100');

  await open('blocked');
  assert.equal(await popup.locator('#inspect').isDisabled(), true);
  await screenshot('blocked');

  await popup.setViewportSize({ width: 280, height: 560 });
  await open('long');
  await popup.keyboard.press('Tab');
  await popup.keyboard.press('Tab');
  assert.equal(await popup.evaluate(() => document.activeElement.id), 'inspect');
  await popup.keyboard.press('Enter');
  await verify('#points', '0');
  assert(await popup.evaluate(() => document.documentElement.scrollWidth <= 280));
  await screenshot('narrow', false);

  assert.deepEqual(errors, []);
  assert(requests.every(url => url.startsWith(base + '/')));
  console.log('Passed Firefox rendering, real page signals, popup states, keyboard, copy UI, and local-only requests.');
} finally {
  await browser?.close();
  server.kill();
}
