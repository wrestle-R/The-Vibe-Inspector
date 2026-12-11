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
  const rigWidth = 26;
  const leftClearance = 6;
  const rightClearance = 14;
  const width = rigWidth + leftClearance + rightClearance;
  const height = 87;
  const jumpClearance = 14;
  for (const [property, value] of Object.entries({
    all: 'initial', display: 'block', position: 'fixed', left: '0px', top: '0px',
    width: width + 'px', height: height + 'px', 'pointer-events': 'none',
    'z-index': '2147483647', visibility: 'hidden', contain: 'strict',
  })) host.style.setProperty(property, value, 'important');
  const rig = renderRig();
  rig.setAttribute('data-perch', '');
  rig.style.width = rigWidth + 'px';
  rig.style.marginLeft = leftClearance + 'px';
  rig.style.marginTop = jumpClearance + 'px';
  const shadow = host.attachShadow({ mode: 'closed' });
  // A constructed sheet avoids external requests and works with strict page CSP.
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(styles);
  shadow.adoptedStyleSheets = [sheet];
  shadow.append(rig);
  document.documentElement.append(host);

  const obstacle = 'a[href],button,input,select,textarea,summary,label,[role="button"],[tabindex],img,svg,video,iframe,object,embed,canvas,dialog,[role="dialog"],[contenteditable]:not([contenteditable="false"])';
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
        if (!node.matches(obstacle)) continue;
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
    return rects;
  }

  function hasRoom(spot, rects) {
    const box = { left: spot.x, top: spot.y, right: spot.x + width, bottom: spot.y + height };
    if (rects.some(rect => intersects(rect, box, 5))) return false;
    // Probe late-rendered content and page chrome even when the bounded walk did not reach them.
    for (const y of [box.top + 2, box.top + height / 2, box.bottom - 2]) {
      for (const x of [box.left + 2, box.left + width / 2, box.right - 2]) {
        const hit = document.elementFromPoint(x, y);
        if (!hit || hit.closest(obstacle)) return false;
        for (let node = hit; node && node !== document.body; node = node.parentElement) {
          const { position } = getComputedStyle(node);
          if (position === 'fixed' || position === 'sticky') return false;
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

  function findSpot(view) {
    const edge = 14;
    const left = view.left + edge;
    const right = view.right - width - edge;
    const top = view.top + edge;
    const bottom = view.bottom - height - edge;
    if (right < left || bottom < top) return;
    const rects = obstaclesIn(view);
    const fits = ({ x, y }) => x >= left && x <= right && y >= top && y <= bottom;
    if (position && fits(position) && hasRoom(position, rects)) return position;

    // Search the margins first, then the middle and intervening gaps.
    const xs = [right, left, (left + right) / 2, (3 * left + right) / 4, (left + 3 * right) / 4];
    const ys = [bottom, top, (top + bottom) / 2, (3 * top + bottom) / 4, (top + 3 * bottom) / 4];
    for (const y of ys) {
      for (const x of xs) {
        const spot = { x, y };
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
    const next = covered ? null : findSpot({
      left, top, right: left + (visualViewport?.width ?? document.documentElement.clientWidth),
      bottom: top + (visualViewport?.height ?? document.documentElement.clientHeight),
    });
    if (!next) {
      rig.dataset.motion = 'idle';
      host.style.setProperty('visibility', 'hidden', 'important');
      return;
    }
    const moved = position && position !== next;
    if (position !== next) {
      host.style.setProperty('left', next.x + 'px', 'important');
      host.style.setProperty('top', next.y + 'px', 'important');
    }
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
