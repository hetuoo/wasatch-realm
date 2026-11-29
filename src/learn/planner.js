// Skye's planner: works BACKWARDS from what a quest step needs to the very next thing to do.
// "Cook 3 meals" with an empty pack -> what can you cook at your level? -> what's missing? -> where is the
// closest way to get it (fish, hunt, chop/mine, a shop you can afford, your bank, or craft it)? -> do you have
// the tool for that (rod, axe, pickaxe)? ... and so on, a few levels deep. Re-planned every time your pack changes,
// so once you've caught enough fish she flies you to the range by herself.
//
// Every target it returns has a `key` (what kind of thing it is) so the guide can tell "same plan, new spot"
// (silently move to the next tree) from "the plan moved on" (say what's next). Spoken lines all come from
// T in data/skye-talk.js, so they can be pre-recorded.
import { RECIPES, STATION_INFO } from '../game/crafting.js';
import { MAP_SCALE } from '../world/terrain.js';
import { TREES, ROCKS, FISH } from '../game/gathering.js';
import { CREATURES } from '../game/creatures.js';
import { SHOP_KINDS, stockFor } from '../game/shops.js';
import { item, isFood } from '../game/items.js';
import { T, nodeLabel } from './data/skye-talk.js';

const lower = (s) => s.toLowerCase();
const STATION_NAME = { furnace: 'furnace', anvil: 'anvil', range: 'cooking range', bench: 'workbench', board: 'notice board', fire: 'campfire' };
const TOOL_ITEM = { axe: 'axe_bronze', pick: 'pick_bronze', rod: 'rod' };
// where a node's item comes from, built from the gathering tables
const NODE_OF = {};
for (const [type, t] of Object.entries(TREES)) NODE_OF[t.item] = { kind: 'tree', type, lvl: t.lvl, skill: t.forage ? 'foraging' : 'woodcutting', tool: t.forage ? null : 'axe' };
for (const [type, r] of Object.entries(ROCKS)) NODE_OF[r.item] = { kind: 'rock', type, lvl: r.lvl, skill: 'mining', tool: 'pick' };

// chance a cook comes out burnt (same formula as crafting.js), so Skye asks for a few spare
export function burnChance(r, lvl, station = 'range') {
  if (!r.cook) return 0;
  const b = Math.max(0, 0.55 - (lvl - r.lvl) * 0.035);
  return station === 'range' ? b * 0.7 : b;
}

export class Planner {
  constructor(g) { this.g = g; }
  get P() { return this.g.player; }
  get pos() { return this.g.controller.pos; }
  dist(x, z) { return Math.hypot(x - this.pos.x, z - this.pos.z); }
  lvl(skill) { return this.P.skills.level(skill); }

