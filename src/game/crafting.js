import * as THREE from 'three';
import { item } from './items.js';
import { emit } from './events.js';
import { TOWNS } from '../world/towns.js';

// ---------------------------------------------------------------------------
// Recipes. station: furnace | anvil | range | fire | bench
// cook: true -> can burn (chance falls as your level rises)
// ---------------------------------------------------------------------------
export const RECIPES = [
  // smelting
  { id: 'bar_bronze', station: 'furnace', skill: 'smithing', lvl: 1, xp: 6, in: { ore_copper: 1, ore_tin: 1 }, time: 1.6 },
  { id: 'bar_iron', station: 'furnace', skill: 'smithing', lvl: 15, xp: 13, in: { ore_iron: 1 }, time: 1.8 },
  { id: 'bar_silver', station: 'furnace', skill: 'smithing', lvl: 20, xp: 14, in: { ore_silver: 1 }, time: 1.8 },
  { id: 'bar_steel', station: 'furnace', skill: 'smithing', lvl: 30, xp: 18, in: { ore_iron: 1, coal: 2 }, time: 2.0 },
  { id: 'bar_gold', station: 'furnace', skill: 'smithing', lvl: 40, xp: 23, in: { ore_gold: 1 }, time: 2.0 },
  // smithing
  { id: 'axe_bronze', station: 'anvil', skill: 'smithing', lvl: 1, xp: 12, in: { bar_bronze: 1 }, time: 2.2 },
  { id: 'pick_bronze', station: 'anvil', skill: 'smithing', lvl: 1, xp: 12, in: { bar_bronze: 1 }, time: 2.2 },
  { id: 'sword_bronze', station: 'anvil', skill: 'smithing', lvl: 3, xp: 25, in: { bar_bronze: 2 }, time: 2.6 },
  { id: 'chain_bronze', station: 'anvil', skill: 'smithing', lvl: 6, xp: 37, in: { bar_bronze: 3 }, time: 3.0 },
  { id: 'axe_iron', station: 'anvil', skill: 'smithing', lvl: 15, xp: 25, in: { bar_iron: 1 }, time: 2.2 },
  { id: 'pick_iron', station: 'anvil', skill: 'smithing', lvl: 15, xp: 25, in: { bar_iron: 1 }, time: 2.2 },
  { id: 'sword_iron', station: 'anvil', skill: 'smithing', lvl: 18, xp: 50, in: { bar_iron: 2 }, time: 2.6 },
  { id: 'chain_iron', station: 'anvil', skill: 'smithing', lvl: 22, xp: 75, in: { bar_iron: 3 }, time: 3.0 },
  { id: 'axe_steel', station: 'anvil', skill: 'smithing', lvl: 30, xp: 37, in: { bar_steel: 1 }, time: 2.2 },
  { id: 'pick_steel', station: 'anvil', skill: 'smithing', lvl: 30, xp: 37, in: { bar_steel: 1 }, time: 2.2 },
  { id: 'sword_steel', station: 'anvil', skill: 'smithing', lvl: 33, xp: 75, in: { bar_steel: 2 }, time: 2.6 },
  { id: 'chain_steel', station: 'anvil', skill: 'smithing', lvl: 37, xp: 112, in: { bar_steel: 3 }, time: 3.0 },
  // cooking (range or campfire)
  { id: 'carp', station: 'cook', skill: 'cooking', lvl: 1, xp: 30, in: { raw_carp: 1 }, time: 1.8, cook: true },
  { id: 'cooked_meat', station: 'cook', skill: 'cooking', lvl: 1, xp: 25, in: { raw_meat: 1 }, time: 1.8, cook: true },
  { id: 'bass', station: 'cook', skill: 'cooking', lvl: 10, xp: 45, in: { raw_bass: 1 }, time: 1.8, cook: true },
  { id: 'venison', station: 'cook', skill: 'cooking', lvl: 12, xp: 55, in: { raw_venison: 1 }, time: 2.0, cook: true },
  { id: 'catfish', station: 'cook', skill: 'cooking', lvl: 20, xp: 60, in: { raw_catfish: 1 }, time: 2.0, cook: true },
  { id: 'trail_stew', station: 'range', skill: 'cooking', lvl: 25, xp: 110, in: { raw_venison: 1, apple: 1, berries: 2 }, time: 2.6, cook: true },
  { id: 'walleye', station: 'cook', skill: 'cooking', lvl: 30, xp: 85, in: { raw_walleye: 1 }, time: 2.0, cook: true },
  { id: 'cutthroat', station: 'cook', skill: 'cooking', lvl: 45, xp: 120, in: { raw_cutthroat: 1 }, time: 2.2, cook: true },
  // crafting
  { id: 'leather', station: 'bench', skill: 'crafting', lvl: 1, xp: 10, in: { hide: 1 }, time: 1.6 },
  { id: 'rod', station: 'bench', skill: 'crafting', lvl: 2, xp: 14, in: { logs_pine: 2 }, time: 2.0 },
  { id: 'vest_leather', station: 'bench', skill: 'crafting', lvl: 4, xp: 30, in: { leather: 2 }, time: 2.4 },
  { id: 'ring_silver', station: 'bench', skill: 'crafting', lvl: 20, xp: 50, in: { bar_silver: 1 }, time: 2.4 },
  { id: 'amulet_gold', station: 'bench', skill: 'crafting', lvl: 40, xp: 90, in: { bar_gold: 1 }, time: 2.8 },
];

