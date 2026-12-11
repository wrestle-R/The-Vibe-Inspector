// Compare the current collector to a Git revision in the same warmed Firefox page.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { collectPage } from '../extension/collect.js';

const require = createRequire(import.meta.url);
const { firefox } = require(process.env.VIBE_PLAYWRIGHT_MODULE || 'playwright');
const revision = process.argv[2] || '718fc96';
const previousSource = execFileSync('git', ['show', revision + ':extension/collect.js']);
const { collectPage: previous } = await import('data:text/javascript;base64,' + previousSource.toString('base64'));

const cases = {
  quiet: await readFile(new URL('../tests/fixtures/quiet.html', import.meta.url), 'utf8'),
  marketing: await readFile(new URL('../tests/fixtures/vibes.html', import.meta.url), 'utf8'),
  dense: '<style>body{margin:0;line-height:16px}.columns{columns:5}</style><main class="columns">'
    + Array.from({ length: 1200 }, (_, i) => '<div><a href="/notes">Field notes ' + i + '</a></div>').join('')
    + '</main>',
};

const browser = await firefox.launch({ executablePath: process.env.VIBE_FIREFOX || undefined });
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  for (const [name, html] of Object.entries(cases)) {
    await page.setContent(html);
    const countsBefore = (await page.evaluate(previous)).counts;
    assert.deepEqual((await page.evaluate(collectPage)).counts, countsBefore, name);
    const times = await page.evaluate(({ before, after }) => {
      const scans = [new Function('return (' + before + ')')(), new Function('return (' + after + ')')()];
      scans.forEach(scan => { for (let i = 0; i < 20; i++) scan(); });
      const results = [[], []];
      for (let i = 0; i < 30; i++) {
        for (const index of [i % 2, 1 - i % 2]) {
          const start = performance.now();
          for (let j = 0; j < 12; j++) scans[index]();
          results[index].push((performance.now() - start) / 12);
        }
      }
      return results.map(samples => {
        const sorted = samples.toSorted((left, right) => left - right);
        return { median: sorted[15], p95: sorted[28] };
      });
    }, { before: previous.toString(), after: collectPage.toString() });
    console.log(name, JSON.stringify({ before: times[0], after: times[1] }));
  }
} finally {
  await browser.close();
}
