import { companionModel } from './rig.js';

export function placeDuncan(model, target) {
  function renderRig() {
    const rig = document.createElement('span');
    rig.className = 'duncan-rig';
    rig.setAttribute('data-trial-duncan', '');
    rig.dataset.pose = model.pose;
    rig.dataset.motion = model.motion;
    rig.setAttribute('aria-hidden', 'true');
    const frame = document.createElement('span');
    frame.className = 'rig-frame';
    const body = document.createElement('span');
    body.className = 'rig-body';
    function appendPart(parent, [name, paths, children]) {
      const joint = document.createElement('span');
      joint.className = 'rig-joint';
      joint.dataset.part = name;
      for (const [color, path] of paths) {
        const paint = document.createElement('span');
        paint.className = 'rig-paint';
        paint.style.backgroundColor = color;
        paint.style.clipPath = 'path(evenodd, "' + path + '")';
        joint.append(paint);
      }
      for (const child of children) appendPart(joint, child);
      parent.append(joint);
    }
    for (const part of model.pieces) appendPart(body, part);
    frame.append(body);
    rig.append(frame);
    rig.addEventListener('animationend', event => {
      if (event.target === body && event.animationName === rig.dataset.motion + '-body') {
        if (rig.dataset.motion === 'stroll') rig.setAttribute('data-arrived', '');
        rig.dataset.motion = 'idle';
      }
    });
    return rig;
  }

  const rig = renderRig();
  target.replaceChildren(rig);
  return rig;
}

export async function loadCompanion() {
  const styles = await Promise.all(['rig.css', 'rig-jump.css', 'companion.css'].map(async file => {
    const response = await fetch(new URL(file, import.meta.url));
    if (!response.ok) throw new Error('Could not load ' + file);
    return response.text();
  }));
  return (preview) => mountCompanion(styles.join('\n'), preview);
}

