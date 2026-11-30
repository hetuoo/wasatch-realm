import * as THREE from 'three';
import { SPECIES, ORES } from '../world/vegetation.js';
import { item } from './items.js';
import { emit, events } from './events.js';
import { mulberry32 } from '../util/noise.js';

export { events, emit };

// ---------------------------------------------------------------------------
// Gathering tables. Tune freely: lvl = level needed, xp per item, time = base seconds.
// ---------------------------------------------------------------------------
export const TREES = {
  pine: { item: 'logs_pine', lvl: 1, xp: 25, time: 3.0 },
  dead: { item: 'logs_dead', lvl: 1, xp: 15, time: 2.2 },
  oak: { item: 'logs_oak', lvl: 10, xp: 38, time: 3.8 },
  aspen: { item: 'logs_aspen', lvl: 20, xp: 55, time: 4.2 },
  fir: { item: 'logs_fir', lvl: 30, xp: 75, time: 4.8 },
  maple: { item: 'logs_maple', lvl: 40, xp: 100, time: 5.5 },
  fruit: { item: 'apple', lvl: 5, xp: 15, time: 1.8, forage: true },
  bush: { item: 'berries', lvl: 1, xp: 10, time: 1.6, forage: true },
};
export const ROCKS = {
  stone: { item: 'stone', lvl: 1, xp: 8, time: 2.4 },
  copper: { item: 'ore_copper', lvl: 1, xp: 17, time: 2.8 },
  tin: { item: 'ore_tin', lvl: 1, xp: 17, time: 2.8 },
  iron: { item: 'ore_iron', lvl: 15, xp: 35, time: 3.6 },
  silver: { item: 'ore_silver', lvl: 20, xp: 40, time: 4.2 },
  coal: { item: 'coal', lvl: 30, xp: 50, time: 4.0 },
  gold: { item: 'ore_gold', lvl: 40, xp: 65, time: 5.0 },
};
export const FISH = {
  utah: [
    { item: 'raw_carp', lvl: 1, xp: 20, w: 10 },
    { item: 'raw_bass', lvl: 10, xp: 30, w: 8 },
    { item: 'raw_catfish', lvl: 20, xp: 45, w: 6 },
    { item: 'raw_walleye', lvl: 30, xp: 60, w: 4 },
    { item: 'raw_cutthroat', lvl: 45, xp: 90, w: 2 },
  ],
  gsl: [{ item: 'brine_shrimp', lvl: 1, xp: 12, w: 1 }],
};

export function nodeInfo(node) {
  if (node.kind === 'tree') {
    const t = TREES[node.type], s = SPECIES[node.type];
    return t.forage
      ? { ...t, name: s.name, skill: 'foraging', tool: null, verb: 'Pick from', anim: 'forage', held: 'basket' }
      : { ...t, name: s.name, skill: 'woodcutting', tool: 'axe', verb: 'Chop', anim: 'chop', held: 'axe' };
  }
  const r = ROCKS[node.type];
  return { ...r, name: ORES[node.type].name, skill: 'mining', tool: 'pick', verb: 'Mine', anim: 'mine', held: 'pick' };
}

// Overridable rules (the old hook API still works)
export const rules = {
  canGather: () => true,
  depleteChance: (node) => (node.kind === 'rock' ? 1 : node.type === 'bush' || node.type === 'fruit' ? 0.34 : 0.28),
  respawnSeconds: (node) => (node.kind === 'rock' ? 40 : 60) + Math.random() * 30,
};

export const speedFactor = (tier, lvl, req) => 1 + 0.35 * (tier - 1) + 0.012 * Math.max(0, lvl - req);