  // ---------------------------------------------------------------- making things
  // How do I make `count` of any of `items`? Returns a guide target (or a tip), never null when items exist.
  make(items, count, depth = 0) {
    const all = RECIPES.filter((r) => items.includes(r.id));
    if (!all.length) return null;
    const ok = all.filter((r) => this.lvl(r.skill) >= r.lvl);
    if (!ok.length) {
      const r = all.sort((a, b) => a.lvl - b.lvl)[0];
      return { kind: 'tip', key: 'level:' + r.skill, text: `Reach ${r.skill} level ${r.lvl} first`, say: T.levelLow };
    }
    const cook = ok.some((r) => r.cook);
    // with a few spares for the ones that burn
    const need = cook ? Math.ceil(count / (1 - Math.max(...ok.map((r) => burnChance(r, this.lvl(r.skill)))))) : count;
    const can = ok.reduce((a, r) => a + this.g.crafting.maxMake(r), 0);
    const verb = STATION_INFO[ok[0].station === 'cook' ? 'range' : ok[0].station]?.verb || 'Make';
    const what = items.length > 1 ? (cook ? 'meals' : 'things') : lower(item(items[0]).name).replace(/^cooked /, '');
    const final = { t: `${verb} ${count} ${what}` };
    const station = () => {
      const r = ok.find((x) => this.g.crafting.maxMake(x) > 0) || ok[0];
      const st = this.stationFor(r, can, count);
      const have = Object.keys(r.in).map((id) => item(id).name).join(' + ');
      return { ...st, steps: [{ t: `${have} (${can} ready)`, done: true }, { t: final.t }] };
    };
    if (can >= need) return station();

    // the cheapest recipe to finish, and the first thing it's missing
    let best = null;
    for (const r of ok) {
      const make = need - can + this.g.crafting.maxMake(r);
      let cost = 0, first = null;
      for (const [id, per] of Object.entries(r.in)) {
        const want = per * make - this.P.count(id);
        if (want <= 0) continue;
        const o = this.obtain(id, want, depth + 1);
        if (!o) { cost = Infinity; break; }
        cost += o.cost;
        if (!first || o.cost < first.cost) first = o;
      }
      if (first && cost < (best?.cost ?? Infinity)) best = { ...first, cost, recipe: r };
    }
    // got some already and getting more is a trek (or impossible)? cook what we have, then come back
    if (can > 0 && (!best || best.cost > 260 * MAP_SCALE)) return station();
    if (!best) {
      const r = ok[0];
      return { kind: 'tip', key: 'stuck:' + r.id, text: `Find ${Object.keys(r.in).map((id) => lower(item(id).name)).join(' and ')}`, say: cook ? T.nothingToCook : T.nothingToMake, cost: Infinity };
    }
    // the checklist: what you already have, the way to get the rest, then making it
    const doneIn = Object.entries(best.recipe.in).filter(([id, per]) => this.P.count(id) >= per * (need - can + this.g.crafting.maxMake(best.recipe))).map(([id]) => ({ t: item(id).name, done: true }));
    best = { ...best, steps: [...doneIn, ...(best.steps || []), final] };
    if (depth === 0) {
      const lead = can === 0 ? (cook ? T.nothingToCook : T.nothingToMake) : T.needMore;
      best = { ...best, say: `${lead} ${best.say}`, text: best.text + (cook && !best.tool ? ' (a few spare, some may burn)' : best.tool ? ` first, to ${cook ? 'catch food to cook' : 'get materials'}` : '') };
    }
    return best;
  }

  // Go to the station (or a lit campfire close by, or light one if the range is far and you can)
  stationFor(r, can, count) {
    const g = this.g, P = this.P, type = r.station === 'cook' ? 'range' : r.station;
    const verb = STATION_INFO[type]?.verb || 'Make';
    const text = `${verb} your ${item(r.id).name.toLowerCase().replace(/^cooked /, '')} (${Math.min(can, 99)} ready)`;
    if (r.station === 'cook') {
      const fire = [...g.crafting.fires].sort((a, b) => this.dist(a.x, a.z) - this.dist(b.x, b.z))[0];
      if (fire && this.dist(fire.x, fire.z) < 40) return { kind: 'station', key: 'fire', x: fire.x, z: fire.z, text, say: T.useFire, arrive: T.arriveCook, cost: this.dist(fire.x, fire.z) };
    }
    const s = this.nearest(g.crafting.stations.filter((x) => x.type === type));
    if (r.station === 'cook' && (!s || this.dist(s.x, s.z) > 350) && P.has('tinderbox')) {
      const log = P.slots.find((sl) => sl && item(sl.id).burn && this.lvl('firemaking') >= item(sl.id).burn.lvl);
      if (log) return { kind: 'tip', key: 'lightfire', text: 'Light a campfire and cook on it', say: `${T.rangeFar} ${T.lightFire}` };
    }
    if (!s) return { kind: 'tip', key: 'nostation', text, say: T.nothingToMake };
    return { kind: 'station', key: 'station:' + type, x: s.x, z: s.z, text, say: `${T.haveWhatWeNeed} ${T.station(STATION_NAME[type])} ${T.inTown(s.town.name)}`, arrive: T.arriveStation(lower(verb)), cost: this.dist(s.x, s.z) };
  }

