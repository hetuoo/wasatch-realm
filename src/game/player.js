import { ITEMS, item, slotOf } from './items.js';
import { Skills } from './skills.js';
import { emit } from './events.js';
import { Wardrobe } from './gear.js';

export const PACK_SLOTS = 28;

// Everything about the player that isn't physics: pack, gear, bank, coins, health, skills.
export class PlayerState {
  constructor() {
    this.skills = new Skills();
    this.slots = new Array(PACK_SLOTS).fill(null); // { id, n } — every item stacks in one slot
    this.coins = 0;
    this.equip = { weapon: null, body: null, trinket: null };
    this.bank = {};
    this.hp = this.maxHp;
    this.waystones = new Set(['Provo']);
    this.lastTown = 'Provo';
    this.name = 'Adventurer';
    this.flags = {};
    this.wardrobe = new Wardrobe();   // gear you can see, with powers (game/gear.js)
  }

  // ---- derived stats ----
  get maxHp() {
    const t = this.equip.trinket ? item(this.equip.trinket).trinket : null;
    return this.skills.level('vitality') * 3 + (t?.hp || 0);
  }
  get attack() { return this.equip.weapon ? item(this.equip.weapon).weapon.atk : 1; }
  get defense() { return (this.equip.body ? item(this.equip.body).armor.def : 0) + this.wardrobe.power('def'); }
  get xpBonus() {
    const t = this.equip.trinket ? item(this.equip.trinket).trinket : null;
    return (t?.xp || 0) + this.wardrobe.power('xp') / 100;
  }

  // ---- pack ----
  count(id) {
    if (id === 'coins') return this.coins;
    let n = 0;
    for (const s of this.slots) if (s && s.id === id) n += s.n;
    return n;
  }
  has(id, n = 1) { return this.count(id) >= n; }
  get freeSlots() { return this.slots.filter((s) => !s).length; }
  canAdd(id) { return id === 'coins' || this.slots.some((s) => s && s.id === id) || this.freeSlots > 0; }
  add(id, n = 1, silent = false) {
    if (n <= 0) return 0;
    if (id === 'coins') { this.coins += n; if (!silent) emit('inventory', { id, n }); return n; }
    if (!ITEMS[id]) return 0;
    let s = this.slots.find((x) => x && x.id === id);
    if (!s) {
      const i = this.slots.indexOf(null);
      if (i < 0) return 0;
      s = this.slots[i] = { id, n: 0 };
    }
    s.n += n;
    if (!silent) emit('inventory', { id, n });
    return n;
  }
  remove(id, n = 1) {
    if (id === 'coins') { if (this.coins < n) return false; this.coins -= n; emit('inventory', { id, n: -n }); return true; }
    if (this.count(id) < n) return false;
    for (let i = 0; i < this.slots.length && n > 0; i++) {
      const s = this.slots[i];
      if (!s || s.id !== id) continue;
      const take = Math.min(n, s.n);
      s.n -= take; n -= take;
      if (s.n <= 0) this.slots[i] = null;
    }
    emit('inventory', { id, n: -n });
    return true;
  }

  // best tool of a kind that your level allows (tools work straight from the pack, RuneScape style)
  bestTool(kind) {
    const skill = kind === 'axe' ? 'woodcutting' : kind === 'pick' ? 'mining' : 'fishing';
    const lvl = this.skills.level(skill);
    let best = null;
    for (const s of this.slots) {
      if (!s) continue;
      const t = item(s.id).tool;
      if (t && t.kind === kind && lvl >= t.lvl && (!best || t.tier > item(best).tool.tier)) best = s.id;
    }
    return best;
  }

  equipItem(id) {
    const slot = slotOf(id);
    if (!slot || !this.has(id)) return 'You can’t wear that.';
    const def = item(id);
    const need = def.weapon?.lvl || def.armor?.lvl || 1;
    if (this.skills.level('combat') < need) return `You need Combat level ${need} to use that.`;
    this.remove(id, 1);
    if (this.equip[slot]) this.add(this.equip[slot], 1, true);
    this.equip[slot] = id;
    this.hp = Math.min(this.hp, this.maxHp);
    emit('equip', { id, slot });
    emit('inventory', {});
    return true;
  }
  unequip(slot) {
    const id = this.equip[slot];
    if (!id) return;
    if (!this.canAdd(id)) return 'Your pack is full.';
    this.equip[slot] = null;
    this.add(id, 1);
    this.hp = Math.min(this.hp, this.maxHp);
    emit('equip', { id: null, slot });
    return true;
  }

  // ---- bank ----
  deposit(id, n) {
    n = Math.min(n, this.count(id));
    if (n <= 0) return;
    this.remove(id, n);
    this.bank[id] = (this.bank[id] || 0) + n;
  }
  withdraw(id, n) {
    n = Math.min(n, this.bank[id] || 0);
    if (n <= 0 || !this.canAdd(id)) return;
    this.add(id, n);
    this.bank[id] -= n;
    if (this.bank[id] <= 0) delete this.bank[id];
  }

  heal(n) { this.hp = Math.min(this.maxHp, this.hp + n); }

  toJSON() {
    return {
      skills: this.skills.toJSON(), slots: this.slots, coins: this.coins, equip: this.equip, bank: this.bank,
      hp: this.hp, waystones: [...this.waystones], lastTown: this.lastTown, name: this.name, flags: this.flags, wardrobe: this.wardrobe.toJSON(),
    };
  }
  load(o) {
    if (!o) return;
    this.skills.load(o.skills);
    if (Array.isArray(o.slots)) this.slots = o.slots.slice(0, PACK_SLOTS).map((s) => (s && ITEMS[s.id] ? s : null));
    while (this.slots.length < PACK_SLOTS) this.slots.push(null);
    this.coins = o.coins || 0;
    this.equip = { weapon: null, body: null, trinket: null, ...(o.equip || {}) };
    this.bank = o.bank || {};
    this.waystones = new Set(o.waystones || ['Provo']);
    this.lastTown = o.lastTown || 'Provo';
    this.name = o.name || 'Adventurer';
    this.flags = o.flags || {};
    this.wardrobe.load(o.wardrobe);
    this.hp = Math.min(o.hp ?? this.maxHp, this.maxHp) || this.maxHp;
  }

  starterKit() {
    this.add('axe_bronze', 1, true);
    this.add('pick_bronze', 1, true);
    this.add('tinderbox', 1, true);
    this.add('bread', 3, true);
    this.coins = 25;
    this.wardrobe = new Wardrobe();
    this.equip.weapon = 'sword_bronze';
    this.hp = this.maxHp;
  }
}
