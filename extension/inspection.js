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
    throw new InspectionError('Try again to rescan this page. If Firefox still blocks access, open a regular website and reopen Vibe Inspector.');
  }

  if (injection?.error || !injection?.result) {
    throw new InspectionError('Duncan couldn’t read this page yet. Try again once it finishes loading.');
  }
  const page = injection.result;
  if (page.hostname !== hostname) {
    throw new InspectionError('The tab changed during inspection. Reopen Vibe Inspector to scan the new page.');
  }
  if (!page.sampled) {
    throw new InspectionError('There’s no visible page content to inspect yet. Try again after it loads.');
  }
  return { hostname: page.hostname, report: judge(page) };
}
