// The wardrobe: gear you can SEE on your character, most with a power. Every piece upgrades through four tiers
// (bronze → silver → gold → rainbow), RuneScape-style: each tier costs coins AND needs a level (Scholar level for
// students, so learning is the way up; adventurers use their skills' average). Coins come mostly from learning
// (learn/rewards.js). Worn gear rides in the look (g_hat, g_outfit, ...) so other players see it too.
//   slots: hat · outfit · back · feet · hand · pet · trail
//   powers (per tier): speed, jump, glide, light, coins (% more coins from learning), xp (% more skill XP),
//   finder (a pet that brings you coins), def (armour for fights)

export const SLOTS = [
  ['hat', '👑', 'Hats'], ['outfit', '👗', 'Outfits'], ['back', '🦋', 'Wings & tails'], ['feet', '👢', 'Shoes'],
  ['hand', '🪄', 'In your hand'], ['pet', '🐾', 'Pets'], ['trail', '✨', 'Trails'], ['toy', '🧸', 'Toys'],
];
export const TIERS = [
  null,
  { n: 1, name: 'Bronze', color: 0xc8823a, icon: '🥉' },
  { n: 2, name: 'Silver', color: 0xdfe6f0, icon: '🥈' },
  { n: 3, name: 'Gold', color: 0xffd23a, icon: '🥇' },
  { n: 4, name: 'Rainbow', color: 0xff6ad5, icon: '🌈', rainbow: true },
];
export const TIER_PRICE = [0, 1, 3, 8, 20];      // × the piece's base price
export const TIER_LEVEL = [0, 1, 3, 6, 10];      // Scholar level needed for each tier

