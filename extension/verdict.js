const clues = [
  ['gradients', 1, 15, 'Gradient backgrounds', 'Color blends detected on sampled page elements.'],
  ['glass', 1, 17, 'Frosted panels', 'Elements use a blur on the content behind them.'],
  ['pills', 3, 12, 'Pill-shaped controls', 'Rounded buttons, links, or badges show up repeatedly.'],
  ['cards', 3, 16, 'Matching card grids', 'Similar rounded cards appear together in a grid or row.'],
  ['sparkles', 1, 12, 'Sparkly copy', 'Headings, controls, or paragraphs contain sparkle symbols.'],
  ['phrases', 1, 18, 'Marketing catchphrases', 'The page uses familiar phrases like “supercharge your” or “game-changing”.'],
  ['ctas', 2, 10, 'Repeated sign-up prompts', 'Multiple controls use calls to action like “Get started”.'],
];

const tiers = [
  { minimum: 0, label: 'Quiet on the vibe front', roast: 'I polished my armor for this. All I found was a website.', art: 'quiet' },
  { minimum: 25, label: 'A whiff of vibes', roast: 'There’s a faint smell of landing page in the stables.', art: 'alert' },
  { minimum: 60, label: 'Deep in the vibes', roast: 'I counted the gradients until my horse lost interest.', art: 'joust' },
];

export function judge({ counts, sampled }) {
  const evidence = clues.flatMap(([key, minimum, points, label, detail]) => {
    const count = counts[key] ?? 0;
    return count >= minimum ? [{ key, count, points, label, detail }] : [];
  }).sort((left, right) => right.points - left.points);

  const score = evidence.reduce((total, clue) => total + clue.points, 0);
  const tier = tiers.findLast(({ minimum }) => score >= minimum);
  return { score, evidence, sampled, ...tier };
}

export function formatReport(hostname, report) {
  return [
    'Vibe Inspector',
    hostname,
    report.label + ' (' + report.score + '/100 on the vibe scale)',
    '“' + report.roast + '”',
    ...report.evidence.map(({ label, count }) => '• ' + label + ' × ' + count),
    'A playful score based on visible design patterns.',
  ].join('\n');
}