  // ---------------------------------------------------------------- food
  // how much healing is in the pack, and how much is "enough" to go into a fight (half your health bar)
  foodHeal() { let h = 0; for (const s of this.P.slots) if (s && isFood(s.id)) h += item(s.id).heal * s.n; return h; }
  foodGoal() { return Math.max(10, Math.round(this.P.maxHp * 0.5)); }
  hasEnoughFood() { return this.foodHeal() >= this.foodGoal(); }
  // the quickest way to get enough food: buy bread, pick berries/apples, or catch/hunt and cook
  food() {
    const need = this.foodGoal() - this.foodHeal();
    if (need <= 0) return null;
    const opts = [];
    for (const id of ['bread', 'scone', 'berries', 'apple']) {
      const o = this.obtain(id, Math.ceil(need / item(id).heal), 2);
      if (o && o.kind !== 'tip') opts.push(o);
    }
    const cooks = RECIPES.filter((r) => r.cook && r.station === 'cook' && this.lvl('cooking') >= r.lvl);
    const m = cooks.length && this.make(cooks.map((r) => r.id), Math.ceil(need / 5), 1);
    if (m && m.kind !== 'tip') opts.push({ ...m, cost: (m.cost ?? 300) + 60 });
    const best = opts.sort((a, b) => a.cost - b.cost)[0];
    if (!best) return null;
    const have = this.foodHeal(), goal = this.foodGoal();
    return { ...best, key: 'food:' + best.key, food: true, steps: [...(best.steps || [{ t: best.text }]), { t: `Food in your pack ${have}/${goal} ❤` }] };
  }

