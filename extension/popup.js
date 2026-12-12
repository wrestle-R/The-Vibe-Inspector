import { mountPopup } from './popup-view.js';

const api = globalThis.browser ?? globalThis.chrome;
if (api.runtime?.id) document.documentElement.style.minWidth = 'var(--popup-width)';

// Tabs that predate installation may not have the content script yet.
async function syncDuncan(tab, { line }) {
  const message = { type: 'duncan-verdict', line, url: tab.url.split('#')[0] };
  try {
    return await api.tabs.sendMessage(tab.id, message);
  } catch {
    await api.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
    return api.tabs.sendMessage(tab.id, message);
  }
}

// Firefox may keep new site access pending after an in-place upgrade.
if (api.permissions) {
  const access = document.querySelector('#site-access');
  const sites = { origins: api.runtime.getManifest().content_scripts[0].matches };
  api.permissions.contains(sites).then(granted => { access.hidden = granted; });
  document.querySelector('#grant').addEventListener('click', async () => {
    try {
      if (await api.permissions.request(sites)) access.hidden = true;
    } catch {
      access.querySelector('p').textContent = 'Allow site access in your browser’s extension settings, then reload the page.';
    }
  });
}

mountPopup(api, syncDuncan);
