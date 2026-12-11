import { getHostname, InspectionError, inspectTab } from './inspection.js';
import { formatReport } from './verdict.js';

const ui = Object.fromEntries(
  ['about', 'hostname', 'verdict', 'message', 'portrait', 'report', 'score-panel', 'points', 'score', 'clues',
    'clue-count', 'evidence', 'empty', 'inspect', 'copy', 'status', 'feedback']
    .map(id => [id, document.getElementById(id)]),
);

let tab;
let lastInspection;
let scanning = false;

function showField(state, heading, message, art) {
  document.body.dataset.state = state;
  ui.verdict.textContent = heading;
  ui.message.textContent = message;
  ui.portrait.src = 'assets/duncan-' + art + '.webp';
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
  showField('result', report.label, '“' + report.roast + '”', report.art);
  ui.points.textContent = report.score;
  ui.score.value = report.score;
  ui.score.textContent = report.score + ' out of 100';
  ui['clue-count'].textContent = count === 1 ? '1 design clue' : count + ' design clues';
  ui.evidence.replaceChildren(...report.evidence.map(makeClue));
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
  showField('scanning', 'Duncan is on the case.', 'Looking for clues in the page’s design and copy.', 'scan');

  try {
    lastInspection = await inspectTab(browser, tab);
    showReport(lastInspection);
  } catch (error) {
    const message = error instanceof InspectionError ? error.message : 'Close the popup and try again.';
    showField('error', 'Inspection interrupted', message, 'rest');
    ui.status.textContent = 'Inspection interrupted. ' + message;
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
    setFeedback('Firefox blocked clipboard access. Try Copy report again.');
  }
}

async function init() {
  try {
    [tab] = await browser.tabs.query({ active: true, currentWindow: true });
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

  ui.hostname.textContent = 'No website available';
  showField('blocked', 'A page beyond my reach.', 'Open a website in this tab, then reopen Vibe Inspector.', 'rest');
}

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
