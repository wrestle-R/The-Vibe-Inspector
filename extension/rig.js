import { rigArt } from './rig-art.js';
import { guardArt } from './guard-art.js';

const legs = [
  ['right-thigh', [['right-shin', [['right-boot']]], ['right-knee']]],
  ['left-thigh', [['left-shin', [['left-boot']]], ['left-knee']]],
];

const standing = [
  ...legs,
  ['torso', [['head', [['jaw']]]]],
];

const layout = {
  knight: standing,
  jumper: standing,
  walker: [
    ['far-step', [legs[0]]],
    ['near-step', [legs[1]]],
    ['torso', [['head', [['jaw']]]]],
  ],
  guard: [
    ['fighter', [
      ...legs,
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
    ['rider', [['visor', [['visor-eyes']]], ['lance-arm'], ['lance-pauldron']]],
  ],
};

export function duncanModel(pose, motion = 'idle') {
  const art = pose === 'guard'
    ? { ...rigArt.knight, ...guardArt, ...rigArt.shield, 'torso-lower': rigArt.knight.torso }
    : pose === 'walker' ? { ...rigArt.knight, 'far-step': [], 'near-step': [] }
      : pose === 'jumper' ? rigArt.knight : rigArt[pose];
  function paintPart([name, children = []]) {
    return [name, art[name], children.map(paintPart)];
  }
  return { pose, motion, pieces: layout[pose].map(paintPart) };
}
