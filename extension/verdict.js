import { verdictCopy } from './roasts.js';

const clues = [
  ['gradients', 1, 15, 'Gradient backgrounds', 'Big background, two or more visible colors. Nitpick counted.'],
  ['glass', 1, 17, 'Frosted panels', 'See-through panels with a blur behind them.'],
  ['pills', 3, 12, 'Pill-shaped controls', 'At least three buttons or badges rounded at both ends.'],
  ['cards', 3, 16, 'Matching card rows', 'Three or more cards with similar widths and corners in the same layout.'],
  ['sparkles', 1, 12, 'Sparkles in the copy', 'A heading, paragraph or control has an actual sparkle in it.'],
  ['phrases', 1, 18, 'Landing-page copy', 'Familiar lines like "supercharge your" or "built for the future".'],
  ['ctas', 2, 10, 'Repeated sign-up prompts', 'More than one control says things like "Get started" or "Join the waitlist".'],
];

export function judge({ counts, sampled, hostname, isTrialLandingPage }) {
  const matches = clues.filter(([key, minimum]) => (counts[key] ?? 0) >= minimum);
  const layoutClues = matches.filter(([key]) => ['gradients', 'glass', 'pills', 'cards'].includes(key)).length;
  const copyClues = new Set(matches.map(([key]) => key));
  const campaignCopy = copyClues.has('phrases') || (copyClues.has('sparkles') && copyClues.has('ctas'));
  const weight = campaignCopy && layoutClues >= 2 ? 1 : campaignCopy && layoutClues === 1 ? 0.5 : 0.25;
  const evidence = matches.map(([key, , points, label, detail]) => ({
    key, count: counts[key], points: Math.floor(points * weight), label, detail,
  })).sort((left, right) => right.points - left.points);
  const score = evidence.reduce((total, clue) => total + clue.points, 0);
  const art = score >= 60 ? 'joust' : score >= 25 ? 'alert' : 'quiet';
  const note = weight === 1 ? '' : weight === 0.5
    ? 'I halved the points. The copy had company, but only one layout clue.'
    : 'I gave these a quarter of the points. On their own, they say very little.';
  return {
    score, evidence, sampled, art, note,
    ...verdictCopy({ score, hostname, isTrialLandingPage, evidence }),
  };
}

export function formatReport(hostname, report) {
  return [
    'Trial of Seven Vibes',
    hostname,
    report.label + ' (' + report.score + '/100 on the vibe scale)',
    'Sir Duncan the Critic',
    '"' + report.roast + '"',
    ...report.evidence.map(({ label, count, points }) => '• ' + label + ' × ' + count + ' (+' + points + ')'),
    report.evidence.length ? report.note : '',
    'A silly score for the stuff I could see on this page.',
  ].filter(Boolean).join('\n');
}
