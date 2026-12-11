import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { collectPage } from '../extension/collect.js';
import { judge } from '../extension/verdict.js';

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
  await page.goto(base + '/tests/fixtures/layout-only.html');
  const layout = await page.evaluate(collectPage);
  assert.deepEqual(layout.counts, { gradients: 1, glass: 1, pills: 3, cards: 3, sparkles: 0, phrases: 0, ctas: 2 });
  assert.equal(judge(layout).label, 'Case dismissed');
  assert.equal(judge(layout).score, 16);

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
        if (mode === 'medium') {
          return [{ result: { ...quiet, hostname, counts: { gradients: 1, pills: 3, phrases: 1 } } }];
        }
        return [{ result: { ...outcome, hostname } }];
      } },
    };
    Object.defineProperty(window, 'browser', { value: browser, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async value => {
        if (mode === 'clipboard-error') throw new Error('Clipboard unavailable');
        window.__copied = value;
      },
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
  await popup.getByRole('heading', { name: 'Trial of Seven Vibes' }).waitFor();
  await popup.getByRole('button', { name: 'Inspect this page' }).waitFor();
  await screenshot('ready');
  await popup.locator('#about summary').click();
  await popup.getByText('How Duncan decides').waitFor();
  await popup.locator('#about summary[aria-label="Close help"]').waitFor();
  await screenshot('help');
  await popup.keyboard.press('Escape');
  assert.equal(await popup.locator('#about').getAttribute('open'), null);

  await popup.getByRole('button', { name: 'Inspect this page' }).click();
  await popup.getByRole('button', { name: 'Inspect again' }).waitFor();
  await verify('#points', '100');
  await verify('.score-number', '100%');
  await verify('#verdict', 'Nitpick has questions');
  const compactBounds = await popup.locator('body').boundingBox();
  assert(compactBounds.width <= 270 && compactBounds.height <= 291);
  await screenshot('result');

  const mascot = popup.getByRole('switch', { name: 'Show Duncan' });
  assert.equal(await mascot.isChecked(), true);
  await mascot.focus();
  await popup.keyboard.press('Space');
  assert.equal(await mascot.isChecked(), false);
  assert.equal(await popup.locator('#portrait').isVisible(), false);
  await verify('.score-number', '100%');
  await verify('#verdict', 'Nitpick has questions');
  await screenshot('mascot-off');

  await popup.reload();
  assert.equal(await mascot.isChecked(), false);
  await popup.getByRole('button', { name: 'Inspect this page' }).click();
  await verify('.score-number', '100%');
  assert.equal(await popup.locator('#portrait').isVisible(), false);
  await mascot.check();
  assert.equal(await popup.locator('#portrait').isVisible(), true);
  const actionsBefore = await popup.locator('.actions').boundingBox();
  await popup.locator('#clues summary').click();
  assert.deepEqual(await popup.locator('.actions').boundingBox(), actionsBefore);
  assert.equal(await popup.locator('#evidence li').count(), 7);
  await screenshot('clues', false);
  await popup.getByRole('button', { name: 'Copy report' }).click();
  await verify('#copy', 'Copied');
  await verify('#status', 'Report copied.');
  const copied = await popup.evaluate(() => window.__copied);
  assert.match(copied, /^Trial of Seven Vibes\n/);
  assert.match(copied, /100\/100.*\n/);
  assert.ok(copied.includes(await popup.locator('#message').innerText()));
  await screenshot('copied', false);
  await popup.getByRole('button', { name: 'Inspect again' }).click();
  await verify('#points', '100');

  await open('quiet');
  await popup.getByRole('button', { name: 'Inspect this page' }).click();
  await verify('#points', '0');
  assert.equal(await popup.locator('#clues').isVisible(), false);
  await popup.getByText("I didn\'t find any", { exact: false }).waitFor();
  await screenshot('quiet');

  await open('medium');
  await popup.getByRole('button', { name: 'Inspect this page' }).click();
  await verify('#points', '45');
  const block = popup.locator('#portrait .duncan-rig[data-motion="block"]');
  await block.evaluate(rig => {
    const animations = rig.getAnimations({ subtree: true });
    if (!animations.some(animation => animation.animationName === 'block-shield-upper')) {
      throw new Error('Shield block did not animate in the popup');
    }
    for (const animation of animations) {
      animation.pause();
      animation.currentTime = animation.effect.getTiming().duration * .49;
    }
  });
  await screenshot('medium');

  await open('clipboard-error');
  await popup.getByRole('button', { name: 'Inspect this page' }).click();
  await popup.getByRole('button', { name: 'Copy report' }).click();
  await popup.locator('#feedback').waitFor();
  await verify('#copy', 'Copy report');
  await screenshot('clipboard-error');

  await open('loading');
  await popup.getByRole('button', { name: 'Inspect this page' }).click();
  await verify('#inspect', 'Inspecting…');
  await screenshot('loading');

  await open('error');
  await popup.getByRole('button', { name: 'Inspect this page' }).click();
  await verify('#verdict', 'I lost the page.');
  await screenshot('error');
  await popup.getByRole('button', { name: 'Try again' }).click();
  await verify('#points', '100');

  await open('blocked');
  assert.equal(await popup.locator('#inspect').isVisible(), false);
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
  await popup.keyboard.press('Shift+Tab');
  assert.equal(await popup.evaluate(() => document.activeElement.parentElement.id), 'about');
  await popup.keyboard.press('Enter');
  await popup.locator('#about summary[aria-label="Close help"]').waitFor();
  const panel = await popup.locator('.about-panel').boundingBox();
  const masthead = await popup.locator('.masthead').boundingBox();
  const main = await popup.locator('main').boundingBox();
  assert(panel.y >= masthead.y + masthead.height && panel.y + panel.height <= main.y);
  await screenshot('narrow-help', false);
  await popup.keyboard.press('Escape');
  await open('loud');
  await popup.getByRole('button', { name: 'Inspect this page' }).click();
  await popup.getByRole('button', { name: 'Copy report' }).focus();
  await popup.keyboard.press('Tab');
  assert.equal(await popup.evaluate(() => document.activeElement.parentElement.id), 'clues');
  await popup.keyboard.press('Enter');
  assert.equal(await popup.locator('#evidence li:visible').count(), 7);
  await verify('.score-number', '100%');
  assert(await popup.evaluate(() => document.documentElement.scrollWidth <= 280));
  await screenshot('narrow-clues', false);

  assert.deepEqual(errors, []);
  assert(requests.every(url => url.startsWith(base + '/')));
  console.log('Passed Firefox rendering, real page signals, popup states, keyboard, mascot preference, copy UI, and local-only requests.');
} finally {
  await browser?.close();
  server.kill();
}
