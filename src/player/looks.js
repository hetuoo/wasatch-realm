// Everything the character creator offers, in one place: palettes, option lists, the dice, and how a
// saved look becomes a Character. Profiles save `outfit` (plain numbers/strings) from here.
import * as THREE from 'three';

export const PALETTE = {
  skin: [0xfbe0c8, 0xf4d0b0, 0xf0c09a, 0xe0a882, 0xc68a62, 0xa8724e, 0x8a5a3a, 0x6a4a32, 0x4e3524],
  hair: [0x1a1a1a, 0x2a1a10, 0x5a3a22, 0x8a5a2a, 0xc8a060, 0xf0d890, 0xa04a20, 0xd86a2a, 0xd8d8d8, 0x7a3aa0, 0x3a7ad8, 0xe0609a, 0x3aa86a],
  eyes: [0x2a1f1a, 0x5a3a1e, 0x3a6ab0, 0x3a8a5a, 0x8a7a3a, 0x6a7a8a],
  cloth: [0x8a6a3a, 0x3f8f5a, 0x3f7fd0, 0xc8463a, 0x8a5ad8, 0xe0a020, 0xe06aa0, 0x3aa8a8, 0x6a6a7a, 0x2a2e3a, 0xf2efe6, 0xe07a2a, 0x7ab83a, 0x8a3a3a, 0x2a5a9a],
  pants: [0x5b4a7a, 0x34465e, 0x2a2e3a, 0x5a4a3a, 0x7a6a4a, 0x3a5a3a, 0x8a8a92, 0x6a3a3a, 0x2a4a7a],
  shoes: [0x4a3222, 0x2a2a2e, 0xf0f0f0, 0xc8463a, 0x3f7fd0, 0x7a5a3a, 0xe06aa0],
};
export const HAIR_STYLES = [
  ['short', 'Short'], ['sidepart', 'Side part'], ['buzz', 'Buzz'], ['spiky', 'Spiky'], ['curly', 'Curly'], ['afro', 'Big & round'],
  ['long', 'Long'], ['ponytail', 'Ponytail'], ['pigtails', 'Pigtails'], ['braids', 'Braids'], ['bun', 'Bun'], ['mohawk', 'Mohawk'], ['bald', 'None'],
];
export const TOPS = [['tunic', 'Adventurer tunic'], ['hoodie', 'Hoodie'], ['jacket', 'Jacket'], ['vest', 'Vest'], ['overalls', 'Overalls'], ['dress', 'Dress']];
export const HATS = [
  ['none', '🙂', 'No hat'], ['explorer', '🤠', 'Explorer'], ['cap', '🧢', 'Cap'], ['beanie', '🧶', 'Beanie'], ['cowboy', '🐴', 'Cowboy'],
  ['hood', '🧥', 'Hood'], ['bonnet', '👒', 'Bonnet'], ['wizard', '🧙', 'Wizard'], ['crown', '👑', 'Crown'], ['bow', '🎀', 'Bow'],
  ['headband', '🏃', 'Headband'], ['headphones', '🎧', 'Headphones'], ['flowers', '🌼', 'Flower crown'], ['helmet', '⛑️', 'Knight helmet'], ['bandana', '🏴‍☠️', 'Bandana'],
];
export const GLASSES = [[null, 'None'], ['round', 'Round'], ['square', 'Square'], ['red', 'Red frames'], ['sun', 'Sunglasses']];
export const BEARDS = [[false, 'None'], ['stubble', 'Stubble'], ['mustache', 'Mustache'], ['goatee', 'Goatee'], ['full', 'Full beard']];
export const MOUTHS = [['smile', 'Smile'], ['grin', 'Big grin'], ['calm', 'Calm']];
export const BUILDS = [['slim', 'Slim'], ['regular', 'Regular'], ['sturdy', 'Sturdy']];

// how tall a kid stands at each age (grown-ups are 1.08)
export const heightForAge = (age, parent) => (parent ? 1.08 : age <= 5 ? 0.84 : age <= 7 ? 0.89 : age <= 9 ? 0.93 : age <= 11 ? 0.97 : age <= 13 ? 1.01 : 1.04);

export function defaultLook(parent = false) {
  return {
    skin: PALETTE.skin[2], hair: PALETTE.hair[2], hairStyle: 'short', eyes: PALETTE.eyes[0], mouth: 'smile', freckles: false, blush: false, glasses: null, beard: false,
    build: 'regular', height: parent ? 1.08 : 0.93, top: parent ? 'jacket' : 'tunic', tunic: 0x3f7fd0, accent: 0xf2efe6, pants: PALETTE.pants[1], boots: PALETTE.shoes[0],
    hat: parent ? 'cap' : 'explorer', hatColor: parent ? 0x2a2e3a : 0x8a6a3a, scarf: null, pack: true, cape: 0xc8463a,
  };
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export function randomLook(parent = false, age = 8) {
  const L = defaultLook(parent);
  Object.assign(L, {
    skin: pick(PALETTE.skin), hair: Math.random() < 0.85 ? pick(PALETTE.hair.slice(0, 9)) : pick(PALETTE.hair), hairStyle: pick(HAIR_STYLES)[0],
    eyes: pick(PALETTE.eyes), mouth: pick(MOUTHS)[0], freckles: Math.random() < 0.3, blush: Math.random() < 0.3, glasses: Math.random() < 0.25 ? pick(GLASSES.slice(1))[0] : null,
    build: pick(BUILDS)[0], top: pick(TOPS)[0], tunic: pick(PALETTE.cloth), accent: pick(PALETTE.cloth), pants: pick(PALETTE.pants), boots: pick(PALETTE.shoes),
    hat: Math.random() < 0.3 ? 'none' : pick(HATS)[0], hatColor: pick(PALETTE.cloth), scarf: Math.random() < 0.25 ? pick(PALETTE.cloth) : null,
    beard: parent && Math.random() < 0.4 ? pick(BEARDS.slice(1))[0] : false, height: heightForAge(age, parent),
  });
  if (L.hairStyle === 'bald' && !parent) L.hairStyle = 'short';
  return L;
}

const darker = (c, k = 0.7) => new THREE.Color(c).multiplyScalar(k).getHex();
// saved look (old profiles had only tunic/hair/skin/hat) -> Character outfit
export function toCharacter(o = {}, parent = false) {
  const L = { ...defaultLook(parent), ...o };
  if (o.height == null) L.height = parent ? 1.08 : 1;
  return {
    skin: L.skin, hair: L.hair, hairStyle: L.hairStyle, eyes: L.eyes, mouth: L.mouth, freckles: L.freckles, blush: L.blush, glasses: L.glasses, beard: L.beard,
    build: L.build, height: L.height, top: L.top, tunic: L.tunic, tunicDark: darker(L.tunic), accent: L.accent, pants: L.pants, boots: L.boots,
    hat: L.hat, hatColor: L.hatColor, scarf: L.scarf, pack: L.pack ? 0x9a6b3c : false, cape: L.cape,
    ...Object.fromEntries(Object.entries(o).filter(([k]) => k.startsWith('g_'))),   // worn gear (game/gear.js)
  };
}
