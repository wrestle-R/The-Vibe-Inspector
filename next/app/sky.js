// The valley is still artwork. Everything in the air is drawn in CSS pixels.
const TAU = Math.PI * 2;
const random = (min, max) => min + (max - min) * Math.random();

function glowTexture() {
  const glow = document.createElement('canvas');
  glow.width = glow.height = 64;
  const ctx = glow.getContext('2d');
  const color = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  color.addColorStop(0, '#fff9db');
  color.addColorStop(.12, '#ffce65b0');
  color.addColorStop(.36, '#ffa22849');
  color.addColorStop(1, '#f27a0b00');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 64, 64);
  return glow;
}

function bird(ctx, x, y, size, phase) {
  // The wrist trails the upper wing through the downstroke.
  const elbow = .26 * Math.sin(phase);
  const tip = .75 * Math.sin(phase - .6);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.moveTo(-1, tip);
  ctx.quadraticCurveTo(-.48, elbow - .21, 0, 0);
  ctx.quadraticCurveTo(.44, elbow - .24, 1, tip * .85);
  ctx.quadraticCurveTo(.4, elbow, .03, .2);
  ctx.quadraticCurveTo(-.5, elbow, -1, tip);
  ctx.fill();
  ctx.restore();
}

export function animateSky(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { pause() {}, destroy() {} };
  const glow = glowTexture();
  const kingdom = canvas.closest('.kingdom');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController();
  const options = { signal: events.signal, passive: true };
  const stars = Array.from({ length: 60 }, () => ({
    u: Math.random(), v: Math.random() * .48, size: random(.4, 1.5), phase: random(0, TAU),
  }));
  const lights = Array.from({ length: 45 }, () => ({
    u: Math.random(), v: Math.random(), size: random(.4, 1.65), phase: random(0, TAU), speed: random(.14, .45),
  }));
  const flock = Array.from({ length: 6 }, (_, i) => ({
    dx: i * 19, dy: (i % 2 ? 1 : -1) * i * 5 + random(-8, 8), size: random(3, 7), speed: random(3.3, 5),
  }));

  const travellers = kingdom.querySelector('.travellers');
  const sample = kingdom.querySelector('.sample');
  let width, height, horizon, textBottom, frame, last;
  let flight = [];
  let time = 0;
  let paused = motion.matches;
  let day = true;
  let meteors = [];
  let nextMeteor = 2.9;

  function resize() {
    const scale = Math.min(2, window.devicePixelRatio);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    horizon = travellers.offsetTop;
    textBottom = sample.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top;
    flight = [];
  }

  function glint(x, y, size, alpha, rays = false) {
    ctx.globalAlpha = alpha;
    const r = size * 8;
    ctx.drawImage(glow, x - r, y - r, 2 * r, 2 * r);
    ctx.fillStyle = '#ffedb7';
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    ctx.fill();
    if (!rays) return;
    ctx.beginPath();
    ctx.moveTo(x - r * .75, y);
    ctx.lineTo(x - size * .7, y - size * .6);
    ctx.lineTo(x, y - r);
    ctx.lineTo(x + size * .7, y - size * .6);
    ctx.lineTo(x + r * .75, y);
    ctx.lineTo(x + size * .7, y + size * .6);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - size * .7, y + size * .6);
    ctx.fill();
  }

  function streak(star) {
    const t = (time - star.birth) / star.life;
    if (t < 0 || t >= 1) return;
    const x = star.x - star.distance * t;
    const y = star.y + star.distance * (.31 * t + .05 * t * t);
    const tail = star.distance * .46 * Math.sin(t * Math.PI);
    const end = y - tail * (.31 + .1 * t);
    const color = ctx.createLinearGradient(x, y, x + tail, end);
    color.addColorStop(0, '#fffadd');
    color.addColorStop(.35, '#ffe193a3');
    color.addColorStop(1, '#ffcc7300');
    const alpha = Math.sin(Math.PI * t) * star.alpha;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + tail, end);
    ctx.stroke();
    glint(x, y, 1.8, alpha, true);
  }

  function meteor(x, y) {
    meteors.push({ x, y, birth: time, distance: random(.18, .38) * Math.min(width, 1680),
      life: random(.85, 1.45), alpha: random(.6, 1) });
  }

  // The flock takes off in small groups. Birds gain height before gliding away.
  function takeOff(x, y) {
    if (paused || flight.length) return;
    const direction = x > width / 2 ? -1 : 1;
    flight = Array.from({ length: 7 }, (_, i) => ({
      x: x + random(-24, 24), y: y + random(-5, 8),
      birth: time + i * random(.04, .1),
      climb: random(70, 140), speed: direction * random(100, 170), size: random(5, 10),
    }));
  }

  function disturb(event) {
    if (paused || event.target.closest('button,a')) return;
    if (day) takeOff(event.pageX, event.pageY);
    else meteor(event.pageX, event.pageY);
  }

  function fly() {
    ctx.fillStyle = day ? '#2e3429' : '#061826';
    flight = flight.filter(b => time - b.birth < 3);
    for (const b of flight) {
      const age = time - b.birth;
      if (age < 0) continue;
      const x = b.x + b.speed * age;
      const y = b.y - b.climb * (1 - Math.exp(-1.8 * age)) + 5 * Math.sin(age * 4);
      ctx.globalAlpha = .88 * Math.min(1, age * 8, 3 - age);
      bird(ctx, x, y, b.size / (1 + age * .45), age < 1.5 ? age * 12 + b.size : -.3);
    }
  }

  function draw(now) {
    const dt = Math.min((now - last) / 1000, .05);
    if (dt < 1 / 35) {
      frame = requestAnimationFrame(draw);
      return;
    }
    last = now;
    time += dt;
    day = kingdom.dataset.day === 'true';
    ctx.clearRect(0, 0, width, height);
    if (!day) {
      for (const s of stars) {
        const pulse = .5 + .48 * Math.sin(s.phase + time * s.size);
        const x = s.u * width, y = s.v * height;
        const atEdge = s.u < .17 || s.u > .83;
        if (s.size > 1.37 && atEdge && width > 600 && y > 90) glint(x, y, s.size * .7, pulse * .8, true);
        else {
          ctx.globalAlpha = .68 * pulse;
          ctx.fillStyle = '#fff3d4';
          ctx.fillRect(x, y, s.size, s.size);
        }
      }
      if (time >= nextMeteor) {
        meteor(random(.25, 1.18) * width, random(-.06, .22) * height);
        nextMeteor = time + random(5, 10);
      }
      meteors = meteors.filter(s => time < s.birth + s.life);
      meteors.forEach(streak);
      // Tiny insects drift up from the grasses in independently phased gusts.
      for (const light of lights) {
        const t = light.phase + time * light.speed;
        const x = light.u * width + 28 * Math.cos(t) + 8 * Math.sin(4 * t);
        const y = height * (.94 - light.v * .28) + 24 * Math.sin(t * 1.8);
        const strength = .48 + .46 * Math.sin(5 * t);
        glint(x, y, light.size, strength);
      }
    }
    const crossing = (time * 39 + width * .18) % (width + 370) - 100;
    ctx.fillStyle = day ? '#152b39' : '#040e1a';
    ctx.globalAlpha = .8;
    for (const b of flock) {
      const x = crossing - b.dx;
      const path = height * .047 * Math.cos(5 * x / width + 1.8) + b.dy + 6 * Math.sin(time + b.dx);
      const y = horizon + Math.min(1, (horizon - textBottom) / (height * .047 + 46)) * path;
      const wing = time * b.speed + b.dx;
      bird(ctx, x, y, b.size, Math.sin(wing * .37) > .4 ? -.32 : wing);
    }
    fly();
    ctx.globalAlpha = 1;
    frame = requestAnimationFrame(draw);
  }

  function schedule() {
    cancelAnimationFrame(frame);
    if (paused || document.hidden || document.querySelector('dialog[open]')) return;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }
  resize();
  window.addEventListener('resize', resize, options);
  kingdom.addEventListener('pointerdown', disturb, options);
  document.addEventListener('visibilitychange', schedule, options);
  const flushBirds = () => takeOff(width / 2 - travellers.offsetWidth * .5, horizon + travellers.offsetHeight * .87);
  travellers.addEventListener('pointerenter', flushBirds, options);
  sample.addEventListener('pointerenter', flushBirds, options);
  const dialogs = new MutationObserver(schedule);
  document.querySelectorAll('dialog').forEach(dialog => dialogs.observe(dialog, { attributes: true, attributeFilter: ['open'] }));
  return {
    pause(value) {
      paused = value || motion.matches;
      if (paused) ctx.clearRect(0, 0, width, height);
      schedule();
    },
    destroy() {
      cancelAnimationFrame(frame);
      dialogs.disconnect();
      events.abort();
    },
  };
}
