import { emit } from './events.js';

// RuneScape-style skills: 1-99, classic XP curve (level 92 is roughly half of 99).
export const SKILLS = {
  woodcutting: { name: 'Woodcutting', icon: '🪓' },
  mining: { name: 'Mining', icon: '⛏️' },
  fishing: { name: 'Fishing', icon: '🎣' },
  foraging: { name: 'Foraging', icon: '🌿' },
  cooking: { name: 'Cooking', icon: '🍳' },
  smithing: { name: 'Smithing', icon: '🔨' },
  crafting: { name: 'Crafting', icon: '🧵' },
  firemaking: { name: 'Firemaking', icon: '🔥' },
  combat: { name: 'Combat', icon: '⚔️' },
  vitality: { name: 'Vitality', icon: '❤️' },
};

const XP_TABLE = [0, 0];
{
  let pts = 0;
  for (let l = 1; l < 100; l++) {
    pts += Math.floor(l + 300 * Math.pow(2, l / 7));
    XP_TABLE[l + 1] = Math.floor(pts / 4);
  }
}
export const xpForLevel = (l) => XP_TABLE[Math.min(Math.max(l, 1), 99)];
export function levelForXp(xp) {
  let l = 1;
  while (l < 99 && xp >= XP_TABLE[l + 1]) l++;
  return l;
}

export class Skills {
  constructor() {
    this.xp = {};
    for (const k of Object.keys(SKILLS)) this.xp[k] = 0;
    this.xp.vitality = xpForLevel(10); // start with a bit of health, like the classics
    this.multiplier = 1;
  }
  level(s) { return levelForXp(this.xp[s] || 0); }
  get total() { return Object.keys(SKILLS).reduce((a, s) => a + this.level(s), 0); }
  get combatLevel() { return Math.floor((this.level('combat') * 2 + this.level('vitality')) / 3); }
  add(skill, amount, bonus = 0) {
    if (!SKILLS[skill] || !(amount > 0)) return;
    const gained = Math.round(amount * this.multiplier * (1 + bonus));
    const before = this.level(skill);
    this.xp[skill] = Math.min(200_000_000, (this.xp[skill] || 0) + gained);
    const after = this.level(skill);
    emit('xp', { skill, amount: gained, total: this.xp[skill] });
    if (after > before) emit('levelup', { skill, level: after });
  }
  progress(s) {
    const l = this.level(s);
    if (l >= 99) return 1;
    const a = xpForLevel(l), b = xpForLevel(l + 1);
    return (this.xp[s] - a) / (b - a);
  }
  toJSON() { return this.xp; }
  load(o) { if (o) for (const k of Object.keys(SKILLS)) if (o[k] != null) this.xp[k] = o[k]; }
}
