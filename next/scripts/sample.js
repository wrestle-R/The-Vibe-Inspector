import { mountPopup } from './popup-view.js';

const hostname = 'sample.example';
const page = {
  hostname,
  sampled: 36,
  counts: { gradients: 2, pills: 4, cards: 3, phrases: 2, ctas: 2 },
};

mountPopup({
  tabs: {
    query: async () => [{ id: 1, url: 'https://' + hostname }],
  },
  scripting: {
    executeScript: async () => [{ result: page }],
  },
});
