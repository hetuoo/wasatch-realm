import * as THREE from 'three';
import { SPECIES, ORES } from '../world/vegetation.js';

// ---------------------------------------------------------------------------
// EVENT BUS + RULES — this is the seam for the leveling system.
//
//   game.events.addEventListener('gather', (e) => {
//     const { skill, item, node } = e.detail;   // e.g. 'woodcutting', 'Pine logs'
//     // award XP here
//   });
//
// Override any of `rules` to gate content by level or speed things up:
//   rules.canGather(node)  -> true | 'message why not'
//   rules.gatherTime(node) -> seconds for one swing cycle to yield an item
//   rules.depleteChance(node) -> 0..1 chance the node is used up after a yield
// ---------------------------------------------------------------------------
export const events = new EventTarget();
export const emit = (name, detail) => events.dispatchEvent(new CustomEvent(name, { detail }));

export function nodeInfo(node) {
  if (node.kind === 'tree') {
    const s = SPECIES[node.type];
    const forage = s.skill === 'foraging';
    return { name: s.name, item: s.log, skill: s.skill, time: s.time, verb: forage ? 'Pick from' : 'Chop', tool: forage ? 'basket' : 'axe', anim: forage ? 'forage' : 'chop' };
  }
  const o = ORES[node.type];
  return { name: o.name, item: o.item, skill: 'mining', time: o.time, verb: 'Mine', tool: 'pick', anim: 'mine' };
}

export const rules = {
  canGather: (node) => true,
  gatherTime: (node) => nodeInfo(node).time,
  depleteChance: (node) => (node.kind === 'rock' ? 1 : node.type === 'bush' || node.type === 'fruit' ? 0.34 : 0.3),
  respawnSeconds: (node) => (node.kind === 'rock' ? 40 : 60) + Math.random() * 30,
};

export class Inventory {
  constructor() { this.items = new Map(); }
  add(name, n = 1) { this.items.set(name, (this.items.get(name) || 0) + n); emit('inventory', { name, count: this.items.get(name) }); }
  count(name) { return this.items.get(name) || 0; }
  toJSON() { return Object.fromEntries(this.items); }
  load(obj) { this.items = new Map(Object.entries(obj || {})); }
}

// Simple chip/splinter particles
export class Particles {
  constructor(scene) {
    this.max = 160;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshLambertMaterial({ flatShading: true }), this.max);
    this.mesh.frustumCulled = false;
    this.p = [];
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3();
  }
  burst(pos, color, n = 10) {
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      if (this.p.length >= this.max) this.p.shift();
      this.p.push({
        pos: pos.clone(), vel: new THREE.Vector3((Math.random() - 0.5) * 5, 3 + Math.random() * 4, (Math.random() - 0.5) * 5),
        life: 0.8 + Math.random() * 0.5, rot: Math.random() * 6, color: c.clone().multiplyScalar(0.8 + Math.random() * 0.4),
      });
    }
  }
  update(dt) {
    let i = 0;
    this.p = this.p.filter((p) => (p.life -= dt) > 0);
    for (const p of this.p) {
      p.vel.y -= 18 * dt; p.pos.addScaledVector(p.vel, dt); p.rot += dt * 8;
      this.q.setFromAxisAngle(new THREE.Vector3(1, 1, 0).normalize(), p.rot);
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

export class Gathering {
  constructor({ veg, controller, character, hud, inventory, particles }) {
    Object.assign(this, { veg, controller, char: character, hud, inventory, particles });
    this.active = null;
    this.progress = 0;
    this.respawns = [];
    this.target = null;
    this.ePressed = false;
    addEventListener('keydown', (e) => { if (e.code === 'KeyE' && !e.repeat) this.ePressed = true; });
    controller.onCancelAction = () => this.cancel();
  }

  cancel() {
    if (!this.active) return;
    this.active = null;
    this.char.action = null;
    this.char.setTool(null);
    this.hud.setProgress(null);
  }

  start(node) {
    const ok = rules.canGather(node);
    if (ok !== true) { this.hud.chat(typeof ok === 'string' ? ok : 'You can’t do that yet.', 'warn'); return; }
    const info = nodeInfo(node);
    this.active = node;
    this.progress = 0;
    this.char.action = info.anim;
    this.char.setTool(info.tool);
    this.controller.faceToward(node.x, node.z);
    this.hud.setPrompt(null);
    this.hud.chat(`You swing at the ${info.name.toLowerCase()}...`, 'dim');
  }

  update(dt) {
    const pos = this.controller.pos;
    const now = performance.now() / 1000;
    // respawns
    if (this.respawns.length) {
      this.respawns = this.respawns.filter((r) => {
        if (r.at > now) return true;
        this.veg.respawn(r.node);
        return false;
      });
    }
    const pressed = this.ePressed; this.ePressed = false;
    if (this.active) {
      const node = this.active;
      const info = nodeInfo(node);
      if (!node.alive || Math.hypot(node.x - pos.x, node.z - pos.z) > node.radius + 3) { this.cancel(); return; }
      if (pressed) { this.cancel(); return; }
      this.progress += dt / rules.gatherTime(node);
      this.hud.setProgress(this.progress % 1, `${info.verb === 'Mine' ? 'Mining' : info.verb === 'Chop' ? 'Chopping' : 'Picking'} ${info.name}`);
      // impact particles on each swing
      const swingT = (this.char.t * (info.anim === 'forage' ? 5 : 3.2)) % (Math.PI * 2);
      if (this.lastSwing !== undefined && this.lastSwing < 4.7 && swingT >= 4.7 && info.anim !== 'forage') {
        const p = new THREE.Vector3(node.x, node.y + (node.kind === 'tree' ? 1.2 : 0.8), node.z).lerp(pos, 0.25);
        this.particles.burst(p, node.kind === 'tree' ? 0xc9a06a : node.type === 'stone' ? 0x9a948c : ORES[node.type].color, 6);
        this.hud.sfx(node.kind === 'tree' ? 'chop' : 'mine');
      }
      this.lastSwing = swingT;
      if (this.progress >= 1) {
        this.progress = 0;
        this.inventory.add(info.item);
        emit('gather', { skill: info.skill, item: info.item, node, type: node.type });
        this.hud.chat(`You get some ${info.item.toLowerCase()}.`, 'good');
        this.hud.sfx('get');
        if (Math.random() < rules.depleteChance(node)) {
          this.veg.deplete(node);
          this.particles.burst(new THREE.Vector3(node.x, node.y + 1, node.z), node.kind === 'tree' ? 0x5fa346 : 0x8f8a83, 16);
          this.respawns.push({ node, at: now + rules.respawnSeconds(node) });
          emit('deplete', { node });
          this.hud.chat(node.kind === 'tree' ? (node.type === 'bush' || node.type === 'fruit' ? 'It’s been picked clean.' : 'Timber! The tree falls.') : 'The rock is depleted.', 'dim');
          this.cancel();
        }
      }
      return;
    }
    // look for something to interact with
    const node = this.veg.nearestNode(pos.x, pos.z, 2.2);
    if (node && !this.controller.swimming) {
      const info = nodeInfo(node);
      this.hud.setPrompt(`<b>E</b> ${info.verb} ${info.name}`);
      if (pressed) this.start(node);
    } else this.hud.setPrompt(null);
  }
}
