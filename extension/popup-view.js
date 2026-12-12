import { getHostname, InspectionError, inspectTab } from './inspection.js';
import { formatReport } from './verdict.js';
import { placeDuncan } from './companion.js';
import { duncanModel } from './rig.js';

export function mountPopup(api, syncDuncan) {
  const ui = Object.fromEntries(
    ['about', 'hostname', 'verdict', 'message', 'portrait', 'report', 'score-panel', 'points', 'clues',
      'clue-count', 'clue-note', 'evidence', 'empty', 'inspect', 'copy', 'status', 'feedback', 'mascot']
      .map(id => [id, document.getElementById(id)]),
  );

  let tab;
  let lastInspection;
  let scanning = false;
  let portrait = { pose: 'pair' };

  function renderPortrait() {
    if (!ui.mascot.checked) return;
    const { pose, motion } = portrait;
    const current = ui.portrait.firstElementChild;
    if (pose === 'pair') {
      const illustration = new Image();
      illustration.src = 'assets/duncan-egg.webp';
      illustration.alt = '';
      ui.portrait.replaceChildren(illustration);
    } else if (current?.dataset.pose === pose) current.dataset.motion = motion;
    else placeDuncan(duncanModel(pose, motion), ui.portrait);
  }

  function showDuncan(state, art) {
    if (state === 'ready' || state === 'blocked') {
      portrait = { pose: 'pair' };
    } else if (art === 'joust') {
      portrait = { pose: 'mounted', motion: 'joust' };
    } else if (art === 'alert') {
      portrait = { pose: 'knight', motion: 'talk' };
    } else {
      const motion = state === 'scanning' ? 'walk' : state === 'result' ? 'talk' : 'idle';
      portrait = { pose: state === 'scanning' ? 'walker' : 'knight', motion };
    }
    renderPortrait();
  }

  function showField(state, heading, message, art) {
    document.body.dataset.state = state;
    ui.verdict.textContent = heading;
    ui.message.textContent = message;
    showDuncan(state, art);
  }

  function setFeedback(message) {
    ui.feedback.hidden = !message;
    ui.feedback.textContent = message;
  }

  function makeClue({ label, count, detail, points }) {
    const item = document.createElement('li');
    const row = document.createElement('div');
    const title = document.createElement('strong');
    const weight = document.createElement('span');
    const description = document.createElement('p');

    title.textContent = label + '\u00a0×\u00a0' + count;
    weight.className = 'clue-points';
    weight.textContent = '+' + points + ' pts';
    description.textContent = detail;
    row.append(title, weight);
    item.append(row, description);
    return item;
  }

  function showReport({ hostname, report }) {
    const count = report.evidence.length;
    ui.hostname.textContent = hostname;
    showField('result', report.label, '"' + report.roast + '"', report.art);
    ui.points.textContent = report.score;
    ui['clue-count'].textContent = count === 1 ? '1 design clue' : count + ' design clues';
    ui.evidence.replaceChildren(...report.evidence.map(makeClue));
    ui['clue-note'].hidden = !report.note;
    ui['clue-note'].textContent = report.note;
    ui.clues.hidden = count === 0;
    ui.empty.hidden = count !== 0;
    ui['score-panel'].hidden = false;
    ui.report.hidden = false;
    ui.copy.hidden = false;
    ui.status.textContent = report.label + '. ' + report.score + ' out of 100. '
      + ui['clue-count'].textContent + '.';
  }

  async function runInspection() {
    if (scanning) return;
    scanning = true;
    lastInspection = undefined;
    ui.inspect.setAttribute('aria-disabled', 'true');
    ui.inspect.textContent = 'Inspecting…';
    ui.status.textContent = 'Inspecting the current page.';
    ui['score-panel'].hidden = true;
    ui.report.hidden = true;
    ui.copy.hidden = true;
    ui.copy.textContent = 'Copy report';
    setFeedback('');
    showField('scanning', "I\'m having a look.", "Nitpick is, at best, supervising.", 'scan');

    try {
      lastInspection = await inspectTab(api, tab);
      if (ui.mascot.checked) await syncDuncan?.(tab, true);
      showReport(lastInspection);
    } catch (error) {
      const message = error instanceof InspectionError ? error.message : 'Close the popup and try again.';
      showField('error', 'I lost the page.', message, 'rest');
      ui.status.textContent = 'I lost the page. ' + message;
    } finally {
      scanning = false;
      ui.inspect.removeAttribute('aria-disabled');
      ui.inspect.textContent = lastInspection ? 'Inspect again' : 'Try again';
    }
  }

  async function copyReport() {
    if (!lastInspection) return;
    const { hostname, report } = lastInspection;
    try {
      await navigator.clipboard.writeText(formatReport(hostname, report));
      ui.copy.textContent = 'Copied';
      ui.status.textContent = 'Report copied.';
    } catch {
      setFeedback('The browser blocked the clipboard. Try Copy report again.');
    }
  }

  async function init() {
    try {
      [tab] = await api.tabs.query({ active: true, currentWindow: true });
      const hostname = getHostname(tab);
      if (hostname && tab.id !== undefined) {
        document.body.dataset.state = 'ready';
        ui.hostname.textContent = hostname;
        ui.inspect.disabled = false;
        return;
      }
    } catch {
      // The active browser tab may be unavailable while its window is closing.
    }

    ui.hostname.textContent = 'No website in this tab';
    showField('blocked', "I can\'t read this tab.", "Open a website here and try again.", 'rest');
  }

  function updateMascot() {
    document.body.dataset.mascot = ui.mascot.checked ? 'on' : 'off';
  }

  const mascotPreference = 'vibe-inspector.show-duncan';
  try {
    ui.mascot.checked = localStorage.getItem(mascotPreference) !== 'off';
  } catch {
    // The switch still works for this popup when storage is unavailable.
  }
  updateMascot();
  showDuncan('ready', 'ready');
  ui.mascot.addEventListener('change', () => {
    updateMascot();
    renderPortrait();
    if (getHostname(tab) && tab.id !== undefined) void syncDuncan?.(tab, ui.mascot.checked);
    try {
      localStorage.setItem(mascotPreference, document.body.dataset.mascot);
    } catch {
      // The current popup already reflects the choice.
    }
  });

  ui.inspect.addEventListener('click', runInspection);
  ui.copy.addEventListener('click', copyReport);
  ui.about.addEventListener('toggle', () => {
    ui.about.querySelector('summary').setAttribute('aria-label', ui.about.open ? 'Close help' : 'About this inspection');
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && ui.about.open) {
      event.preventDefault();
      ui.about.open = false;
      ui.about.querySelector('summary').focus();
    }
  });

  void init();
}