// Chip/splinter particles
export class Particles {
  constructor(scene) {
    this.max = 220;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshLambertMaterial({ flatShading: true }), this.max);
    this.mesh.frustumCulled = false;
    this.p = [];
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(); this.ax = new THREE.Vector3(1, 1, 0).normalize();
  }
  burst(pos, color, n = 10, speed = 1, up = 1) {
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      if (this.p.length >= this.max) this.p.shift();
      this.p.push({
        pos: pos.clone(), vel: new THREE.Vector3((Math.random() - 0.5) * 5 * speed, (3 + Math.random() * 4) * up, (Math.random() - 0.5) * 5 * speed),
        life: 0.8 + Math.random() * 0.5, rot: Math.random() * 6, color: c.clone().multiplyScalar(0.8 + Math.random() * 0.4),
      });
    }
  }
  update(dt) {
    let i = 0;
    this.p = this.p.filter((p) => (p.life -= dt) > 0);
    for (const p of this.p) {
      p.vel.y -= 18 * dt; p.pos.addScaledVector(p.vel, dt); p.rot += dt * 8;
      this.q.setFromAxisAngle(this.ax, p.rot);
      const s = Math.min(1, p.life * 2);
      this.mesh.setMatrixAt(i, this.m.compose(p.pos, this.q, this.s.set(s, s, s)));
      this.mesh.setColorAt(i, p.color);
      i++;
    }
    this.mesh.count = i;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------
// ActionRunner: one timed, repeating activity at a time (chop, mine, fish, smelt...)
// ---------------------------------------------------------------------------
export class ActionRunner {
  constructor(game) { this.g = game; this.cur = null; }
  get busy() { return !!this.cur; }
  start(a) {
    this.cancel(true);
    this.cur = { t: 0, ...a };
    const ch = this.g.character;
    ch.action = a.anim;
    ch.hold(a.held || null, a.heldTier || 1);
    if (a.at) this.g.controller.faceToward(a.at.x, a.at.z);
    this.g.hud.setPrompt(null);
  }
  cancel(silent) {
    if (!this.cur) return;
    const c = this.cur;
    this.cur = null;
    const ch = this.g.character;
    ch.action = null;
    ch.hold(null);
    this.g.hud.setProgress(null);
    if (!silent && c.onCancel) c.onCancel();
  }
  update(dt) {
    const c = this.cur;
    if (!c) return;
    const p = this.g.controller.pos;
    if (c.at && Math.hypot(c.at.x - p.x, c.at.z - p.z) > (c.range || 4)) { this.cancel(); return; }
    if (c.valid && !c.valid()) { this.cancel(); return; }
    c.t += dt;
    const dur = typeof c.duration === 'function' ? c.duration() : c.duration;
    this.g.hud.setProgress(Math.min(c.t / dur, 1), c.label);
    if (c.onTick) c.onTick(dt, c.t / dur);
    if (c.t >= dur) {
      c.t = 0;
      const again = c.onComplete();
      if (!again && this.cur === c) this.cancel(true);
    }
  }
}

// ---------------------------------------------------------------------------
// Fishing spots: rippling patches along the real Utah Lake / Great Salt Lake shores
// ---------------------------------------------------------------------------
export class FishingSpots {
  constructor(terrain, scene) {
    this.t = terrain;
    this.spots = [];
    const t = terrain, N = t.N, rng = mulberry32(99);
    const cand = [];
    for (let j = 2; j < N - 2; j += 2) for (let i = 2; i < N - 2; i += 2) {
      const k = t.idx(i, j);
      const w = t.water[k];
      if (!w) continue;
      // water cell with land within 2 cells
      let land = false;
      for (let dj = -2; dj <= 2 && !land; dj++) for (let di = -2; di <= 2; di++) if (!t.water[k + di + dj * N]) { land = true; break; }
      if (land) cand.push({ x: t.wx(i), z: t.wz(j), lake: w === 1 ? 'utah' : 'gsl' });
    }
    // spread them out
    for (let n = 0; n < 4000 && this.spots.length < 90; n++) {
      const c = cand[Math.floor(rng() * cand.length)];
      if (!c) break;
      if (this.spots.some((s) => Math.hypot(s.x - c.x, s.z - c.z) < 38)) continue;
      // move into slightly deeper water but keep it reachable from shore
      let best = c;
      for (let a = 0; a < 8; a++) {
        const px = c.x + Math.cos(a) * 3, pz = c.z + Math.sin(a) * 3;
        const lvl = t.waterLevelAt(px, pz);
        if (lvl > -Infinity && t.heightAt(px, pz) < lvl - 0.6) { best = { ...c, x: px, z: pz }; break; }
      }
      this.spots.push({ ...best, y: c.lake === 'utah' ? t.utahLevel : t.gslLevel });
    }
    // visuals: two expanding rings + a bobbing float per spot, only near the player
    this.ringGeo = new THREE.RingGeometry(0.7, 0.95, 20);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.group = new THREE.Group();
    scene.add(this.group);
    for (const s of this.spots) {
      const g = new THREE.Group();
      g.position.set(s.x, s.y + 0.08, s.z);
      s.rings = [0, 1, 2].map(() => {
        const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }));
        g.add(m);
        return m;
      });
      const fish = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.5, 4), new THREE.MeshLambertMaterial({ color: 0x9ab0c0, flatShading: true }));
      fish.rotation.z = Math.PI / 2;
      g.add(fish);
      s.fish = fish;
      g.visible = false;
      s.group = g;
      this.group.add(g);
    }
  }
  update(t, px, pz) {
    for (const s of this.spots) {
      const near = Math.abs(s.x - px) < 200 && Math.abs(s.z - pz) < 200;
      s.group.visible = near;
      if (!near) continue;
      s.rings.forEach((r, i) => {
        const p = (t * 0.6 + i / 3) % 1;
        r.scale.setScalar(0.5 + p * 2.2);
        r.material.opacity = 0.55 * (1 - p);
      });
      const jump = (t * 0.5 + s.x) % 3;
      s.fish.visible = jump < 0.5;
      s.fish.position.set(Math.sin(s.z) * 0.6, Math.sin((jump / 0.5) * Math.PI) * 0.8 - 0.1, 0);
    }
  }
  nearest(px, pz, maxD) {
    let best = null, bd = maxD;
    for (const s of this.spots) {
      const d = Math.hypot(s.x - px, s.z - pz);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }
}

