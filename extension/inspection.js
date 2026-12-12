import { collectPage } from './collect.js';
import { judge } from './verdict.js';

export class InspectionError extends Error {}

export function getHostname(tab) {
  if (!tab?.url) return '';
  try {
    const url = new URL(tab.url);
    return ['http:', 'https:'].includes(url.protocol) ? url.hostname : '';
  } catch {
    return '';
  }
}

export async function inspectTab(api, tab) {
  const hostname = getHostname(tab);
  if (!hostname || tab.id === undefined) {
    throw new InspectionError('Open a website in this tab, then try again.');
  }

  let injection;
  try {
    [injection] = await api.scripting.executeScript({ target: { tabId: tab.id }, func: collectPage });
  } catch {
    throw new InspectionError('Try again. If the browser still blocks it, open a website and reopen the popup.');
  }

  if (injection?.error || !injection?.result) {
    throw new InspectionError('Give the page a second to load, then try again.');
  }
  const page = injection.result;
  if (page.hostname !== hostname) {
    throw new InspectionError('The tab changed while I was looking. Reopen the popup to scan the new page.');
  }
  if (!page.sampled) {
    throw new InspectionError('I could not find anything to read. Try again after the page loads.');
  }
  return { hostname: page.hostname, report: judge(page) };
}
