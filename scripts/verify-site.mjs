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
      await page.getByText('Sir Duncan the Critic looks for design clichés', { exact: false }).waitFor();
      await page.getByRole('heading', { name: 'I sent a knight. He has notes.' }).waitFor();
      await page.locator('.hero-rig .rig-paint').first().waitFor();

      for (const [width, height] of viewports) {
        await page.setViewportSize({ width, height });
        const layout = await page.evaluate(() => {
          const hero = document.querySelector('.hero-rig .duncan-rig');
          const action = document.querySelector('.hero-actions a').getBoundingClientRect();
          const headline = document.querySelector('.hero h1 em').getBoundingClientRect();
          const art = hero.parentElement.getBoundingClientRect();
          return {
            separated: headline.right <= art.left || headline.bottom <= art.top,
            overflow: document.documentElement.scrollWidth > innerWidth,
            art: hero.getBoundingClientRect().width > 0 && !!hero.querySelector('.rig-paint'),
            actionVisible: action.top >= 0 && action.bottom <= innerHeight,
            motion: hero.getAnimations({ subtree: true }).length,
          };
        });
        assert.deepEqual(layout, { separated: true, overflow: false, art: true, actionVisible: true, motion: 0 });
        await page.screenshot({ path: output + '/' + engine + '-' + width + '.png', fullPage: true });
      }

      // Test the flight pose too. Transformed parts have larger unscaled layout bounds.
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.reload();
      const gallop = page.locator('.hero-rig .duncan-rig[data-motion="gallop"]');
      await gallop.evaluate(rig => {
        const motions = rig.getAnimations({ subtree: true });
        if (!motions.length) throw new Error('The hero gallop did not run');
        for (const motion of motions) {
          motion.pause();
          motion.currentTime = motion.effect.getTiming().duration * .375;
        }
      });
      for (const [width, height] of viewports) {
        await page.setViewportSize({ width, height });
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          engine + ' gallop overflows at ' + width + 'px');
        if (width === 390 || width === 1440) {
          await page.screenshot({ path: output + '/' + engine + '-' + width + '-gallop.png' });
        }
      }
      await page.emulateMedia({ reducedMotion: 'reduce' });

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
      const actions = page.getByRole('group', { name: 'Character animations' });
      const stage = page.locator('.hero-rig');
      await actions.getByRole('button', { name: 'Jump' }).press('Enter');
      const standing = stage.locator('.duncan-rig[data-pose="jumper"][data-motion="idle"]');
      assert.equal(await standing.evaluate(rig => rig.getAnimations({ subtree: true }).length), 0);

      await page.emulateMedia({ reducedMotion: 'no-preference' });
      for (const [label, motion, peak] of [
        ['Walk', 'stroll', .47], ['Jump', 'jump', .49], ['Joust', 'joust', .58],
        ['Swing sword', 'swing', .49], ['Block with shield', 'block', .49],
      ]) {
        if (motion === 'jump') {
          // Let the first leap land before replaying it from the same button.
          await actions.getByRole('button', { name: label }).press('Enter');
          await stage.locator('[data-motion="idle"]').waitFor();
        }
        await actions.getByRole('button', { name: label }).press('Enter');
        const movingRig = stage.locator('[data-motion="' + motion + '"]');
        await movingRig.evaluate((rig, peak) => {
          const animations = rig.getAnimations({ subtree: true });
          if (!animations.length) throw new Error('The requested animation did not run');
          for (const animation of animations) {
            animation.pause();
            animation.currentTime = animation.effect.getTiming().duration * peak;
          }
        }, peak);
        for (const [width, height] of viewports) {
          await page.setViewportSize({ width, height });
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            engine + ' ' + motion + ' overflows at ' + width + 'px');
          if (['joust', 'swing', 'block'].includes(motion)) {
            const clearance = await movingRig.evaluate((rig, motion) => {
              const frame = rig.querySelector('.rig-frame');
              const frameBox = frame.getBoundingClientRect();
              const scale = frameBox.width / frame.offsetWidth;
              const section = rig.closest('.hero-art').getBoundingClientRect();
              const body = rig.querySelector('.rig-body');
              const part = name => rig.querySelector('[data-part="' + name + '"]');
              const items = motion === 'joust' ? [
                [new DOMPoint(10, 1), [part('lance-arm'), part('rider'), body]],
                [new DOMPoint(274, 252), [part('tail'), body]],
              ] : [
                [new DOMPoint(163, 49), [
                  part('sword-hand'), part('sword-forearm'), part('sword-upper'), part('torso'), part('fighter'), body,
                ]],
                [new DOMPoint(233, 165), [
                  part('shield-art'), part('shield'), part('shield-forearm'), part('shield-upper'),
                  part('torso'), part('fighter'), body,
                ]],
              ];
              const animations = rig.getAnimations({ subtree: true });
              const saved = animations.map(animation => animation.currentTime);

              function project(point, part) {
                const style = getComputedStyle(part);
                const [originX, originY] = style.transformOrigin.split(' ').map(parseFloat);
                const matrix = new DOMMatrix(style.transform === 'none' ? undefined : style.transform);
                const next = matrix.transformPoint(new DOMPoint(point.x - originX, point.y - originY));
                return new DOMPoint(next.x + originX, next.y + originY);
              }

              let clearance = Infinity;
              for (let frameIndex = 0; frameIndex < 40; frameIndex++) {
                for (const step of animations) {
                  step.currentTime = step.effect.getTiming().duration * frameIndex / 40;
                }
                for (const [tip, chain] of items) {
                  const point = chain.reduce(project, tip);
                  const x = frameBox.x + point.x * scale;
                  clearance = Math.min(clearance, x - section.left, section.right - x);
                }
              }
              animations.forEach((animation, index) => { animation.currentTime = saved[index]; });
              return clearance;
            }, motion);
            assert(clearance >= 3, engine + ' clips ' + motion + ' at ' + width + 'px: ' + clearance);
          }
          if ([390, 641, 1440].includes(width)) {
            await page.screenshot({ path: output + '/' + engine + '-' + width + '-' + motion + '.png', fullPage: true });
          }
        }
        if (motion === 'stroll') {
          await movingRig.evaluate(rig => rig.getAnimations({ subtree: true }).forEach(animation => animation.finish()));
          const arrived = stage.locator('[data-motion="idle"][data-arrived]');
          assert.equal(await arrived.locator('.rig-body').evaluate(body =>
            new DOMMatrix(getComputedStyle(body).transform).e
          ), 50, 'Duncan keeps his final position when the walk ends');
          await actions.getByRole('button', { name: label }).press('Enter');
          await movingRig.waitFor();
        }
      }
      assert.deepEqual(errors, []);
      assert(requests.every(url => url.startsWith(base + '/')));
      console.log(engine + ': passed six viewport layouts, walk, jump, gallop, joust, swing and block, keyboard, demo, clipboard, mascot, install guide, and ZIP download.');
    } finally {
      await browser.close();
    }
  }
} finally {
  server.kill();
}
