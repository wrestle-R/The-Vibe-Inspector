// Firefox sends this function to the active tab by value. Keep it self-contained.
export function collectPage() {
  const counts = { gradients: 0, glass: 0, pills: 0, cards: 0, sparkles: 0, phrases: 0, ctas: 0 };
  const root = document.body;
  if (!root || document.readyState === 'loading') return null;

  const cardGroups = new Map();
  const parentLayouts = new WeakMap();
  const phrases = new Set();
  const copyPattern = /\b(?:unlock (?:your|the) (?:full )?potential|seamlessly (?:integrate|transform)|game[- ]changing|supercharge your|built for the future|revolutionize the way|in today's (?:fast-paced|digital) world|take (?:your|the) [a-z-]+ to the next level|an all-in-one (?:solution|platform|workspace)|designed for the way you work|effortlessly (?:manage|scale|transform)|your workflow,? reimagined)\b/gi;
  const ctaPattern = /^(?:get started(?: for free)?|try (?:it )?(?:now|for free)|start (?:your )?free trial|join the waitlist|get early access)[.!]?$/i;
  const controlSelector = 'a[href],button,[role="button"]';
  const copySelector = 'h1,h2,h3,p,' + controlSelector;
  const skipSelector = 'script,style,template,noscript,svg,canvas,iframe,form,input,textarea,select,[contenteditable]:not([contenteditable="false"]),[hidden],[inert]';
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
    acceptNode: (element) =>
      element.matches(skipSelector) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });

  function hasColorGradient(image) {
    // Split only at layer boundaries. Computed URL strings can contain gradient-like text.
    const layers = image.replace(/url\("(?:\\.|[^"\\])*"\)/g, 'url()')
      .split(/,\s*(?=(?:url\(|(?:repeating-)?(?:linear|radial|conic)-gradient\())/i);
    return layers.some(layer => {
      if (!/^(linear|radial|conic)-gradient\(/i.test(layer)) return false;
      const colors = layer.match(/\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\)/gi) ?? [];
      const visible = colors.filter(color => !/^rgba\([^)]*,\s*0(?:\.0+)?\)$/i.test(color)
        && !/\/\s*0(?:\.0+)?%?\)$/.test(color));
      return new Set(visible).size >= 2;
    });
  }

  function hasFrostedBackdrop(style) {
    const blur = style.backdropFilter.match(/\bblur\((\d+(?:\.\d+)?)px\)/i);
    if (!blur || Number(blur[1]) < 4) return false;
    // An opaque fill covers the effect. Firefox serializes sRGB alpha as rgba().
    return style.backgroundColor === 'transparent'
      || /^rgba\(/i.test(style.backgroundColor)
      || /\/\s*(?:0(?:\.\d+)?|\.\d+)\s*\)$/.test(style.backgroundColor);
  }

  function isRow(parent) {
    if (!parent) return false;
    if (!parentLayouts.has(parent)) {
      parentLayouts.set(parent, /(?:flex|grid)$/.test(getComputedStyle(parent).display));
    }
    return parentLayouts.get(parent);
  }

  function recordCard(element, style, box, radius) {
    if (!element.matches('article,li,section,div') || box.width < 130 || box.height < 85
      || radius < 4 || (parseFloat(style.borderTopWidth) === 0 && style.boxShadow === 'none')) return;

    const parent = element.parentElement;
    const row = isRow(parent) ? parent
      : parent?.childElementCount === 1 && isRow(parent.parentElement) ? parent.parentElement : null;
    if (!row) return;
    const key = Math.round(box.width / 32) + ':' + Math.round(radius / 2);
    const groups = cardGroups.get(row) ?? new Map();
    groups.set(key, (groups.get(key) ?? 0) + 1);
    cardGroups.set(row, groups);
  }

  let sampled = 0;
  let visited = 0;
  let node = root;
  while (node && visited < 2500 && sampled < 700) {
    visited++;
    const element = node;
    node = walker.nextNode();
    const box = element.getBoundingClientRect();
    if (box.width < 12 || box.height < 12 || box.bottom <= 0 || box.right <= 0) continue;
    if (box.top >= window.innerHeight * 3 || box.left >= window.innerWidth) continue;
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;

    sampled++;
    const style = getComputedStyle(element);
    if (box.width >= 120 && box.height >= 36 && hasColorGradient(style.backgroundImage)) counts.gradients++;
    if (hasFrostedBackdrop(style)) counts.glass++;

    const radius = parseFloat(style.borderTopLeftRadius) || 0;
    if (box.height <= 70 && box.width >= box.height * 1.5
      && (element.matches(controlSelector) || /(?:^|[-_\s])(?:badge|pill|chip)(?:$|[-_\s])/.test(element.className))) {
      const corners = [style.borderTopLeftRadius, style.borderTopRightRadius,
        style.borderBottomLeftRadius, style.borderBottomRightRadius];
      if (corners.every(corner => parseFloat(corner) >= (corner.endsWith('%') ? 45 : box.height * 0.45))) {
        counts.pills++;
      }
    }

    recordCard(element, style, box, radius);

    if (element.matches(copySelector) && element.childElementCount <= 5
      && !element.querySelector(copySelector + ',' + skipSelector)) {
      const copy = element.innerText?.slice(0, 280).trim().replace(/\s+/g, ' ').replaceAll('’', "'") ?? '';
      // A quotation or code example is a poor signal for the page's own sales copy.
      if (!element.closest('blockquote,pre,code')) {
        for (const match of copy.matchAll(copyPattern)) phrases.add(match[0].toLowerCase().replaceAll('-', ' '));
        if (/[✨✦✧]/u.test(copy)) counts.sparkles++;
      }
      if (element.matches(controlSelector) && !element.matches(':disabled,[aria-disabled="true"]') && ctaPattern.test(copy)) {
        counts.ctas++;
      }
    }
  }

  for (const groups of cardGroups.values()) {
    for (const count of groups.values()) {
      if (count >= 3) counts.cards += count;
    }
  }
  counts.phrases = phrases.size;
  const isTrialLandingPage = Boolean(document.head?.querySelector(
    'meta[name="trial-of-seven-vibes"][content="landing"]',
  ));
  return { hostname: location.hostname, counts, sampled, isTrialLandingPage };
}