// look: what to draw (player/gearlook.js). power: { key: [tier1, tier2, tier3, tier4] }. theme: for the shop's shelves.
export const GEAR = {
  // ---------------- hats
  bunny_ears: { slot: 'hat', name: 'Bunny ears', icon: '🐰', theme: 'animal', price: 15, look: 'ears_bunny', power: { coins: [5, 10, 15, 25] }, say: 'Hop hop! More coins!' },
  kitty_ears: { slot: 'hat', name: 'Kitty ears', icon: '🐱', theme: 'animal', price: 15, look: 'ears_kitty', power: { coins: [5, 10, 15, 25] }, say: 'Meow! More coins!' },
  tiara: { slot: 'hat', name: 'Sparkle tiara', icon: '👸', theme: 'sparkle', price: 25, look: 'tiara', power: { coins: [8, 14, 20, 30], light: [0, 0, 4, 8] }, say: 'A sparkly tiara!' },
  flower_crown: { slot: 'hat', name: 'Flower crown', icon: '🌸', theme: 'sparkle', price: 20, look: 'flowers', power: { xp: [5, 10, 15, 25] }, say: 'Pretty flowers!' },
  dino_hood: { slot: 'hat', name: 'Dino hood', icon: '🦖', theme: 'dino', price: 20, look: 'dino_hood', power: { xp: [5, 10, 15, 25] }, say: 'Rawr! A dino hood!' },
  antennae: { slot: 'hat', name: 'Bug antennae', icon: '🐞', theme: 'bug', price: 15, look: 'antennae', power: { coins: [5, 10, 15, 25] }, say: 'Wiggly bug antennae!' },
  explorer_hat: { slot: 'hat', name: 'Explorer hat', icon: '🤠', theme: 'explorer', price: 20, look: 'explorer', power: { xp: [5, 10, 15, 25] }, say: 'Ready to explore!' },
  crown: { slot: 'hat', name: 'Royal crown', icon: '👑', theme: 'sparkle', price: 60, look: 'crown', power: { coins: [10, 18, 26, 40] }, say: 'A real crown!' },

  // ---------------- outfits
  princess_dress: { slot: 'outfit', name: 'Princess dress', icon: '👗', theme: 'sparkle', price: 30, look: { top: 'dress', tunic: 0xf06aa8, accent: 0xffd6ec }, power: { def: [2, 4, 7, 10], coins: [0, 5, 10, 15] }, say: 'A princess dress!' },
  fairy_dress: { slot: 'outfit', name: 'Fairy dress', icon: '🧚', theme: 'sparkle', price: 30, look: { top: 'dress', tunic: 0x8ad8b0, accent: 0xe8fff2 }, power: { def: [2, 4, 7, 10], xp: [0, 5, 10, 15] }, say: 'A fairy dress!' },
  dino_suit: { slot: 'outfit', name: 'Dino suit', icon: '🦕', theme: 'dino', price: 30, look: { top: 'hoodie', tunic: 0x5aa84a, accent: 0xc8e86a, pants: 0x4a8a3a, spikes: 1 }, power: { def: [3, 5, 8, 12] }, say: 'Stomp stomp! A dino suit!' },
  ladybug_suit: { slot: 'outfit', name: 'Ladybug suit', icon: '🐞', theme: 'bug', price: 30, look: { top: 'tunic', tunic: 0xd83a2e, accent: 0x1a1a1a, dots: 1 }, power: { def: [2, 4, 7, 10], coins: [0, 5, 10, 15] }, say: 'Spotty like a ladybug!' },
  bee_suit: { slot: 'outfit', name: 'Bee suit', icon: '🐝', theme: 'bug', price: 30, look: { top: 'tunic', tunic: 0xffc82a, accent: 0x1a1a1a, stripes: 1 }, power: { def: [2, 4, 7, 10], xp: [0, 5, 10, 15] }, say: 'Buzz buzz! A bee suit!' },
  explorer_vest: { slot: 'outfit', name: 'Explorer vest', icon: '🦺', theme: 'explorer', price: 25, look: { top: 'vest', tunic: 0xb08a4a, accent: 0xf2efe6 }, power: { def: [3, 5, 8, 12] }, say: 'Lots of pockets!' },
  puppy_onesie: { slot: 'outfit', name: 'Puppy onesie', icon: '🐶', theme: 'animal', price: 30, look: { top: 'hoodie', tunic: 0xc89a6a, accent: 0xf2e2c8, pants: 0xc89a6a, spots: 1 }, power: { def: [2, 4, 7, 10], coins: [0, 5, 10, 15] }, say: 'Woof! A puppy onesie!' },

  // ---------------- back
  butterfly_wings: { slot: 'back', name: 'Butterfly wings', icon: '🦋', theme: 'bug', price: 40, look: 'wings_butterfly', power: { glide: [1, 2, 3, 4] }, say: 'Wings! Hold jump to float!' },
  fairy_wings: { slot: 'back', name: 'Fairy wings', icon: '🧚', theme: 'sparkle', price: 40, look: 'wings_fairy', power: { glide: [1, 2, 3, 4] }, say: 'Fairy wings! Hold jump to float!' },
  dino_tail: { slot: 'back', name: 'Dino tail', icon: '🦖', theme: 'dino', price: 30, look: 'dino_tail', power: { jump: [1.1, 1.2, 1.3, 1.45] }, say: 'A swishy dino tail! Jump higher!' },
  hero_cape: { slot: 'back', name: 'Hero cape', icon: '🦸', theme: 'explorer', price: 35, look: 'cape', power: { glide: [1, 1, 2, 3], speed: [1.03, 1.05, 1.08, 1.1] }, say: 'A hero cape!' },

  // ---------------- feet
  sparkle_boots: { slot: 'feet', name: 'Sparkle boots', icon: '👢', theme: 'sparkle', price: 25, look: { boots: 0xf06aa8, glow: 1 }, power: { speed: [1.08, 1.14, 1.2, 1.28] }, say: 'Zoom! Sparkle boots!' },
  dino_feet: { slot: 'feet', name: 'Dino feet', icon: '🦶', theme: 'dino', price: 25, look: { boots: 0x5aa84a, claws: 1 }, power: { jump: [1.1, 1.2, 1.3, 1.45] }, say: 'Big dino feet! Jump high!' },
  rain_boots: { slot: 'feet', name: 'Rain boots', icon: '🥾', theme: 'explorer', price: 20, look: { boots: 0xffd23a }, power: { speed: [1.06, 1.1, 1.15, 1.22] }, say: 'Splashy rain boots!' },
  bunny_slippers: { slot: 'feet', name: 'Bunny slippers', icon: '🐇', theme: 'animal', price: 25, look: { boots: 0xffffff, fluffy: 1 }, power: { jump: [1.1, 1.2, 1.3, 1.45] }, say: 'Fluffy bunny slippers!' },

  // ---------------- in your hand
  star_wand: { slot: 'hand', name: 'Star wand', icon: '🪄', theme: 'sparkle', price: 35, look: 'wand', power: { light: [3, 5, 7, 10], coins: [5, 8, 12, 18] }, say: 'A magic star wand!' },
  bug_net: { slot: 'hand', name: 'Bug net', icon: '🥅', theme: 'bug', price: 25, look: 'net', power: { xp: [5, 10, 15, 25] }, say: 'Let’s catch bugs!' },
  dig_shovel: { slot: 'hand', name: 'Fossil shovel', icon: '⛏️', theme: 'dino', price: 25, look: 'shovel', power: { xp: [5, 10, 15, 25] }, say: 'Dig for dino bones!' },
  lantern: { slot: 'hand', name: 'Lantern', icon: '🏮', theme: 'explorer', price: 30, look: 'lantern', power: { light: [6, 9, 12, 16] }, say: 'A glowing lantern!' },
  magnifier: { slot: 'hand', name: 'Magnifying glass', icon: '🔍', theme: 'bug', price: 25, look: 'magnifier', power: { xp: [5, 10, 15, 25] }, say: 'Look closer!' },

  // ---------------- pets (finder: a coin they bring you every few minutes)
  pet_duck: { slot: 'pet', name: 'Duckling', icon: '🐥', theme: 'animal', price: 30, pet: 'duck', power: { finder: [1, 2, 3, 5] }, say: 'Quack! A duckling!' },
  pet_bunny: { slot: 'pet', name: 'Bunny', icon: '🐰', theme: 'animal', price: 30, pet: 'bunny', power: { finder: [1, 2, 3, 5] }, say: 'A fluffy bunny!' },
  pet_kitten: { slot: 'pet', name: 'Kitten', icon: '🐱', theme: 'animal', price: 40, pet: 'kitten', power: { finder: [1, 2, 3, 5] }, say: 'Meow! A kitten!' },
  pet_puppy: { slot: 'pet', name: 'Puppy', icon: '🐶', theme: 'animal', price: 40, pet: 'puppy', power: { finder: [1, 2, 3, 5] }, say: 'Woof! A puppy!' },
  pet_fox: { slot: 'pet', name: 'Fox kit', icon: '🦊', theme: 'animal', price: 50, pet: 'fox', power: { finder: [2, 3, 4, 6] }, say: 'A little fox!' },
  pet_dino: { slot: 'pet', name: 'Baby dino', icon: '🦕', theme: 'dino', price: 60, pet: 'dino', power: { finder: [2, 3, 4, 6] }, say: 'A baby dinosaur!' },
  pet_ladybug: { slot: 'pet', name: 'Big ladybug', icon: '🐞', theme: 'bug', price: 40, pet: 'ladybug', power: { finder: [1, 2, 3, 5] }, say: 'A friendly ladybug!' },
  pet_butterfly: { slot: 'pet', name: 'Butterfly', icon: '🦋', theme: 'bug', price: 40, pet: 'butterfly', power: { finder: [1, 2, 3, 5] }, say: 'A pretty butterfly!' },
  pet_pony: { slot: 'pet', name: 'Sparkle pony', icon: '🦄', theme: 'sparkle', price: 90, pet: 'pony', power: { finder: [3, 4, 5, 8] }, say: 'A sparkle pony!' },

  // ---------------- toys (Y to play; game/toys.js) — tiers: more bubbles, brighter colours, higher kites
  toy_bubbles: { slot: 'toy', name: 'Bubble wand', icon: '🫧', theme: 'sparkle', price: 15, toy: 'bubbles', say: 'Bubbles! Press Y!' },
  toy_ball: { slot: 'toy', name: 'Kickball', icon: '⚽', theme: 'explorer', price: 20, toy: 'ball', say: 'A ball to kick! Press Y!' },
  toy_kite: { slot: 'toy', name: 'Kite', icon: '🪁', theme: 'explorer', price: 35, toy: 'kite', say: 'A kite! Press Y to fly it!' },
  toy_frisbee: { slot: 'toy', name: 'Frisbee', icon: '🥏', theme: 'animal', price: 25, toy: 'frisbee', say: 'Throw it! Your pet will fetch!' },
  toy_sparkler: { slot: 'toy', name: 'Sparkler', icon: '🎇', theme: 'sparkle', price: 15, toy: 'sparkler', say: 'Sparkly! Best at night!' },
  toy_rope: { slot: 'toy', name: 'Jump rope', icon: '🪢', theme: 'explorer', price: 10, toy: 'rope', say: 'Jump! Let’s count!' },

  // ---------------- trails (just for fun)
  trail_sparkles: { slot: 'trail', name: 'Sparkle trail', icon: '✨', theme: 'sparkle', price: 20, trail: 'sparkles', say: 'Sparkles everywhere!' },
  trail_hearts: { slot: 'trail', name: 'Heart trail', icon: '💖', theme: 'sparkle', price: 20, trail: 'hearts', say: 'Little hearts!' },
  trail_rainbow: { slot: 'trail', name: 'Rainbow trail', icon: '🌈', theme: 'sparkle', price: 50, trail: 'rainbow', say: 'A rainbow trail!' },
  trail_dino: { slot: 'trail', name: 'Dino tracks', icon: '🐾', theme: 'dino', price: 20, trail: 'tracks', say: 'Big dino tracks!' },
  trail_butterflies: { slot: 'trail', name: 'Butterfly trail', icon: '🦋', theme: 'bug', price: 30, trail: 'butterflies', say: 'Butterflies follow you!' },
  trail_leaves: { slot: 'trail', name: 'Leaf trail', icon: '🍃', theme: 'explorer', price: 15, trail: 'leaves', say: 'Swirly leaves!' },
};
for (const [id, g] of Object.entries(GEAR)) g.id = id;

