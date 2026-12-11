import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const playwright = require(process.env.VIBE_PLAYWRIGHT_MODULE || 'playwright');
const dist = fileURLToPath(new URL('../dist/site', import.meta.url));
const output = process.argv[2] || 'artifacts/site';
const engineNames = process.argv.slice(3);
const viewports = [[1440, 900], [1024, 768], [768, 1024], [641, 900], [390, 844], [320, 640]];
const expectedZip = await readFile(new URL('../dist/site/trial-of-seven-vibes.zip', import.meta.url));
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
      await page.getByText('Sir Duncan the Critic looks for design clichés', { exact: false }).waitFor();
      await page.getByRole('heading', { name: 'I sent a knight. He has notes.' }).waitFor();

      for (const [width, height] of viewports) {
        await page.setViewportSize({ width, height });
        const layout = await page.evaluate(() => {
          const hero = document.querySelector('.hero-art img');
          const action = document.querySelector('.hero-actions a').getBoundingClientRect();
          const headline = document.querySelector('.hero h1 em').getBoundingClientRect();
          const art = hero.parentElement.getBoundingClientRect();
          return {
            separated: headline.right <= art.left || headline.bottom <= art.top,
            overflow: document.documentElement.scrollWidth > innerWidth,
            image: hero.complete && hero.naturalWidth > 0,
            actionVisible: action.top >= 0 && action.bottom <= innerHeight,
            motion: getComputedStyle(hero).animationName,
          };
        });
        assert.deepEqual(layout, { separated: true, overflow: false, image: true, actionVisible: true, motion: 'none' });
        await page.screenshot({ path: output + '/' + engine + '-' + width + '.png', fullPage: true });
      }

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

      await page.getByRole('button', { name: 'Install guide' }).click();
      const install = page.getByRole('dialog', { name: 'Install in Firefox' });
      assert.equal(await install.isVisible(), true);
      await install.getByText('about:debugging').waitFor();
      const downloadEvent = page.waitForEvent('download');
      await install.getByRole('link', { name: 'Download the ZIP' }).click();
      const download = await downloadEvent;
      assert.equal(download.suggestedFilename(), 'trial-of-seven-vibes.zip');
      assert.deepEqual(await readFile(await download.path()), expectedZip);
      await install.getByRole('button', { name: 'Close install guide' }).click();
      assert.equal(await install.isVisible(), false);
      assert.deepEqual(errors, []);
      assert(requests.every(url => url.startsWith(base + '/')));
      console.log(engine + ': passed six viewport layouts, keyboard, demo, clipboard, mascot, install guide, and ZIP download.');
    } finally {
      await browser.close();
    }
  }
} finally {
  server.kill();
}
