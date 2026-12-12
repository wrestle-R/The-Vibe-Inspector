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

const feetByMotion = {
  walk: [
    ['left', [44, 346], 0, .62, -82, [-10, 31], [32, 31]],
    ['right', [85, 346], .50, .62, -82, [-10, 31], [32, 31]],
  ],
  jump: [
    ['left', [44, 346], 0, 1, 0, [-10, 31], [32, 31]],
    ['right', [85, 346], 0, 1, 0, [-10, 31], [32, 31]],
  ],
  stroll: [
    ['left', [44, 346], 0, 1, 0, [-10, 31], [32, 31], [[.30, .47, 27], [.71, .87, 50]]],
    ['right', [85, 346], 0, 1, 0, [-10, 31], [32, 31], [[.10, .26, -28], [.51, .68, 50]]],
  ],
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
    const probes = feet.map(([name, point, offset, stanceDuration, stride, heel, toe, steps]) => {
      const shoePart = element.querySelector('[data-part="' + name + '-' + shoe + '"]');
      const shin = shoePart.parentElement;
      const thigh = shin.parentElement;
      const plane = ['walk', 'stroll', 'jump'].includes(motion) ? [thigh.parentElement] : [];
      const anchor = plane.reduce(mapPoint, new DOMPoint(...point));
      return {
        chain: [shoePart, shin, thigh, ...plane, body],
        point, anchor, offset, stanceDuration, stride, heel, toe, steps,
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
        if (motion === 'walk' || (motion === 'jump' && frame === 166)) {
          const shin = getComputedStyle(probe.chain[1]).transform;
          const angle = new DOMMatrix(shin === 'none' ? undefined : shin);
          const flex = Math.atan2(angle.b, angle.a) * 180 / Math.PI;
          probe.kneePeak = Math.max(probe.kneePeak, flex);
          if (motion === 'jump') probe.touchdownFlex = flex;
        }
        const contact = probe.heel ? soleContact(probe) : null;
        const separation = contact ? y + probe.heel[1] - contact.y : y - foot.y;
        lowestFoot = Math.min(lowestFoot, separation);
        const planted = probe.steps
          ? probe.steps.every(([start, end]) => time < start - .012 || time > end + .012)
          : motion === 'jump' ? time <= .287 || time >= .71 : phase <= probe.stanceDuration - .015;
        if (planted) {
          const toe = probe.chain.reduce(mapPoint, new DOMPoint(x + 10, y));
          const landed = probe.steps?.findLast(([, end]) => time >= end);
          const plantedX = probe.anchor.x + (probe.steps
            ? landed?.[2] ?? -50
            : probe.stride * (phase / probe.stanceDuration - .5));
          if (contact) {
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
          probe.clearance = Math.max(probe.clearance, separation);
          if (motion === 'jump' && time >= .30 && time <= .35) {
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
    if (['walk', 'stroll', 'jump', 'gallop'].includes(motion)) {
      assert(reading.clearance > (['walk', 'stroll'].includes(motion) ? 7 : 18), name + ' lifts out of stance');
    }
    if (motion === 'walk') {
      assert(reading.heelRise > 12 && reading.toeRise > 8, name + ' rolls through heel and toe contact');
      assert(reading.kneePeak < 63, name + ' stays within walking flexion: ' + reading.kneePeak);
    } else if (!['jump', 'stroll'].includes(motion)) assert(reading.stanceTilt < .05, name + ' holds its sole flat during stance');
    if (motion === 'jump') {
      assert(reading.takeoffTilt > .18, name + ' points down at takeoff');
      assert(reading.touchdownFlex > 10, name + ' is still flexed at touchdown');
    }
  }
  if (motion === 'jump') assert(air > 35, 'both soles clear the ground: ' + air);
  if (motion === 'gallop') assert(air > 11, 'all four hooves lift clear of the ground: ' + air);
  if (motion === 'walk' || motion === 'stroll') assert(air < 2, motion + ' keeps a foot down: ' + air);
  if (motion === 'walk') {
    assert(Math.min(...strides) > 30, 'each heel strike leads the other boot: ' + strides);
    assert(Math.abs(strides[0] - strides[1]) < 10, 'heel strike distance stays even: ' + strides);
    assert(Math.min(...ankleSeparation) > 18, 'both boots can be seen during heel strike: ' + ankleSeparation);
  }
  console.log(motion + ': stance drift under 2 px in the original art coordinates.');
}

async function sampleFoldedArms(rig, motion) {
  const result = await rig.evaluate(element => {
    const reference = document.querySelector('#knight [data-part="torso"]');
    const torso = element.querySelector('[data-part="torso"]');
    const paints = part => [...part.querySelectorAll(':scope > [data-part="upper-clothes"] > .rig-paint')].map(paint => paint.getAttribute('style'));
    const sameDrawing = JSON.stringify(paints(torso)) === JSON.stringify(paints(reference));
    const animations = element.getAnimations({ subtree: true });
    let folded = sameDrawing && !element.querySelector('[data-part="near-hand"], [data-part="far-hand"], [data-part="sword-upper"], [data-part="shield-upper"]');
    for (let frame = 0; frame < 12; frame++) {
      for (const animation of animations) animation.currentTime = animation.effect.getTiming().duration * frame / 12;
      const gloves = element.querySelector('[data-part="folded-gloves"]');
      folded &&= gloves.parentElement === torso && getComputedStyle(gloves).transform === 'none'
        && gloves.getAnimations().length === 0;
    }
    const body = element.querySelector('.rig-body');
    const skirt = element.querySelector('[data-part="skirt"]');
    const skirtStyle = getComputedStyle(skirt);
    const origin = skirtStyle.transformOrigin.split(' ').map(parseFloat);
    const context = new OffscreenCanvas(1, 1).getContext('2d');
    const masks = [...skirt.querySelectorAll(':scope > .rig-paint')].map(paint =>
      new Path2D(paint.style.clipPath.match(/"(.*)"/)[1]));
    function project(point, part) {
      const style = getComputedStyle(part);
      const [x, y] = style.transformOrigin.split(' ').map(parseFloat);
      const matrix = new DOMMatrix(style.transform === 'none' ? undefined : style.transform);
      const next = matrix.transformPoint(new DOMPoint(point.x - x, point.y - y));
      return new DOMPoint(next.x + x, next.y + y);
    }
    let kneesCovered = true;
    for (let frame = 0; frame < 120; frame++) {
      for (const animation of animations) animation.currentTime = animation.effect.getTiming().duration * frame / 120;
      const style = getComputedStyle(skirt);
      const inverse = new DOMMatrix(style.transform === 'none' ? undefined : style.transform).inverse();
      for (const [side, x, y] of [['left', 49, 268], ['right', 87, 265]]) {
        let point = new DOMPoint(x, y);
        for (let joint = element.querySelector('[data-part="' + side + '-knee"]'); joint !== body; joint = joint.parentElement) {
          point = project(point, joint);
        }
        const local = inverse.transformPoint(new DOMPoint(point.x - origin[0], point.y - origin[1]));
        kneesCovered &&= masks.some(mask => context.isPointInPath(mask, local.x + origin[0], local.y + origin[1], 'evenodd'));
      }
    }
    return { folded, kneesCovered };
  });
  assert(result.folded, motion + ': folded arms and gloves stay attached throughout the motion');
  assert(result.kneesCovered, motion + ': the garment covers both knee centers throughout the motion');
  console.log(motion + ': arms stay folded; the garment covers both knees in 120 sampled phases.');
  return result;
}

async function checkRidingOutfit(rig, motion) {
  const result = await rig.evaluate(element => {
    const part = name => element.querySelector('[data-part="' + name + '"]');
    const garment = part('riding-skirt');
    const leg = part('riding-leg');
    const mask = new Path2D(garment.querySelector('.rig-paint').style.clipPath.match(/"(.*)"/)[1]);
    const context = new OffscreenCanvas(1, 1).getContext('2d');
    const animations = element.getAnimations({ subtree: true });
    function transform(joint) {
      const style = getComputedStyle(joint);
      const [x, y] = style.transformOrigin.split(' ').map(parseFloat);
      const matrix = new DOMMatrix(style.transform === 'none' ? undefined : style.transform);
      return new DOMMatrix().translate(x, y).multiply(matrix).translate(-x, -y);
    }
    for (let frame = 0; frame < 120; frame++) {
      for (const step of animations) step.currentTime = step.effect.getTiming().duration * frame / 120;
      const toCloth = transform(garment).inverse().multiply(transform(leg));
      for (let i = 0; i < 16; i++) {
        const angle = Math.PI * i / 8;
        const edge = toCloth.transformPoint(new DOMPoint(140 + 10 * Math.cos(angle), 221 + 10 * Math.sin(angle)));
        if (!context.isPointInPath(mask, edge.x, edge.y)) return 'exposed knee at phase ' + frame;
      }
    }
    if (!leg.contains(part('riding-shoe')) || !leg.contains(part('riding-stirrup'))) return 'disconnected foot';
    if (!part('lance-arm').contains(part('riding-sleeve'))) return 'disconnected sleeve';
    return 'covered';
  });
  assert.equal(result, 'covered', motion + ': ' + result);
  console.log(motion + ': the riding hem covers the full knee in 120 sampled phases.');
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
  const rules = await Promise.all(['rig.css', 'rig-gaits.css', 'rig-jump.css'].map(file =>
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

  const motionLabels = { stroll: 'Walk across' };
  const foldedArms = {};
  for (const [motion, pose, parts] of [
    ['walk', 'walker', ['left-knee', 'right-knee', 'left-shin', 'right-shin', 'left-boot', 'head', 'torso']],
    ['talk', 'knight', ['jaw', 'head']],
    ['jump', 'jumper', ['left-shin', 'right-shin', 'left-boot', 'right-boot', 'torso', 'head']],
    ['gallop', 'mounted', ['fore-far-shin', 'fore-near-shin', 'rear-far-shin', 'rear-near-shin', 'fore-near-hoof', 'rider', 'visor', 'lance-arm', 'riding-cloak', 'muzzle', 'tail']],
    ['joust', 'mounted', ['fore-near-shin', 'rear-near-shin', 'rider', 'visor', 'lance-arm', 'riding-cloak', 'muzzle', 'tail']],
  ]) {
    await page.getByRole('button', { name: new RegExp('^' + (motionLabels[motion] || motion) + '$', 'i') }).click();
    const rig = page.locator('#' + pose + ' .duncan-rig');
    if (['walk', 'jump'].includes(motion)) {
      for (const side of ['left', 'right']) {
        const foot = rig.locator('[data-part="' + side + '-boot"]');
        const ankle = await foot.evaluate(part => parseFloat(getComputedStyle(part).transformOrigin.split(' ')[1]));
        assert(ankle >= 340 && ankle <= 353, motion + ' bends at the ankle below the boot cuff');
      }
    }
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
    if (pose === 'mounted') await checkRidingOutfit(rig, motion);
    if (motion === 'walk' || motion === 'jump') foldedArms[motion] = await sampleFoldedArms(rig, motion);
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
      if (motion === 'jump') assert(peak.y < -32, 'Duncan leaves the ground');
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
  await page.getByRole('button', { name: 'Walk across', exact: true }).click();
  const crossing = page.locator('#walker [data-motion="stroll"]');
  await crossing.evaluate(rig => rig.getAnimations({ subtree: true }).forEach(animation => animation.pause()));
  await sampleFootContacts(crossing, feetByMotion.stroll, 'stroll');
  foldedArms.stroll = await sampleFoldedArms(crossing, 'stroll');
  await writeFile(join(output, 'folded-arms.json'), JSON.stringify(foldedArms, null, 2) + '\n');
  await crossing.evaluate(rig => rig.getAnimations({ subtree: true }).forEach(animation => animation.finish()));
  await page.locator('#walker [data-motion="idle"][data-arrived]').waitFor();

  for (const [label, pose] of [['Walk', 'walker'], ['Gallop', 'mounted'], ['Jump', 'jumper'], ['Joust', 'mounted']]) {
    await page.getByRole('button', { name: label, exact: true }).click();
    const rig = page.locator('#' + pose + ' .duncan-rig');
    await rig.evaluate(element => element.removeAttribute('data-loop'));
    await page.locator('#' + pose + ' .duncan-rig[data-motion="idle"]').waitFor();
    if (pose === 'walker' || pose === 'jumper') {
      assert.equal(await rig.locator('[data-part="left-boot"] > .rig-paint').first().evaluate(
        paint => getComputedStyle(paint).transform
      ), 'none');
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
    for (const motion of ['stroll', 'jump']) {
      await studio.getByRole('button', { name: new RegExp('^' + (motionLabels[motion] || motion) + '$', 'i') }).click();
      if (motion === 'stroll') {
        await studio.locator('#walker [data-motion="idle"][data-arrived]').waitFor();
        continue;
      }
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
    console.log('Recorded the folded-arm walk and jump in Firefox.');
  }
} finally {
  await browser?.close();
  server.kill();
}