export const THEMES = [['all', '⭐', 'Everything'], ['animal', '🐾', 'Animals'], ['sparkle', '✨', 'Sparkly'], ['dino', '🦖', 'Dinos'], ['bug', '🐞', 'Bugs'], ['explorer', '🧭', 'Explorer']];
export const gear = (id) => GEAR[id] || null;
export const priceOf = (id, tier) => Math.round((GEAR[id]?.price || 0) * TIER_PRICE[tier]);
export const levelFor = (tier) => TIER_LEVEL[tier] || 0;
export const POWER_WORDS = {
  speed: (v) => `Run ${Math.round((v - 1) * 100)}% faster`, jump: (v) => `Jump ${Math.round((v - 1) * 100)}% higher`,
  glide: (v) => `Float when you hold jump${v > 1 ? ` (${['', '', 'longer', 'much longer', 'longest'][v]})` : ''}`,
  light: (v) => `Glows in the dark`, coins: (v) => `+${v}% coins from learning`, xp: (v) => `+${v}% skill XP`,
  finder: (v) => `Finds you ${v} coin${v > 1 ? 's' : ''} every few minutes`, def: (v) => `+${v} armour`,
};
export function powersOf(id, tier) {
  const g = GEAR[id]; if (!g?.power) return [];
  return Object.entries(g.power).map(([k, arr]) => [k, arr[tier - 1]]).filter(([, v]) => v);
}

