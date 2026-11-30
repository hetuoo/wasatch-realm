import * as THREE from 'three';
import { GeoBuilder, mat } from '../util/geo.js';
import { Character } from '../player/character.js';
import { TOWNS } from '../world/towns.js';
import { item } from './items.js';
import { emit } from './events.js';
import { clamp, smooth } from '../util/noise.js';
import { BIGFOOT, buildBigfoot } from './boss.js';

// ---------------------------------------------------------------------------
// Creature definitions. behavior: flee | neutral (fights back) | aggressive | boss
// ---------------------------------------------------------------------------
export const CREATURES = {
  rabbit: { name: 'Jackrabbit', lvl: 1, hp: 5, speed: 2.5, run: 10, behavior: 'flee', radius: 0.35, dmg: [0, 0],
    model: { kind: 'quad', len: 0.55, w: 0.3, h: 0.3, leg: 0.18, color: 0xa08868, belly: 0xe8dcc8, head: 0.22, ears: 'long', tail: 'puff' },
    drops: [['raw_meat', 1, 1, 0.8], ['bones', 1, 1, 1]] },
  turkey: { name: 'Wild turkey', lvl: 2, hp: 8, speed: 1.8, run: 7, behavior: 'flee', radius: 0.45, dmg: [0, 0],
    model: { kind: 'bird', color: 0x5a4330, belly: 0x3a2a20, head: 0xd84a3a },
    drops: [['raw_meat', 1, 1, 1], ['feather', 2, 6, 1], ['bones', 1, 1, 1]] },
  deer: { name: 'Mule deer', lvl: 6, hp: 24, speed: 2.5, run: 11, behavior: 'flee', radius: 0.7, dmg: [0, 0],
    model: { kind: 'quad', len: 1.5, w: 0.55, h: 0.6, leg: 0.95, color: 0x9a7a58, belly: 0xe8dcc8, head: 0.36, neck: 0.55, ears: 'big', tail: 'short', antlers: 'deer' },
    drops: [['raw_venison', 1, 1, 1], ['hide', 1, 1, 1], ['bones', 1, 1, 1], ['antler', 1, 1, 0.15]] },
  goat: { name: 'Mountain goat', lvl: 10, hp: 32, speed: 2, run: 8, behavior: 'neutral', radius: 0.6, dmg: [1, 4], atk: 1.6, aggro: 3,
    model: { kind: 'quad', len: 1.1, w: 0.55, h: 0.6, leg: 0.6, color: 0xf2efe6, belly: 0xe2ddd0, head: 0.32, neck: 0.25, ears: 'pointy', tail: 'short', horns: true, beard: true },
    drops: [['raw_meat', 1, 2, 1], ['hide', 1, 1, 1], ['bones', 1, 1, 1]] },
  coyote: { name: 'Coyote', lvl: 7, hp: 16, speed: 3, run: 10, behavior: 'aggressive', aggro: 12, radius: 0.5, dmg: [1, 3], atk: 1.3,
    model: { kind: 'quad', len: 1.0, w: 0.38, h: 0.42, leg: 0.48, color: 0xb89870, belly: 0xe8dcc8, head: 0.3, neck: 0.2, ears: 'pointy', tail: 'bushy', snout: 0.28 },
    drops: [['bones', 1, 1, 1], ['hide', 1, 1, 0.4]] },
  snake: { name: 'Great Basin rattlesnake', lvl: 9, hp: 14, speed: 1.2, run: 3, behavior: 'aggressive', aggro: 4.5, radius: 0.4, dmg: [2, 5], atk: 1.5,
    model: { kind: 'snake', color: 0xb8a070, belly: 0x6a5838 },
    drops: [['hide', 1, 1, 0.5], ['bones', 1, 1, 1]] },
  bear: { name: 'Black bear', lvl: 18, hp: 75, speed: 2, run: 9, behavior: 'neutral', aggro: 5, radius: 0.95, dmg: [3, 8], atk: 1.6,
    model: { kind: 'quad', len: 1.6, w: 0.85, h: 0.85, leg: 0.6, color: 0x2a2220, belly: 0x3a302a, head: 0.45, neck: 0.15, ears: 'round', tail: 'tiny', snout: 0.3, snoutColor: 0x8a6a4a },
    drops: [['raw_meat', 2, 3, 1], ['hide', 2, 2, 1], ['bones', 1, 1, 1]] },
  moose: { name: 'Bull moose', lvl: 22, hp: 95, speed: 2, run: 9, behavior: 'neutral', aggro: 8, radius: 1.1, dmg: [4, 10], atk: 1.8,
    model: { kind: 'quad', len: 2.2, w: 0.85, h: 1.0, leg: 1.25, color: 0x4a3626, belly: 0x3a2a1e, head: 0.5, neck: 0.4, ears: 'big', tail: 'tiny', snout: 0.5, antlers: 'moose' },
    drops: [['raw_venison', 2, 3, 1], ['hide', 2, 2, 1], ['antler', 1, 1, 0.5], ['bones', 1, 1, 1]] },
  cougar: { name: 'Cougar', lvl: 28, hp: 85, speed: 3, run: 12, behavior: 'aggressive', aggro: 18, radius: 0.75, dmg: [5, 11], atk: 1.1,
    model: { kind: 'quad', len: 1.7, w: 0.5, h: 0.55, leg: 0.6, color: 0xc29a6a, belly: 0xf0e6d6, head: 0.36, neck: 0.15, ears: 'round', tail: 'long', snout: 0.2 },
    drops: [['hide', 2, 2, 1], ['bones', 1, 1, 1], ['raw_meat', 1, 2, 1]] },
  bandit: { name: 'Bandit', lvl: 12, hp: 40, speed: 3, run: 8.5, behavior: 'aggressive', aggro: 15, radius: 0.45, dmg: [2, 6], atk: 1.2,
    model: { kind: 'human', outfit: { tunic: 0x4a3a3a, tunicDark: 0x2a2020, pants: 0x3a3030, hat: 'bandana', hatColor: 0xb8302a, pack: false, beard: true, hair: 0x2a1a10 }, weapon: 'sword', tier: 2 },
    drops: [['coins', 8, 30, 1], ['bread', 1, 1, 0.3], ['sword_iron', 1, 1, 0.04], ['bones', 1, 1, 1]] },
  chief: { name: 'Outlaw Silas Crane', lvl: 25, hp: 130, speed: 3, run: 8.5, behavior: 'aggressive', aggro: 16, radius: 0.5, dmg: [4, 9], atk: 1.1, boss: true,
    model: { kind: 'human', outfit: { tunic: 0x222428, tunicDark: 0x111214, pants: 0x2a2a30, hat: 'explorer', hatColor: 0x1a1a1a, pack: false, beard: true, hair: 0x6a6a6a, cape: 0x3a1010 }, weapon: 'sword', tier: 3, scale: 1.12, cape: true },
    drops: [['coins', 80, 140, 1], ['chain_iron', 1, 1, 0.3], ['bones', 1, 1, 1]] },
  wraith: { name: 'Timpanogos Wraith', lvl: 16, hp: 80, speed: 2.5, run: 7.5, behavior: 'aggressive', aggro: 26, radius: 0.5, dmg: [2, 7], atk: 1.4, boss: true,
    model: { kind: 'human', outfit: { skin: 0xbfefff, hair: 0x8fd8f0, tunic: 0x6fafd0, tunicDark: 0x4f8fb0, belt: 0xdff8ff, pants: 0x5f8fb0, boots: 0x3a5a7a, hat: 'hood', hatColor: 0x4f8fb0, pack: false, cape: 0x9fe8ff }, weapon: 'sword', tier: 3, scale: 1.15, cape: true, glow: 0x5fc8e8 },
    drops: [['bones', 1, 1, 1]] },
  revenant: { name: 'Shoreline Revenant', lvl: 30, hp: 150, speed: 2.5, run: 8, behavior: 'aggressive', aggro: 28, radius: 0.55, dmg: [5, 12], atk: 1.3, boss: true,
    model: { kind: 'human', outfit: { skin: 0x9fe8ff, hair: 0x5fb8d8, tunic: 0x4f8fb8, tunicDark: 0x2f5f88, belt: 0xbfefff, pants: 0x3f6f98, boots: 0x2a4a6a, hat: 'hood', hatColor: 0x2f5f88, pack: false, cape: 0x6fc8e8 }, weapon: 'sword', tier: 4, scale: 1.3, cape: true, glow: 0x3fa8d8 },
    drops: [['bones', 1, 1, 1]] },
  leviathan: { name: 'The Bonneville Leviathan', lvl: 45, hp: 420, speed: 0, run: 0, behavior: 'boss', aggro: 40, radius: 3.2, dmg: [7, 15], atk: 2.2, reach: 9, boss: true,
    model: { kind: 'serpent' }, drops: [['coins', 400, 400, 1]] },
  bigfoot: BIGFOOT,   // a real boss fight: game/boss.js
};

