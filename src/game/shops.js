// Shops you can walk into. Which ones a settlement has, what they're called on the sign, and what they sell.
// The town's own stock list (crafting.js SHOPS) still drives the market stalls; these are the buildings.
import { SHOPS } from './crafting.js';

export const SHOP_KINDS = {
  general: { name: 'General Store', icon: '🛒', sign: 0x3f6f4f, greet: 'Welcome in! Have a look around.' },
  smith: { name: 'Smithy', icon: '⚒️', sign: 0x4a4a52, greet: 'Mind the forge, it’s hot. What can I make you?' },
  bakery: { name: 'Bakery', icon: '🥖', sign: 0xb8742e, greet: 'Fresh out of the oven! Smells good, doesn’t it?' },
  inn: { name: 'Inn', icon: '🍲', sign: 0x8a3a2e, greet: 'Come in, warm up by the fire. Hungry?' },
  tackle: { name: 'Tackle & Bait', icon: '🎣', sign: 0x2f5f7f, greet: 'Fish are biting today. Need a rod?' },
  outfitter: { name: 'Outfitter', icon: '🎒', sign: 0x6b5232, greet: 'Heading into the mountains? You’ll want good gear.' },
};

// which shop buildings each kind of settlement has, nearest the square first
export const TOWN_SHOPS = {
  city: ['general', 'smith', 'bakery', 'inn'],
  town: ['general', 'smith', 'bakery', 'inn'],
  village: ['general', 'bakery'],
  mining: ['outfitter', 'smith', 'inn'],
  lodge: ['outfitter', 'inn'],
  dock: ['tackle', 'general'],
  ghost: [],
};

const GEAR = /^(axe|pick|sword|vest|chain)_/;
export function stockFor(kind, town) {
  const base = SHOPS[town.name] || SHOPS[town.type] || SHOPS.village;
  switch (kind) {
    case 'smith': { const g = base.filter((id) => GEAR.test(id)); return g.length ? g : ['axe_bronze', 'pick_bronze', 'sword_bronze']; }
    case 'bakery': return ['bread', 'scone', 'apple', 'berries'];
    case 'inn': return ['trail_stew', 'cooked_meat', 'bread', 'carp', 'scone'];
    case 'tackle': return ['rod', 'raw_carp', 'bread', 'tinderbox'];
    case 'outfitter': return ['vest_leather', 'tinderbox', 'rod', 'axe_iron', 'pick_iron', 'bread'];
    default: return [...new Set(['bread', 'apple', 'tinderbox', 'rod', 'axe_bronze', 'pick_bronze', ...base.filter((id) => !GEAR.test(id) || /bronze/.test(id))])];
  }
}
