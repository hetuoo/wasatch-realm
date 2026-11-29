// Words and pictures for the rune doors (learn/do/runes.js). Every word here has a picture, so a child who can't
// read yet can still answer by picture, and Skye says every prompt out loud (the sentences are pre-recorded).
export const PICS = {
  ant: '🐜', bat: '🦇', bear: '🐻', bed: '🛏️', bee: '🐝', bus: '🚌', cat: '🐱', cow: '🐮', cup: '🥤', dog: '🐶', duck: '🦆',
  egg: '🥚', fish: '🐟', fox: '🦊', frog: '🐸', goat: '🐐', hat: '🎩', hen: '🐔', igloo: '🛖', jam: '🍯', key: '🔑',
  kite: '🪁', lion: '🦁', map: '🗺️', moon: '🌙', nest: '🪺', owl: '🦉', pig: '🐷', queen: '👑', rain: '🌧️', sun: '☀️',
  tree: '🌳', umbrella: '☂️', van: '🚐', web: '🕸️', box: '📦', yarn: '🧶', zebra: '🦓', boat: '⛵', cake: '🎂', bike: '🚲',
  coin: '🪙', book: '📖', phone: '📱', knee: '🦵', lamb: '🐑', star: '⭐', ring: '💍', sock: '🧦', mop: '🧹', net: '🥅',
  rope: '🪢', bone: '🦴', seed: '🌱', cube: '🧊', toy: '🧸', cloud: '☁️', paw: '🐾', chair: '🪑', watch: '⌚', bridge: '🌉',
  cheese: '🧀', thumb: '👍', giant: '🧌', city: '🏙️', ice: '🧊', rabbit: '🐰', pumpkin: '🎃', basket: '🧺', rainbow: '🌈',
  tiger: '🐯', robot: '🤖', sunflower: '🌻', snowman: '⛄', cupcake: '🧁', pancake: '🥞', football: '⚽', starfish: '⭐',
};
// short-vowel words for "which vowel is missing?" (c_t)
export const CVC = ['cat', 'bat', 'hat', 'map', 'jam', 'van', 'bed', 'hen', 'net', 'web', 'pig', 'fox', 'box', 'mop', 'sock', 'bus', 'sun', 'cup', 'duck'];
export const SIGHT = [['the', 'a', 'and', 'is', 'it', 'to', 'I', 'my', 'go', 'up'], ['can', 'see', 'we', 'you', 'look', 'said', 'here', 'play', 'like', 'come']];
// spelling by level of r.phonics (letters; level 4 uses syllable tiles)
export const SPELL = [
  ['cake', 'bike', 'rope', 'cube', 'boat', 'rain', 'tree', 'seed', 'kite', 'bone'],
  ['coin', 'toy', 'cloud', 'cow', 'owl', 'moon', 'book', 'paw'],
  ['phone', 'chair', 'watch', 'bridge', 'cheese'],
  ['knee', 'lamb', 'thumb', 'city', 'giant', 'ice'],
  [['rab', 'bit', 'rabbit'], ['pump', 'kin', 'pumpkin'], ['bas', 'ket', 'basket'], ['rain', 'bow', 'rainbow'], ['ti', 'ger', 'tiger'], ['ro', 'bot', 'robot']],
  ['because', 'friend', 'said', 'again', 'enough', 'often', 'people', 'answer'],
];
export const COMPOUND = [['sun', 'flower'], ['snow', 'man'], ['cup', 'cake'], ['pan', 'cake'], ['foot', 'ball'], ['star', 'fish'], ['rain', 'bow']];
// prefix / suffix builds: [part, part, meaning]
export const AFFIX = [
  [['un', 'happy', 'not happy'], ['re', 'do', 'do again'], ['un', 'lock', 'open a lock'], ['pre', 'heat', 'heat before'], ['re', 'fill', 'fill again'], ['un', 'kind', 'not kind']],
  [['hope', 'ful', 'full of hope'], ['help', 'less', 'without help'], ['quick', 'ly', 'in a quick way'], ['teach', 'er', 'a person who teaches'], ['fear', 'less', 'without fear'], ['play', 'ful', 'full of play']],
  [['dis', 'like', 'not like'], ['mis', 'spell', 'spell wrong'], ['read', 'able', 'can be read'], ['kind', 'ness', 'being kind'], ['dis', 'agree', 'not agree'], ['wash', 'able', 'can be washed']],
];
export const DECOY_PARTS = ['un', 're', 'pre', 'dis', 'mis', 'ful', 'less', 'ly', 'er', 'able', 'ness', 'est'];
export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
