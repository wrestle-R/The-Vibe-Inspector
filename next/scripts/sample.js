import { mountPopup } from './popup-view.js';
import { loadCompanion } from './companion.js';

const hostname = 'sample.example';
const page = {
  hostname,
  sampled: 36,
  counts: { gradients: 2, pills: 4, cards: 3, phrases: 2, ctas: 2 },
};

const settings = { showDuncan: true, bubbles: true };
const stage = window.frameElement?.closest('dialog')?.querySelector('.sample-stage');
const mount = stage ? await loadCompanion() : null;
let companion;
mountPopup({
  tabs: { query: async () => [{ id: 1, url: 'https://' + hostname }] },
  scripting: { executeScript: async () => [{ result: page }] },
  storage: { local: {
    get: async () => settings,
    set: async values => Object.assign(settings, values),
  } },
}, (_, options) => {
  if (!mount) return;
  if (!options.showDuncan) {
    companion?.dispose();
    companion = null;
    return;
  }
  companion ??= mount(stage);
  companion.update(options);
});