// ---------------------------------------------------------------------------
// Models
// ---------------------------------------------------------------------------
const C = (h) => new THREE.Color(h);
function partMesh(builderFn, material) {
  const b = new GeoBuilder();
  builderFn(b);
  const m = new THREE.Mesh(b.build(), material);
  m.castShadow = true;
  return m;
}

function buildQuad(m, material) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = m.leg + m.h / 2;
  root.add(body);
  body.add(partMesh((b) => {
    b.add(new THREE.BoxGeometry(m.w, m.h, m.len), mat(0, 0, 0), C(m.color), 0.05);
    b.add(new THREE.BoxGeometry(m.w * 0.85, m.h * 0.3, m.len * 0.8), mat(0, -m.h * 0.4, 0), C(m.belly));
    b.add(new THREE.BoxGeometry(m.w * 1.05, m.h * 1.08, m.len * 0.35), mat(0, m.h * 0.04, m.len * 0.3), C(m.color), 0.05); // shoulders
  }, material));
  // head
  const head = new THREE.Group();
  head.position.set(0, m.h * 0.35 + (m.neck || 0.15), m.len / 2 + (m.neck || 0.15) * 0.4);
  body.add(head);
  const hs = m.head;
  head.add(partMesh((b) => {
    if (m.neck) b.add(new THREE.BoxGeometry(m.w * 0.45, m.neck + 0.1, m.w * 0.45), mat(0, -m.neck * 0.45, -0.08, 0, 1, 1, 1, 0.5), C(m.color));
    b.add(new THREE.BoxGeometry(hs, hs, hs * 1.1), mat(0, 0, 0), C(m.color), 0.04);
    const sn = m.snout || hs * 0.6;
    b.add(new THREE.BoxGeometry(hs * 0.62, hs * 0.55, sn), mat(0, -hs * 0.15, hs * 0.5 + sn / 2), C(m.snoutColor || m.color));
    b.add(new THREE.BoxGeometry(hs * 0.25, hs * 0.18, 0.06), mat(0, -hs * 0.05, hs * 0.5 + sn), C(0x1a1410));
    for (const s of [-1, 1]) {
      b.add(new THREE.BoxGeometry(0.06, 0.07, 0.04), mat(s * hs * 0.4, hs * 0.18, hs * 0.5), C(0x111111));
      if (m.ears === 'long') b.add(new THREE.BoxGeometry(0.07, 0.38, 0.12), mat(s * hs * 0.25, hs * 0.65, -hs * 0.1, 0, 1, 1, 1, -0.2, s * 0.15), C(m.color));
      else if (m.ears === 'big') b.add(new THREE.BoxGeometry(0.28, 0.14, 0.06), mat(s * hs * 0.75, hs * 0.38, -hs * 0.2, 0, 1, 1, 1, 0, s * 0.3), C(m.color));
      else if (m.ears === 'round') b.add(new THREE.IcosahedronGeometry(hs * 0.18, 0), mat(s * hs * 0.4, hs * 0.55, -hs * 0.1), C(m.color));
      else b.add(new THREE.ConeGeometry(hs * 0.18, hs * 0.5, 4), mat(s * hs * 0.32, hs * 0.65, -hs * 0.1), C(m.color));
      if (m.antlers === 'deer') {
        b.add(new THREE.CylinderGeometry(0.03, 0.04, 0.55, 4), mat(s * 0.14, hs * 0.75, -0.05, 0, 1, 1, 1, -0.2, s * -0.4), C(0xd8c8a8));
        b.add(new THREE.CylinderGeometry(0.025, 0.03, 0.35, 4), mat(s * 0.3, hs * 1.05, 0.08, 0, 1, 1, 1, 0.5, s * -0.2), C(0xd8c8a8));
      } else if (m.antlers === 'moose') {
        b.add(new THREE.BoxGeometry(0.75, 0.08, 0.45), mat(s * 0.55, hs * 0.75, -0.05, 0, 1, 1, 1, 0, s * 0.35), C(0xc8b088));
        for (let i = 0; i < 3; i++) b.add(new THREE.ConeGeometry(0.05, 0.25, 4), mat(s * (0.6 + i * 0.12), hs * 0.95 + i * 0.03, -0.15 + i * 0.12), C(0xc8b088));
      }
      if (m.horns) b.add(new THREE.ConeGeometry(0.05, 0.3, 4), mat(s * 0.08, hs * 0.65, -0.08, 0, 1, 1, 1, -0.4), C(0x222222));
    }
    if (m.beard) b.add(new THREE.BoxGeometry(0.12, 0.2, 0.1), mat(0, -hs * 0.55, hs * 0.55), C(0xffffff));
  }, material));
  // legs
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const leg = new THREE.Group();
    leg.position.set(sx * m.w * 0.32, -m.h * 0.35, sz * m.len * 0.36);
    body.add(leg);
    leg.add(partMesh((b) => {
      b.add(new THREE.BoxGeometry(m.w * 0.24, m.leg + m.h * 0.2, m.w * 0.24), mat(0, -(m.leg + m.h * 0.2) / 2, 0), C(m.color));
      b.add(new THREE.BoxGeometry(m.w * 0.26, 0.08, m.w * 0.3), mat(0, -(m.leg + m.h * 0.2) + 0.04, 0.02), C(0x2a2018));
    }, material));
    legs.push(leg);
  }
  // tail
  const tail = new THREE.Group();
  tail.position.set(0, m.h * 0.25, -m.len / 2);
  body.add(tail);
  tail.add(partMesh((b) => {
    if (m.tail === 'bushy') b.add(new THREE.BoxGeometry(0.16, 0.16, 0.55), mat(0, -0.12, -0.25, 0, 1, 1, 1, -0.6), C(m.color));
    else if (m.tail === 'long') b.add(new THREE.BoxGeometry(0.1, 0.1, 0.95), mat(0, -0.2, -0.42, 0, 1, 1, 1, -0.5), C(m.color));
    else if (m.tail === 'puff') b.add(new THREE.IcosahedronGeometry(0.09, 0), mat(0, 0, -0.04), C(0xffffff));
    else if (m.tail === 'short') b.add(new THREE.BoxGeometry(0.12, 0.2, 0.1), mat(0, -0.06, -0.04), C(m.tail === 'short' ? 0xf4f0e8 : m.color));
    else b.add(new THREE.BoxGeometry(0.1, 0.1, 0.1), mat(0, 0, -0.04), C(m.color));
  }, material));
  return { root, body, head, legs, tail, height: m.leg + m.h + (m.neck || 0.15) + hs };
}

