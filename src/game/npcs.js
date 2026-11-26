import * as THREE from 'three';
import { Character } from '../player/character.js';
import { NPCS, FIRST_NAMES, VILLAGER_LINES } from '../data/npcs.js';
import { TOWNS } from '../world/towns.js';
import { mulberry32 } from '../util/noise.js';

const SKINS = [0xf0c09a, 0xe0a882, 0xc68a62, 0x9a6a48, 0x6a4a32, 0xf4d0b0];
const HAIRS = [0x2a1a10, 0x5a3a22, 0x8a5a2a, 0xc8a060, 0x1a1a1a, 0xa04a20, 0xd8d8d8];
const CLOTH = [0x3f8f5a, 0x8a3a3a, 0x3f6fa8, 0xc8a040, 0x6a4a8a, 0x8a6a4a, 0x4a7a7a, 0xb86a3a, 0x5a5a6a];
const HATS = ['none', 'none', 'cap', 'explorer', 'bonnet', 'hood', 'none'];

const VILLAGERS_PER = { city: 7, town: 4, village: 3, mining: 2, lodge: 2, dock: 3, ghost: 0 };

export class NPCManager {
  constructor(game) {
    this.g = game;
    this.list = [];
    this.byId = {};
  }

  spot(town, kind, rng) {
    const g = this.g, t = g.terrain;
    const plazaR = town.type === 'city' ? town.r * 0.45 : town.r * 0.32;
    const st = (town.stations || []).find((s) => s.type === kind);
    if (st) {
      const a = Math.atan2(town.z - st.z, town.x - st.x);
      return this.freeNear(st.x + Math.cos(a) * 2.2, st.z + Math.sin(a) * 2.2, rng);
    }
    if (kind === 'spawn' && g.spawnPoint) return this.freeNear(g.spawnPoint.x + 3, g.spawnPoint.z + 2, rng);
    if (kind === 'dock' && town.dock) return this.freeNear(town.dock.x, town.dock.z, rng, true);
    if (kind === 'mine' && town.mine) {
      const a = Math.atan2(town.z - town.mine.z, town.x - town.mine.x);
      return this.freeNear(town.mine.x + Math.cos(a) * 6, town.mine.z + Math.sin(a) * 6, rng);
    }
    const [lo, hi] = kind === 'edge' ? [town.r * 0.6, town.r * 1.0] : [3, Math.max(5, plazaR)];
    for (let i = 0; i < 40; i++) {
      const a = rng() * Math.PI * 2, d = lo + rng() * (hi - lo);
      const p = this.freeNear(town.x + Math.cos(a) * d, town.z + Math.sin(a) * d, rng, false, true);
      if (p) return p;
    }
    return { x: town.x + 3, z: town.z + 3 };
  }

  freeNear(x, z, rng, allowDock = false, strict = false) {
    const g = this.g, t = g.terrain;
    for (let i = 0; i < 25; i++) {
      const px = x + (i ? (rng() - 0.5) * i * 0.8 : 0), pz = z + (i ? (rng() - 0.5) * i * 0.8 : 0);
      const gy = t.heightAt(px, pz);
      const dock = allowDock && g.colliders.platformHeight(px, pz) > -Infinity;
      if (!dock && t.waterLevelAt(px, pz) > gy) continue;
      if (g.colliders.blocks(px, gy + 1, pz, gy)) continue;
      const test = new THREE.Vector3(px, 0, pz);
      g.colliders.resolve(test, 0.5);
      if (Math.hypot(test.x - px, test.z - pz) > 0.01) continue;
      return { x: px, z: pz };
    }
    return strict ? null : { x, z };
  }

