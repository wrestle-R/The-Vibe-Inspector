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
const viewports = [[1440, 900], [1024, 768], [768, 1024], [641, 900], [390, 844], [320, 640]];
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
      await page.getByText('Sir Duncan the Critic scores websites', { exact: false }).waitFor();
      await page.getByRole('heading', { name: 'Put the web on trial.' }).waitFor();
      await page.locator('.travellers').evaluate(image => image.decode());
      assert.equal(await page.locator('a svg:not(.crest)').count(), 0);
      assert.doesNotMatch((await page.locator('a, button').allTextContents()).join(''), /[→↗↓]/);
      assert.equal(await page.locator('.scroll text').textContent(), '71%');

      for (const [width, height] of viewports) {
        await page.setViewportSize({ width, height });
        await page.locator('.travellers').evaluate(image => image.decode());
        const layout = await page.evaluate(() => {
          const hero = document.querySelector('.travellers');
          const action = document.querySelector('.hero-actions').getBoundingClientRect();
          const headline = document.querySelector('.hero h1').getBoundingClientRect();
          const ornament = document.querySelector('.flourish').getBoundingClientRect();
          const art = hero.parentElement.getBoundingClientRect();
          return {
            separated: (headline.right <= art.left && ornament.right <= art.left) || headline.bottom <= art.top,
            overflow: document.documentElement.scrollWidth > innerWidth,
            art: hero.getBoundingClientRect().width > 0 && hero.naturalWidth > 0,
            actionVisible: action.top >= 0 && action.bottom <= innerHeight,
            motion: hero.getAnimations({ subtree: true }).length,
          };
        });
        assert.deepEqual(layout, { separated: true, overflow: false, art: true, actionVisible: true, motion: 0 });
        const [firefox, chrome] = await page.locator('.hero-actions a').evaluateAll(links =>
          links.map(link => link.getBoundingClientRect().top)
        );
        assert.equal(firefox, chrome, 'Browser downloads share a row at ' + width + 'px');
        await page.screenshot({ path: output + '/' + engine + '-' + width + '.png', fullPage: true });
      }

      assert.equal(await page.getByRole('group', { name: 'Character animations' }).count(), 0);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.reload();
      await page.locator('.travellers').evaluate(img => img.decode());
      await page.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished)));
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.screenshot({ path: output + '/' + engine + '-motion.png', fullPage: true });
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Skip to content');
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => location.hash), '#main');

      await page.setViewportSize({ width: 390, height: 844 });
      const demoTrigger = page.getByRole('button', { name: 'Try a sample scan' });
      await demoTrigger.click();
      const dialog = page.getByRole('dialog', { name: 'Sample scan' });
      assert.equal(await dialog.isVisible(), true);
      const frame = dialog.frameLocator('iframe');
      await frame.getByRole('heading', { name: 'Trial of Seven Vibes' }).waitFor();
      await frame.getByRole('button', { name: 'Inspect this page' }).click();
      const score = frame.getByText('71%', { exact: true });
      await score.waitFor();
      await frame.getByText('Nitpick has questions', { exact: true }).waitFor();
      await frame.getByRole('button', { name: 'Copy report' }).click();
      await frame.getByRole('button', { name: 'Copied' }).waitFor();
      if (engine === 'chromium') {
        const clipboard = await frame.locator('body').evaluate(() => navigator.clipboard.readText());
        assert.match(clipboard, /sample\.example\nNitpick has questions \(71\/100/);
      }
      const mascot = frame.getByRole('switch', { name: 'Show Duncan' });
      await mascot.uncheck();
      assert.equal(await frame.locator('#portrait').isVisible(), false);
      assert.equal(await score.isVisible(), true);
      await frame.getByText('5 design clues', { exact: true }).click();
      assert.equal(await frame.locator('#evidence li:visible').count(), 5);
      await page.screenshot({ path: output + '/' + engine + '-sample.png' });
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
      await page.getByRole('button', { name: /Open the sample scan/ }).click();
      await frame.getByText('71%', { exact: true }).waitFor();
      await dialog.getByRole('button', { name: 'Close sample scan' }).click();
      await page.getByRole('button', { name: 'Install guide' }).click();
      await install.getByText('about:debugging').waitFor();
      await install.getByText('chrome://extensions').waitFor();
      for (const [browserName, file] of downloads) {
        const link = install.getByRole('link', { name: 'Download for ' + browserName });
        assert.equal(await link.getAttribute('href'), '/' + file);
      }
      await page.screenshot({ path: output + '/' + engine + '-install.png' });
      await install.getByRole('button', { name: 'Close install guide' }).click();
      assert.equal(await install.isVisible(), false);
      assert.deepEqual(errors, []);
      assert(requests.every(url => url.startsWith(base + '/')));
      console.log(engine + ': passed six viewport layouts, keyboard, demo, clipboard, mascot, install guide, and both ZIP downloads.');
    } finally {
      await browser.close();
    }
  }
} finally {
  server.kill();
}