// ---------------------------------------------------------------------------
// Gathering: trees, rocks, bushes, fishing — wired into the interaction system
// ---------------------------------------------------------------------------
export class Gathering {
  constructor(game) {
    this.g = game;
    this.respawns = [];
  }

  // interaction candidates for the E prompt
  candidates(px, pz, out) {
    const g = this.g;
    const node = g.veg.nearestNode(px, pz, 2.2);
    if (node && !g.controller.swimming) {
      const info = nodeInfo(node);
      out.push({ d: Math.hypot(node.x - px, node.z - pz) - node.radius, label: `${info.verb} ${info.name}`, sub: this.reqText(info), run: () => this.startNode(node) });
    }
    if (g.fishing && !g.controller.swimming) {
      const s = g.fishing.nearest(px, pz, 6);
      if (s) out.push({ d: Math.hypot(s.x - px, s.z - pz) - 2, label: s.lake === 'gsl' ? 'Net brine shrimp' : 'Fish', run: () => this.startFishing(s) });
    }
  }

  // K/1st pick fruit off any tree: a level number in the way of an apple means nothing to a 5-year-old (Age Rules)
  need(info) { return info.forage && this.g.quests?.youngNow?.() ? 1 : info.lvl; }

  reqText(info) {
    const lvl = this.g.player.skills.level(info.skill);
    if (lvl < this.need(info)) return `Needs ${info.skill[0].toUpperCase() + info.skill.slice(1)} ${info.lvl}`;
    if (info.tool && !this.g.player.bestTool(info.tool)) return info.tool === 'axe' ? 'Needs an axe' : 'Needs a pickaxe';
    return '';
  }

