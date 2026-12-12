import { rigArt } from './rig-art.js';
import { costumeArt, shoeArt } from './costume-art.js';

const legs = [
  ['right-thigh', [['right-shin', [['right-cuff'], ['right-boot']]], ['right-knee']]],
  ['left-thigh', [['left-shin', [['left-cuff'], ['left-boot']]], ['left-knee']]],
];

// Keep the original crossed arms and hands together with the torso. Only the
// head and lower body articulate during standing, walking and jumping.
const foldedBody = ['torso', [['upper-clothes'], ['mail'], ['folded-gloves'], ['head', [['fringe'], ['jaw']]]]];
const movingLeg = side => [
  side + '-thigh', [
    [side + '-shin', [[side + '-cuff'], [side + '-boot']]],
    [side + '-knee'],
  ],
];
const garment = ['skirt', [['mail-hem'], ['fold']]];
const locomotion = [
  ['cloak'],
  ['far-step', [movingLeg('right')]],
  ['near-step', [movingLeg('left')]],
  garment,
  foldedBody,
];

const layout = {
  knight: [['cloak'], ...legs, garment, foldedBody],
  jumper: locomotion,
  walker: locomotion,
  mounted: [
    ['tail'],
    ['fore-far-thigh', [['fore-far-shin', [['fore-far-hoof']]]]],
    ['rear-far-thigh', [['rear-far-shin', [['rear-far-hoof']]]]],
    ['fore-near-thigh', [['fore-near-shin', [['fore-near-hoof']]]]],
    ['rear-near-thigh', [['rear-near-shin', [['rear-near-hoof']]]]],
    ['saddle', [['saddle-art']]],
    ['muzzle', [['nitpick-eyes']]],
    ['saddle-blanket'],
    ['saddle-seat'],
    ['riding-leg', [['riding-shoe'], ['riding-stirrup']]],
    ['riding-skirt', [['riding-hem']]],
    ['rider', [
      ['riding-cloak'],
      ['rider-costume'],
      ['lance-arm', [['arm-art'], ['riding-sleeve', [['lance-mail']]]]],
      ['riding-mantle'],
      ['visor', [['visor-eyes']]],
      ['riding-shield'],
    ]],
  ],
};

// Recolor only the existing hands; the face, neck and armor keep their colors.
function leatherPaint(paths) {
  return paths.map(([color, path]) => {
    const [r, g, b] = color.slice(1).match(/../g).map(value => parseInt(value, 16));
    if (r < 180 || g < 140 || r - g < 14 || g - b < 10) return [color, path];
    return [r > 225 ? '#9b7655' : '#654b37', path];
  });
}

const knightArt = {
  ...rigArt.knight,
  ...shoeArt,
  torso: [],
  'upper-clothes': costumeArt.torso,
  skirt: costumeArt.skirt,
  fold: costumeArt.fold,
  cloak: costumeArt.cloak,
  fringe: costumeArt.fringe,
  'mail-hem': [],
  mail: [],
  'folded-gloves': costumeArt['folded-gloves'],
};
const movingArt = {
  ...knightArt,
  'far-step': [],
  'near-step': [],
};
const mountedArt = {
  ...rigArt.mounted,
  saddle: [],
  'saddle-art': rigArt.mounted.saddle,
  rider: [],
  visor: costumeArt.visor,
  'visor-eyes': costumeArt['visor-eyes'],
  'lance-arm': [],
  'saddle-blanket': costumeArt['saddle-blanket'],
  'saddle-seat': costumeArt['saddle-seat'],
  'riding-leg': costumeArt['riding-leg'],
  'riding-shoe': shoeArt['right-boot'],
  'riding-stirrup': costumeArt['riding-stirrup'],
  'riding-skirt': costumeArt['riding-skirt'],
  'riding-hem': [],
  'riding-cloak': costumeArt['riding-cloak'],
  'rider-costume': costumeArt['rider-costume'],
  'riding-mantle': costumeArt['riding-mantle'],
  'riding-sleeve': costumeArt['riding-sleeve'],
  'lance-mail': [],
  'arm-art': leatherPaint(rigArt.mounted['lance-arm']),
  'riding-shield': rigArt.shield['shield-art'],
};

export function companionModel() {
  const model = duncanModel('jumper');
  model.pieces.push(['shield', [], [['shield-art', rigArt.shield['shield-art'], []]]]);
  return model;
}

export function duncanModel(pose, motion = 'idle') {
  const art = pose === 'mounted' ? mountedArt
    : pose === 'walker' || pose === 'jumper' ? movingArt : knightArt;
  function paintPart([name, children = []]) {
    return [name, art[name], children.map(paintPart)];
  }
  return { pose, motion, pieces: layout[pose].map(paintPart) };
}
