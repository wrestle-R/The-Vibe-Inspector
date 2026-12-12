import { getHostname, InspectionError, inspectTab } from './inspection.js';
import { formatReport } from './verdict.js';

export function mountPopup(api, syncDuncan) {
  const ui = Object.fromEntries(
    ['about', 'hostname', 'verdict', 'message', 'bubbles', 'report', 'score-panel', 'points', 'clues',
      'clue-count', 'clue-note', 'evidence', 'empty', 'inspect', 'copy', 'status', 'feedback', 'mascot']
      .map(id => [id, document.getElementById(id)]),
  );

  let tab;
  let lastInspection;
  let scanning = false;
  function showField(state, heading, message) {
    ui.verdict.closest('section').hidden = false;
    document.body.dataset.state = state;
    ui.verdict.textContent = heading;
    ui.message.textContent = message;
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
    showField('result', report.label, '"' + report.roast + '"');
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
    showField('scanning', "I\'m having a look.", "Nitpick is, at best, supervising.");

    try {
      lastInspection = await inspectTab(api, tab);
      showReport(lastInspection);
      const { score, roast } = lastInspection.report;
      void syncPage(score + '%. ' + roast);
    } catch (error) {
      const message = error instanceof InspectionError ? error.message : 'Close the popup and try again.';
      showField('error', 'I lost the page.', message);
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

  async function syncPage(line) {
    if (!getHostname(tab) || tab.id === undefined) return;
    try {
      const ready = await syncDuncan?.(tab, {
        showDuncan: ui.mascot.checked, bubbles: ui.bubbles.checked, line,
      });
      if (ready === false) throw new Error();
    } catch {
      if (ui.mascot.checked) setFeedback('Duncan couldn’t join this page. Check site access and reload.');
    }
  }

  async function init() {
    try {
      const saved = await api.storage.local.get(['showDuncan', 'bubbles']);
      ui.mascot.checked = saved.showDuncan ?? (localStorage.getItem('vibe-inspector.show-duncan') !== 'off');
      ui.bubbles.checked = saved.bubbles ?? true;
      if (saved.showDuncan === undefined) await api.storage.local.set({ showDuncan: ui.mascot.checked });
    } catch {
      setFeedback('Couldn’t load your settings.');
    }
    ui.mascot.disabled = false;
    ui.bubbles.disabled = !ui.mascot.checked;
    try {
      [tab] = await api.tabs.query({ active: true, currentWindow: true });
      const hostname = getHostname(tab);
      if (hostname && tab.id !== undefined) {
        document.body.dataset.state = 'ready';
        ui.hostname.textContent = hostname;
        ui.inspect.disabled = false;
        if (ui.mascot.checked) void syncPage();
        return;
      }
    } catch {
      // The active browser tab may be unavailable while its window is closing.
    }

    ui.hostname.textContent = 'No website in this tab';
    showField('blocked', "I can\'t read this tab.", "Open a website here and try again.");
  }

  async function changeSettings() {
    ui.bubbles.disabled = !ui.mascot.checked;
    setFeedback('');
    try {
      await api.storage.local.set({ showDuncan: ui.mascot.checked, bubbles: ui.bubbles.checked });
      await syncPage();
    } catch {
      setFeedback('Couldn’t save your settings. Please try again.');
    }
  }

  ui.mascot.addEventListener('change', changeSettings);
  ui.bubbles.addEventListener('change', changeSettings);
  ui.inspect.addEventListener('click', runInspection);
  ui.copy.addEventListener('click', copyReport);
  document.addEventListener('keydown', event => {
    const open = document.querySelector('details[open]');
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      open.open = false;
      open.querySelector('summary').focus();
    }
  });

  void init();
}
