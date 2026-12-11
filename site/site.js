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