  build() {
    const g = this.g;
    for (const def of NPCS) {
      const town = TOWNS.find((t) => t.name === def.town);
      if (!town) continue;
      const rng = mulberry32(def.id.length * 977 + def.id.charCodeAt(0) * 31);
      const p = this.spot(town, def.spot, rng);
      this.add({ ...def, named: true }, town, p);
    }
    let n = 0;
    for (const town of TOWNS) {
      const rng = mulberry32(Math.floor(Math.abs(town.x * 7 + town.z * 13)));
      for (let i = 0; i < (VILLAGERS_PER[town.type] || 0); i++) {
        const female = rng() < 0.5;
        const p = this.spot(town, 'plaza', rng);
        const def = {
          id: 'v' + n++, name: FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)], town: town.name, role: 'villager', named: false,
          outfit: {
            skin: SKINS[Math.floor(rng() * SKINS.length)], hair: HAIRS[Math.floor(rng() * HAIRS.length)],
            hairStyle: female ? (rng() < 0.5 ? 'long' : 'bun') : rng() < 0.15 ? 'bald' : 'short', beard: !female && rng() < 0.3,
            tunic: CLOTH[Math.floor(rng() * CLOTH.length)], tunicDark: 0x3a3a3a, pants: CLOTH[Math.floor(rng() * CLOTH.length)],
            skirt: female && rng() < 0.6 ? CLOTH[Math.floor(rng() * CLOTH.length)] : null, apron: rng() < 0.2 ? 0xf0ece0 : null,
            hat: HATS[Math.floor(rng() * HATS.length)], hatColor: CLOTH[Math.floor(rng() * CLOTH.length)], pack: false,
          },
          lines: VILLAGER_LINES,
          persona: `An ordinary ${town.type === 'mining' ? 'miner' : town.type === 'dock' ? 'fisherfolk' : 'townsperson'} of ${town.name}. Friendly, a bit nosy, full of local gossip.`,
        };
        def.outfit.tunicDark = new THREE.Color(def.outfit.tunic).multiplyScalar(0.7).getHex();
        this.add(def, town, p);
      }
    }
  }

  add(def, town, p) {
    const g = this.g;
    const ch = new Character(def.outfit || {}, { showCape: !!def.outfit?.cape, noBlob: false, noShadow: !def.named });
    ch.root.visible = false;
    g.scene.add(ch.root);
    const y = Math.max(g.terrain.heightAt(p.x, p.z), g.colliders.platformHeight(p.x, p.z));
    const npc = {
      def, town, char: ch, pos: new THREE.Vector3(p.x, y, p.z), home: new THREE.Vector3(p.x, y, p.z),
      facing: Math.random() * 6.28, state: 'idle', timer: Math.random() * 4, target: null, speed: 0,
    };
    ch.root.position.copy(npc.pos);
    this.list.push(npc);
    this.byId[def.id] = npc;
  }

  positionOf(id) { const n = this.byId[id]; return n ? { x: n.pos.x, z: n.pos.z, y: n.pos.y, r: 3 } : null; }

  candidates(px, pz, out) {
    let best = null, bd = 3.2;
    for (const n of this.list) {
      if (!n.char.root.visible) continue;
      const d = Math.hypot(n.pos.x - px, n.pos.z - pz);
      if (d < bd) { bd = d; best = n; }
    }
    if (best) out.push({ d: bd - 1.5, label: `Talk to ${best.def.name}`, run: () => this.g.dialogue.open(best) });
  }

  update(dt) {
    const g = this.g, p = g.controller.pos, t = g.terrain;
    const night = g.sky.isNight;
    for (const n of this.list) {
      const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z);
      const home = !n.def.named && night && d > 25; // villagers go indoors at night
      const vis = d < 190 && !home;
      n.char.root.visible = vis;
      if (!vis || d > 110) continue;
      n.timer -= dt;
      const talking = g.dialogue.npc === n;
      let target = null;
      if (talking || (n.def.named && d < 6)) {
        // turn toward the player
        const a = Math.atan2(p.x - n.pos.x, p.z - n.pos.z);
        let df = a - n.facing; df = Math.atan2(Math.sin(df), Math.cos(df));
        n.facing += df * (1 - Math.exp(-dt * 6));
        n.state = 'idle';
      } else if (n.state === 'idle' && n.timer <= 0) {
        const range = n.def.named ? 2.5 : n.town.r * 0.75;
        const a = Math.random() * 6.28, r = Math.random() * range;
        const c = n.def.named ? n.home : new THREE.Vector3(n.town.x, 0, n.town.z);
        n.target = new THREE.Vector3(c.x + Math.cos(a) * r, 0, c.z + Math.sin(a) * r);
        if (t.waterLevelAt(n.target.x, n.target.z) > t.heightAt(n.target.x, n.target.z)) n.target = null;
        n.state = n.target ? 'walk' : 'idle';
        n.timer = n.def.named ? 6 + Math.random() * 8 : 3 + Math.random() * 6;
      }
      if (n.state === 'walk' && n.target && !talking) {
        target = n.target;
        const dx = target.x - n.pos.x, dz = target.z - n.pos.z, l = Math.hypot(dx, dz);
        if (l < 0.6 || n.timer < -8) { n.state = 'idle'; n.timer = 2 + Math.random() * 6; }
        else {
          const sp = 2.1;
          const ox = n.pos.x, oz = n.pos.z;
          n.pos.x += (dx / l) * sp * dt; n.pos.z += (dz / l) * sp * dt;
          g.colliders.resolve(n.pos, 0.4);
          if (Math.hypot(n.pos.x - ox, n.pos.z - oz) < sp * dt * 0.3) n.timer = Math.min(n.timer, -7); // stuck -> give up
          const a = Math.atan2(dx, dz);
          let df = a - n.facing; df = Math.atan2(Math.sin(df), Math.cos(df));
          n.facing += df * (1 - Math.exp(-dt * 8));
          n.speed = sp;
        }
      }
      if (n.state !== 'walk') n.speed = 0;
      n.pos.y = Math.max(t.heightAt(n.pos.x, n.pos.z), g.colliders.platformHeight(n.pos.x, n.pos.z));
      n.char.root.position.copy(n.pos);
      n.char.root.rotation.y = n.facing;
      if (talking || g.voice?.speaking === n.def.id) n.char.talking = 0.3;
      n.char.update(dt, { speed: n.speed, grounded: true, swimming: false, vy: 0 });
      // the player bumps into people rather than through them
      if (d < 0.9 && d > 0.001) {
        p.x = n.pos.x + ((p.x - n.pos.x) / d) * 0.9;
        p.z = n.pos.z + ((p.z - n.pos.z) / d) * 0.9;
      }
    }
  }
}
