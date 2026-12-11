import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatReport, judge } from '../extension/verdict.js';

test('isolated chips and buttons stay below their evidence thresholds', () => {
  const report = judge({ counts: { pills: 2, ctas: 1, cards: 2 }, sampled: 23 });
  assert.equal(report.score, 0);
  assert.equal(report.art, 'quiet');
  assert.deepEqual(report.evidence, []);
});

test('clues have bounded weights and can reach 100 points', () => {
  const counts = { gradients: 1000, glass: 1, pills: 3, cards: 6, sparkles: 1, phrases: 4, ctas: 3 };
  const report = judge({ counts, sampled: 200 });
  assert.equal(report.score, 100);
  assert.equal(report.art, 'joust');
  assert.equal(report.evidence[0].key, 'phrases');
  assert.equal(report.evidence.find(clue => clue.key === 'gradients').count, 1000);
});

test('isolated clues contribute a quarter of their full points at the threshold', () => {
  const rules = [
    ['gradients', 1, 15], ['glass', 1, 17], ['pills', 3, 12], ['cards', 3, 16],
    ['sparkles', 1, 12], ['phrases', 1, 18], ['ctas', 2, 10],
  ];
  for (const [key, threshold, points] of rules) {
    assert.equal(judge({ counts: { [key]: threshold - 1 }, sampled: 15 }).score, 0, key);
    for (const count of [threshold, threshold + 5]) {
      const report = judge({ counts: { [key]: count }, sampled: 15 });
      assert.equal(report.score, Math.floor(points / 4), key);
      assert.deepEqual(report.evidence.map(clue => [clue.key, clue.count, clue.points]), [[key, count, Math.floor(points / 4)]]);
    }
  }
});

test('the cases separate lone styling, partial support and clustered clues', () => {
  const examples = [
    [{ gradients: 1, glass: 1, pills: 3, cards: 3, ctas: 2 }, 16, 'Case dismissed'],
    [{ glass: 1, phrases: 1, sparkles: 1, ctas: 2 }, 28, 'A few tells'],
    [{ glass: 1, phrases: 1, pills: 3, sparkles: 1 }, 59, 'A few tells'],
    [{ glass: 1, phrases: 1, gradients: 1, ctas: 2 }, 60, 'Nitpick has questions'],
  ];
  for (const [counts, score, label] of examples) {
    const report = judge({ counts, sampled: 20 });
    assert.equal(report.score, score);
    assert.equal(report.label, label);
    if (score === 59) assert.deepEqual(report.evidence.map(clue => clue.key), ['phrases', 'glass', 'pills', 'sparkles']);
  }
});

test('a shared report describes the design score without guessing authorship', () => {
  const report = judge({ counts: { phrases: 1, glass: 1 }, sampled: 50, hostname: 'court.example' });
  assert.equal(report.art, 'quiet');
  const copied = formatReport('court.example', report);
  assert.match(copied, /court\.example\nCase dismissed \(17\/100 on the vibe scale\)/);
  assert.match(copied, /Frosted panels × 1/);
  assert.match(copied, /I halved the points/);
  assert.match(copied, /A silly score for the stuff I could see on this page/);
});

test('roasts repeat on the same page and vary across different pages', () => {
  const counts = { gradients: 1, glass: 1, phrases: 1, ctas: 2 };
  const jokes = new Set();
  for (const hostname of ['one.example', 'two.example', 'three.example', 'four.example', 'five.example']) {
    const page = { counts, hostname, sampled: 20 };
    const first = judge(page);
    assert.equal(judge(page).roast, first.roast);
    assert.ok(formatReport(hostname, first).includes(first.roast));
    jokes.add(first.roast);
  }
  assert(jokes.size > 1);
});
