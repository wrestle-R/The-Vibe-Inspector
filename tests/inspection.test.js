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
  assert.equal(inspected.report.score, 15);
  assert.equal(inspected.report.evidence.length, 1);
});

test('a changed or unreadable page returns a recoverable error', async () => {
  await assert.rejects(
    inspectTab(mockAPI({ result: { hostname: 'new.example', sampled: 1 } }), tab),
    /tab changed/,
  );
  await assert.rejects(inspectTab(mockAPI({ result: null }), tab), /finishes loading/);
  await assert.rejects(inspectTab(mockAPI({ result: { hostname: 'court.example', sampled: 0 } }), tab), /no visible/);
  await assert.rejects(inspectTab(mockAPI(undefined), { id: 3, url: 'about:blank' }), InspectionError);
  await assert.rejects(inspectTab({
    scripting: { executeScript: async () => { throw new Error('missing permission'); } },
  }, tab), /Firefox couldn’t let Duncan read/);
});
