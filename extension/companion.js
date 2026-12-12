// This function also runs by value in the extension's isolated world.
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

  if (target instanceof Element) {
    const rig = renderRig();
    target.replaceChildren(rig);
    return rig;
  }

  const key = '__trialOfSevenVibesDuncan';
  if (!model) {
    globalThis[key]?.dispose();
    return;
  }
  const { expectedUrl, styles } = target;
  if (location.href.split('#')[0] !== expectedUrl || !document.body) return;
  if (globalThis[key]) {
    globalThis[key].schedule();
    return;
  }

  const host = document.createElement('div');
  host.setAttribute('data-trial-duncan', '');
  host.setAttribute('aria-hidden', 'true');
  for (const [property, value] of Object.entries({
    all: 'initial', display: 'block', position: 'fixed', left: '0px', top: '0px',
    'pointer-events': 'none', margin: '0', padding: '0', border: '0',
    'z-index': '2147483647', visibility: 'hidden', contain: 'strict',
  })) host.style.setProperty(property, value, 'important');
  const rig = renderRig();
  rig.setAttribute('data-perch', '');
  const shadow = host.attachShadow({ mode: 'closed' });
  // A constructed sheet avoids external requests and works with strict page CSP.
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(styles);
  shadow.adoptedStyleSheets = [sheet];
  shadow.append(rig);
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
        const hit = document.elementFromPoint(x, y);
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
    const maxWidth = Math.min(72, Math.floor((bottom - top) / 13), Math.floor((right - left) / 12));
    const rects = obstaclesIn(view);
    const sizes = [72, 60, 50, 42, 34, 26, 20].filter(size => size <= Math.max(26, maxWidth));
    for (const size of sizes) {
      const width = Math.ceil(size * 180 / 137);
      const height = Math.ceil(size * 440 / 137);
      if (width > right - left || height > bottom - top) continue;
      if (position?.size === size && position.x >= left && position.x + width <= right
        && position.y >= top && position.y + height <= bottom && hasRoom(position, rects)) return position;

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
  }

  function settle() {
    if (!host.isConnected || !document.body) {
      dispose();
      return;
    }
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
      rig.style.width = next.size + 'px';
      rig.style.marginLeft = (next.width - next.size) / 2 + 'px';
      rig.style.marginTop = next.size * 56 / 137 + 'px';
    }
    if (position !== next) {
      host.style.setProperty('left', next.x + 'px', 'important');
      host.style.setProperty('top', next.y + 'px', 'important');
    }
    const faceLeft = next.x + next.width / 2 > (view.left + view.right) / 2;
    rig.style.transform = faceLeft ? 'scaleX(-1)' : 'none';
    position = next;
    if (host.style.visibility !== 'visible') host.style.setProperty('visibility', 'visible', 'important');
    if (moved && !reduceMotion.matches) rig.dataset.motion = 'jump';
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
    if (!host.isConnected) dispose();
    else if (records.some(record => record.target !== host)) schedule();
  });
  const resize = new ResizeObserver(schedule);
  function dispose() {
    observer.disconnect();
    resize.disconnect();
    events.abort();
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    host.remove();
    delete globalThis[key];
  }

  globalThis[key] = { schedule, dispose };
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
  window.addEventListener('pagehide', dispose, { ...listener, once: true });
  settle();
}
