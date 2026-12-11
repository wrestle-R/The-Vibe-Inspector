const quiet = [
  'I got all the way here and it was just a website. Fair enough.',
  'Found the button on the first try. Nitpick wants a minute.',
  'Case dismissed. I can go back to fixing Bluetooth.',
  'Loads fine. Reads fine. I have spent longer choosing dotfiles.',
  'Nitpick did a lap and found exactly one website.',
  'I brought a lance. They brought a normal link. I may have overprepared.',
];

const mixed = [
  'I see what happened here. A bit like a minimal 45-minute setup.',
  'Couple of clues. Still less suspicious than my first set of dotfiles.',
  'Somewhere in there is a website. Nitpick can almost see it.',
  'There is a whiff of landing page. It could also be the stables.',
  'I can live with this. I once spent half a day picking a window manager.',
];

const high = {
  gradients: [
    'Nitpick counted the gradients. He made me open a second terminal.',
    'The gradient gets its own workspace. Probably two.',
  ],
  glass: [
    'Can somebody polish the glass? I still cannot find the button.',
    'It has more frosted glass than the Bluetooth panel I forgot to install.',
  ],
  pills: [
    'Everything is a pill. I need one with a glass of water.',
    'Nitpick went looking for a corner. I expect him back tomorrow.',
  ],
  cards: [
    'I have seen this grid before. At least on Hyprland I can move the tiles.',
    'Yes, the cards fit. That was also the easy part of my Arch install.',
  ],
  sparkles: [
    'I found the text. Had to wait for the sparkles to settle.',
    'Nitpick thought the sparkles were oats. Rough afternoon for him.',
  ],
  phrases: [
    'Nitpick would like to see the logs.',
    'I think my potential can stay locked.',
    'Supercharged. Does the button work?',
    'Game-changing. Which game, though?',
  ],
  ctas: [
    'Four ways to get started. I would quite like to finish one of them.',
    'I got started and it asked me to get started again. Incredible.',
  ],
};

const russelSites = new Map([
  ['blogs.russel.is-a.dev', 'Read the Arch post. That took hours.'],
  ['blogs.russeldanielpaul.is-a.dev', 'Read the Arch post. That took hours.'],
  ['hyprtrack-delta.vercel.app', 'HyprTrack logged the trial as a break.'],
  ['minecraft.russel.is-a.dev', 'Nitpick checked. Every block was placed.'],
  ['pingly-seven.vercel.app', 'Nitpick got the ping. He just chose to ignore it.'],
  ['russeldanielpaul.is-a.dev', 'Nitpick checked the whole portfolio (again).'],
  ['russeldanielpaul.vercel.app', 'Nitpick checked the whole portfolio (again).'],
  ['spotify.russel.is-a.dev', 'Nitpick put the verdict on the playlist.'],
  ['task-tick-beige.vercel.app', 'Task-tick says I can deal with this tomorrow.'],
]);

export function verdictCopy({ score, hostname = '', isTrialLandingPage, evidence }) {
  if (isTrialLandingPage || russelSites.has(hostname)) {
    const aside = isTrialLandingPage ? 'Nitpick has declined to testify.' : russelSites.get(hostname);
    return {
      label: 'Russel doesnt vibecode',
      roast: 'Please dont doubt the Goats ability. ' + aside,
    };
  }

  const loud = score >= 60;
  const label = loud ? 'Nitpick has questions' : score >= 25 ? 'A few tells' : 'Case dismissed';
  const choices = loud ? high[evidence[0].key] : score >= 25 ? mixed : quiet;
  const seed = hostname + evidence.map(({ key, count }) => key + count).join('');
  // Same page and clues get the same line in the popup and copied report.
  const pick = [...seed].reduce((sum, character) => (sum * 31 + character.codePointAt(0)) >>> 0, 0);
  return { label, roast: choices[pick % choices.length] };
}