  // ---------------------------------------------------------------- getting things
  // Best way to get `n` more of an item. { kind, key, x, z, text, say, arrive, cost } or null if there's no way.
  obtain(id, n, depth = 1) {
    if (depth > 4) return null;
    const P = this.P, g = this.g, name = lower(item(id).name), opts = [];
    // in the bank?
    if ((P.bank[id] || 0) > 0) {
      const b = this.nearest(g.crafting.stations.filter((s) => s.type === 'bank'));
      if (b) opts.push({ steps: [{ t: `Take ${name} from the bank` }], kind: 'station', key: 'bank:' + id, x: b.x, z: b.z, text: `Take ${name} out of the bank`, say: T.inBank, arrive: T.arriveBank, cost: this.dist(b.x, b.z) * 0.8 });
    }
    // fishing
    for (const [lake, pool] of Object.entries(FISH)) {
      const f = pool.find((x) => x.item === id);
      if (!f || this.lvl('fishing') < f.lvl) continue;
      if (lake === 'utah' && !P.bestTool('rod')) {
        const t = this.obtain(TOOL_ITEM.rod, 1, depth + 1);
        if (t) opts.push({ ...t, tool: true, say: `${T.needTool('fishing rod')} ${t.say}`, cost: t.cost + 60, steps: [...this.stepsOf(t), this.goal(`Catch ${name.replace('raw ', '')}`, id, n)] });
        continue;
      }
      const s = this.nearest(g.fishing.spots.filter((x) => x.lake === lake));
      // the lake gives other fish too, so it takes a bit longer than the count
      if (s) opts.push({ steps: [...(lake === 'utah' ? [{ t: 'Fishing rod', done: true }] : []), this.goal(`Catch ${name.replace('raw ', '')}`, id, n)], kind: 'place', key: 'fish:' + lake, x: s.x, z: s.z, text: `Catch ${n} ${name.replace('raw ', '')}`, say: T.fishing, arrive: T.pointFish, cost: this.dist(s.x, s.z) + n * 12 * (pool.filter((x) => this.lvl('fishing') >= x.lvl).length) });
    }
    // trees, bushes and rocks
    const nd = NODE_OF[id];
    if (nd && this.lvl(nd.skill) >= nd.lvl) {
      if (nd.tool && !P.bestTool(nd.tool)) {
        const t = this.obtain(TOOL_ITEM[nd.tool], 1, depth + 1);
        if (t) opts.push({ ...t, tool: true, say: `${T.needTool(nd.tool === 'axe' ? 'axe' : 'pickaxe')} ${t.say}`, cost: t.cost + 40, steps: [...this.stepsOf(t), this.goal(`${nd.kind === 'rock' ? 'Mine' : 'Chop'} ${name}`, id, n)] });
      } else {
        const node = this.nearestNode(nd.kind, nd.type);
        if (node) opts.push({ steps: [...(nd.tool ? [{ t: nd.tool === 'axe' ? 'Axe' : 'Pickaxe', done: true }] : []), this.goal(`${nd.kind === 'rock' ? 'Mine' : nd.tool ? 'Chop' : 'Pick'} ${name}`, id, n)], kind: 'node', key: `node:${nd.kind}:${nd.type}`, x: node.x, z: node.z, text: `${nd.kind === 'rock' ? 'Mine' : nd.tool ? 'Chop' : 'Pick'} ${n} ${name}`, say: `${T.foundNode(nodeLabel([nd.kind, nd.type]))} ${T.follow}`, arrive: T.arriveNode, cost: this.dist(node.x, node.z) + n * 6 });
      }
    }
    // animals that drop it
    const hunters = Object.entries(CREATURES).filter(([, c]) => c.drops?.some((d) => d[0] === id && d[3] >= 0.5) && !c.boss && c.behavior !== 'boss');
    if (hunters.length) {
      const ids = hunters.map(([cid]) => cid);
      // easiest first: animals that run away don't hurt you
      const live = g.creatures.list.filter((c) => c.alive && !c.camp && ids.includes(c.defId)).sort((a, b) => this.dist(a.pos.x, a.pos.z) * (a.def.behavior === 'flee' ? 1 : 2) - this.dist(b.pos.x, b.pos.z) * (b.def.behavior === 'flee' ? 1 : 2))[0];
      const P2 = this.lvl('combat') || 1;
      if (live && this.dist(live.pos.x, live.pos.z) < 220 && (live.def.behavior === 'flee' || live.def.lvl <= P2 + 4)) {
        opts.push({ steps: [this.goal(`Hunt ${lower(live.def.name)}s for ${name}`, id, n)], kind: 'creature', key: 'hunt:' + id, creature: live, x: live.pos.x, z: live.pos.z, text: `Hunt ${lower(live.def.name)}s for ${n} ${name}`, say: `${T.huntFor(live.def.name)} ${T.dropsIt(name)}`, arrive: T.arriveCreature, cost: this.dist(live.pos.x, live.pos.z) * 1.3 + n * 25 });
      } else {
        const easy = hunters.sort((a, b) => a[1].lvl - b[1].lvl)[0];
        opts.push({ steps: [this.goal(`Hunt ${lower(easy[1].name)}s for ${name}`, id, n)], kind: 'tip', key: 'hunt:' + id, text: `Hunt ${lower(easy[1].name)}s for ${name}`, say: `${T.huntWhere(easy[1].name)} ${T.dropsIt(name)}`, cost: 400 + n * 25, hint: easy[0] });
      }
    }
    // a shop you can afford
    const price = (item(id).value || 1) * n;
    if (P.coins >= price && g.interiors?.houses) {
      const shops = g.interiors.houses.filter((h) => h.shop && h.town && stockFor(h.shop, h.town).includes(id));
      const h = this.nearest(shops.map((s) => ({ s, ...g.interiors.toWorld(s, 0, g.interiors.doorZ(s) + 0.9) })));
      if (h) opts.push({ steps: [{ t: `Buy ${n === 1 ? an(name) : n} ${name} (${SHOP_KINDS[h.s.shop].name}, ${h.s.town.name})` }], kind: 'place', key: 'shop:' + id, x: h.x, z: h.z, text: `Buy ${n === 1 ? an(name) : n} ${name} at the ${SHOP_KINDS[h.s.shop].name} in ${h.s.town.name}`, say: `${T.shopSells(SHOP_KINDS[h.s.shop].name)} ${T.inTown(h.s.town.name)}`, arrive: T.arriveShop, cost: this.dist(h.x, h.z) + 30 });
    }
    // or make it
    if (RECIPES.some((r) => r.id === id) && depth < 4) {
      const m = this.make([id], n, depth + 1);
      if (m && m.kind !== 'tip') opts.push({ ...m, cost: (m.cost ?? 300) + 30 });
    }
    // a way that didn't work out this time (Skye's stuck check) is only used if there's nothing else
    const fresh = this.avoid?.size || this.avoidAt?.length ? opts.filter((o) => !this.avoided(o)) : opts;
    return (fresh.length ? fresh : opts).sort((a, b) => a.cost - b.cost)[0] || null;
  }

