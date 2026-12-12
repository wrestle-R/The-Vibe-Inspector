import { placeDuncan } from './companion.js';
import { mountPopup } from './popup-view.js';
import { duncanModel } from './rig.js';

const api = globalThis.browser ?? globalThis.chrome;
let rigStyles;
let request = 0;
const stylesheets = ['rig.css', 'rig-jump.css'];

async function syncDuncan(tab, show) {
  const revision = ++request;
  try {
    const styles = show ? await (rigStyles ??= Promise.all(stylesheets.map(file =>
      fetch(api.runtime.getURL(file)).then(response => response.text())
    )).then(parts => parts.join('\n'))) : null;
    if (revision !== request) return;
    await api.scripting.executeScript({
      target: { tabId: tab.id },
      func: placeDuncan,
      args: [show ? duncanModel('jumper') : null, { expectedUrl: tab.url.split('#')[0], styles }],
    });
  } catch {
    // The page may have navigated or may disallow extension scripts.
  }
}

mountPopup(api, syncDuncan);