export const STATION_INFO = {
  furnace: { name: 'Furnace', anim: 'craft', held: null, verb: 'Smelt' },
  anvil: { name: 'Anvil', anim: 'smith', held: 'hammer', verb: 'Smith' },
  range: { name: 'Cooking range', anim: 'cook', held: null, verb: 'Cook' },
  fire: { name: 'Campfire', anim: 'cook', held: null, verb: 'Cook' },
  bench: { name: 'Workbench', anim: 'craft', held: null, verb: 'Craft' },
  bank: { name: 'Bank chest', verb: 'Open' },
  waystone: { name: 'Waystone', verb: 'Touch' },
  board: { name: 'Notice board', verb: 'Read' },
};

export const recipesFor = (station) =>
  RECIPES.filter((r) => r.station === station || (r.station === 'cook' && (station === 'range' || station === 'fire')));

// ---------------------------------------------------------------------------
// Shops — stock depends on the kind of settlement
// ---------------------------------------------------------------------------
const BASIC = ['bread', 'tinderbox', 'rod', 'axe_bronze', 'pick_bronze', 'sword_bronze', 'vest_leather'];
export const SHOPS = {
  city: [...BASIC, 'scone', 'axe_iron', 'pick_iron', 'sword_iron', 'chain_bronze', 'chain_iron'],
  town: [...BASIC, 'scone', 'axe_iron', 'pick_iron', 'chain_bronze'],
  village: ['bread', 'tinderbox', 'rod', 'axe_bronze', 'apple'],
  mining: ['bread', 'tinderbox', 'pick_bronze', 'pick_iron', 'pick_steel', 'coal'],
  lodge: ['scone', 'bread', 'rod', 'tinderbox', 'vest_leather', 'axe_iron'],
  dock: ['bread', 'rod', 'tinderbox', 'raw_carp'],
  'Salt Lake City': [...BASIC, 'scone', 'axe_iron', 'pick_iron', 'sword_iron', 'chain_iron', 'axe_steel', 'pick_steel', 'sword_steel', 'chain_steel'],
};
export const shopFor = (town) => SHOPS[town.name] || SHOPS[town.type] || SHOPS.village;
export const sellPrice = (id) => Math.floor(item(id).value * 0.5);

// ---------------------------------------------------------------------------
// Crafting controller: stations, campfires, recipes in progress
// ---------------------------------------------------------------------------
export class Crafting {
  constructor(game) {
    this.g = game;
    this.fires = [];
    this.stations = [];
    for (const t of TOWNS) for (const s of t.stations || []) this.stations.push({ ...s, town: t });
    this.fireGeo = this.buildFireGeo();
  }