function buildBird(m, material) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.55;
  root.add(body);
  body.add(partMesh((b) => {
    b.add(new THREE.IcosahedronGeometry(0.4, 0), mat(0, 0, 0, 0, 1, 0.9, 1.25), C(m.color), 0.06);
    // fanned tail
    for (let i = -2; i <= 2; i++) b.add(new THREE.BoxGeometry(0.16, 0.55, 0.05), mat(i * 0.14, 0.25, -0.5, 0, 1, 1, 1, -0.3, i * 0.25), C(i % 2 ? 0x6a5040 : 0x8a6a4a));
  }, material));
  const head = new THREE.Group();
  head.position.set(0, 0.32, 0.38);
  body.add(head);
  head.add(partMesh((b) => {
    b.add(new THREE.CylinderGeometry(0.06, 0.08, 0.35, 5), mat(0, 0, 0), C(0x8aa0c0));
    b.add(new THREE.IcosahedronGeometry(0.1, 0), mat(0, 0.2, 0.04), C(m.head));
    b.add(new THREE.ConeGeometry(0.04, 0.12, 4), mat(0, 0.2, 0.16, 0, 1, 1, 1, Math.PI / 2), C(0xe8c050));
    b.add(new THREE.BoxGeometry(0.05, 0.14, 0.05), mat(0, 0.08, 0.1), C(0xd84a3a));
  }, material));
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.14, -0.25, 0);
    body.add(leg);
    leg.add(partMesh((b) => b.add(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 4), mat(0, -0.15, 0), C(0xc89a5a)), material));
    legs.push(leg);
  }
  return { root, body, head, legs, tail: null, height: 1 };
}

