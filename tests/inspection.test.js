import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getHostname, InspectionError, inspectTab } from '../extension/inspection.js';

const tab = { url: 'https://court.example/private?q=secret', id: 3 };
const mockAPI = (result) => ({
  scripting: { executeScript: async (options) => {
    assert.deepEqual(options.target, { tabId: 3 });
    return [result];
  } },
});

test('the popup only displays the hostname of regular sites', () => {
  assert.equal(getHostname(tab), 'court.example');
  for (const url of [undefined, 'file:///private', 'about:addons', 'invalid', 'moz-extension://bogus/']) {
    assert.equal(getHostname({ url }), '');
  }
});

test('a scan reports visible clues on the tab that was opened', async () => {
  const inspected = await inspectTab(mockAPI({ result: {
    hostname: 'court.example',
    counts: { gradients: 2 },
    sampled: 19,
  } }), tab);
  assert.equal(inspected.hostname, 'court.example');
  assert.equal(inspected.report.score, 3);
  assert.equal(inspected.report.evidence.length, 1);
});

test('exact Russel project hostnames get the joke and keep their score and evidence', async () => {
  const hosts = [
    'blogs.russel.is-a.dev', 'blogs.russeldanielpaul.is-a.dev', 'hyprtrack-delta.vercel.app',
    'minecraft.russel.is-a.dev', 'pingly-seven.vercel.app', 'russeldanielpaul.is-a.dev',
    'russeldanielpaul.vercel.app', 'spotify.russel.is-a.dev', 'task-tick-beige.vercel.app',
  ];
  const counts = { gradients: 2, phrases: 1 };
  for (const hostname of hosts) {
    const siteTab = { ...tab, url: 'https://' + hostname + '/guide?private=1' };
    const scanned = await inspectTab(mockAPI({ result: { hostname, counts, sampled: 20 } }), siteTab);
    assert.equal(scanned.report.label, 'Russel doesnt vibecode');
    assert.match(scanned.report.roast, /^Please dont doubt the Goats ability\./);
    assert.equal(scanned.report.score, 16);
    assert.deepEqual(scanned.report.evidence.map(clue => clue.key), ['phrases', 'gradients']);
  }
});

test('the landing page has a bonus joke and lookalike URLs never trigger the host joke', async () => {
  const counts = { gradients: 1 };
  const self = await inspectTab(mockAPI({ result: {
    hostname: 'court.example', counts, sampled: 20, isTrialLandingPage: true,
  } }), tab);
  assert.match(self.report.roast, /Nitpick has declined to testify/);
  assert.equal(self.report.score, 3);

  for (const hostname of ['russeldanielpaul.is-a.dev.example', 'fake.russeldanielpaul.is-a.dev', 'pingly-seven-preview.vercel.app']) {
    const scanned = await inspectTab(mockAPI({ result: {
      hostname, counts, sampled: 20, isTrialLandingPage: false,
    } }), { ...tab, url: 'https://' + hostname + '/russeldanielpaul.is-a.dev?site=pingly-seven.vercel.app' });
    assert.equal(scanned.report.label, 'Case dismissed');
    assert.equal(scanned.report.score, 3);
  }
});

test('a changed or unreadable page returns a recoverable error', async () => {
  await assert.rejects(
    inspectTab(mockAPI({ result: { hostname: 'new.example', sampled: 1 } }), tab),
    /tab changed/,
  );
  await assert.rejects(inspectTab(mockAPI({ result: null }), tab), /page a second to load/);
  await assert.rejects(inspectTab(mockAPI({ result: { hostname: 'court.example', sampled: 0 } }), tab), /find anything to read/);
  await assert.rejects(inspectTab(mockAPI(undefined), { id: 3, url: 'about:blank' }), InspectionError);
  await assert.rejects(inspectTab({
    scripting: { executeScript: async () => { throw new Error('missing permission'); } },
  }, tab), /If the browser still blocks it/);
});