  startNode(node) {
    if (this.g.guide?.blocks('gather')) return;
    const g = this.g, P = g.player;
    const info = nodeInfo(node);
    const lvl = P.skills.level(info.skill);
    if (lvl < this.need(info)) { g.hud.chat(`You need ${info.skill[0].toUpperCase() + info.skill.slice(1)} level ${info.lvl} to do that.`, 'warn'); return; }
    const ok = rules.canGather(node);
    if (ok !== true) { g.hud.chat(typeof ok === 'string' ? ok : 'You can’t do that yet.', 'warn'); return; }
    let toolId = null, tier = 1;
    if (info.tool) {
      toolId = P.bestTool(info.tool);
      if (!toolId) { g.hud.chat(`You need ${info.tool === 'axe' ? 'an axe' : 'a pickaxe'} you can use.`, 'warn'); return; }
      tier = item(toolId).tool.tier;
    }
    if (!P.canAdd(info.item)) { g.hud.chat('Your pack is full.', 'warn'); return; }
    const speed = speedFactor(tier, lvl, info.lvl);
    g.hud.chat(info.anim === 'forage' ? `You start picking...` : `You swing your ${item(toolId).name.toLowerCase()} at the ${info.name.toLowerCase()}.`, 'dim');
    let lastSwing = 0;
    g.actions.start({
      label: `${info.verb === 'Mine' ? 'Mining' : info.verb === 'Chop' ? 'Chopping' : 'Picking'} · ${info.name}`,
      anim: info.anim, held: info.held, heldTier: tier, at: node, range: node.radius + 3,
      duration: info.time / speed,
      valid: () => node.alive,
      onTick: () => {
        const ch = g.character;
        const sw = (ch.t * 3.2) % (Math.PI * 2);
        if (info.anim !== 'forage' && lastSwing < 4.7 && sw >= 4.7) {
          const p = new THREE.Vector3(node.x, node.y + (node.kind === 'tree' ? 1.2 : 0.8), node.z).lerp(g.controller.pos, 0.25);
          g.particles.burst(p, node.kind === 'tree' ? 0xc9a06a : node.type === 'stone' ? 0x9a948c : ORES[node.type].color, 6);
          g.hud.sfx(node.kind === 'tree' ? 'chop' : 'mine');
        }
        lastSwing = sw;
      },
      onComplete: () => {
        if (!P.canAdd(info.item)) { g.hud.chat('Your pack is full.', 'warn'); return false; }
        P.add(info.item, 1);
        P.skills.add(info.skill, info.xp, P.xpBonus);
        emit('gather', { skill: info.skill, item: info.item, type: node.type, node });
        g.hud.chat(`You get ${info.forage ? 'some' : 'some'} ${item(info.item).name.toLowerCase()}.`, 'good');
        g.hud.sfx('get');
        if (Math.random() < rules.depleteChance(node)) {
          g.veg.deplete(node);
          g.particles.burst(new THREE.Vector3(node.x, node.y + 1, node.z), node.kind === 'tree' ? 0x5fa346 : 0x8f8a83, 16);
          this.respawns.push({ node, at: performance.now() / 1000 + rules.respawnSeconds(node) });
          emit('deplete', { node });
          g.hud.chat(node.kind === 'tree' ? (info.forage ? 'It’s been picked clean.' : 'Timber! The tree comes down.') : 'The rock is depleted.', 'dim');
          return false;
        }
        return true;
      },
    });
  }

  startFishing(spot) {
    if (this.g.guide?.blocks('fish')) return;
    const g = this.g, P = g.player;
    const rod = P.bestTool('rod');
    if (!rod && spot.lake === 'utah') { g.hud.chat('You need a fishing rod. Shops in Vineyard and Provo sell them, or craft one at a workbench.', 'warn'); return; }
    const tier = rod ? item(rod).tool.tier : 1;
    g.hud.chat(spot.lake === 'gsl' ? 'You sweep the briny shallows...' : 'You cast out your line...', 'dim');
    g.actions.start({
      label: spot.lake === 'gsl' ? 'Netting brine shrimp' : 'Fishing',
      anim: 'fish', held: spot.lake === 'gsl' ? 'basket' : 'rod', heldTier: tier, at: spot, range: 7,
      duration: () => 3.6 / speedFactor(tier, P.skills.level('fishing'), 1),
      onComplete: () => {
        const lvl = P.skills.level('fishing');
        // quest hook: a rare June sucker can bite while Marta's quest wants one
        if (spot.lake === 'utah' && g.quests?.wants('june_sucker') && !P.has('june_sucker') && Math.random() < 0.22) {
          P.add('june_sucker', 1);
          g.hud.chat('A June sucker! Found only in Utah Lake. You ease it into a pail of water.', 'good');
          g.hud.sfx('get');
          return true;
        }
        if (Math.random() > 0.62 + lvl * 0.003) return true; // nothing this cast
        const pool = FISH[spot.lake].filter((f) => lvl >= f.lvl);
        let r = Math.random() * pool.reduce((a, f) => a + f.w, 0), pick = pool[0];
        for (const f of pool) { r -= f.w; if (r <= 0) { pick = f; break; } }
        if (!P.canAdd(pick.item)) { g.hud.chat('Your pack is full.', 'warn'); return false; }
        P.add(pick.item, 1);
        P.skills.add('fishing', pick.xp, P.xpBonus);
        emit('gather', { skill: 'fishing', item: pick.item, type: pick.item });
        g.hud.chat(`You catch a ${item(pick.item).name.replace('Raw ', '').toLowerCase()}!`, 'good');
        g.particles.burst(new THREE.Vector3(spot.x, spot.y + 0.2, spot.z), 0xbfe6ff, 10, 0.6);
        g.hud.sfx('splash');
        return true;
      },
    });
  }

  update() {
    if (!this.respawns.length) return;
    const now = performance.now() / 1000;
    this.respawns = this.respawns.filter((r) => {
      if (r.at > now) return true;
      this.g.veg.respawn(r.node);
      return false;
    });
  }
}