function buildSnake(m, material) {
  const root = new THREE.Group();
  const segs = [];
  for (let i = 0; i < 10; i++) {
    const s = partMesh((b) => b.add(new THREE.BoxGeometry(0.2 - i * 0.01, 0.14, 0.24), mat(0, 0.07, 0), C(i % 2 ? m.color : m.belly)), material);
    root.add(s);
    segs.push(s);
  }
  const head = partMesh((b) => {
    b.add(new THREE.BoxGeometry(0.22, 0.14, 0.3), mat(0, 0.09, 0.05), C(m.color));
    b.add(new THREE.BoxGeometry(0.04, 0.04, 0.04), mat(0.07, 0.15, 0.15), C(0x111111));
    b.add(new THREE.BoxGeometry(0.04, 0.04, 0.04), mat(-0.07, 0.15, 0.15), C(0x111111));
  }, material);
  segs[0].add(head);
  return { root, body: root, head, legs: [], segs, height: 0.5 };
}

function buildSerpent(material) {
  const root = new THREE.Group();
  const segs = [];
  for (let i = 0; i < 9; i++) {
    const r = 1.8 - i * 0.12;
    const s = partMesh((b) => {
      b.add(new THREE.IcosahedronGeometry(r, 0), mat(0, 0, 0), C(i % 2 ? 0x2f7fa8 : 0x3fa0c8), 0.06);
      b.add(new THREE.ConeGeometry(r * 0.35, r * 0.9, 4), mat(0, r * 0.9, 0), C(0x9fe8ff));
    }, material);
    root.add(s);
    segs.push(s);
  }
  const head = partMesh((b) => {
    b.add(new THREE.BoxGeometry(2.2, 1.6, 3.2), mat(0, 0, 0.6), C(0x2f7fa8), 0.05);
    b.add(new THREE.BoxGeometry(1.9, 0.5, 2.6), mat(0, -0.9, 1.0), C(0xbfefff));
    for (const s of [-1, 1]) {
      b.add(new THREE.OctahedronGeometry(0.28, 0), mat(s * 0.8, 0.5, 1.6), C(0xfff27a));
      b.add(new THREE.ConeGeometry(0.25, 1.6, 4), mat(s * 0.7, 1.2, -0.4, 0, 1, 1, 1, -0.6), C(0x9fe8ff));
    }
  }, material);
  segs[0].add(head);
  return { root, body: root, head, legs: [], segs, height: 12 };
}

// ---------------------------------------------------------------------------
// Creature instance
// ---------------------------------------------------------------------------
let NEXT_ID = 1;
class Creature {
  constructor(defId, x, z, terrain, opts = {}) {
    const def = CREATURES[defId];
    this.id = NEXT_ID++;
    this.defId = defId;
    this.def = def;
    this.t = terrain;
    this.hp = def.hp;
    this.home = new THREE.Vector3(x, 0, z);
    this.pos = new THREE.Vector3(x, terrain.heightAt(x, z), z);
    this.facing = Math.random() * 6.28;
    this.state = 'idle';
    this.timer = 1 + Math.random() * 3;
    this.atkTimer = 0;
    this.phase = 0;
    this.speedNow = 0;
    this.flash = 0;
    this.alive = true;
    this.deadT = 0;
    this.provoked = false;
    this.tag = opts.tag || null;
    this.camp = opts.camp || null;
    this.lunge = 0;
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: def.model.glow || 0x000000, emissiveIntensity: def.model.glow ? 0.6 : 0 });
    const m = def.model;
    if (m.kind === 'human') {
      this.char = new Character({ ...m.outfit, scale: m.scale || 1 }, { showCape: !!m.cape, noBlob: true });
      if (m.glow) this.char.root.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(m.glow); o.material.emissiveIntensity = 0.5; } });
      this.char.hold(m.weapon, m.tier);
      this.parts = { root: this.char.root, height: 2 * (m.scale || 1) };
    } else if (m.kind === 'bird') this.parts = buildBird(m, this.material);
    else if (m.kind === 'snake') this.parts = buildSnake(m, this.material);
    else if (m.kind === 'serpent') this.parts = buildSerpent(this.material);
    else if (m.kind === 'bigfoot') this.parts = buildBigfoot(this.material);
    else this.parts = buildQuad(m, this.material);
    this.root = this.parts.root;
    this.root.position.copy(this.pos);
    if (m.kind === 'snake') this.trail = Array.from({ length: 10 }, () => this.pos.clone());
  }

  get maxHp() { return this.hpMax || this.def.hp; }
  get height() { return this.parts.height; }
}

