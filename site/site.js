import { placeDuncan } from './popup/companion.js';
import { duncanModel } from './popup/rig.js';

const stage = document.querySelector('.hero-rig');
let actor = placeDuncan(duncanModel('mounted', 'gallop'), stage);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const poses = { stroll: 'walker', jump: 'jumper', joust: 'mounted', swing: 'guard', block: 'guard' };
const labels = {
  jumper: 'Sir Duncan the Critic in his standing armor.',
  walker: 'Sir Duncan the Critic in his walking stance.',
  mounted: 'Sir Duncan the Critic with his lance on Nitpick, his armored horse.',
  guard: 'Sir Duncan the Critic holding his sword and shield.',
};

for (const button of document.querySelectorAll('[data-action]')) {
  button.addEventListener('click', () => {
    const motion = button.dataset.action;
    const pose = poses[motion];
    const action = reducedMotion.matches ? 'idle' : motion;
    if (actor.dataset.pose === pose) {
      actor.removeAttribute('data-arrived');
      actor.dataset.motion = action;
    }
    else actor = placeDuncan(duncanModel(pose, action), stage);

    stage.setAttribute('aria-label', labels[pose]);
  });
}

const demo = document.getElementById('demo');
const frame = demo.querySelector('iframe');
let frameObserver;

frame.addEventListener('load', () => {
  frameObserver?.disconnect();
  const popup = frame.contentDocument;
  if (!popup?.body || !frame.hasAttribute('src')) return;

  const fit = () => { frame.style.height = Math.ceil(popup.body.getBoundingClientRect().height) + 'px'; };
  frameObserver = new ResizeObserver(fit);
  frameObserver.observe(popup.body);
  fit();
  popup.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && demo.open) demo.close();
  });
});

for (const trigger of document.querySelectorAll('[data-dialog]')) {
  trigger.addEventListener('click', () => {
    const dialog = document.getElementById(trigger.dataset.dialog);
    if (dialog === demo && !frame.hasAttribute('src')) frame.src = 'popup/popup.html';
    dialog.showModal();
  });
}