// The sample places the same button and speech in the site's demo, outside its toolbar iframe.
function mountCompanion(styles, preview) {
  const doc = preview?.ownerDocument ?? document;
  const host = doc.createElement('div');
  host.setAttribute('data-trial-duncan', '');
  const shadow = host.attachShadow({ mode: preview ? 'open' : 'closed' });
  const sheet = new doc.defaultView.CSSStyleSheet();
  sheet.replaceSync(styles);
  shadow.adoptedStyleSheets = [sheet];
  const button = doc.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', 'Tap Sir Duncan to raise his shield');
  const rig = placeDuncan(companionModel(), button);
  rig.setAttribute('data-perch', '');
  const bubble = doc.createElement('span');
  bubble.className = 'speech';
  bubble.setAttribute('role', 'status');
  shadow.append(button, bubble);
  const replies = ['Missed me!', 'That’s what the shield is for.', 'Egg, write that down.', 'Try the horse. Actually, don’t.'];
  let taps = 0;
  let aside = 0;
  const remarks = ['Mind the cloak.', 'Any suspicious gradients?', 'Egg’s got the quill. Ready when you are.'];
  let dismiss;
  let recover;
  let speech = true;

  function say(text) {
    clearTimeout(dismiss);
    bubble.hidden = !speech;
    bubble.textContent = speech ? text : '';
    if (!speech) return;
    if (rig.dataset.motion !== 'block') {
      rig.dataset.motion = 'talk';
      for (const animation of rig.getAnimations({ subtree: true })) animation.currentTime = 0;
    }
    if (!preview) dismiss = setTimeout(() => { bubble.hidden = true; }, 8500);
  }

  function greet() {
    if (speech && bubble.hidden) say(remarks[aside++ % remarks.length]);
  }
  button.addEventListener('pointerenter', greet);
  button.addEventListener('focus', greet);
  button.addEventListener('click', event => {
    event.stopPropagation();
    clearTimeout(recover);
    rig.dataset.motion = 'block';
    for (const animation of rig.getAnimations({ subtree: true })) animation.currentTime = 0;
    say(replies[taps++ % replies.length]);
    recover = setTimeout(() => { rig.dataset.motion = 'idle'; }, 800);
  });

  function update({ bubbles, line }) {
    speech = bubbles;
    if (!speech) {
      bubble.hidden = true;
      bubble.textContent = '';
    } else if (line || !bubble.textContent) {
      say(line || 'Sir Duncan, at your service. Tap me to test my shield.');
    }
  }
  function remove() {
    clearTimeout(recover);
    clearTimeout(dismiss);
    host.remove();
  }
  if (preview) {
    host.className = 'preview-knight';
    preview.append(host);
    return { update, dispose: remove };
  }

  for (const [property, value] of Object.entries({
    all: 'initial', display: 'block', position: 'fixed', left: '0px', top: '0px',
    'pointer-events': 'none', margin: '0', padding: '0', border: '0',
    'z-index': '2147483647', visibility: 'hidden', contain: 'layout style size',
  })) host.style.setProperty(property, value, 'important');
  document.documentElement.append(host);

  const obstacle = 'a[href],button,input,select,textarea,summary,label,audio,[role="button"],[role="link"],[role="img"],[role="menu"],[role="toolbar"],[tabindex],img,svg,video,iframe,object,embed,canvas,dialog,[role="dialog"],[contenteditable]:not([contenteditable="false"])';
  const skip = 'script,style,template,noscript,[hidden]';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const visualViewport = window.visualViewport;
  const events = new AbortController();
  const listener = { signal: events.signal, passive: true };
  const textRange = document.createRange();
  let position;
  let timer = 0;
  let frame = 0;

  function intersects(a, b, gap = 0) {
    return a.right > b.left - gap && a.left < b.right + gap
      && a.bottom > b.top - gap && a.top < b.bottom + gap;
  }

  function obstaclesIn(view) {
    const rects = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === Node.ELEMENT_NODE && node.matches(skip)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    // Limit work on long or rapidly changing pages. Hit testing also covers nodes past this cap.
    for (let i = 0, node; i < 900 && (node = walker.nextNode()); i++) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        // Background artwork, floating panels and sticky bars can occupy a
        // margin even when they contain no text or interactive controls.
        if (!node.matches(obstacle)) {
          const style = getComputedStyle(node);
          if (style.position !== 'fixed' && style.position !== 'sticky'
            && !style.backgroundImage.includes('url(') && !node.shadowRoot) continue;
        }
        const box = node.getBoundingClientRect();
        if (box.width && box.height && intersects(box, view)
          && node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) rects.push(box);
      } else {
        if (!node.textContent.trim()) continue;
        const parent = node.parentElement;
        if (!parent || !intersects(parent.getBoundingClientRect(), view)
          || !parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        textRange.selectNodeContents(node);
        for (const box of textRange.getClientRects()) {
          if (box.width && box.height && intersects(box, view)) rects.push(box);
        }
      }
    }
    return rects.sort((a, b) => b.bottom - a.bottom);
  }

  function hasRoom(spot, rects) {
    const { width, height } = spot;
    const box = { left: spot.x, top: spot.y, right: spot.x + width, bottom: spot.y + height };
    if (rects.some(rect => intersects(rect, box, 5))) return false;
    // Probe late-rendered content and page chrome even when the bounded walk did not reach them.
    for (const y of [box.top + 2, box.top + height / 2, box.bottom - 2]) {
      for (const x of [box.left + 2, box.left + width / 2, box.right - 2]) {
        const hit = document.elementsFromPoint(x, y).find(element => element !== host);
        if (!hit || hit.closest(obstacle)) return false;
        for (let node = hit; node && node !== document.body; node = node.parentElement) {
          const style = getComputedStyle(node);
          if (style.position === 'fixed' || style.position === 'sticky' || node.shadowRoot
            || style.backgroundImage.includes('url(')) return false;
        }
        for (const child of hit.childNodes) {
          if (child.nodeType !== Node.TEXT_NODE || !child.textContent.trim()) continue;
          textRange.selectNodeContents(child);
          for (const rect of textRange.getClientRects()) {
            if (intersects(rect, box, 5)) return false;
          }
        }
      }
    }
    return true;
  }

  // The footprint includes the whole hop and the cloak at maximum lean.
  // Sizes are quantized so small layout changes don't make Duncan pulse.
  function findSpot(view) {
    const edge = 12;
    const gap = 6;
    const left = view.left + edge;
    const top = view.top + edge;
    const right = view.right - edge;
    const bottom = view.bottom - edge;
    const maxWidth = Math.min(84, Math.floor((bottom - top) / 9), Math.floor((right - left) / 7));
    // Probe the gutters first so scrolling an article doesn't require walking its DOM.
    let rects;
    const sizes = [84, 72, 60, 50, 42, 34, 26, 20].filter(size => size <= Math.max(26, maxWidth));
    for (const size of sizes) {
      const width = Math.ceil(size * 180 / 137);
      const height = Math.ceil(size * 440 / 137);
      if (width > right - left || height > bottom - top) continue;
      if (position?.size === size && position.x >= left && position.x + width <= right
        && position.y >= top && position.y + height <= bottom && hasRoom(position, rects ?? [])) return position;

      for (const x of [right - width, left]) {
        const corner = { x, y: bottom - height, width, height, size };
        if (hasRoom(corner, rects ?? [])) return corner;
      }
      rects ??= obstaclesIn(view);

      // Sweep upward along the margins and the edges of content. Start
      // with the lowest open slot to keep the reading area clear.
      const columns = [right - width, left, (left + right - width) / 2];
      for (const rect of rects) {
        if (rect.left - gap - width >= left) columns.push(rect.left - gap - width);
        if (rect.right + gap + width <= right) columns.push(rect.right + gap);
      }
      const candidates = [...new Set(columns.filter(x => x >= left && x + width <= right))];
      candidates.sort((a, b) => Math.min(a - left, right - width - a) - Math.min(b - left, right - width - b));
      for (const x of candidates.slice(0, 48)) {
        let y = bottom - height;
        for (const rect of rects) {
          if (rect.bottom + gap <= y || y < top) break;
          if (rect.right <= x - gap || rect.left >= x + width + gap) continue;
          if (rect.top - gap < y + height) y = rect.top - gap - height;
        }
        if (y < top) continue;
        const spot = { x, y, width, height, size };
        if (hasRoom(spot, rects)) return spot;
      }
    }
    // Dense pages can have no blank margin. Stay small and avoid covering controls.
    const width = 48, height = 118;
    for (const x of [right - width, left]) {
      for (const y of [bottom - height, top, (top + bottom - height) / 2]) {
        if (x < left || y < top || x + width > right || y + height > bottom) continue;
        const blocked = [0.2, 0.5, 0.8].some(fraction => {
          const hit = document.elementsFromPoint(x + width / 2, y + height * fraction).find(el => el !== host);
          return !hit || hit.closest(obstacle) || getComputedStyle(hit).position === 'fixed';
        });
        if (!blocked) return { x, y, width, height, size: 36 };
      }
    }
  }

  function settle() {
    if (!document.body) return;
    if (!host.isConnected) document.documentElement.append(host);
    const left = visualViewport?.offsetLeft ?? 0;
    const top = visualViewport?.offsetTop ?? 0;
    const modal = document.querySelector(':modal, [aria-modal="true"]');
    const covered = document.hidden || document.fullscreenElement
      || modal?.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    const view = {
      left, top, right: left + (visualViewport?.width ?? document.documentElement.clientWidth),
      bottom: top + (visualViewport?.height ?? document.documentElement.clientHeight),
    };
    const next = covered ? null : findSpot(view);
    if (!next) {
      rig.dataset.motion = 'idle';
      host.style.setProperty('visibility', 'hidden', 'important');
      return;
    }
    const moved = position && (position.x !== next.x || position.y !== next.y);
    if (position?.size !== next.size) {
      host.style.setProperty('width', next.width + 'px', 'important');
      host.style.setProperty('height', next.height + 'px', 'important');
      button.style.width = next.size + 'px';
      button.style.left = (next.width - next.size) / 2 + 'px';
      button.style.top = next.size * 56 / 137 + 'px';
    }
    if (position !== next) {
      host.style.setProperty('left', next.x + 'px', 'important');
      host.style.setProperty('top', next.y + 'px', 'important');
    }
    const faceLeft = next.x + next.width / 2 > (view.left + view.right) / 2;
    rig.style.transform = faceLeft ? 'scaleX(-1)' : 'none';
    bubble.classList.toggle('left', faceLeft);
    const space = faceLeft ? next.x - view.left : view.right - next.x - next.width;
    bubble.style.maxWidth = Math.max(0, Math.min(220, space - 14)) + 'px';
    bubble.style.top = Math.max(view.top - next.y + 4, Math.min(next.size * .45, view.bottom - next.y - 165)) + 'px';
    position = next;
    if (host.style.visibility !== 'visible') host.style.setProperty('visibility', 'visible', 'important');
    if (moved && !reduceMotion.matches && rig.dataset.motion !== 'block') rig.dataset.motion = 'jump';
  }

  function schedule() {
    if (timer || frame || document.hidden) return;
    timer = setTimeout(() => {
      timer = 0;
      frame = requestAnimationFrame(() => {
        frame = 0;
        settle();
      });
    }, 100);
  }

  const observer = new MutationObserver(records => {
    if (records.some(record => record.target !== host)) schedule();
  });
  const resize = new ResizeObserver(schedule);
  function dispose() {
    observer.disconnect();
    resize.disconnect();
    events.abort();
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    remove();
  }

  observer.observe(document.body, {
    childList: true, subtree: true, characterData: true,
    attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open', 'aria-modal'],
  });
  observer.observe(document.documentElement, {
    childList: true, attributes: true, attributeFilter: ['class', 'style'],
  });
  resize.observe(document.body);
  window.addEventListener('scroll', schedule, { ...listener, capture: true });
  window.addEventListener('resize', schedule, listener);
  visualViewport?.addEventListener('resize', schedule, listener);
  visualViewport?.addEventListener('scroll', schedule, listener);
  document.addEventListener('load', schedule, { ...listener, capture: true });
  document.addEventListener('fullscreenchange', schedule, listener);
  document.addEventListener('transitionend', schedule, listener);
  document.fonts?.addEventListener('loadingdone', schedule, listener);
  document.addEventListener('animationend', schedule, listener);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) host.style.setProperty('visibility', 'hidden', 'important');
    else schedule();
  }, listener);
  reduceMotion.addEventListener('change', () => { rig.dataset.motion = 'idle'; }, listener);
  settle();
  return { update, dispose };
}