// the player's wardrobe: owned { id: tier }, worn { slot: id }
export class Wardrobe {
  constructor() { this.owned = {}; this.worn = {}; }
  load(o) { this.owned = { ...(o?.owned || {}) }; this.worn = { ...(o?.worn || {}) }; for (const [s, id] of Object.entries(this.worn)) if (!this.owned[id]) delete this.worn[s]; }
  toJSON() { return { owned: this.owned, worn: this.worn }; }
  tier(id) { return this.owned[id] || 0; }
  wear(id) { const g = GEAR[id]; if (!g || !this.owned[id]) return false; this.worn[g.slot] = id; return true; }
  takeOff(slot) { delete this.worn[slot]; }
  // the sum (or best, for multipliers) of every worn piece's power
  power(key) {
    let v = key === 'speed' || key === 'jump' ? 1 : 0;
    for (const id of Object.values(this.worn)) {
      const p = GEAR[id]?.power?.[key]; if (!p) continue;
      const x = p[this.tier(id) - 1] || 0;
      if (key === 'speed' || key === 'jump') v *= x || 1; else if (key === 'glide' || key === 'light') v = Math.max(v, x); else v += x;
    }
    return v;
  }
  // look fields for the character / other players: g_<slot> = "<id>-<tier>"
  lookFields() { const o = {}; for (const [s, id] of Object.entries(this.worn)) o["g_" + s] = `${id}-${this.tier(id)}`; return o; }
}
