import { rigArt } from './rig-art.js';
import { costumeArt, shoeArt } from './costume-art.js';

const legs = [
  ['right-thigh', [['right-shin', [['right-cuff'], ['right-boot']]], ['right-knee']]],
  ['left-thigh', [['left-shin', [['left-cuff'], ['left-boot']]], ['left-knee']]],
];

// Keep the original crossed arms and hands together with the torso. Only the
// head and lower body articulate during standing, walking and jumping.
const foldedBody = ['torso', [['upper-clothes'], ['mail'], ['folded-gloves'], ['head', [['jaw']]]]];
const movingLeg = side => [
  side + '-thigh', [
    [side + '-shin', [[side + '-cuff'], [side + '-boot']]],
    [side + '-knee'],
  ],
];
const locomotion = [
  ['far-step', [movingLeg('right')]],
  ['near-step', [movingLeg('left')]],
  ['skirt', [['mail-hem']]],
  foldedBody,
];

const layout = {
  knight: [...legs, ['skirt', [['mail-hem']]], foldedBody],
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
    ['rider', [['rider-costume'], ['visor', [['visor-eyes']]], ['lance-arm', [['lance-glove']]], ['lance-pauldron', [['lance-mail']]]]],
  ],
};

// Recolor only the existing hands; the face, neck and armor keep their colors.
function leatherPaint(paths) {
  return paths.flatMap(([color, path]) => {
    const [r, g, b] = color.slice(1).match(/../g).map(value => parseInt(value, 16));
    if (r < 180 || g < 140 || r - g < 14 || g - b < 10) return [[color, path]];
    return [[r > 225 ? '#9b7655' : '#654b37', path]];
  });
}

const knightArt = { ...rigArt.knight, ...shoeArt, torso: [], 'upper-clothes': costumeArt.torso, skirt: costumeArt.skirt, 'mail-hem': [], mail: [], 'folded-gloves': leatherPaint(rigArt.knight.torso) };
const movingArt = {
  ...knightArt,
  'far-step': [],
  'near-step': [],
};
const mountedArt = { ...rigArt.mounted, 'rider-costume': costumeArt['rider-costume'], 'lance-pauldron': costumeArt['lance-pauldron'], 'lance-mail': [], 'lance-glove': leatherPaint(rigArt.mounted['lance-arm']) };

export function duncanModel(pose, motion = 'idle') {
  const art = pose === 'mounted' ? mountedArt
    : pose === 'walker' || pose === 'jumper' ? movingArt : knightArt;
  function paintPart([name, children = []]) {
    return [name, art[name], children.map(paintPart)];
  }
  return { pose, motion, pieces: layout[pose].map(paintPart) };
}
