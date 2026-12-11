import { rigArt } from './rig-art.js';
import { guardArt } from './guard-art.js';
import { handArt } from './hand-art.js';

const legs = [
  ['right-thigh', [['right-shin', [['right-boot']]], ['right-knee']]],
  ['left-thigh', [['left-shin', [['left-boot']]], ['left-knee']]],
];

const standing = [
  ...legs,
  ['torso', [['folded-gloves'], ['head', [['jaw']]]]],
];

const movingLeg = side => [
  side + '-thigh', [
    [side + '-shin', [[side + '-cuff'], [side + '-boot']]],
    [side + '-knee'],
  ],
];

const locomotion = [
  ['far-arm', [
    ['far-sleeve'], ['far-sleeve-fill'],
    ['sword-upper', [['sword-forearm', [['far-hand']]]]],
  ]],
  ['far-step', [movingLeg('right')]],
  ['near-step', [movingLeg('left')]],
  ['torso', [
    ['torso-lower'], ['cuirass'], ['head', [['jaw']]],
    ['near-sleeve'], ['near-sleeve-fill'],
    ['shield-upper', [['shield-forearm', [['near-hand']]]]],
  ]],
];

const layout = {
  knight: standing,
  jumper: locomotion,
  walker: locomotion,
  guard: [
    ['fighter', [
      movingLeg('right'),
      movingLeg('left'),
      ['torso', [
        ['torso-lower'], ['cuirass'],
        ['head', [['jaw']]],
        ['sword-upper', [['sword-forearm', [['sword-hand', [['sword'], ['sword-knuckles']]]]]]],
        ['shield-upper', [['shield-forearm', [['shield', [['shield-art']]]]]]],
      ]],
    ]],
  ],
  mounted: [
    ['tail'],
    ['fore-far-thigh', [['fore-far-shin', [['fore-far-hoof']]]]],
    ['rear-far-thigh', [['rear-far-shin', [['rear-far-hoof']]]]],
    ['fore-near-thigh', [['fore-near-shin', [['fore-near-hoof']]]]],
    ['rear-near-thigh', [['rear-near-shin', [['rear-near-hoof']]]]],
    ['saddle'],
    ['muzzle', [['nitpick-eyes']]],
    ['rider', [['visor', [['visor-eyes']]], ['lance-arm', [['lance-glove']]], ['lance-pauldron']]],
  ],
};

const armoredArt = {
  ...rigArt.knight,
  ...guardArt,
  'torso-lower': rigArt.knight.torso,
  'left-cuff': rigArt.knight['left-boot'],
  'right-cuff': rigArt.knight['right-boot'],
};

const walkingArt = {
  ...armoredArt,
  'far-step': [],
  'near-step': [],
  'far-arm': [],
  'far-sleeve': [],
  'far-sleeve-fill': [],
  'near-sleeve': [],
  'near-sleeve-fill': [],
  'shield-upper': [
    ['#aaa59c', 'M20 98Q24 88 31 89Q38 90 40 97L39 105Q31 102 21 110Z'],
    ['#cec8bd', 'M21 100Q25 90 33 91Q37 92 38 96Q29 95 22 103Z'],
    ['#8c857b', 'M20 112Q27 106 37 108L35 116Q28 113 19 119Z'],
  ],
  'sword-upper': [
    ['#aaa59c', 'M87 91Q92 84 99 87Q107 90 110 100L108 107Q99 103 92 107Z'],
    ['#cec8bd', 'M89 92Q97 86 103 93L107 100Q100 95 92 97Z'],
    ['#8c857b', 'M94 110Q101 105 111 108L113 116Q105 113 97 118Z'],
  ],
  'shield-forearm': [
    ['#a9a49b', 'M19 137Q23 133 26 135L35 154Q36 157 32 159L27 159L24 154Z'],
    ['#d1c9bc', 'M20 138L23 137L29 154L27 155Z'],
    ['#716358', 'M26 156Q31 156 35 153L36 157Q33 162 27 161Z'],
  ],
  'sword-forearm': [
    ['#a9a49b', 'M107 135Q110 131 115 134L127 153Q127 158 122 160L118 159L114 154Z'],
    ['#d1c9bc', 'M108 136L111 134L121 153L118 154Z'],
    ['#716358', 'M117 157Q123 157 126 153L128 156Q126 160 121 162Z'],
  ],
  'near-hand': handArt.near,
  'far-hand': handArt.far,
};

// Only the hand regions are overpainted. Neck, face, lance and armor retain
// their original colors; these small overlays follow their existing joints.
function leatherPaint(paths) {
  return paths.flatMap(([color, path]) => {
    const [r, g, b] = color.slice(1).match(/../g).map(value => parseInt(value, 16));
    if (r < 180 || g < 140 || r - g < 14 || g - b < 10) return [];
    return [[r > 225 ? '#9b7655' : '#654b37', path]];
  });
}

const glovedArt = {
  knight: { ...rigArt.knight, 'folded-gloves': leatherPaint(rigArt.knight.torso) },
  mounted: { ...rigArt.mounted, 'lance-glove': leatherPaint(rigArt.mounted['lance-arm']) },
};

export function duncanModel(pose, motion = 'idle') {
  const art = pose === 'guard'
    ? { ...armoredArt, ...rigArt.shield }
    : pose === 'walker' || pose === 'jumper' ? walkingArt : glovedArt[pose];
  function paintPart([name, children = []]) {
    return [name, art[name], children.map(paintPart)];
  }
  return { pose, motion, pieces: layout[pose].map(paintPart) };
}
