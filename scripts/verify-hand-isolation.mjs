import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { firefox } = require(process.env.VIBE_PLAYWRIGHT_MODULE || 'playwright');
const [before, after, output = 'artifacts/hand-fidelity/isolation'] = process.argv.slice(2);
assert(before && after, 'Pass before and after self-contained rig previews');
await mkdir(output, { recursive: true });
const browser = await firefox.launch({ executablePath: process.env.VIBE_FIREFOX || undefined });
try {
  const pages = await Promise.all([before, after].map(async path => {
    const page = await browser.newPage({ viewport: { width: 720, height: 720 } });
    await page.goto(pathToFileURL(resolve(path)).href);
    await page.addStyleTag({ content: '[data-part="near-hand"], [data-part="far-hand"] { visibility: hidden !important; }' });
    return page;
  }));
  const results = [];
  await pages[1].addStyleTag({ content: `
    .duncan-rig[data-probe] .rig-joint { visibility: hidden !important; }
    .duncan-rig[data-probe="near"] :is([data-part="shield-forearm"], [data-part="near-hand"]) > .rig-paint,
    .duncan-rig[data-probe="far"] :is([data-part="sword-forearm"], [data-part="far-hand"]) > .rig-paint { visibility: visible !important; }
    .duncan-rig[data-probe] [data-part$="-forearm"] > .rig-paint { background: #00ff00 !important; }
    .duncan-rig[data-probe] [data-part$="-hand"] > .rig-paint { background: #ff00ff !important; }
  ` });
  for (const [label, pose, phases] of [
    ['Walk', 'walker', [0, .125, .375, .625, .875]],
    ['Walk across', 'walker', [0, .125, .375, .625, .875]],
    ['Jump', 'jumper', [0, .125, .375, .625, .875]],
    ['Swing sword', 'guard', [.25, .5]],
    ['Block with shield', 'guard', [.25, .5]],
    ['Joust', 'mounted', [.25, .5]],
  ]) {
    for (const page of pages) await page.getByRole('button', { name: label, exact: true }).click();
    for (const phase of phases) {
      const shots = [];
      const geometry = [];
      for (const page of pages) {
        const rig = page.locator('#' + pose + ' .duncan-rig');
        await rig.evaluate((element, phase) => {
          for (const animation of element.getAnimations({ subtree: true })) {
            animation.pause();
            animation.currentTime = animation.effect.getTiming().duration * phase;
          }
        }, phase);
        geometry.push(await rig.evaluate(element => [...element.querySelectorAll('.rig-joint')]
          .filter(part => !['near-hand', 'far-hand'].includes(part.dataset.part))
          .map(part => ({ name: part.dataset.part, transform: getComputedStyle(part).transform,
            pivot: getComputedStyle(part).transformOrigin, clip: getComputedStyle(part).clipPath,
            paint: [...part.querySelectorAll(':scope > .rig-paint')].map(paint => paint.getAttribute('style')) }))));
        shots.push(await rig.locator('..').screenshot());
      }
      assert.deepEqual(geometry[0], geometry[1], label + ': non-hand geometry and paint paths remain exact');
      const changedPixels = await pages[0].evaluate(async images => {
        const decoded = await Promise.all(images.map(async image => {
          const bitmap = await createImageBitmap(await (await fetch('data:image/png;base64,' + image)).blob());
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
          const context = canvas.getContext('2d');
          context.drawImage(bitmap, 0, 0);
          return context.getImageData(0, 0, canvas.width, canvas.height).data;
        }));
        let changed = 0;
        for (let i = 0; i < decoded[0].length; i += 4) {
          // One RGB level can vary when Firefox changes compositor layers.
          if ([0, 1, 2, 3].some(c => Math.abs(decoded[0][i + c] - decoded[1][i + c]) > 1)) changed++;
        }
        return changed;
      }, shots.map(buffer => buffer.toString('base64')));
      const same = changedPixels === 0;
      results.push({ motion: label, phase, nonHandGeometryIdentical: true, changedPixels });
      if (!same) {
        const stem = label.toLowerCase().replaceAll(' ', '-') + '-' + phase;
        await writeFile(output + '/' + stem + '-before.png', shots[0]);
        await writeFile(output + '/' + stem + '-after.png', shots[1]);
      }
      assert(same, label + ' at ' + phase + ': everything outside the hands must stay identical');
      if (pose === 'walker' || pose === 'jumper') {
        const rig = pages[1].locator('#' + pose + ' .duncan-rig');
        const wristJoins = {};
        for (const side of ['near', 'far']) {
          await rig.evaluate((r, side) => r.dataset.probe = side, side);
          const shot = await rig.locator('..').screenshot();
          const distance = await pages[1].evaluate(async image => {
            const bitmap = await createImageBitmap(await (await fetch('data:image/png;base64,' + image)).blob());
            const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
            const context = canvas.getContext('2d');
            context.drawImage(bitmap, 0, 0);
            const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
            const hand = [], cuff = [];
            for (let i = 0; i < pixels.length; i += 4) {
              if (pixels[i] > 200 && pixels[i + 1] < 60 && pixels[i + 2] > 200) hand.push(i / 4);
              if (pixels[i] < 60 && pixels[i + 1] > 200 && pixels[i + 2] < 60) cuff.push(i / 4);
            }
            let squared = Infinity;
            for (const h of hand) for (const c of cuff) {
              const dx = h % canvas.width - c % canvas.width;
              const dy = Math.floor(h / canvas.width) - Math.floor(c / canvas.width);
              squared = Math.min(squared, dx * dx + dy * dy);
            }
            return Math.sqrt(squared);
          }, shot.toString('base64'));
          wristJoins[side] = distance;
          if (distance > 2) await writeFile(output + '/wrist-' + label.replaceAll(' ', '-') + '-' + phase + '-' + side + '.png', shot);
          assert(distance <= 2, label + ' ' + phase + ' ' + side + ': hand and cuff must touch: ' + distance);
        }
        await rig.evaluate(r => delete r.dataset.probe);
        results.at(-1).wristJoins = wristJoins;
      }
    }
  }
  await writeFile(output + '/results.json', JSON.stringify(results, null, 2) + '\n');
  console.log('All ' + results.length + ' poses retain exact non-hand geometry and paint, with no pixel changes above one RGB level.');
} finally {
  await browser.close();
}
