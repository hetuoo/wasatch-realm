// Every item in the game. `value` is the shop price in coins (shops buy back at 50%).
// tool: { kind, tier, lvl }  -> used automatically from your pack (best tier you can use)
// weapon/armor/trinket: equippable in the Gear tab
// heal: food, eat from the pack
// burn: firemaking info for logs
export const ITEMS = {
  // ---------- logs & foraging ----------
  logs_pine: { name: 'Pine logs', icon: '🪵', value: 4, burn: { lvl: 1, xp: 40 } },
  logs_dead: { name: 'Old logs', icon: '🪵', value: 2, burn: { lvl: 1, xp: 25 } },
  logs_oak: { name: 'Oak logs', icon: '🪵', value: 10, burn: { lvl: 15, xp: 60 } },
  logs_aspen: { name: 'Aspen logs', icon: '🪵', value: 16, burn: { lvl: 25, xp: 90 } },
  logs_fir: { name: 'Fir logs', icon: '🪵', value: 24, burn: { lvl: 35, xp: 105 } },
  logs_maple: { name: 'Maple logs', icon: '🍁', value: 40, burn: { lvl: 45, xp: 135 } },
  apple: { name: 'Apple', icon: '🍎', value: 3, heal: 3 },
  berries: { name: 'Serviceberries', icon: '🫐', value: 2, heal: 2 },
  bread: { name: 'Bread', icon: '🍞', value: 6, heal: 6 },
  scone: { name: 'Honey scone', icon: '🥐', value: 12, heal: 9 },

  // ---------- mining & smithing ----------
  stone: { name: 'Stone', icon: '🪨', value: 1 },
  ore_copper: { name: 'Copper ore', icon: '🟠', value: 5 },
  ore_tin: { name: 'Tin ore', icon: '⚪', value: 5 },
  ore_iron: { name: 'Iron ore', icon: '🟤', value: 14 },
  coal: { name: 'Coal', icon: '⚫', value: 20 },
  ore_silver: { name: 'Silver ore', icon: '🔘', value: 30 },
  ore_gold: { name: 'Gold ore', icon: '🟡', value: 60 },
  bar_bronze: { name: 'Bronze bar', icon: '🟫', value: 14 },
  bar_iron: { name: 'Iron bar', icon: '⬛', value: 32 },
  bar_steel: { name: 'Steel bar', icon: '🔳', value: 70 },
  bar_silver: { name: 'Silver bar', icon: '⬜', value: 75 },
  bar_gold: { name: 'Gold bar', icon: '🟨', value: 150 },

  // ---------- fishing & cooking ----------
  raw_carp: { name: 'Raw carp', icon: '🐟', value: 4 },
  raw_bass: { name: 'Raw white bass', icon: '🐟', value: 9 },
  raw_catfish: { name: 'Raw channel catfish', icon: '🐟', value: 16 },
  raw_walleye: { name: 'Raw walleye', icon: '🐟', value: 28 },
  raw_cutthroat: { name: 'Raw Bonneville cutthroat', icon: '🐠', value: 50 },
  brine_shrimp: { name: 'Brine shrimp', icon: '🦐', value: 6 },
  carp: { name: 'Cooked carp', icon: '🍤', value: 8, heal: 4 },
  bass: { name: 'Cooked white bass', icon: '🍤', value: 16, heal: 7 },
  catfish: { name: 'Cooked catfish', icon: '🍤', value: 26, heal: 10 },
  walleye: { name: 'Cooked walleye', icon: '🍤', value: 40, heal: 14 },
  cutthroat: { name: 'Cooked cutthroat', icon: '🍣', value: 70, heal: 20 },
  burnt_food: { name: 'Burnt food', icon: '🌑', value: 0 },
  raw_meat: { name: 'Raw meat', icon: '🥩', value: 3 },
  raw_venison: { name: 'Raw venison', icon: '🥩', value: 12 },
  cooked_meat: { name: 'Cooked meat', icon: '🍖', value: 6, heal: 5 },
  venison: { name: 'Venison steak', icon: '🍖', value: 24, heal: 12 },
  trail_stew: { name: 'Trail stew', icon: '🍲', value: 45, heal: 18 },
  // made in the family kitchen (learn/do/kitchen.js)
  scrambled_eggs: { name: 'Scrambled eggs', icon: '🍳', value: 10, heal: 12 },
  pancakes: { name: 'Pancakes', icon: '🥞', value: 12, heal: 14 },
  grilled_cheese: { name: 'Grilled cheese', icon: '🥪', value: 12, heal: 14 },
  hot_cocoa: { name: 'Hot cocoa', icon: '☕', value: 8, heal: 10 },
  bouquet: { name: 'Flowers', icon: '💐', value: 3, desc: 'Picked in the fields. Give them to someone (T)!' },
  // Thalia's mini fridge and snack shelf (world/bedroom.js, ui/roomfun.js)
  dr_pepper: { name: 'Dr Pepper', icon: '🥤', value: 3, heal: 6, drink: true }, juice_box: { name: 'Juice box', icon: '🧃', value: 2, heal: 5, drink: true },
  choc_milk: { name: 'Chocolate milk', icon: '🥛', value: 3, heal: 6, drink: true }, lemonade: { name: 'Pink lemonade', icon: '🍹', value: 3, heal: 6, drink: true },
  chips: { name: 'Bag of chips', icon: '🥔', value: 2, heal: 5 }, cheese_puffs: { name: 'Cheese puffs', icon: '🧀', value: 2, heal: 5 },
  fruit_snacks: { name: 'Fruit snacks', icon: '🍬', value: 2, heal: 4 }, cookies: { name: 'Cookies', icon: '🍪', value: 3, heal: 6 },
  ice_cream: { name: 'Ice cream bar', icon: '🍦', value: 3, heal: 7 }, popcorn: { name: 'Popcorn', icon: '🍿', value: 2, heal: 6 },
  string_cheese: { name: 'String cheese', icon: '🧀', value: 2, heal: 5 }, strawberries: { name: 'Strawberries', icon: '🍓', value: 2, heal: 5 },

  // ---------- creature drops & crafting ----------
  hide: { name: 'Hide', icon: '🟤', value: 10 },
  bones: { name: 'Bones', icon: '🦴', value: 2 },
  feather: { name: 'Feathers', icon: '🪶', value: 2 },
  antler: { name: 'Antler', icon: '🦌', value: 25 },
  leather: { name: 'Leather', icon: '🟫', value: 18 },

  // ---------- tools ----------
  axe_bronze: { name: 'Bronze axe', icon: '🪓', value: 20, tool: { kind: 'axe', tier: 1, lvl: 1 } },
  axe_iron: { name: 'Iron axe', icon: '🪓', value: 90, tool: { kind: 'axe', tier: 2, lvl: 10 } },
  axe_steel: { name: 'Steel axe', icon: '🪓', value: 300, tool: { kind: 'axe', tier: 3, lvl: 25 } },
  axe_crystal: { name: 'Bonneville axe', icon: '🪓', value: 2000, tool: { kind: 'axe', tier: 4, lvl: 1 } },
  pick_bronze: { name: 'Bronze pickaxe', icon: '⛏️', value: 20, tool: { kind: 'pick', tier: 1, lvl: 1 } },
  pick_iron: { name: 'Iron pickaxe', icon: '⛏️', value: 90, tool: { kind: 'pick', tier: 2, lvl: 10 } },
  pick_steel: { name: 'Steel pickaxe', icon: '⛏️', value: 300, tool: { kind: 'pick', tier: 3, lvl: 25 } },
  pick_crystal: { name: 'Bonneville pickaxe', icon: '⛏️', value: 2000, tool: { kind: 'pick', tier: 4, lvl: 1 } },
  rod: { name: 'Fishing rod', icon: '🎣', value: 15, tool: { kind: 'rod', tier: 1, lvl: 1 } },
  rod_fly: { name: 'Fenn’s fly rod', icon: '🎣', value: 400, tool: { kind: 'rod', tier: 2, lvl: 1 } },
  tinderbox: { name: 'Tinderbox', icon: '🔥', value: 2 },

  // ---------- weapons (atk) ----------
  sword_bronze: { name: 'Bronze sword', icon: '🗡️', value: 30, weapon: { atk: 4, lvl: 1, tier: 1 } },
  sword_iron: { name: 'Iron sword', icon: '🗡️', value: 120, weapon: { atk: 8, lvl: 10, tier: 2 } },
  sword_steel: { name: 'Steel sword', icon: '⚔️', value: 380, weapon: { atk: 13, lvl: 25, tier: 3 } },
  sword_crystal: { name: 'Shoreline blade', icon: '⚔️', value: 3000, weapon: { atk: 20, lvl: 35, tier: 4 } },

  // ---------- armour (def) ----------
  vest_leather: { name: 'Leather vest', icon: '🦺', value: 40, armor: { def: 3, lvl: 1 } },
  chain_bronze: { name: 'Bronze chainmail', icon: '🛡️', value: 60, armor: { def: 5, lvl: 5 } },
  chain_iron: { name: 'Iron chainmail', icon: '🛡️', value: 200, armor: { def: 9, lvl: 15 } },
  chain_steel: { name: 'Steel chainmail', icon: '🛡️', value: 600, armor: { def: 14, lvl: 30 } },
  plate_crystal: { name: 'Keeper’s plate', icon: '🛡️', value: 4000, armor: { def: 20, lvl: 35 } },

  // ---------- trinkets ----------
  ring_silver: { name: 'Silver ring', icon: '💍', value: 160, trinket: { xp: 0.05, desc: '+5% gathering XP' } },
  amulet_gold: { name: 'Gold amulet', icon: '📿', value: 350, trinket: { hp: 10, desc: '+10 max health' } },
  amulet_shore: { name: 'Amulet of the Shore', icon: '🧿', value: 5000, trinket: { hp: 15, xp: 0.1, desc: '+15 health, +10% XP' } },

  // ---------- quest items (can't be sold) ----------
  shard: { name: 'Bonneville shard', icon: '🔷', value: 0, quest: true, desc: 'Glass from the shoreline of an ancient sea. It hums faintly.' },
  pony_letter: { name: 'Sealed dispatch', icon: '✉️', value: 0, quest: true },
  thistle_bell: { name: 'Thistle depot bell', icon: '🔔', value: 0, quest: true },
  june_sucker: { name: 'June sucker (in a pail)', icon: '🪣', value: 0, quest: true },
  outlaw_ledger: { name: 'Outlaw’s ledger', icon: '📒', value: 0, quest: true },
  silver_lattice: { name: 'Silver lattice', icon: '🕸️', value: 0, quest: true },
  pigments: { name: 'Canyon pigments', icon: '🎨', value: 0, quest: true },
  // town quests (data/quests-towns.js)
  flour_sack: { name: 'Sack of Roller Mills flour', icon: '🌾', value: 0, quest: true, desc: 'Milled in Lehi. Says so right on the sack.' },
  mail_pouch: { name: 'Pony Express mochila', icon: '👜', value: 0, quest: true, desc: 'A leather mail cover that slips over a saddle. Riders swapped horses, never the mochila.' },
  cave_lantern: { name: 'Hansen’s cave lantern', icon: '🏮', value: 0, quest: true, desc: 'A tin lantern from 1887, the year Martin Hansen found a cave high in American Fork Canyon.' },
  forest_assay: { name: 'Forest City assay slip', icon: '📄', value: 0, quest: true, desc: 'Ezra’s proof that there really was silver up the canyon.' },
  geneva_rivet: { name: 'Geneva steel rivet', icon: '🔩', value: 0, quest: true, desc: 'Steel from the old works by Utah Lake.' },
  survey_notes: { name: 'Escalante’s survey notes', icon: '📜', value: 0, quest: true, desc: 'A copy of the 1776 expedition’s notes about the valley and its lake.' },
  floyd_button: { name: 'Camp Floyd brass button', icon: '🔘', value: 0, quest: true, desc: 'From an army coat, 1858. Thousands of soldiers camped here, then left.' },
  inn_key: { name: 'Stagecoach Inn key', icon: '🗝️', value: 0, quest: true },
  mercur_scale: { name: 'Mercur gold scale', icon: '⚖️', value: 0, quest: true, desc: 'The assayer’s brass scale. Honest weights, for once.' },
  alta_lamp: { name: 'Miner’s carbide lamp', icon: '🔦', value: 0, quest: true, desc: 'Dug out of old snow. Avalanches buried Alta more than once.' },
  stack_brick: { name: 'Smokestack brick', icon: '🧱', value: 0, quest: true, desc: 'From Murray’s old smelter stacks, the tallest things in the valley for a century.' },
  creeper_whistle: { name: 'Brass steam whistle', icon: '📯', value: 0, quest: true, desc: 'Off an old engine at Soldier Summit, the railroad town at the top of the pass.' },
  saltair_ticket: { name: 'Saltair dance ticket', icon: '🎟️', value: 0, quest: true, desc: 'Good for one dance on the biggest dance floor in the world, so they said.' },
  baron_portrait: { name: 'Portrait of the Baron', icon: '🖼️', value: 0, quest: true },
  // Bigfoot (data/quests-towns.js, game/boss.js)
  bf_cast: { name: 'Giant footprint cast', icon: '🦶', value: 0, quest: true, desc: 'Plaster poured into a footprint as long as your arm.' },
  bf_fur: { name: 'Tuft of Bigfoot fur', icon: '🧶', value: 0, quest: true, desc: 'Reddish-brown, coarse, and it smells like wet dog and pine.' },
  bf_braid: { name: 'Bigfoot’s braid', icon: '🪢', value: 600, trinket: { hp: 12, desc: '+12 max health. Woven from his own fur: he gave it to you.' } },
};

export const item = (id) => ITEMS[id] || { name: id, icon: '❔', value: 0 };
export const isFood = (id) => !!item(id).heal;
export const isEquip = (id) => !!(item(id).weapon || item(id).armor || item(id).trinket);
export const slotOf = (id) => (item(id).weapon ? 'weapon' : item(id).armor ? 'body' : item(id).trinket ? 'trinket' : null);
