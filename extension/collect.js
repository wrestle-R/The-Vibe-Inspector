// Firefox sends this function to the active tab by value. Keep it self-contained.
export function collectPage() {
  const counts = { gradients: 0, glass: 0, pills: 0, cards: 0, sparkles: 0, phrases: 0, ctas: 0 };
  const root = document.body;
  if (!root || document.readyState === 'loading') return null;

  const cardGroups = new Map();
  const phrases = new Set();
  const copyPattern = /\b(?:unlock (?:your|the) (?:full )?potential|seamlessly (?:integrate|transform)|game[- ]changing|supercharge your|built for the future|revolutionize the way|in today's (?:fast-paced|digital) world)\b/gi;
  const copySelector = 'h1,h2,h3,p,a,button,[role="button"]';
  const skipSelector = 'script,style,template,noscript,svg,canvas,iframe,form,input,textarea,select,[contenteditable]:not([contenteditable="false"]),[hidden],[inert]';
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
    acceptNode: (element) =>
      element.matches(skipSelector) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });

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
    if (style.backgroundImage.includes('gradient(')) counts.gradients++;
    if (style.backdropFilter.includes('blur(')) counts.glass++;

    const radius = parseFloat(style.borderTopLeftRadius) || 0;
    if (element.matches('a,button,[role="button"],[class*="badge"],[class*="pill"]')
      && box.height <= 70 && box.width >= box.height * 1.5
      && (style.borderTopLeftRadius.endsWith('%') ? radius >= 45 : radius >= box.height * 0.45)) {
      counts.pills++;
    }

    if (element.matches('article,li,section,div') && box.width >= 130 && box.height >= 85
      && radius >= 8 && (parseFloat(style.borderTopWidth) > 0 || style.boxShadow !== 'none')) {
      const parent = element.parentElement;
      const layout = parent && getComputedStyle(parent).display;
      if (layout?.includes('grid') || layout?.includes('flex')) {
        const key = Math.round(box.width / 32);
        const widths = cardGroups.get(parent) ?? new Map();
        widths.set(key, (widths.get(key) ?? 0) + 1);
        cardGroups.set(parent, widths);
      }
    }

    if (element.matches(copySelector) && element.childElementCount <= 5
      && !element.querySelector(copySelector + ',' + skipSelector)) {
      const copy = element.innerText?.slice(0, 280).trim() ?? '';
      for (const match of copy.matchAll(copyPattern)) phrases.add(match[0].toLowerCase());
      if (/[✨✦✧]/u.test(copy)) counts.sparkles++;
      if (element.matches('a,button,[role="button"]')
        && /^(?:get started|try (?:it )?(?:now|for free)|start (?:your )?free trial)[.!]?$/i.test(copy)) {
        counts.ctas++;
      }
    }
  }

  for (const widths of cardGroups.values()) {
    for (const count of widths.values()) {
      if (count >= 3) counts.cards += count;
    }
  }
  counts.phrases = phrases.size;
  return { hostname: location.hostname, counts, sampled };
}
