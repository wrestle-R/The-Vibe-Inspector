import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { firefox } = require(process.env.VIBE_PLAYWRIGHT_MODULE || 'playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const output = process.argv.slice(2).find(argument => !argument.startsWith('--')) || 'artifacts/rig';
const recordPlayback = process.argv.includes('--record');

const plantedBoots = [['left', [44, 319], 0, 1, 0], ['right', [86, 318], 0, 1, 0]];

const feetByMotion = {
  walk: [
    ['left', [44, 319], 0, .62, -52, [-17, 58], [43, 58]],
    ['right', [86, 318], .50, .62, -52, [-14, 59], [48, 59]],
  ],
  jump: plantedBoots,
  swing: plantedBoots,
  block: plantedBoots,
  gallop: [
    ['rear-far', [186, 371], .01, .20, 56],
    ['rear-near', [227, 373], .115, .20, 56],
    ['fore-far', [105, 373], .53, .20, 56],
    ['fore-near', [72, 373], .62, .20, 56],
  ],
};

async function sampleFootContacts(rig, feet, motion) {
  const { readings, air, strides, ankleSeparation } = await rig.evaluate((element, { feet, shoe, motion }) => {
    const animations = element.getAnimations({ subtree: true });
    function mapPoint(point, joint) {
      const style = getComputedStyle(joint);
      const [x, y] = style.transformOrigin.split(' ').map(parseFloat);
      const matrix = new DOMMatrix(style.transform === 'none' ? undefined : style.transform);
      const rotated = matrix.transformPoint(new DOMPoint(point.x - x, point.y - y));
      return new DOMPoint(rotated.x + x, rotated.y + y);
    }
    const body = element.querySelector('.rig-body');
    const probes = feet.map(([name, point, offset, stanceDuration, stride, heel, toe]) => {
      const shoePart = element.querySelector('[data-part="' + name + '-' + shoe + '"]');
      const shin = shoePart.parentElement;
      const thigh = shin.parentElement;
      const plane = motion === 'walk' ? [thigh.parentElement] : [];
      const anchor = plane.reduce(mapPoint, new DOMPoint(...point));
      return {
        chain: [shoePart, shin, thigh, ...plane, body],
        point, anchor, offset, stanceDuration, stride, heel, toe,
        groundError: 0, slide: 0, clearance: 0, stanceTilt: 0, heelRise: 0, toeRise: 0, kneePeak: 0,
        takeoffTilt: 0, touchdownFlex: 0,
      };
    });
    function soleContact(probe) {
      const [x, y] = probe.point;
      const heel = probe.chain.reduce(mapPoint, new DOMPoint(x + probe.heel[0], y + probe.heel[1]));
      const toe = probe.chain.reduce(mapPoint, new DOMPoint(x + probe.toe[0], y + probe.toe[1]));
      const rollingOnHeel = heel.y >= toe.y;
      return {
        x: rollingOnHeel ? heel.x - probe.heel[0] : toe.x - probe.toe[0],
        y: Math.max(heel.y, toe.y),
        roll: toe.y - heel.y,
      };
    }
    let air = 0;
    const strides = [];
    const ankleSeparation = [];
    for (let frame = 0; frame < 240; frame++) {
      const time = frame / 240;
      for (const animation of animations) animation.currentTime = time * animation.effect.getTiming().duration;
      if (motion === 'walk' && (frame === 0 || frame === 120)) {
        const lead = probes[frame / 120];
        const trail = probes[1 - frame / 120];
        strides.push(soleContact(lead).x - soleContact(trail).x);
        const leadAnkle = lead.chain.reduce(mapPoint, new DOMPoint(...lead.point));
        const trailAnkle = trail.chain.reduce(mapPoint, new DOMPoint(...trail.point));
        ankleSeparation.push(leadAnkle.x - trailAnkle.x);
      }
      let lowestFoot = Infinity;
      for (const probe of probes) {
        const [x, y] = probe.point;
        const phase = (time - probe.offset + 1) % 1;
        const foot = probe.chain.reduce(mapPoint, new DOMPoint(x, y));
        if (motion === 'walk' || (motion === 'jump' && frame === 180)) {
          const shin = getComputedStyle(probe.chain[1]).transform;
          const angle = new DOMMatrix(shin === 'none' ? undefined : shin);
          const flex = Math.atan2(angle.b, angle.a) * 180 / Math.PI;
          probe.kneePeak = Math.max(probe.kneePeak, flex);
          if (motion === 'jump') probe.touchdownFlex = flex;
        }
        lowestFoot = Math.min(lowestFoot, y - foot.y);
        const planted = motion === 'jump' ? time <= .195 || time >= .78 : phase <= probe.stanceDuration - .015;
        if (planted) {
          const toe = probe.chain.reduce(mapPoint, new DOMPoint(x + 10, y));
          const plantedX = probe.anchor.x + probe.stride * (phase / probe.stanceDuration - .5);
          if (probe.heel) {
            const contact = soleContact(probe);
            probe.groundError = Math.max(probe.groundError,
              Math.abs(contact.y - (y + Math.max(probe.heel[1], probe.toe[1]))));
            probe.heelRise = Math.max(probe.heelRise, contact.roll);
            probe.toeRise = Math.max(probe.toeRise, -contact.roll);
            probe.slide = Math.max(probe.slide, Math.abs(contact.x - plantedX));
          } else {
            probe.groundError = Math.max(probe.groundError, Math.abs(foot.y - y));
            probe.slide = Math.max(probe.slide, Math.abs(foot.x - plantedX));
          }
          probe.stanceTilt = Math.max(probe.stanceTilt, Math.abs(Math.atan2(toe.y - foot.y, toe.x - foot.x)));
        } else {
          probe.clearance = Math.max(probe.clearance, y - foot.y);
          if (motion === 'jump' && time >= .25 && time <= .34) {
            const toe = probe.chain.reduce(mapPoint, new DOMPoint(x + 10, y));
            probe.takeoffTilt = Math.max(probe.takeoffTilt, Math.atan2(toe.y - foot.y, toe.x - foot.x));
          }
        }
      }
      air = Math.max(air, lowestFoot);
    }
    const readings = probes.map(({ groundError, slide, clearance, stanceTilt, heelRise, toeRise, kneePeak, takeoffTilt, touchdownFlex }) =>
      ({ groundError, slide, clearance, stanceTilt, heelRise, toeRise, kneePeak, takeoffTilt, touchdownFlex }));
    return { readings, air, strides, ankleSeparation };
  }, { feet, shoe: motion === 'gallop' ? 'hoof' : 'boot', motion });
  for (const [index, reading] of readings.entries()) {
    const name = motion + ' ' + feet[index][0];
    assert(reading.groundError < 2, name + ' vertical drift: ' + reading.groundError);
    assert(reading.slide < 2, name + ' horizontal drift: ' + reading.slide);
    if (['walk', 'jump', 'gallop'].includes(motion)) {
      assert(reading.clearance > (motion === 'walk' ? 12 : 18), name + ' lifts out of stance');
    }
    if (motion === 'walk') {
      assert(reading.heelRise > 12 && reading.toeRise > 8, name + ' rolls through heel and toe contact');
      assert(reading.kneePeak < 63, name + ' stays within walking flexion: ' + reading.kneePeak);
    } else assert(reading.stanceTilt < .05, name + ' holds its sole flat during stance');
    if (motion === 'jump') {
      assert(reading.takeoffTilt > .18, name + ' points down at takeoff');
      assert(reading.touchdownFlex > 10, name + ' is still flexed at touchdown');
    }
  }
  if (motion === 'jump') assert(air > 60, 'both boots clear the ground: ' + air);
  if (motion === 'gallop') assert(air > 11, 'all four hooves lift clear of the ground: ' + air);
  if (motion === 'walk') {
    assert(Math.min(...strides) > 30, 'each heel strike leads the other boot: ' + strides);
    assert(Math.abs(strides[0] - strides[1]) < 10, 'heel strike distance stays even: ' + strides);
    assert(Math.min(...ankleSeparation) > 18, 'both boots can be seen during heel strike: ' + ankleSeparation);
  }
  console.log(motion + ': stance drift under 2 px in the original art coordinates.');
}
const server = spawn('python3', ['-u', '-m', 'http.server', '0', '--bind', '127.0.0.1'], { cwd: root });
let browser;
try {
  const port = await new Promise((resolve, reject) => {
    server.stdout.once('data', data => resolve(data.toString().match(/port (\d+)/)[1]));
    server.once('error', reject);
    server.once('exit', code => reject(new Error('Fixture server exited with code ' + code)));
  });
  browser = await firefox.launch({ executablePath: process.env.VIBE_FIREFOX || undefined });
  const page = await browser.newPage({ viewport: { width: 720, height: 720 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const url = 'http://127.0.0.1:' + port + '/tests/fixtures/rig.html';
  await page.goto(url);
  await page.locator('#mounted .rig-paint').first().waitFor({ state: 'attached' });
  await mkdir(output, { recursive: true });
  const reference = await page.evaluate(() => {
    const style = document.querySelector('style').textContent;
    const listener = document.querySelector('script').textContent.split("  document.querySelector('nav')")[1];
    return {
      style,
      markup: document.querySelector('main').outerHTML,
      controls: "document.querySelector('nav')" + listener,
    };
  });
  let markup = reference.markup;
  for (const src of markup.matchAll(/src="(\.\.\/\.\.\/[^"]+\.webp)"/g)) {
    const bytes = await readFile(new URL('../' + src[1].slice(6), import.meta.url));
    markup = markup.replace(src[1], 'data:image/webp;base64,' + bytes.toString('base64'));
  }
  const rules = await Promise.all(['rig.css', 'rig-gaits.css', 'rig-jump.css', 'rig-guard.css'].map(file =>
    readFile(new URL('../extension/' + file, import.meta.url), 'utf8')));
  await writeFile(output + '/preview.html', '<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Duncan and Nitpick’s animations</title><style>' + rules.join('\n') + reference.style + '</style>' + markup +
    '<script>' + reference.controls + '</script></html>');

  for (const pose of ['knight', 'mounted']) {
    const figure = page.locator('[data-row="' + pose + '"]');
    await figure.screenshot({ path: output + '/' + pose + '-reference.png' });
    assert(await figure.locator('.rig-paint').evaluateAll(paint =>
      paint.length > 25 && paint.every(layer => layer.style.clipPath.startsWith('path('))));
    assert.equal(await figure.locator('.duncan-rig img, .duncan-rig canvas, .duncan-rig svg').count(), 0);
  }

  const motionLabels = { swing: 'Swing sword', block: 'Block with shield' };
  for (const [motion, pose, parts] of [
    ['walk', 'walker', ['left-knee', 'right-knee', 'left-shin', 'right-shin', 'left-boot', 'head', 'torso']],
    ['talk', 'knight', ['jaw', 'head']],
    ['jump', 'jumper', ['left-shin', 'right-shin', 'left-boot', 'right-boot', 'torso', 'head']],
    ['gallop', 'mounted', ['fore-far-shin', 'fore-near-shin', 'rear-far-shin', 'rear-near-shin', 'fore-near-hoof', 'rider', 'visor', 'lance-arm', 'muzzle', 'tail']],
    ['swing', 'guard', ['sword-upper', 'sword-forearm', 'sword-hand', 'shield-upper']],
    ['block', 'guard', ['shield-upper', 'shield-forearm', 'shield', 'torso']],
    ['joust', 'mounted', ['fore-near-shin', 'rear-near-shin', 'rider', 'visor', 'lance-arm', 'lance-pauldron', 'muzzle', 'tail']],
  ]) {
    await page.getByRole('button', { name: new RegExp('^' + (motionLabels[motion] || motion) + '$', 'i') }).click();
    const rig = page.locator('#' + pose + ' .duncan-rig');
    const frames = await rig.evaluate((element, names) => {
      const animations = element.getAnimations({ subtree: true });
      const targets = names.map(name => element.querySelector('[data-part="' + name + '"]'));
      const duration = animations[0].effect.getTiming().duration;
      for (const step of animations) step.pause();
      return Array.from({ length: 9 }, (_, i) => {
        for (const step of animations) step.currentTime = duration * i / 8;
        return targets.map(target => getComputedStyle(target).transform);
      });
    }, parts);
    for (const [index, part] of parts.entries()) {
      assert(new Set(frames.map(frame => frame[index])).size >= 3, motion + ' ' + part + ' moves independently');
      assert.equal(frames[0][index], frames[8][index], part + ' has matching loop endpoints');
    }
    if (feetByMotion[motion]) await sampleFootContacts(rig, feetByMotion[motion], motion);
    if (motion === 'jump' || motion === 'joust') {
      const peak = await rig.evaluate((element, motion) => {
        const animationList = element.getAnimations({ subtree: true });
        const body = element.querySelector('.rig-body');
        for (const step of animationList) step.currentTime = step.effect.getTiming().duration * .24;
        const windup = new DOMMatrix(getComputedStyle(body).transform).e;
        const progress = motion === 'jump' ? .49 : .58;
        for (const step of element.getAnimations({ subtree: true })) {
          step.currentTime = step.effect.getTiming().duration * progress;
        }
        const matrix = selector => new DOMMatrix(getComputedStyle(element.querySelector(selector)).transform);
        const root = matrix('.rig-body');
        const lance = motion === 'joust' ? matrix('[data-part="lance-arm"]') : root;
        return { advance: windup - root.e, y: root.f, angle: Math.atan2(lance.b, lance.a) };
      }, motion);
      if (motion === 'jump') assert(peak.y < -50, 'Duncan leaves the ground');
      else {
        assert(peak.advance > 18, 'Nitpick charges forward after the windup');
        assert(peak.angle < -.63, 'Duncan lowers the lance for the charge');
      }
    }
    for (let index = 0; index < 8; index++) {
      await rig.evaluate((element, frame) => {
        for (const step of element.getAnimations({ subtree: true })) {
          step.currentTime = step.effect.getTiming().duration * frame / 8;
        }
      }, index);
      await page.locator('#' + pose).screenshot({ path: output + '/' + motion + '-' + index + '.png' });
    }
    if (motion !== 'talk') {
      const startsAtRest = await rig.evaluate(element => {
        element.removeAttribute('data-loop');
        const animations = element.getAnimations({ subtree: true });
        return animations.every(animation => {
          const { target } = animation.effect;
          animation.pause();
          const duration = animation.effect.getTiming().duration;
          return [0, duration - .01].every(time => {
            animation.currentTime = time;
            const style = getComputedStyle(target);
            if (animation.animationName === 'shield-angle') {
              return Math.abs(parseFloat(style.scale) - 1) < .01;
            }
            const matrix = new DOMMatrix(style.transform);
            return Math.max(Math.abs(matrix.b), Math.abs(matrix.c), Math.abs(matrix.e), Math.abs(matrix.f)) < .01;
          });
        });
      });
      assert(startsAtRest, motion + ' blends in and out of the resting pose');
      await rig.evaluate(element => element.setAttribute('data-loop', ''));
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await rig.evaluate(element => element.getAnimations({ subtree: true }).length), 0);
    if (motion === 'gallop' || motion === 'joust') {
      assert.equal(await rig.locator('[data-part="saddle"]').evaluate(
        coat => getComputedStyle(coat).clipPath
      ), 'none');
    }
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  }
  for (const [label, pose] of [['Walk', 'walker'], ['Gallop', 'mounted'], ['Jump', 'jumper'], ['Joust', 'mounted'], ['Swing sword', 'guard'], ['Block with shield', 'guard']]) {
    await page.getByRole('button', { name: label }).click();
    const rig = page.locator('#' + pose + ' .duncan-rig');
    await rig.evaluate(element => element.removeAttribute('data-loop'));
    await page.locator('#' + pose + ' .duncan-rig[data-motion="idle"]').waitFor();
    if (pose === 'walker' || pose === 'jumper') {
      assert.equal(await rig.locator('[data-part="left-boot"] > .rig-paint').first().evaluate(
        paint => getComputedStyle(paint).transform
      ), 'matrix(-1, 0, 0, 1, 0, 0)');
    }
    if (pose === 'mounted') {
      assert.equal(await rig.locator('[data-part="saddle"]').evaluate(
        coat => getComputedStyle(coat).clipPath
      ), 'none');
    }
  }
  await page.getByRole('button', { name: 'Still poses' }).click();
  await page.setViewportSize({ width: 320, height: 700 });
  assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
  assert.deepEqual(errors, []);
  console.log('Passed CSS-only painting, stance and swing, cycle endpoints, reduced motion, and narrow layout.');

  if (recordPlayback) {
    const playback = await browser.newContext({
      viewport: { width: 640, height: 610 },
      recordVideo: { dir: join(output, 'recording'), size: { width: 640, height: 610 } },
    });
    const studio = await playback.newPage();
    await studio.goto(url);
    await studio.locator('#mounted .rig-paint').first().waitFor({ state: 'attached' });
    for (const motion of ['walk', 'jump', 'swing', 'block']) {
      await studio.getByRole('button', { name: new RegExp('^' + (motionLabels[motion] || motion) + '$', 'i') }).click();
      const active = studio.locator('[data-motion="' + motion + '"]');
      await active.evaluate(element => {
        const animation = element.getAnimations({ subtree: true })[0];
        const total = 3 * animation.effect.getTiming().duration;
        return new Promise(resolve => {
          function frame() {
            if (animation.currentTime >= total) resolve();
            else requestAnimationFrame(frame);
          }
          requestAnimationFrame(frame);
        });
      });
    }
    await playback.close();
    const video = studio.video();
    await video.saveAs(join(output, 'playback.webm'));
    await video.delete();
    console.log('Recorded the walk, jump, sword swing, and shield block in Firefox.');
  }
} finally {
  await browser?.close();
  server.kill();
}