// ---------------------------------------------------------------------------
// Manager: spawning, AI, combat
// ---------------------------------------------------------------------------
const CAMPS = [
  { town: 'Mercur', list: ['chief', 'bandit', 'bandit', 'bandit', 'bandit', 'bandit'] },
  { town: 'Fairfield', list: ['bandit', 'bandit', 'bandit'] },
  { town: 'Thistle', list: ['bandit', 'bandit'] },
  { town: 'Soldier Summit', list: ['bandit', 'bandit', 'bandit'] },
];

export class Creatures {
  constructor(game) {
    this.g = game;
    this.t = game.terrain;
    this.list = [];
    this.spawnTimer = 0;
    this.camps = CAMPS.map((c) => {
      const town = TOWNS.find((t) => t.name === c.town);
      return { ...c, town, members: c.list.map((d) => ({ def: d, creature: null, respawnAt: 0 })) };
    });
    this.tmp = new THREE.Vector3();
  }

  spawn(defId, x, z, opts) {
    const c = new Creature(defId, x, z, this.t, opts);
    this.list.push(c);
    this.g.scene.add(c.root);
    return c;
  }
  remove(c) {
    this.g.scene.remove(c.root);
    this.list = this.list.filter((x) => x !== c);
  }

  biomeTable(x, z) {
    const t = this.t;
    const m = t.yToM(t.heightAt(x, z));
    const { lon } = t.worldToLatLon(x, z);
    const night = this.g.sky.isNight;
    if (m < 1600) return [['rabbit', 40], ['turkey', 18], ['coyote', night ? 45 : 20], ['deer', 8], ...(lon < -111.95 ? [['snake', 22]] : [['snake', 4]])];
    if (m < 2100) return [['deer', 35], ['rabbit', 14], ['coyote', night ? 30 : 16], ['turkey', 10], ['bear', 6], ['cougar', 2], ...(lon < -111.95 ? [['snake', 10]] : [])];
    if (m < 2900) return [['deer', 28], ['bear', 15], ['moose', 12], ['cougar', 6], ['coyote', 8], ['rabbit', 6]];
    return [['goat', 50], ['cougar', 8], ['moose', 4]];
  }

  pick(table) {
    let r = Math.random() * table.reduce((a, e) => a + e[1], 0);
    for (const [id, w] of table) { r -= w; if (r <= 0) return id; }
    return table[0][0];
  }

  okSpot(x, z) {
    const t = this.t;
    if (!t.inBounds(x, z) || t.waterLevelAt(x, z) > -Infinity) return false;
    if (t.normalAt(x, z).y < 0.6) return false;
    for (const tw of TOWNS) if (Math.hypot(tw.x - x, tw.z - z) < tw.r * 1.6) return false;
    return true;
  }

  update(dt) {
    const g = this.g, p = g.controller.pos;
    // ---- wild spawns around the player ----
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 0.8;
      const wild = this.list.filter((c) => !c.camp && !c.tag && c.alive);
      for (const c of wild) if (c.pos.distanceTo(p) > 230) this.remove(c);
      if (wild.length < 14) {
        const a = Math.random() * Math.PI * 2, d = 70 + Math.random() * 80;
        const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
        if (this.okSpot(x, z)) {
          const id = this.pick(this.biomeTable(x, z));
          const n = id === 'coyote' && Math.random() < 0.5 ? 2 + Math.floor(Math.random() * 2) : id === 'turkey' || id === 'deer' ? 1 + Math.floor(Math.random() * 3) : 1;
          for (let i = 0; i < n; i++) this.spawn(id, x + (Math.random() - 0.5) * 6, z + (Math.random() - 0.5) * 6);
        }
      }
      // camps
      const now = performance.now() / 1000;
      for (const camp of this.camps) {
        const near = Math.hypot(camp.town.x - p.x, camp.town.z - p.z) < 240;
        for (const mem of camp.members) {
          if (mem.creature && !this.list.includes(mem.creature)) mem.creature = null;
          if (near && !mem.creature && now > mem.respawnAt) {
            const a = Math.random() * 6.28, d = 4 + Math.random() * camp.town.r * 0.8;
            mem.creature = this.spawn(mem.def, camp.town.x + Math.cos(a) * d, camp.town.z + Math.sin(a) * d, { camp: mem });
          } else if (!near && mem.creature && mem.creature.alive) { this.remove(mem.creature); mem.creature = null; }
        }
      }
    }

