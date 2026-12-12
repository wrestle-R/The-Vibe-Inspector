// A site may be open before installation. The toolbar can run this bootstrap again.
(() => {
  if (globalThis.trialCompanion) return;
  globalThis.trialCompanion = true;
  const api = globalThis.browser ?? globalThis.chrome;
  let companion;
  let load;
  let revision = 0;

  async function refresh(line) {
    try {
      await sync(line);
      return true;
    } catch {
      // The tab may have navigated or lost extension access while loading the art.
      load = null;
      return false;
    }
  }

  async function sync(line) {
    const request = ++revision;
    const { showDuncan, bubbles } = await api.storage.local.get({ showDuncan: true, bubbles: true });
    if (request !== revision) return;
    if (!showDuncan) {
      companion?.dispose();
      companion = null;
      return;
    }
    load ??= import(api.runtime.getURL('companion.js')).then(module => module.loadCompanion());
    const mount = await load;
    if (request !== revision || !document.body) return;
    companion ??= mount();
    companion.update({ bubbles, line });
  }

  api.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && (changes.showDuncan || changes.bubbles)) void refresh();
  });
  api.runtime.onMessage.addListener((message, sender, respond) => {
    if (message.type !== 'duncan-verdict' || message.url !== location.href.split('#')[0]) return;
    refresh(message.line).then(respond);
    return true;
  });
  window.addEventListener('pageshow', event => { if (event.persisted) void refresh(); });
  void refresh();
})();