  buildFireGeo() {
    const logs = new THREE.Group();
    const lm = new THREE.MeshLambertMaterial({ color: 0x6b4226, flatShading: true });
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.1, 5), lm);
      c.rotation.z = Math.PI / 2; c.rotation.y = (i / 4) * Math.PI; c.position.y = 0.12;
      logs.add(c);
    }
    for (let i = 0; i < 7; i++) {
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), new THREE.MeshLambertMaterial({ color: 0x7c766e, flatShading: true }));
      st.position.set(Math.cos(i) * 0.62, 0.08, Math.sin(i) * 0.62);
      logs.add(st);
    }
    return logs;
  }

  candidates(px, pz, out) {
    for (const s of this.stations) {
      const d = Math.hypot(s.x - px, s.z - pz);
      if (d > 3.6) continue;
      const info = STATION_INFO[s.type];
      if (s.type === 'waystone') {
        const attuned = this.g.player.waystones.has(s.town.name);
        out.push({ d: d - 1, label: attuned ? `Travel from ${s.town.name} waystone` : `Attune to ${s.town.name} waystone`, run: () => this.g.travel.useWaystone(s) });
      } else if (s.type === 'board') {
        out.push({ d: d - 1, label: `Read the ${s.town.name} notice board 📌`, run: () => this.g.world.openBoard(s.town) });
      } else if (s.type === 'bank') {
        out.push({ d: d - 1, label: 'Open bank chest', run: () => this.g.ui.openBank() });
      } else {
        out.push({ d: d - 1, label: `Use ${info.name}`, run: () => this.g.ui.openCrafting(s.type, s) });
      }
    }
    for (const f of this.fires) {
      const d = Math.hypot(f.x - px, f.z - pz);
      if (d < 2.8) out.push({ d: d - 1, label: 'Cook on campfire', run: () => this.g.ui.openCrafting('fire', f) });
    }
  }

  canMake(r) {
    const P = this.g.player;
    if (P.skills.level(r.skill) < r.lvl) return false;
    return Object.entries(r.in).every(([id, n]) => P.has(id, n));
  }
  maxMake(r) {
    const P = this.g.player;
    return Math.min(...Object.entries(r.in).map(([id, n]) => Math.floor(P.count(id) / n)));
  }

  make(r, count, station) {
    const g = this.g, P = g.player;
    if (P.skills.level(r.skill) < r.lvl) { g.hud.chat(`You need ${r.skill} level ${r.lvl}.`, 'warn'); return; }
    let left = Math.min(count, this.maxMake(r));
    if (left <= 0) { g.hud.chat('You don’t have the materials.', 'warn'); return; }
    const sInfo = STATION_INFO[station.type || 'fire'];
    g.ui.closeModal();
    g.actions.start({
      label: `${sInfo.verb}ing ${item(r.id).name} (${left})`,
      anim: sInfo.anim, held: sInfo.held, at: station, range: 4,
      duration: r.time,
      valid: () => (station.type !== 'fire' && station.until === undefined) || this.fires.includes(station),
      onComplete: () => {
        if (!this.canMake(r)) return false;
        for (const [id, n] of Object.entries(r.in)) P.remove(id, n);
        let out = r.id;
        if (r.cook) {
          const lvl = P.skills.level('cooking');
          let burn = Math.max(0, 0.55 - (lvl - r.lvl) * 0.035);
          if (station.type === 'range') burn *= 0.7;
          if (Math.random() < burn) out = 'burnt_food';
        }
        P.add(out, 1);
        if (out === 'burnt_food') { g.hud.chat('You accidentally burn it.', 'warn'); P.skills.add(r.skill, 1); }
        else {
          P.skills.add(r.skill, r.xp, P.xpBonus);
          emit('craft', { item: out, skill: r.skill, count: 1 });
          g.hud.chat(`You make ${item(out).name.toLowerCase()}.`, 'good');
        }
        g.hud.sfx(r.station === 'anvil' ? 'mine' : 'get');
        left--;
        g.hud.setProgress(0, `${sInfo.verb}ing ${item(r.id).name} (${left})`);
        return left > 0 && this.canMake(r);
      },
    });
  }

  // ---- firemaking ----
  lightFire(logId) {
    const g = this.g, P = g.player;
    const burn = item(logId).burn;
    if (!burn) return;
    if (!P.has('tinderbox')) { g.hud.chat('You need a tinderbox to light a fire.', 'warn'); return; }
    if (P.skills.level('firemaking') < burn.lvl) { g.hud.chat(`You need Firemaking level ${burn.lvl} to burn those.`, 'warn'); return; }
    const c = g.controller;
    const x = c.pos.x + Math.sin(c.facing) * 1.4, z = c.pos.z + Math.cos(c.facing) * 1.4;
    if (g.terrain.waterLevelAt(x, z) > g.terrain.heightAt(x, z)) { g.hud.chat('You can’t light a fire here.', 'warn'); return; }
    if (this.fires.some((f) => Math.hypot(f.x - x, f.z - z) < 2.5)) { g.hud.chat('There’s already a fire here.', 'warn'); return; }
    g.ui.closeModal?.();
    g.hud.chat('You strike the tinderbox...', 'dim');
    g.actions.start({
      label: 'Lighting a fire', anim: 'forage', at: { x, z }, range: 3,
      duration: Math.max(1.2, 3 - P.skills.level('firemaking') * 0.03),
      onComplete: () => {
        if (!P.remove(logId, 1)) return false;
        this.spawnFire(x, z);
        g.net?.send({ t: 'fire', x, z });   // online: everyone in the world sees it
        P.skills.add('firemaking', burn.xp, P.xpBonus);
        emit('craft', { item: 'fire', skill: 'firemaking', count: 1 });
        g.hud.chat('The fire catches and the logs begin to burn.', 'good');
        return false;
      },
    });
  }

  // life: seconds it burns; remote: lit by another player (online), so a nearby fire there isn't a duplicate
  spawnFire(x, z, life = 120, remote = false) {
    const g = this.g;
    if (remote && this.fires.some((f) => Math.hypot(f.x - x, f.z - z) < 0.5)) return;
    if (this.fires.length >= 12) this.removeFire(this.fires[0]);
    const y = g.terrain.heightAt(x, z);
    const grp = new THREE.Group();
    grp.add(this.fireGeo.clone());
    const flames = [];
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.32 - i * 0.07, 1.0 - i * 0.2, 5),
        new THREE.MeshBasicMaterial({ color: [0xff7a1a, 0xffb02e, 0xffe27a][i], transparent: true, opacity: 0.9 }));
      f.position.y = 0.5;
      grp.add(f);
      flames.push(f);
    }
    const light = new THREE.PointLight(0xff9a40, 18, 16, 1.6);
    light.position.y = 1.2;
    grp.add(light);
    grp.position.set(x, y, z);
    g.scene.add(grp);
    const fire = { x, z, y, until: performance.now() / 1000 + life, grp, flames, light, type: 'fire' };
    this.fires.push(fire);
    fire.col = g.colliders.addCircle(x, z, 0.6, null, y, y + 0.5);
  }
  removeFire(f) {
    this.g.scene.remove(f.grp);
    if (f.col) f.col.off = true;   // burnt out: nothing left to bump into
    this.fires = this.fires.filter((x) => x !== f);
  }

  update(dt, t) {
    const now = performance.now() / 1000;
    for (const f of [...this.fires]) {
      if (now > f.until) { this.removeFire(f); this.g.hud.chat('The fire burns out.', 'dim'); continue; }
      f.flames.forEach((m, i) => {
        const s = 0.85 + Math.sin(t * (9 + i * 3) + i) * 0.15;
        m.scale.set(s, 0.8 + Math.sin(t * (7 + i * 2)) * 0.25, s);
        m.rotation.y = t * (1 + i);
      });
      f.light.intensity = 14 + Math.sin(t * 17) * 3 + Math.sin(t * 7) * 2;
      if (Math.random() < dt * 6) this.g.particles.burst(new THREE.Vector3(f.x, f.y + 1, f.z), 0xffb02e, 1, 0.15, 0.6);
    }
  }
}