    // ---- per creature AI ----
    const P = g.player;
    const playerAlive = !g.dead;
    for (const c of [...this.list]) {
      const dist = Math.hypot(c.pos.x - p.x, c.pos.z - p.z);
      if (c.follow && c.alive && dist > 60) { const a = Math.random() * 6.28; c.pos.set(p.x + Math.cos(a) * 3, 0, p.z + Math.sin(a) * 3); }   // a rescued baby keeps up, however far you went
      const vis = Math.hypot(c.pos.x - p.x, c.pos.z - p.z) < 260;
      c.root.visible = vis;
      if (!vis) continue;
      if (!c.alive) { this.updateDead(c, dt); continue; }
      if (c.def.ai && g.bosses) { c.flash = Math.max(0, c.flash - dt * 4); c.lunge = Math.max(0, c.lunge - dt * 3); if (dist < 200) g.bosses.update(c, dt, dist); continue; }   // bosses run their own fight
      // a lost baby animal you're taking home (learn/do/rescue.js): it trots after you, never fights, never strays
      if (c.follow) {
        if (dist > 60) { const a = Math.random() * 6.28; c.pos.set(p.x + Math.cos(a) * 3, 0, p.z + Math.sin(a) * 3); }   // you fast-travelled: it comes along
        else if (dist > 3) {
          // stuck behind a rock or fence for a moment? it scampers around and pops up beside you
          if (dist > 12) { c._stuckT = (c._stuckT || 0) + dt; if (c._stuckT > 1.5) { c._stuckT = 0; const a = Math.random() * 6.28; c.pos.set(p.x + Math.cos(a) * 3, 0, p.z + Math.sin(a) * 3); } } else c._stuckT = 0;
          const sp = Math.min(c.def.run, dist > 10 ? c.def.run : c.def.speed * 1.8), dx = p.x - c.pos.x, dz = p.z - c.pos.z;
          c.pos.x += (dx / dist) * sp * dt; c.pos.z += (dz / dist) * sp * dt;
          g.colliders.resolve(c.pos, c.def.radius * 0.8);
          let df = Math.atan2(dx, dz) - c.facing; df = Math.atan2(Math.sin(df), Math.cos(df)); c.facing += df * (1 - Math.exp(-dt * 8));
          c.speedNow = sp;
        } else c.speedNow = 0;
        c.pos.y = this.t.heightAt(c.pos.x, c.pos.z);
        this.animate(c, dt);
        continue;
      }
      if (dist > 160 && c.state !== 'return') { this.animate(c, dt); continue; }
      const d = c.def;
      c.atkTimer = Math.max(0, c.atkTimer - dt);
      c.flash = Math.max(0, c.flash - dt * 4);
      c.lunge = Math.max(0, c.lunge - dt * 3);
      c.timer -= dt;
      // gentle mode (for young players): wild animals only fight back; quest foes and bandits still fight
      const gentle = g.profile?.settings?.gentle && !d.boss && !c.tag && (!c.camp || g.quests?.youngNow?.());   // K/1st: camps leave them be too
      const hostile = playerAlive && ((d.behavior === 'aggressive' && !gentle) || d.behavior === 'boss' || c.provoked);
      const homeDist = Math.hypot(c.pos.x - c.home.x, c.pos.z - c.home.z);
      let target = null, speed = 0;

      if (c.state === 'return') {
        target = c.home; speed = d.run || d.speed;
        if (homeDist < 3) { c.state = 'idle'; c.hp = d.hp; c.provoked = false; }
      } else if (d.behavior === 'flee' && dist < (c.state === 'flee' ? 26 : 11) && playerAlive) {
        c.state = 'flee';
        this.tmp.set(c.pos.x * 2 - p.x, 0, c.pos.z * 2 - p.z);
        target = this.tmp; speed = d.run;
      } else if (hostile && (dist < (d.aggro || 4) || (c.state === 'chase' && dist < (d.aggro || 6) * 2.2))) {
        c.state = 'chase';
        if (homeDist > (d.boss ? 45 : 70)) { c.state = 'return'; continue; }
        const reach = (d.reach || 1.4) + c.def.radius;
        if (dist > reach) { target = p; speed = d.run; }
        else {
          // attack
          c.facing = Math.atan2(p.x - c.pos.x, p.z - c.pos.z);
          if (c.atkTimer <= 0) {
            c.atkTimer = d.atk || 1.5;
            c.lunge = 1;
            if (c.char) c.char.attack();
            setTimeout(() => this.creatureHits(c), 220);
          }
        }
      } else if (d.behavior !== 'boss') {
        if (c.state === 'chase' || c.state === 'flee') { c.state = 'idle'; c.timer = 2; }
        if (c.state === 'idle' && c.timer <= 0) {
          c.state = 'wander';
          const a = Math.random() * 6.28, r = 3 + Math.random() * 12;
          c.wanderTo = new THREE.Vector3(c.home.x + Math.cos(a) * r, 0, c.home.z + Math.sin(a) * r);
          c.timer = 6;
        }
        if (c.state === 'wander') {
          target = c.wanderTo; speed = d.speed;
          if (c.timer <= 0 || Math.hypot(c.pos.x - target.x, c.pos.z - target.z) < 1) { c.state = 'idle'; c.timer = 2 + Math.random() * 5; target = null; }
        }
      }
      // move
      if (target && speed > 0) {
        const dx = target.x - c.pos.x, dz = target.z - c.pos.z, l = Math.hypot(dx, dz) || 1;
        const nx = c.pos.x + (dx / l) * speed * dt, nz = c.pos.z + (dz / l) * speed * dt;
        if (this.t.waterLevelAt(nx, nz) > this.t.heightAt(nx, nz) + 0.4 || !this.t.inBounds(nx, nz)) {
          if (c.state === 'wander') c.state = 'idle';
        } else {
          c.pos.x = nx; c.pos.z = nz;
          if (dist < 60) g.colliders.resolve(c.pos, c.def.radius * 0.8);
          const want = Math.atan2(dx, dz);
          let df = want - c.facing; df = Math.atan2(Math.sin(df), Math.cos(df));
          c.facing += df * (1 - Math.exp(-dt * 8));
        }
        c.speedNow = speed;
      } else c.speedNow = 0;
      c.pos.y = this.t.heightAt(c.pos.x, c.pos.z);
      this.animate(c, dt);
    }
  }

  animate(c, dt) {
    const parts = c.parts;
    c.root.position.copy(c.pos);
    c.root.rotation.y = c.facing;
    c.material.emissive.setRGB(c.flash, c.flash * 0.2, c.flash * 0.2);
    if (c.def.model.glow && c.flash <= 0) c.material.emissive.set(c.def.model.glow).multiplyScalar(0.6);
    if (c.char) {
      c.char.update(dt, { speed: c.speedNow, grounded: true, swimming: false, vy: 0, sprint: c.speedNow > 7 });
      return;
    }
    const kind = c.def.model.kind;
    c.phase += dt * (c.speedNow * 1.4 + 0.5);
    if (kind === 'snake') {
      // body follows the head's trail
      c.trail.unshift(c.pos.clone());
      c.trail.length = Math.min(c.trail.length, 60);
      parts.segs.forEach((s, i) => {
        const tp = c.trail[Math.min(c.trail.length - 1, i * 3)] || c.pos;
        const wig = Math.sin(c.phase * 3 - i * 0.8) * 0.12 * (c.speedNow > 0 ? 1 : 0.3);
        s.position.set(0, 0, -i * 0.22);
        s.position.x = wig;
        s.position.y = i === 0 ? 0.08 + c.lunge * 0.35 : 0;
        void tp;
      });
      return;
    }
    if (kind === 'serpent') {
      const rise = Math.min(1, c.risen = (c.risen || 0) + dt * 0.4);
      parts.segs.forEach((s, i) => {
        const f = i / parts.segs.length;
        const sway = Math.sin(c.phase * 0.8 + i * 0.6) * 1.2;
        s.position.set(sway, (Math.sin((1 - f) * Math.PI * 0.85) * 11 - 2) * rise + c.lunge * (1 - f) * 2, -i * 2.2 + c.lunge * (1 - f) * 5);
      });
      parts.segs[0].rotation.x = 0.35 + c.lunge * 0.6;
      return;
    }
    const amp = Math.min(c.speedNow / 6, 1) * 0.7;
    parts.legs.forEach((l, i) => {
      const ph = c.phase * 2.4 + (i === 0 || i === 3 ? 0 : Math.PI);
      l.rotation.x = Math.sin(ph) * amp;
    });
    parts.body.rotation.x = -c.lunge * 0.25;
    parts.body.position.y = (parts.body.userData.baseY ??= parts.body.position.y) + Math.abs(Math.sin(c.phase * 2.4)) * amp * 0.12;
    if (parts.head) parts.head.rotation.x = c.lunge * 0.5 + (c.speedNow === 0 ? Math.sin(c.phase * 0.7) * 0.15 + 0.1 : 0);
    if (parts.tail) parts.tail.rotation.y = Math.sin(c.phase * 3) * 0.3;
  }

  updateDead(c, dt) {
    if (c.def.ai && this.g.bosses) { if (this.g.bosses.updateDead(c, dt)) this.remove(c); return; }
    c.deadT += dt;
    if (c.char) { c.char.ko = Math.min(1, c.char.ko + dt * 3); c.char.update(dt, { speed: 0, grounded: true, swimming: false, vy: 0 }); }
    else {
      c.root.rotation.z = Math.min(Math.PI / 2, c.deadT * 5);
      if (c.def.model.kind === 'serpent') c.root.position.y -= dt * 4;
    }
    if (c.deadT > 4) { c.root.scale.multiplyScalar(1 - dt * 3); }
    if (c.deadT > 5) this.remove(c);
  }

  // ---------------- combat ----------------
  creatureHits(c) {
    const g = this.g;
    if (!c.alive || g.dead || g.challenge?.open || g.room) return;   // safe indoors
    const p = g.controller.pos;
    const reach = (c.def.reach || 1.4) + c.def.radius + 0.9;
    if (Math.hypot(c.pos.x - p.x, c.pos.z - p.z) > reach) return;
    const P = g.player;
    const hit = clamp(0.65 - P.defense * 0.02 + (c.def.lvl - P.skills.combatLevel) * 0.012, 0.12, 0.9);
    if (Math.random() > hit) { g.overlay.hitsplat(p.x, p.y + 2, p.z, 0, 'player'); return; }
    const [lo, hi] = c.def.dmg;
    let dmg = Math.max(1, lo + Math.floor(Math.random() * (hi - lo + 1)) - Math.floor(P.defense / 6));
    if (g.profile?.settings?.gentle) dmg = Math.max(1, Math.round(dmg * 0.5));
    g.combat.damagePlayer(dmg, c);
  }

  // player swing resolves against creatures in front
  resolvePlayerHit(facing, pos) {
    const g = this.g, P = g.player;
    let best = null, bd = 1e9;
    for (const c of this.list) {
      if (!c.alive || c.follow) continue;   // never the baby animal you're taking home
      const dx = c.pos.x - pos.x, dz = c.pos.z - pos.z, d = Math.hypot(dx, dz);
      const reach = 2.4 + c.def.radius;
      if (d > reach) continue;
      const dot = (dx * Math.sin(facing) + dz * Math.cos(facing)) / (d || 1);
      if (dot < 0.25 && d > c.def.radius + 0.6) continue;
      if (d < bd) { bd = d; best = c; }
    }
    if (!best) return null;
    const c = best;
    const lvl = P.skills.combatLevel;
    const hitChance = clamp(0.72 + (lvl - c.def.lvl) * 0.02 + P.attack * 0.005, 0.25, 0.95);
    const maxHit = Math.floor(2 + P.attack * 0.6 + P.skills.level('combat') * 0.35);
    let dmg = Math.random() < hitChance ? 1 + Math.floor(Math.random() * maxHit) : 0;
    if (dmg && g.world) dmg = Math.round(dmg * g.world.damageBonus(c.defId));
    if (c.def.ai && g.bosses) dmg = g.bosses.adjust(c, dmg);   // double while he's dazed, none while he roars
    dmg = Math.min(dmg, c.hp);
    c.hp -= dmg;
    c.flash = dmg > 0 ? 1 : 0;
    c.provoked = true;
    if (c.state !== 'chase' && c.def.behavior !== 'flee') c.state = 'chase';
    g.overlay.hitsplat(c.pos.x, c.pos.y + c.height * 0.8, c.pos.z, dmg, 'enemy');
    if (dmg > 0) {
      P.skills.add('combat', dmg * 4);
      P.skills.add('vitality', dmg * 1.33);
      g.particles.burst(new THREE.Vector3(c.pos.x, c.pos.y + c.height * 0.5, c.pos.z), c.def.model.glow ? 0x9fe8ff : 0xb8302a, 5, 0.6);
      g.hud.sfx('hit');
      // knockback for small things
      if (c.def.hp < 50 && c.def.behavior !== 'boss') { c.pos.x += Math.sin(facing) * 0.5; c.pos.z += Math.cos(facing) * 0.5; }
    } else g.hud.sfx('miss');
    if (c.hp <= 0) this.kill(c);
    else if (c.def.ai && g.bosses) g.bosses.afterHit(c);
    return c;
  }

  kill(c) {
    const g = this.g, P = g.player;
    c.alive = false;
    c.state = 'dead';
    if (c.camp) c.camp.respawnAt = performance.now() / 1000 + (c.def.boss ? 120 : 60);
    const loot = [];
    for (const [id, lo, hi, p] of c.def.drops) {
      if (Math.random() > p) continue;
      const n = lo + Math.floor(Math.random() * (hi - lo + 1));
      if (P.add(id, n)) loot.push(`${n > 1 ? n + ' ' : ''}${item(id).name.toLowerCase()}`);
    }
    emit('kill', { creature: c.defId, id: c.id, tag: c.tag, x: c.pos.x, z: c.pos.z });
    if (c.def.ai && g.bosses) { g.bosses.defeated(c); if (loot.length) g.hud.chat(`Bigfoot leaves you a gift: ${loot.join(', ')}.`, 'good'); return; }
    g.hud.chat(`You defeat the ${c.def.name.toLowerCase()}.${loot.length ? ' Loot: ' + loot.join(', ') + '.' : ''}`, 'good');
    g.hud.sfx('get');
  }

  nearestHostile(pos, maxD) {
    let best = null, bd = maxD;
    for (const c of this.list) {
      if (!c.alive || c.follow) continue;
      const d = Math.hypot(c.pos.x - pos.x, c.pos.z - pos.z);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }
}

