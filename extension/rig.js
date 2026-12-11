import { rigArt } from './rig-art.js';

const legs = [
  ['right-thigh', [['right-shin', [['right-boot']]], ['right-knee']]],
  ['left-thigh', [['left-shin', [['left-boot']]], ['left-knee']]],
];

// Keep the original crossed arms and hands together with the torso. Only the
// head and lower body articulate during standing, walking and jumping.
const foldedBody = ['torso', [['folded-gloves'], ['head', [['jaw']]]]];
const movingLeg = side => [
  side + '-thigh', [
    [side + '-shin', [[side + '-cuff'], [side + '-boot']]],
    [side + '-knee'],
  ],
];
const locomotion = [
  ['far-step', [movingLeg('right')]],
  ['near-step', [movingLeg('left')]],
  foldedBody,
];

const layout = {
  knight: [...legs, foldedBody],
  jumper: locomotion,
  walker: locomotion,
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

// Recolor only the existing hands; the face, neck and armor keep their colors.
function leatherPaint(paths) {
  return paths.flatMap(([color, path]) => {
    const [r, g, b] = color.slice(1).match(/../g).map(value => parseInt(value, 16));
    if (r < 180 || g < 140 || r - g < 14 || g - b < 10) return [];
    return [[r > 225 ? '#9b7655' : '#654b37', path]];
  });
}

const knightArt = { ...rigArt.knight, 'folded-gloves': leatherPaint(rigArt.knight.torso) };
const movingArt = {
  ...knightArt,
  'far-step': [],
  'near-step': [],
  'left-cuff': rigArt.knight['left-boot'],
  'right-cuff': rigArt.knight['right-boot'],
};
const mountedArt = { ...rigArt.mounted, 'lance-glove': leatherPaint(rigArt.mounted['lance-arm']) };

export function duncanModel(pose, motion = 'idle') {
  const art = pose === 'mounted' ? mountedArt
    : pose === 'walker' || pose === 'jumper' ? movingArt : knightArt;
  function paintPart([name, children = []]) {
    return [name, art[name], children.map(paintPart)];
  }
  return { pose, motion, pieces: layout[pose].map(paintPart) };
}