  // Several things to get at once (the next few steps of a quest): if one shop has them all and you can afford it,
  // that's one trip instead of several. needs: [{ id, n }] (n = how many more). Returns a target or null.
  bundle(needs) {
    const g = this.g, P = this.P;
    needs = needs.filter((x) => x.n > 0);
    if (needs.length < 2 || !g.interiors?.houses) return null;
    const price = needs.reduce((a, x) => a + (item(x.id).value || 1) * x.n, 0);
    if (P.coins < price) return null;
    const shops = g.interiors.houses.filter((h) => h.shop && h.town && needs.every((x) => stockFor(h.shop, h.town).includes(x.id)));
    const h = this.nearest(shops.map((s) => ({ s, ...g.interiors.toWorld(s, 0, g.interiors.doorZ(s) + 0.9) })).filter((o) => !this.avoided(o)));
    if (!h) return null;
    // only worth it if it's not much further than getting the first thing on its own
    const solo = this.obtain(needs[0].id, needs[0].n);
    if (solo && this.dist(h.x, h.z) + 30 > solo.cost * 1.6 + 120) return null;
    if (this.avoid?.has('shop:' + needs.map((x) => x.id).join('+'))) return null;   // tried that, it didn't work out
    const plural = (n, w) => (n > 1 && !/s$/.test(w) ? w + 's' : w);
    const list = needs.map((x) => `${x.n} ${plural(x.n, lower(item(x.id).name))}`);
    const words = list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0];
    const kind = SHOP_KINDS[h.s.shop].name;
    return { kind: 'place', key: 'shop:' + needs.map((x) => x.id).join('+'), x: h.x, z: h.z, wants: needs,
      text: `Buy ${words} at the ${kind} in ${h.s.town.name}`,
      say: `${T.oneTrip} ${T.shopSells(kind)} ${T.inTown(h.s.town.name)}`, arrive: T.arriveShop, cost: this.dist(h.x, h.z),
      steps: needs.map((x) => ({ t: `${item(x.id).name} ${P.count(x.id)}/${P.count(x.id) + x.n}` })) };
  }

  // a "get N of this" checklist line with live progress, e.g. "Catch carp 2/5"
  goal(base, id, n) { const have = this.P.count(id); return { t: `${base} ${have}/${have + n}` }; }
  stepsOf(o) { return o.steps || [{ t: o.text }]; }

  // a way (or a place) that didn't work out this time
  avoided(o) { return this.avoid?.has(o.key) || (o.x != null && (this.avoidAt || []).some((a) => Math.hypot(a.x - o.x, a.z - o.z) < 15)); }

  nearest(list) {
    let best = null, bd = Infinity;
    for (const s of list) { const d = this.dist(s.x, s.z); if (d < bd) { bd = d; best = s; } }
    return best;
  }
  nearestNode(kind, type) {
    const p = this.pos;
    let best = null, bd = 900;
    for (const n of this.g.veg.nodes) {
      if (n.kind !== kind || n.type !== type || !n.alive) continue;
      if (Math.abs(n.x - p.x) > bd || Math.abs(n.z - p.z) > bd) continue;
      const d = Math.hypot(n.x - p.x, n.z - p.z);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }
}
const an = (w) => (/^[aeiou]/i.test(w) ? 'an' : 'a');