// ---------------------------------------------------------------------------
// Player-side combat: swinging, taking damage, getting knocked out
// ---------------------------------------------------------------------------
export class Combat {
  constructor(game) {
    this.g = game;
    this.cooldown = 0;
    this.regenT = 0;
    this.inCombatT = 0;
    addEventListener('keydown', (e) => { if (e.code === 'KeyF' && !e.repeat) this.swing(); });
  }

  swing() {
    const g = this.g;
    if (this.cooldown > 0 || g.dead || g.ui?.modalOpen || g.controller.swimming || g.garage?.driving) return;
    if (g.actions.busy) g.actions.cancel(true);
    const P = g.player, ctl = g.controller;
    this.cooldown = 0.62;
    // aim assist: turn toward the nearest creature roughly ahead
    const near = g.creatures.nearestHostile(ctl.pos, 4.5);
    if (near) {
      const a = Math.atan2(near.pos.x - ctl.pos.x, near.pos.z - ctl.pos.z);
      let d = a - ctl.facing; d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) < 2.2) ctl.facing = a;
    }
    const w = P.equip.weapon ? item(P.equip.weapon).weapon : null;
    g.character.hold(w ? 'sword' : null, w?.tier || 1);
    g.character.attack();
    g.hud.sfx('swing');
    setTimeout(() => {
      g.bosses?.trySwat(ctl.pos);   // a golden boulder about to land near you goes back at Bigfoot
      const hit = g.creatures.resolvePlayerHit(ctl.facing, ctl.pos);
      if (hit) this.inCombatT = 6;
    }, 200);
  }

  damagePlayer(dmg, src) {
    const g = this.g, P = g.player;
    if (g.dead || g.garage?.driving) return;   // safe inside the truck
    if (g.controller.dodgeT > 0) { const p = g.controller.pos; g.overlay.hitsplat(p.x, p.y + 2.1, p.z, 0, 'player'); return; }   // mid-roll: untouchable
    P.hp = Math.max(0, P.hp - dmg);
    this.inCombatT = 6;
    const p = g.controller.pos;
    g.overlay.hitsplat(p.x, p.y + 2.1, p.z, dmg, 'player');
    g.hud.flashDamage();
    g.hud.sfx('hurt');
    if (P.hp <= 0) g.knockOut(src);
  }

  update(dt) {
    const g = this.g, P = g.player;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.inCombatT = Math.max(0, this.inCombatT - dt);
    // weapon in hand while fighting, put away afterwards
    if (!g.actions.busy) {
      const w = P.equip.weapon ? item(P.equip.weapon).weapon : null;
      if (this.inCombatT > 0 && w) g.character.hold('sword', w.tier);
      else if (this.inCombatT <= 0 && g.character.heldKey && g.character.heldKey.startsWith('sword')) g.character.hold(null);
    }
    // health regen out of combat
    if (!g.dead && P.hp < P.maxHp && this.inCombatT <= 0) {
      this.regenT += dt;
      const rate = 4;
      if (this.regenT > rate) { this.regenT = 0; P.heal(1); }
    }
  }
}

export { smooth };
