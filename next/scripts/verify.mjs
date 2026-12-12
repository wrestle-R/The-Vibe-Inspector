import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const playwright = require(process.env.VIBE_PLAYWRIGHT_MODULE || 'playwright');
const dist = fileURLToPath(new URL('../out', import.meta.url));
const output = process.argv[2] || fileURLToPath(new URL('../../artifacts/site', import.meta.url));
const engineNames = process.argv.slice(3);
const viewports = [[2560, 1080], [1920, 1080], [1440, 900], [1366, 768], [1280, 720], [1201, 800], [1024, 768], [861, 680], [820, 1180], [768, 1024], [701, 900], [641, 900], [390, 844], [375, 667], [320, 568]];
const downloads = [
  ['Firefox', 'trial-of-seven-vibes.zip'],
  ['Chrome', 'trial-of-seven-vibes-chrome.zip'],
];
await mkdir(output, { recursive: true });
const server = spawn('python3', ['-u', '-m', 'http.server', '0', '--bind', '127.0.0.1'], { cwd: dist });

try {
  const port = await new Promise((resolve, reject) => {
    server.stdout.once('data', data => resolve(data.toString().match(/port (\d+)/)[1]));
    server.once('error', reject);
    server.once('exit', code => reject(new Error('Site server exited with code ' + code)));
  });
  const base = 'http://127.0.0.1:' + port;

  for (const engine of engineNames.length ? engineNames : ['firefox', 'chromium']) {
    const executablePath = engine === 'firefox' ? process.env.VIBE_FIREFOX : process.env.VIBE_CHROMIUM;
    const browser = await playwright[engine].launch({ executablePath });
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
      if (engine === 'chromium') {
        // Headless Chromium denies clipboard writes until the origin is granted access.
        await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
      }
      page.setDefaultTimeout(6500);
      const errors = [];
      const requests = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('request', request => requests.push(request.url()));
      page.on('response', response => {
        if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
      });
      await page.goto(base);
      await page.evaluate(() => document.fonts.ready);
      assert.match(await page.title(), /^Trial of Seven Vibes/);
      await page.getByRole('heading', { name: 'Trial of Seven Vibes', level: 1 }).waitFor();
      const court = page.getByRole('button', { name: /Open the sample scan/ });
      const demoTrigger = page.getByRole('button', { name: 'Try a sample scan' });
      const installTrigger = page.getByRole('button', { name: 'Install guide' });
      await page.getByText('Scans stay in your browser').waitFor();
      assert.equal(await page.getByRole('link', { name: 'GitHub' }).getAttribute('href'),
        'https://github.com/wrestle-R/The-Vibe-Inspector');
      assert.equal(await page.getByRole('link', { name: /Russel Daniel Paul/ }).getAttribute('href'),
        'https://russel.is-a.dev/');
      assert.doesNotMatch((await page.locator('a, button').allTextContents()).join(''), /[→↗↓]/);
      assert.equal(await page.getByRole('group', { name: 'Character animations' }).count(), 0);
      await page.locator('.landscape').evaluateAll(images => Promise.all(images.map(image => image.decode())));
      for (const [width, height] of viewports) {
        await page.setViewportSize({ width, height });
        const layout = await page.evaluate(() => {
          const box = selector => document.querySelector(selector).getBoundingClientRect();
          const art = box('.travellers');
          const [firefox, chrome] = [...document.querySelectorAll('main a[download]')].map(link => link.getBoundingClientRect());
          return {
            separated: box('h1').bottom <= box('main p').top && box('main p').bottom <= firefox.top
              && firefox.bottom <= box('.sample').top && box('.sample').bottom < art.top,
            header: box('.nav').bottom < box('h1').top && box('.brand').right < box('nav').left,
            fits: document.documentElement.scrollWidth <= innerWidth,
            visible: art.width > 0 && art.height > 0 && firefox.top > 0 && chrome.bottom <= innerHeight,
            downloads: firefox.top === chrome.top && firefox.right < chrome.left && firefox.height >= 44,
            reducedMotion: document.getAnimations().length === 0,
          };
        });
        for (const [check, result] of Object.entries(layout)) assert(result, engine + ' ' + width + 'px: ' + check);
        if (engine === 'chromium' && [2560, 1440, 390, 320].includes(width)) {
          await page.screenshot({ path: output + '/' + engine + '-' + width + '.png', fullPage: true });
        }
      }

      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.reload();
      await page.locator('.night').evaluate(img => img.decode());
      await page.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished)));
      const canvas = page.locator('.scene canvas');
      const pixels = () => canvas.evaluate(el => el.toDataURL());
      const initial = await pixels();
      await page.mouse.move(100, 300);
      await page.mouse.click(100, 300);
      await page.waitForTimeout(120);
      assert.notEqual(await pixels(), initial, 'The sky reacts to input');
      await page.getByRole('button', { name: 'Switch to night' }).click();
      const complete = () => page.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished.catch(() => {}))));
      await page.locator('main[data-day=false]').waitFor();
      if (engine === 'chromium') {
        await page.waitForTimeout(540);
        await page.screenshot({ path: output + '/eclipse.png' });
      }
      await complete();
      assert(await page.locator('.night').isVisible());
      if (engine === 'chromium') await page.screenshot({ path: output + '/night.png' });
      await page.getByRole('button', { name: 'Pause animation' }).click();
      const paused = await pixels();
      await page.mouse.move(150, 300);
      await page.waitForTimeout(120);
      assert.equal(await pixels(), paused, 'Pause stops the sky');
      await page.getByRole('button', { name: 'Switch to day' }).click();
      await page.locator('main[data-day=true]').waitFor();
      await page.getByRole('button', { name: 'Play animation' }).click();
      await page.reload();
      await complete();
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Skip to content');
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => location.hash), '#main');

      await page.setViewportSize({ width: 390, height: 844 });
      for (const target of [page.getByRole('link', { name: 'Download for Firefox' }),
        page.getByRole('link', { name: 'Download for Chrome' }), demoTrigger]) {
        await page.keyboard.press('Tab');
        assert(await target.evaluate(el => el === document.activeElement), 'Tab follows the cover reading order');
      }
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog', { name: 'Sample scan' });
      assert.equal(await dialog.isVisible(), true);
      const frame = dialog.frameLocator('iframe');
      await frame.getByRole('heading', { name: 'Trial of Seven Vibes' }).waitFor();
      await frame.getByText('sample.example', { exact: true }).waitFor();
      const knight = dialog.locator('.preview-knight');
      await knight.waitFor();
      await knight.getByText(/at your service/).waitFor();
      const beforeScan = requests.length;
      await frame.getByRole('button', { name: 'Inspect this page' }).click();
      const score = frame.getByText('71%', { exact: true });
      await score.waitFor();
      await frame.getByText('Nitpick has questions', { exact: true }).waitFor();
      assert.deepEqual(requests.slice(beforeScan), [], 'The sample scan runs without sending any requests');
      await frame.getByRole('button', { name: 'Copy report' }).click();
      await frame.getByRole('button', { name: 'Copied' }).waitFor();
      if (engine === 'chromium') {
        const clipboard = await frame.locator('body').evaluate(() => navigator.clipboard.readText());
        assert.match(clipboard, /sample\.example\nNitpick has questions \(71\/100/);
      }
      const mascot = frame.getByRole('switch', { name: 'Show Duncan' });
      const bubbles = frame.getByRole('switch', { name: 'Speech bubbles' });
      await knight.getByText(/71%/).waitFor();
      await bubbles.uncheck();
      await knight.locator('.speech').waitFor({ state: 'hidden' });
      await mascot.uncheck();
      await knight.waitFor({ state: 'detached' });
      assert(await bubbles.isDisabled());
      await mascot.check();
      await knight.waitFor();
      assert(!await bubbles.isChecked());
      await bubbles.check();
      await page.setViewportSize({ width: 1280, height: 800 });
      await knight.click();
      await knight.getByText('Missed me!').waitFor();
      await knight.locator('[data-motion=block]').waitFor();
      const shield = knight.locator('[data-part="shield-art"]');
      await shield.waitFor();
      assert(await shield.evaluate(el => el.clientWidth >= 234), 'The shield drawing fits inside its own frame');
      if (engine === 'chromium') {
        await page.waitForTimeout(250);
        await page.screenshot({ path: output + '/shield.png' });
      }
      await knight.locator('[data-motion=idle]').waitFor();
      assert.equal(await shield.isVisible(), false);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await knight.locator('button').press('Enter');
      await knight.getByText('That’s what the shield is for.').waitFor();
      await shield.waitFor();
      assert.equal(await shield.evaluate(el => el.getAnimations().length), 0);
      await knight.locator('[data-motion=idle]').waitFor();
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      assert.deepEqual(requests.slice(beforeScan), [], 'Tapping and toggling Duncan stays local');
      assert.equal(await score.isVisible(), true);
      await frame.getByText('5 design clues', { exact: true }).click();
      assert.equal(await frame.locator('#evidence li:visible').count(), 5);
      await frame.locator('#about summary').click();
      assert.equal(await frame.locator('#clues').getAttribute('open'), null);
      await page.keyboard.press('Escape');
      assert(await dialog.isVisible());
      await mascot.focus();
      await page.keyboard.press('Escape');
      assert.equal(await dialog.isVisible(), false);
      assert.equal(await demoTrigger.evaluate(el => el === document.activeElement), true);

      const install = page.getByRole('dialog', { name: 'Install on desktop' });
      for (const [browserName, file] of downloads) {
        const name = 'Download for ' + browserName;
        const links = page.locator('main').getByRole('link', { name });
        assert.equal(await links.getAttribute('href'), '/' + file);
        const downloadEvent = page.waitForEvent('download');
        await links.click();
        const download = await downloadEvent;
        assert.equal(download.suggestedFilename(), file);
        assert.deepEqual(await readFile(await download.path()), await readFile(new URL('../out/' + file, import.meta.url)));
      }
      await court.click();
      await frame.getByText('71%', { exact: true }).waitFor();
      await frame.getByRole('button', { name: 'Inspect again' }).click();
      await frame.getByText('71%', { exact: true }).waitFor();
      if (engine === 'chromium') await page.screenshot({ path: output + '/sample.png' });
      await dialog.getByRole('button', { name: 'Close sample scan' }).click();
      await page.setViewportSize({ width: 320, height: 568 });
      await installTrigger.click();
      await install.getByText('about:debugging').waitFor();
      await install.getByText('chrome://extensions').waitFor();
      for (const [browserName, file] of downloads) {
        const link = install.getByRole('link', { name: 'Download for ' + browserName });
        assert.equal(await link.getAttribute('href'), '/' + file);
      }
      assert(await install.evaluate(el => el.scrollWidth <= el.clientWidth), 'Install guide fits a narrow phone');
      await page.setViewportSize({ width: 390, height: 844 });
      await install.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
      if (engine === 'chromium') await page.screenshot({ path: output + '/install.png' });
      await install.getByRole('button', { name: 'Close install guide' }).click();
      assert.equal(await install.isVisible(), false);
      assert.equal(await installTrigger.evaluate(el => el === document.activeElement), true);
      assert.deepEqual(errors, []);
      assert(requests.every(url => url.startsWith(base + '/')));
      console.log(engine + ': passed ' + viewports.length + ' viewport layouts, eclipse, sky, pause, keyboard, demo, clipboard, mascot, install guide, and both ZIP downloads.');
    } finally {
      await browser.close();
    }
  }
} finally {
  server.kill();
}
