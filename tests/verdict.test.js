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

test('a shared report describes the design score without guessing authorship', () => {
  const report = judge({ counts: { phrases: 1, glass: 1 }, sampled: 50 });
  assert.equal(report.art, 'alert');
  const copied = formatReport('court.example', report);
  assert.match(copied, /court\.example\nA whiff of vibes \(35\/100 on the vibe scale\)/);
  assert.match(copied, /Frosted panels × 1/);
  assert.match(copied, /playful score based on visible design patterns/);
});
