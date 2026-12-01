// A world you can touch (g.play). Two parts:
//  1. A PLAYGROUND in every town (built once, on the flattest open spot near the middle, off the roads): two swings,
//     a slide, a seesaw (two people! or Skye sits on the other end), a merry-go-round, spring riders (a duck and a
//     pony), a sandbox you can dig in for treasure, a wishing well, a drinking fountain and benches.
//  2. NATURE all around you, made fresh in a ring of map cells around wherever you walk (seeded by the cell, so it's
//     the same for everyone and the same every time): flowers to smell and pick, rocks to flip (bugs under them!),
//     puddles to splash in, leaf piles to jump in, feathers and pinecones to find, ducks to feed at the water, birds
//     that fly off when you run at them, mushroom fairy rings, and fireflies at night.
// Everything you find goes in the Nature Book (game/naturebook.js). Interactions show in the E list (candidates).
import * as THREE from 'three';
import { TOWNS } from './towns.js';

const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });
const glow = (c, k = 0.8) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: k, flatShading: true });
const M = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sc) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); if (sc) o.scale.set(...sc); o.castShadow = true; o.receiveShadow = true; return o; };
const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, s = 8) => new THREE.CylinderGeometry(a, b, h, s), cone = (r, h, s = 6) => new THREE.ConeGeometry(r, h, s);
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const hash = (i, j) => ((i * 73856093) ^ (j * 19349663)) >>> 0;
const C = { red: 0xd8362a, yellow: 0xffc82a, blue: 0x2a6ad8, green: 0x3aa84a, purple: 0x8a4ae0, orange: 0xff8a1a, metal: 0x8a8f98, wood: 0x9a6a3a, sand: 0xe8d6a0, mat: 0x5a8a5a };
const FLOWERS = { daisy: [0xffffff, 0xffd23a], poppy: [0xe8402e, 0x2a1a10], sunflower: [0xffc82a, 0x6a3a10], bluebell: [0x5a7ae0, 0xe8e8ff], lupine: [0x8a4ae0, 0xd8c8ff], sego: [0xfff8f0, 0xffd23a] };
const BUGS = ['worm', 'pillbug', 'beetle', 'cricket', 'snail', 'ant', 'ladybug', 'spider'];
const SAND = ['shell', 'marble', 'dino', 'key', 'shell', 'marble', 'coins', 'coins'];
const CELL = 36, RING = 3;

export class PlayWorld {
  constructor(g) {
    this.g = g; this.t = 0; this.things = []; this.cells = new Map(); this.parks = [];
    this.root = new THREE.Group(); g.scene.add(this.root);
    this.natureRoot = new THREE.Group(); g.scene.add(this.natureRoot);
    this.used = new Map();   // key -> time it was used (picked flowers stay gone a while, flipped rocks flip back)
  }
  get nb() { return this.g.nature; }
  young() { return document.body.classList.contains('young'); }
  say(t) { this.g.guide?.say(t, { now: true }); }

  // ================================================================== playgrounds
  buildParks() {
    const g = this.g, T = g.terrain, nav = g.guide?.nav;
    for (const town of TOWNS) {
      if (!['city', 'town', 'village', 'lodge', 'dock'].includes(town.type) || !T.inBounds(town.x, town.z)) continue;
      const spot = this.findSpot(town, nav); if (!spot) continue;
      this.parks.push(this.buildPark(spot.x, spot.z, spot.yaw, town));
    }
  }
  findSpot(town, nav) {
    const T = this.g.terrain, r = rng(hash(Math.round(town.x), Math.round(town.z)));
    for (let k = 0; k < 260; k++) {
      const a = r() * Math.PI * 2, d = (town.r || 40) * (0.3 + r() * (k < 120 ? 1.0 : 1.8)), x = town.x + Math.cos(a) * d, z = town.z + Math.sin(a) * d;
      let ok = true, hmin = 1e9, hmax = -1e9;
      for (let i = -2; i <= 2 && ok; i++) for (let j = -2; j <= 2 && ok; j++) {
        const px = x + i * 4, pz = z + j * 4, h = T.heightAt(px, pz);
        hmin = Math.min(hmin, h); hmax = Math.max(hmax, h);
        if (T.waterLevelAt(px, pz) > h - 0.3 || (nav && (!nav.free(px, pz) || nav.roadAt(px, pz))) || this.g.colliders.platformHeight(px, pz) > -Infinity) ok = false;
      }
      if (ok && hmax - hmin < 2.2) return { x, z, yaw: Math.atan2(town.x - x, town.z - z) };
    }
    return null;
  }
  buildPark(x0, z0, yaw, town) {
    const g = this.g, T = g.terrain, grp = new THREE.Group(); this.root.add(grp);
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const W = (x, z) => ({ x: x0 + x * cs + z * sn, z: z0 - x * sn + z * cs });
    const gy = (x, z) => { const w = W(x, z); return T.heightAt(w.x, w.z); };
    const put = (o, x, z, dy = 0) => { const w = W(x, z); o.position.set(w.x, T.heightAt(w.x, w.z) + dy, w.z); o.rotation.y += yaw; grp.add(o); return o; };
    const park = { town: town.name, x: x0, z: z0, yaw, W, gy, swings: [], seesaw: null, merry: null, riders: [], sand: null, well: null, fountain: null, benches: [] };
    // soft rubber ground + a little fence of posts
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const m = M(box(2.62, 0.12, 2.62), lam((i + j) & 1 ? 0x4a8a5a : 0x5a9a6a)); put(m, i * 2.6, j * 2.6, 0.04); }
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, R = 10.2; if (i % 7 === 3) continue; const p = M(cyl(0.08, 0.08, 0.7, 5), lam(0xffffff)); put(p, Math.cos(a) * R, Math.sin(a) * R, 0.35); }

    // --- swings: an A-frame and two seats on ropes
    { const sx = -5.5, sz = -3;
      for (const s of [-1, 1]) for (const k of [-1, 1]) { const leg = M(cyl(0.08, 0.08, 3.4, 6), lam(C.red)); put(leg, sx + s * 2.2, sz + k * 0.7, 1.6); leg.rotation.x = k * 0.22; }
      const beam = M(box(4.6, 0.16, 0.16), lam(C.red)); put(beam, sx, sz, 3.2);
      for (const e of [-1, 1]) {
        const piv = new THREE.Group(); put(piv, sx + e * 1.1, sz, 3.15);
        for (const k of [-0.25, 0.25]) piv.add(M(cyl(0.015, 0.015, 2.4, 4), lam(0x555555), k, -1.2, 0));
        piv.add(M(box(0.62, 0.06, 0.3), lam(e < 0 ? C.blue : C.yellow), 0, -2.42, 0));
        park.swings.push({ piv, lx: sx + e * 1.1, lz: sz, amp: 0, rider: false });
      } }
    // --- slide: a ladder up to a little tower, a long wavy slide down
    { const tx = 4.5, tz = -4.5, h = 2.2;
      for (const a of [-1, 1]) for (const b of [-1, 1]) put(M(cyl(0.08, 0.08, h + 1.2, 6), lam(C.blue)), tx + a * 0.6, tz + b * 0.6, (h + 1.2) / 2);
      put(M(box(1.3, 0.12, 1.3), lam(C.yellow)), tx, tz, h);
      const roof = M(cone(1.05, 0.8, 4), lam(C.red)); roof.rotation.y = Math.PI / 4; put(roof, tx, tz, h + 1.6);
      for (let i = 0; i < 7; i++) put(M(box(0.7, 0.06, 0.08), lam(C.metal)), tx, tz - 0.7 - 0.12, 0.3 * (i + 1));   // ladder rungs
      for (const s of [-1, 1]) put(M(cyl(0.035, 0.035, h + 0.6, 5), lam(C.metal)), tx + s * 0.35, tz - 0.82, (h + 0.6) / 2);
      const L = 4.6, ang = Math.atan2(h - 0.3, L);
      const sl = M(box(0.8, 0.08, Math.hypot(L, h - 0.3)), lam(C.yellow)); put(sl, tx, tz + 0.65 + L / 2, 0.3 + (h - 0.3) / 2 + 0.05); sl.rotation.x = ang;
      for (const s of [-1, 1]) { const rail = M(box(0.06, 0.22, Math.hypot(L, h - 0.3)), lam(C.orange)); put(rail, tx + s * 0.4, tz + 0.65 + L / 2, 0.3 + (h - 0.3) / 2 + 0.16); rail.rotation.x = ang; }
      park.slide = { top: { x: tx, z: tz }, start: { x: tx, z: tz - 1.2 }, end: { x: tx, z: tz + 0.65 + L + 0.6 }, h };
      for (const a of [-1, 1]) for (const b of [-1, 1]) { const w = W(tx + a * 0.6, tz + b * 0.6); g.colliders.addCircle(w.x, w.z, 0.12); } }
    // --- seesaw
    { const sx = 0, sz = 4; put(M(box(0.4, 0.6, 0.4), lam(C.metal)), sx, sz, 0.3);
      const piv = new THREE.Group(); put(piv, sx, sz, 0.62);
      piv.add(M(box(0.36, 0.1, 4.4), lam(C.green)), M(box(0.42, 0.06, 0.45), lam(C.red), 0, 0.07, 1.95), M(box(0.42, 0.06, 0.45), lam(C.blue), 0, 0.07, -1.95));
      for (const e of [-1, 1]) piv.add(M(box(0.5, 0.05, 0.05), lam(C.metal), 0, 0.35, e * 1.7), M(cyl(0.03, 0.03, 0.3, 4), lam(C.metal), 0, 0.2, e * 1.7));
      park.seesaw = { piv, lx: sx, lz: sz, tilt: 0 }; }
    // --- merry-go-round
    { const mx = 5.5, mz = 4; const disc = new THREE.Group(); put(disc, mx, mz, 0.25);
      disc.add(M(cyl(1.6, 1.6, 0.14, 16), lam(C.orange)));
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; disc.add(M(cyl(0.035, 0.035, 0.9, 5), lam(C.metal), Math.cos(a) * 1.0, 0.5, Math.sin(a) * 1.0)); disc.add(M(box(0.06, 0.06, 2.0), lam([C.red, C.yellow, C.blue, C.green][i]), Math.cos(a) * 0.5, 0.95, Math.sin(a) * 0.5, 0, -a)); }
      disc.add(M(cyl(0.12, 0.12, 1.0, 6), lam(C.metal), 0, 0.5, 0));
      park.merry = { disc, lx: mx, lz: mz, ang: 0, spin: 0.6 }; const w = W(mx, mz); g.colliders.addCircle(w.x, w.z, 0.25); }
    // --- spring riders: a duck and a pony
    for (const [kind, rx, rz] of [['duck', -2, -6.5], ['pony', 0.5, -6.5]]) {
      const r = new THREE.Group(); put(r, rx, rz, 0);
      r.add(M(cyl(0.18, 0.18, 0.1, 8), lam(C.metal), 0, 0.05, 0));
      const body = new THREE.Group(); body.position.y = 0.55; r.add(body);
      for (let i = 0; i < 5; i++) body.add(M(new THREE.TorusGeometry(0.1, 0.025, 4, 8), lam(C.metal), 0, -0.45 + i * 0.08, 0, Math.PI / 2));
      if (kind === 'duck') body.add(M(ico(0.32, 1), lam(C.yellow), 0, 0.05, 0, 0, 0, 0, [0.9, 0.8, 1.3]), M(ico(0.2, 1), lam(C.yellow), 0, 0.35, 0.3), M(box(0.16, 0.06, 0.16), lam(C.orange), 0, 0.33, 0.48));
      else body.add(M(box(0.32, 0.32, 0.8), lam(0xffb6dc), 0, 0.05, 0), M(box(0.26, 0.3, 0.36), lam(0xffb6dc), 0, 0.35, 0.42, -0.4), M(box(0.08, 0.3, 0.4), lam(C.purple), 0, 0.3, 0.2));
      park.riders.push({ r, body, lx: rx, lz: rz, kind, wob: 0 });
    }
    // --- sandbox
    { const bx = -5.5, bz = 4.5; for (const [x, z, w, d] of [[0, -1.6, 3.4, 0.2], [0, 1.6, 3.4, 0.2], [-1.6, 0, 0.2, 3.4], [1.6, 0, 0.2, 3.4]]) put(M(box(w, 0.3, d), lam(C.wood)), bx + x, bz + z, 0.15);
      put(M(box(3.0, 0.16, 3.0), lam(C.sand)), bx, bz, 0.1);
      const pail = new THREE.Group(); pail.add(M(cyl(0.15, 0.11, 0.25, 8), lam(C.red), 0, 0.12, 0), M(new THREE.TorusGeometry(0.14, 0.012, 3, 8, Math.PI), lam(C.metal), 0, 0.25, 0)); put(pail, bx + 0.8, bz - 0.7, 0.18);
      park.sand = { lx: bx, lz: bz, digs: 0 }; }
    // --- wishing well, fountain, benches
    { const wx = 8.5, wz = -1; put(M(cyl(0.9, 0.95, 0.8, 10), lam(0xa8a098)), wx, wz, 0.4); put(M(cyl(0.75, 0.75, 0.05, 10), glow(0x3a8ad8, 0.3)), wx, wz, 0.72);
      for (const s of [-1, 1]) put(M(box(0.1, 1.4, 0.1), lam(C.wood)), wx + s * 0.8, wz, 1.4); const rf = M(cone(1.2, 0.6, 4), lam(0x8a3a2a)); rf.rotation.y = Math.PI / 4; put(rf, wx, wz, 2.3);
      park.well = { lx: wx, lz: wz }; const w = W(wx, wz); g.colliders.addCircle(w.x, w.z, 0.95); }
    { const fx = -8.5, fz = -0.5; put(M(cyl(0.15, 0.2, 0.9, 8), lam(C.metal)), fx, fz, 0.45); put(M(cyl(0.3, 0.2, 0.15, 10), lam(0xd0d4da)), fx, fz, 0.95); park.fountain = { lx: fx, lz: fz }; }
    for (const [bx, bz, ry] of [[-2.5, 8.6, 0], [2.5, 8.6, 0]]) {
      const b = new THREE.Group(); b.add(M(box(1.8, 0.08, 0.45), lam(C.wood), 0, 0.45, 0), M(box(1.8, 0.4, 0.06), lam(C.wood), 0, 0.75, -0.22));
      for (const s of [-0.8, 0.8]) b.add(M(box(0.08, 0.45, 0.4), lam(0x3a3a3a), s, 0.22, 0)); b.rotation.y = Math.PI + ry; put(b, bx, bz, 0);
      park.benches.push({ lx: bx, lz: bz });
    }
    // a sign: the town's playground
    const sign = new THREE.Group(); sign.add(M(box(0.1, 1.6, 0.1), lam(C.wood), 0, 0.8, 0), M(box(1.6, 0.6, 0.08), lam(C.green), 0, 1.5, 0)); put(sign, 0, -9.5, 0);
    return park;
  }

  // ================================================================== nature around you
  cellsAround(px, pz) {
    const ci = Math.floor(px / CELL), cj = Math.floor(pz / CELL), want = new Set();
    for (let i = -RING; i <= RING; i++) for (let j = -RING; j <= RING; j++) want.add(`${ci + i},${cj + j}`);
    for (const [k, c] of this.cells) if (!want.has(k)) { this.natureRoot.remove(c.grp); this.cells.delete(k); }
    for (const k of want) if (!this.cells.has(k)) { const [i, j] = k.split(',').map(Number); this.cells.set(k, this.makeCell(i, j)); }
  }
  makeCell(i, j) {
    const g = this.g, T = g.terrain, r = rng(hash(i, j) + 7), grp = new THREE.Group(), things = [], nav = g.guide?.nav;
    this.natureRoot.add(grp);
    const cell = { grp, things };
    const spot = (tries = 6) => { for (let k = 0; k < tries; k++) { const x = (i + r()) * CELL, z = (j + r()) * CELL; if (!T.inBounds(x, z) || TOWNS.some((tw) => Math.hypot(tw.x - x, tw.z - z) < (tw.r || 40) * 0.55)) continue; /* not in the middle of town */ const h = T.heightAt(x, z); if (T.waterLevelAt(x, z) > h - 0.2) continue; if (nav && (!nav.free(x, z) || nav.roadAt(x, z))) continue; if (T.normalAt(x, z).y < 0.86) continue; return { x, z, y: h }; } return null; };
    const snowy = (y) => T.yToM?.(y) > 2700;
    const add = (o, p, extra) => { o.position.set(p.x, p.y, p.z); grp.add(o); const t = { o, x: p.x, z: p.z, y: p.y, key: `${i},${j}:${things.length}`, ...extra }; things.push(t); return t; };
    // flowers
    if (r() < 0.45) { const p = spot(); if (p && !snowy(p.y)) { const kinds = Object.keys(FLOWERS), kind = kinds[Math.floor(r() * (r() < 0.12 ? kinds.length : kinds.length - 1))]; const n = 4 + Math.floor(r() * 5);
      for (let k = 0; k < n; k++) { const q = { x: p.x + (r() - 0.5) * 3, z: p.z + (r() - 0.5) * 3 }; q.y = T.heightAt(q.x, q.z); const f = this.flower(kind); f.rotation.y = r() * 6; add(f, q, { kind: 'flower', flower: kind }); } } }
    // rocks with bugs under them
    if (r() < 0.4) { const p = spot(); if (p) { const n = 1 + Math.floor(r() * 2); for (let k = 0; k < n; k++) { const q = { x: p.x + (r() - 0.5) * 4, z: p.z + (r() - 0.5) * 4 }; q.y = T.heightAt(q.x, q.z); const o = new THREE.Group(); const rock = M(ico(0.45, 0), lam(0x8a8478), 0, 0.15, 0, r(), r(), 0, [1, 0.55, 0.85]); o.add(rock); o.userData.rock = rock; add(o, q, { kind: 'rock', bug: BUGS[Math.floor(r() * BUGS.length)] }); } } }
    // a puddle
    if (r() < 0.16) { const p = spot(); if (p && !snowy(p.y)) { const o = M(new THREE.CircleGeometry(1.1, 14), new THREE.MeshLambertMaterial({ color: 0x4a7ab0, transparent: true, opacity: 0.75 }), 0, 0.04, 0, -Math.PI / 2); o.scale.set(1, 0.7 + r() * 0.5, 1); o.receiveShadow = false; add(o, p, { kind: 'puddle', R: 1.0 }); } }
    // a leaf pile
    if (r() < 0.14) { const p = spot(); if (p) { const o = new THREE.Group(); for (let k = 0; k < 12; k++) o.add(M(ico(0.32, 0), lam([0xe0a020, 0xc8463a, 0xd86a2a, 0x9a5a2a][k % 4]), (r() - 0.5) * 1.4, 0.15 + r() * 0.3, (r() - 0.5) * 1.4)); add(o, p, { kind: 'leaves', R: 1.2 }); } }
    // a feather or a pinecone to find
    if (r() < 0.22) { const p = spot(); if (p) { const fe = ['bluebird', 'robin', 'magpie', 'owl'][Math.floor(r() * 4)]; const o = new THREE.Group(); o.add(M(box(0.06, 0.02, 0.4), lam({ bluebird: 0x3a7ad8, robin: 0xe07a2a, magpie: 0x1a1a1a, owl: 0x8a6a4a }[fe]), 0, 0.05, 0, 0, r() * 3, 0.3)); o.add(this.glint()); add(o, p, { kind: 'feather', feather: fe }); } }
    if (r() < 0.12) { const p = spot(); if (p) { const o = new THREE.Group(); o.add(M(cone(0.12, 0.28, 6), lam(0x7a5028), 0, 0.12, 0, 0.3)); o.add(this.glint()); add(o, p, { kind: 'treasure', what: r() < 0.25 ? 'geode' : r() < 0.15 ? 'arrowhead' : r() < 0.2 ? 'fossil' : 'pinecone' }); } }
    // a fairy ring of mushrooms
    if (r() < 0.05) { const p = spot(); if (p) { const o = new THREE.Group(); for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; o.add(M(cyl(0.04, 0.05, 0.18, 5), lam(0xf2efe6), Math.cos(a) * 1.3, 0.09, Math.sin(a) * 1.3), M(ico(0.12, 0), lam(0xd8362a), Math.cos(a) * 1.3, 0.2, Math.sin(a) * 1.3, 0, 0, 0, [1, 0.6, 1])); } add(o, p, { kind: 'fairy', R: 1.0 }); } }
    // birds pecking on the ground
    if (r() < 0.22) { const p = spot(); if (p) { const o = new THREE.Group(); const birds = []; for (let k = 0; k < 3 + Math.floor(r() * 4); k++) { const b = new THREE.Group(); b.add(M(ico(0.09, 0), lam([0x3a7ad8, 0x7a5a3a, 0x2a2a2a][k % 3]), 0, 0.09, 0, 0, 0, 0, [1, 0.9, 1.4]), M(cone(0.025, 0.06, 4), lam(0xffb020), 0, 0.1, 0.13, Math.PI / 2)); b.position.set((r() - 0.5) * 2.5, 0, (r() - 0.5) * 2.5); b.rotation.y = r() * 6; o.add(b); birds.push(b); } add(o, p, { kind: 'birds', birds, fly: 0 }); } }
    // ducks at the water's edge
    if (r() < 0.5) { for (let k = 0; k < 8; k++) { const x = (i + r()) * CELL, z = (j + r()) * CELL; if (!T.inBounds(x, z)) continue; const w = T.waterLevelAt(x, z), h = T.heightAt(x, z); if (!(w > h + 0.3)) continue;
      const near = [[2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dz]) => T.waterLevelAt(x + dx * 3, z + dz * 3) < T.heightAt(x + dx * 3, z + dz * 3)); if (!near) continue;
      const o = new THREE.Group(); const ducks = []; for (let n = 0; n < 4; n++) { const d = new THREE.Group(); d.add(M(ico(0.2, 1), lam(n === 0 ? 0x7a5a3a : 0xf2f2f2), 0, 0.08, 0, 0, 0, 0, [1, 0.7, 1.4]), M(ico(0.12, 1), lam(n === 0 ? 0x2a7a3a : 0xf2f2f2), 0, 0.25, 0.2), M(box(0.08, 0.03, 0.1), lam(0xffa020), 0, 0.23, 0.32)); ducks.push({ d, a: r() * 6, R: 1 + r() * 2.5 }); o.add(d); }
      add(o, { x, z, y: w }, { kind: 'ducks', ducks, fed: 0 }); break; } }
    // fireflies (they come out at night)
    if (r() < 0.35) { const p = spot(); if (p && !snowy(p.y)) { const o = new THREE.Group(); const fl = []; for (let k = 0; k < 6; k++) { const f = M(ico(0.05, 0), new THREE.MeshBasicMaterial({ color: 0xd8ff6a, transparent: true })); f.userData.ph = r() * 6; fl.push(f); o.add(f); } add(o, p, { kind: 'fireflies', fl }); } }
    return cell;
  }
  flower(kind) {
    const [petal, mid] = FLOWERS[kind], o = new THREE.Group(), tall = kind === 'sunflower' ? 1.1 : kind === 'lupine' ? 0.6 : 0.35;
    o.add(M(cyl(0.015, 0.02, tall, 4), lam(0x3a8a3a), 0, tall / 2, 0));
    if (kind === 'lupine' || kind === 'bluebell') for (let k = 0; k < 5; k++) o.add(M(ico(0.05, 0), lam(petal), 0, tall * 0.55 + k * 0.07, 0));
    else { for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2, s = kind === 'sunflower' ? 0.16 : 0.07; o.add(M(ico(s * 0.6, 0), lam(petal), Math.cos(a) * s, tall, Math.sin(a) * s, 0, 0, 0, [1, 0.4, 1])); } o.add(M(ico(kind === 'sunflower' ? 0.1 : 0.04, 0), lam(mid), 0, tall + 0.02, 0)); }
    return o;
  }
  glint() { const s = new THREE.Mesh(ico(0.06, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })); s.position.y = 0.45; s.userData.glint = true; return s; }

  // ================================================================== E: what you can do here
  candidates(px, pz, out) {
    const g = this.g, c = g.controller;
    if (c.seat?.play) return;
    for (const P of this.parks) {
      if (Math.hypot(P.x - px, P.z - pz) > 14) continue;
      const d = (lx, lz) => { const w = P.W(lx, lz); return Math.hypot(w.x - px, w.z - pz); };
      P.swings.forEach((s) => { const dd = d(s.lx, s.lz); if (dd < 1.8) out.push({ d: dd - 1.5, label: '🎠 Swing!', run: () => this.ride(P, 'swing', s) }); });
      if (d(P.slide.start.x, P.slide.start.z) < 2 || d(P.slide.end.x, P.slide.end.z) < 2) out.push({ d: -0.2, label: '🛝 Go down the slide!', run: () => this.slide(P) });
      const ss = P.seesaw; for (const e of [-1, 1]) { const dd = d(ss.lx, ss.lz + e * 1.95); if (dd < 1.5) out.push({ d: dd - 1.5, label: '⚖️ Sit on the seesaw', run: () => this.ride(P, 'seesaw', ss, e) }); }
      const mg = P.merry; if (d(mg.lx, mg.lz) < 2.6) out.push({ d: -0.1, label: '🌀 Hop on the merry-go-round', run: () => this.ride(P, 'merry', mg) });
      P.riders.forEach((r) => { const dd = d(r.lx, r.lz); if (dd < 1.4) out.push({ d: dd - 1.5, label: r.kind === 'duck' ? '🦆 Ride the duck' : '🦄 Ride the pony', run: () => this.ride(P, 'rider', r) }); });
      if (d(P.sand.lx, P.sand.lz) < 2.4) out.push({ d: -0.1, label: '🏖️ Dig in the sand', run: () => this.dig(P) });
      if (d(P.well.lx, P.well.lz) < 2.2) out.push({ d: -0.1, label: '🌟 Make a wish (1 coin)', run: () => this.wish(P) });
      if (d(P.fountain.lx, P.fountain.lz) < 1.6) out.push({ d: -0.1, label: '💧 Get a drink', run: () => this.drink(P) });
      P.benches.forEach((b) => { const dd = d(b.lx, b.lz); if (dd < 1.6) out.push({ d: dd - 1.4, label: '🪑 Sit on the bench', run: () => { const w = P.W(b.lx, b.lz - 0.1); g.controller.sitAt(w.x, w.z, P.yaw + Math.PI, 0.45, undefined, { kind: 'chair' }); } }); });
    }
    for (const cell of this.cells.values()) for (const t of cell.things) {
      if (this.gone(t)) continue;
      const dd = Math.hypot(t.x - px, t.z - pz); if (dd > 2.2) continue;
      if (t.kind === 'flower') { out.push({ d: dd - 1.6, label: '🌸 Smell the flower', run: () => this.smell(t) }); out.push({ d: dd - 1.5, label: '💐 Pick it', run: () => this.pick(t) }); }
      else if (t.kind === 'rock') out.push({ d: dd - 1.6, label: '🪨 Flip the rock', run: () => this.flip(t) });
      else if (t.kind === 'feather') out.push({ d: dd - 1.7, label: '🪶 Pick up the feather', run: () => this.take(t, 'feathers', t.feather) });
      else if (t.kind === 'treasure') out.push({ d: dd - 1.7, label: `✨ Pick it up`, run: () => this.take(t, 'treasures', t.what) });
      else if (t.kind === 'ducks' && dd < 4) out.push({ d: dd - 2, label: '🦆 Feed the ducks', run: () => this.feed(t) });
      else if (t.kind === 'fireflies' && this.night() && dd < 2.2) out.push({ d: dd - 1.6, label: '✨ Catch a firefly', run: () => this.firefly(t) });
    }
  }
  gone(t) { const u = this.used.get(t.key); return u != null && this.t - u < (t.kind === 'rock' ? 0 : 600); }
  night() { const h = this.g.sky?.hour ?? 12; return h > 20 || h < 5.5; }

  // ---- playground rides: you sit, the thing moves you
  ride(P, kind, obj, end = 1) {
    const g = this.g, c = g.controller;
    const w = kind === 'swing' ? P.W(obj.lx, obj.lz) : kind === 'seesaw' ? P.W(obj.lx, obj.lz + end * 1.95) : kind === 'merry' ? P.W(obj.lx + 1.2, obj.lz) : P.W(obj.lx, obj.lz);
    c.sitAt(w.x, w.z, P.yaw + (kind === 'seesaw' && end < 0 ? 0 : kind === 'seesaw' ? Math.PI : 0), kind === 'rider' ? 0.75 : 0.5, undefined, { kind: 'chair', arms: 'rest' });
    c.seat.play = { P, kind, obj, end, t0: this.t, base: { x: w.x, z: w.z, y: c.seat.y } };
    c.onStand = () => { if (kind === 'swing') obj.rider = false; c.onStand = null; };
    if (kind === 'swing') { obj.rider = true; this.say(this.young() ? 'Wheee! Up we go!' : 'Swinging! (move or jump to get off)'); }
    if (kind === 'seesaw') this.say(this.young() ? 'Seesaw! Who’s on the other end?' : 'On the seesaw. It needs someone on the other end!');
    if (kind === 'merry') this.say('Round and round!');
    if (kind === 'rider') this.say(obj.kind === 'duck' ? 'Quack! Boing boing!' : 'Giddy up!');
  }
  slide(P) {
    const g = this.g, c = g.controller, S = P.slide;
    const a = P.W(S.start.x, S.start.z), top = P.W(S.top.x, S.top.z), b = P.W(S.end.x, S.end.z), y0 = P.gy(S.start.x, S.start.z);
    c.sitAt(a.x, a.z, P.yaw, 0.4, undefined, { kind: 'chair', legs: 'out' });
    c.seat.play = { P, kind: 'slide', t0: this.t, path: [[a.x, y0, a.z], [top.x, y0 + S.h, top.z], [b.x, P.gy(S.end.x, S.end.z), b.z]] };
    this.g.hud.sfx('tick');
  }

  // ---- the sandbox, the well, the fountain
  dig(P) {
    const g = this.g, S = P.sand, day = new Date().toDateString();
    if (S.day !== day) { S.day = day; S.digs = 0; }
    g.character.emote?.('point');
    const w = P.W(S.lx, S.lz); g.particles?.burst(new THREE.Vector3(w.x, P.gy(S.lx, S.lz) + 0.4, w.z), C.sand, 14, 0.8, 0.8);
    S.digs++;
    const bucket = Object.values(g.player.wardrobe.worn).includes('dig_shovel') || g.player.wardrobe.worn.hand === 'dig_shovel';
    if (S.digs % (bucket ? 2 : 3) !== 0) { if (this.young()) this.say('Dig, dig!'); return; }
    if (S.digs > 18) { this.say('Nothing else today. Try another sandbox!'); return; }
    const what = SAND[Math.floor(Math.random() * SAND.length)];
    if (what === 'coins') { const n = 2 + Math.floor(Math.random() * 4); g.player.add('coins', n, true); g.hud.coinBurst?.(n, null, `You dug up ${n} coins!`); this.say(`Coins in the sand! ${n}!`); }
    else this.nb.find('treasures', what, new THREE.Vector3(w.x, P.gy(S.lx, S.lz) + 0.6, w.z));
  }
  wish(P) {
    const g = this.g; if (!g.player.remove('coins', 1)) { this.say('You need a coin to make a wish.'); return; }
    const w = P.W(P.well.lx, P.well.lz), at = new THREE.Vector3(w.x, P.gy(P.well.lx, P.well.lz) + 0.9, w.z);
    g.particles?.burst(at, 0xffd23a, 24, 1.2, 1.6); g.hud.sfx('coin1', 8);
    setTimeout(() => { g.particles?.burst(at.clone().setY(at.y + 1), 0xb08aff, 30, 1.6, 2); g.hud.sfx('levelup'); }, 600);
    this.nb.find('moments', 'wish', at);
    if (Math.random() < 0.3) { const n = 3 + Math.floor(Math.random() * 6); setTimeout(() => { g.player.add('coins', n, true); g.hud.coinBurst?.(n, null, '🌟 Your wish came true!'); }, 1400); }
    else this.say(['I hope it comes true!', 'Shh! Don’t tell anyone!', 'What did you wish for?'][Math.floor(Math.random() * 3)]);
  }
  drink(P) { const g = this.g, w = P.W(P.fountain.lx, P.fountain.lz); g.particles?.burst(new THREE.Vector3(w.x, P.gy(P.fountain.lx, P.fountain.lz) + 1.1, w.z), 0x9ad8ff, 12, 0.6, 0.6); g.player.heal?.(5); g.character.emote?.('thumbs'); this.say('Ahh! Cold water!'); }

  // ---- nature
  smell(t) { const g = this.g, at = new THREE.Vector3(t.x, t.y + 0.6, t.z); g.particles?.burst(at, 0xffb0d0, 10, 0.4, 1.2); g.character.emote?.('heart'); if (!this.nb.find('flowers', t.flower, at)) this.say(['Mmm! Smells sweet!', 'Mmm! Flowers!', 'Achoo! Ha ha!'][Math.floor(Math.random() * 3)]); }
  pick(t) {
    const g = this.g; this.used.set(t.key, this.t); t.o.visible = false;
    g.player.add('bouquet', 1); this.nb.find('flowers', t.flower, new THREE.Vector3(t.x, t.y + 0.5, t.z));
    g.hud.chat(`💐 You picked a ${t.flower === 'sego' ? 'sego lily' : t.flower}. Give flowers to someone with T!`, 'good');
  }
  flip(t) {
    const g = this.g; if (t.flipped) return;
    t.flipped = this.t; const rock = t.o.userData.rock; rock.rotation.z = 2.4; rock.position.x = 0.5;
    const bug = this.bugMesh(t.bug); bug.position.set(0, 0.05, 0); t.o.add(bug); t.bugM = bug;
    g.hud.sfx('tick');
    this.nb.find('bugs', t.bug, new THREE.Vector3(t.x, t.y + 0.4, t.z)) || this.say(`A ${t.bug === 'pillbug' ? 'pill bug' : t.bug}!`);
  }
  bugMesh(kind) {
    const o = new THREE.Group(), col = { worm: 0xd88a8a, pillbug: 0x6a6a72, beetle: 0x2a3a6a, cricket: 0x5a4a2a, snail: 0xc8a060, ant: 0x2a1a10, ladybug: 0xd8362a, spider: 0x2a2a2a }[kind];
    if (kind === 'worm') for (let k = 0; k < 5; k++) o.add(M(ico(0.035, 0), lam(col), (k - 2) * 0.05, 0.03, Math.sin(k) * 0.02));
    else if (kind === 'snail') o.add(M(new THREE.TorusGeometry(0.07, 0.04, 5, 8), lam(col), 0, 0.09, 0, 0, Math.PI / 2), M(box(0.05, 0.04, 0.22), lam(0xd8c8a0), 0, 0.02, 0.02));
    else { o.add(M(ico(0.07, 0), lam(col), 0, 0.05, 0, 0, 0, 0, [1, 0.6, 1.3])); for (let k = 0; k < (kind === 'spider' ? 8 : 6); k++) o.add(M(box(0.12, 0.01, 0.01), lam(0x1a1a1a), 0, 0.03, (k % 4 - 1.5) * 0.04, 0, (k < 4 ? 0.3 : -0.3), 0)); }
    o.userData.crawl = true; return o;
  }
  take(t, page, id) { this.used.set(t.key, this.t); t.o.visible = false; this.nb.find(page, id, new THREE.Vector3(t.x, t.y + 0.4, t.z)) || this.g.hud.chat(`✨ Another ${id}!`, 'dim'); if (id === 'geode') this.say('Crack! Crystals inside!'); }
  feed(t) {
    const g = this.g, P = g.player, food = ['bread', 'scone', 'berries', 'pancakes'].find((f) => P.has(f));
    if (!food) { this.say(this.young() ? 'We need bread for the ducks!' : 'You need bread (or berries) to feed the ducks.'); return; }
    P.remove(food, 1); t.fed = this.t;
    g.hud.sfx('coin1', 3); g.particles?.burst(new THREE.Vector3(t.x, t.y + 0.5, t.z), 0xffd23a, 10, 0.5, 0.5);
    if (!this.nb.find('moments', 'ducks', new THREE.Vector3(t.x, t.y + 0.8, t.z))) this.say(`Quack quack! ${t.ducks.length} happy ducks!`);
    if (Math.random() < 0.5) setTimeout(() => this.nb.find('feathers', 'duck'), 1500);
  }
  firefly(t) { const g = this.g; this.used.set(t.key, this.t); t.o.visible = false; g.particles?.burst(new THREE.Vector3(t.x, t.y + 1, t.z), 0xd8ff6a, 12, 0.5, 1); this.nb.find('bugs', 'firefly') || this.say('A glowing firefly! Let it go!'); }

  // ================================================================== every frame
  update(dt) {
    this.t += dt;
    const g = this.g; if (!g.started) return;
    if (!this.parks.length && !this.built && g.guide?.nav) { this.built = true; this.buildParks(); }
    const c = g.controller, p = c.pos, now = Date.now() / 1000;
    this.cellT = (this.cellT || 0) - dt;
    if (this.cellT <= 0) { this.cellT = 0.5; if (!g.room) this.cellsAround(p.x, p.z); }
    // ---- playground motion (and carrying whoever is riding)
    const S = c.seat?.play;
    for (const P of this.parks) {
      if (Math.hypot(P.x - p.x, P.z - p.z) > 120) continue;
      for (const s of P.swings) { const mine = S?.kind === 'swing' && S.obj === s; s.amp += ((mine ? 0.75 : this.remoteOn(P, s.lx, s.lz) ? 0.6 : 0) - s.amp) * Math.min(1, dt * 0.6); s.piv.rotation.x = Math.sin(now * 2.2) * s.amp; }
      const ss = P.seesaw, people = this.seatedNear(P, ss.lx, ss.lz, 2.6);
      const two = people >= 2 || (S?.kind === 'seesaw' && S.obj === ss && this.t - S.t0 > 1.5);
      ss.tilt = two ? Math.sin(now * 2.1) * 0.3 : ss.tilt * 0.95; ss.piv.rotation.x = ss.tilt;
      if (S?.kind === 'seesaw' && S.obj === ss && people < 2 && this.t - S.t0 > 1.5 && !S.helper) { S.helper = true; this.say('I’ll sit on the other end!'); }
      if (S?.kind === 'seesaw' && S.obj === ss && two && !S.counted && this.t - S.t0 > 4) { S.counted = true; this.nb.find('moments', 'seesaw'); }
      const mg = P.merry; mg.disc.rotation.y = now * mg.spin;
      for (const r of P.riders) { const mine = S?.kind === 'rider' && S.obj === r; r.wob += ((mine ? 1 : 0) - r.wob) * Math.min(1, dt * 3); r.body.rotation.x = Math.sin(now * 5) * 0.25 * r.wob; r.body.rotation.z = Math.cos(now * 3.3) * 0.12 * r.wob; }
    }
    if (S && c.seat) {
      const seat = c.seat, b = S.base;
      if (S.kind === 'swing') { const ang = Math.sin(now * 2.2) * S.obj.amp, L = 2.4, fwd = Math.sin(ang) * L; seat.x = b.x + Math.sin(S.P.yaw) * fwd; seat.z = b.z + Math.cos(S.P.yaw) * fwd; seat.y = b.y + (1 - Math.cos(ang)) * L; if (S.obj.amp > 0.6 && !S.counted) { S.counted = true; this.nb.find('moments', 'swing'); } }
      else if (S.kind === 'seesaw') seat.y = b.y + Math.sin(S.obj.tilt) * 1.95 * -S.end;
      else if (S.kind === 'merry') { const a = S.obj.disc.rotation.y, w = S.P.W(S.obj.lx, S.obj.lz); seat.x = w.x + Math.cos(-a + S.P.yaw) * 1.2; seat.z = w.z + Math.sin(-a + S.P.yaw) * 1.2; seat.yaw = -a + S.P.yaw + Math.PI / 2; if (this.t - S.t0 > 4 && !S.counted) { S.counted = true; this.nb.find('moments', 'spin'); } }
      else if (S.kind === 'rider') seat.y = b.y + Math.abs(Math.sin(now * 5)) * 0.12;
      else if (S.kind === 'slide') {
        const k = this.t - S.t0, [A, T, B] = S.path;
        if (k < 1.0) { const f = k / 1.0; seat.x = A[0] + (T[0] - A[0]) * f; seat.y = A[1] + (T[1] - A[1]) * f; seat.z = A[2] + (T[2] - A[2]) * f; }
        else if (k < 2.0) { const f = (k - 1) ** 1.4; seat.x = T[0] + (B[0] - T[0]) * f; seat.y = T[1] + (B[1] - T[1]) * f + Math.sin(f * Math.PI) * 0.15; seat.z = T[2] + (B[2] - T[2]) * f; if (!S.whee && k > 1.05) { S.whee = true; this.say('Wheee!'); } }
        else { c.standUp(); this.nb.find('moments', 'slide'); g.particles?.burst(c.pos.clone().setY(c.pos.y + 0.5), 0xffd23a, 12, 0.8, 0.8); }
      }
    }
    // ---- nature: puddles, leaves, fairy rings, birds, ducks, fireflies, critters under rocks
    const speed = Math.hypot(c.vel.x, c.vel.z), night = this.night();
    for (const cell of this.cells.values()) for (const t of cell.things) {
      const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz);
      if (d > 60) continue;
      if (t.kind === 'puddle' && d < t.R && (speed > 2 || !c.grounded)) { if (this.t - (t.sp || 0) > 0.6) { t.sp = this.t; g.particles?.burst(new THREE.Vector3(t.x, t.y + 0.2, t.z), 0x8ac8ff, c.grounded ? 8 : 26, c.grounded ? 0.7 : 1.6, 0.9); g.hud.sfx('coin1', 1); if (!c.grounded || c.vel.y < -3) this.nb.find('moments', 'splash'); } }
      else if (t.kind === 'leaves') { if (d < t.R && this.t - (t.sp || 0) > 20 && (speed > 4 || c.vel.y < -2)) { t.sp = this.t; t.o.visible = false; g.particles?.burst(new THREE.Vector3(t.x, t.y + 0.5, t.z), 0xe0a020, 30, 2, 1.5); g.particles?.burst(new THREE.Vector3(t.x, t.y + 0.5, t.z), 0xc8463a, 20, 1.8, 1.5); this.nb.find('moments', 'leaves'); } if (!t.o.visible && this.t - t.sp > 20) t.o.visible = true; }
      else if (t.kind === 'fairy' && d < t.R && this.t - (t.sp || 0) > 30) { t.sp = this.t; g.particles?.burst(new THREE.Vector3(t.x, t.y + 1, t.z), 0xff9ae0, 30, 1, 2); this.nb.find('moments', 'fairy') || this.say('Fairy sparkles!'); }
      else if (t.kind === 'birds') {
        if (!t.fly && d < (speed > 5 ? 6 : 3)) { t.fly = this.t; g.hud.sfx('coin1', 9); }
        if (t.fly) { const k = this.t - t.fly; t.birds.forEach((b, n) => { b.position.y = k * (3 + n * 0.5); b.position.x += Math.sin(n) * dt * 4; b.rotation.z = Math.sin(this.t * 30) * 0.4; }); if (k > 4) t.o.visible = false; if (k > 90 && d > 25) { t.fly = 0; t.o.visible = true; t.birds.forEach((b) => (b.position.y = 0)); } }
        else t.birds.forEach((b, n) => { b.rotation.x = Math.max(0, Math.sin(this.t * 4 + n * 2)) * 0.6; });
      }
      else if (t.kind === 'ducks') { const fed = t.fed && this.t - t.fed < 12; t.ducks.forEach((q, n) => { q.a += dt * (fed ? 0 : 0.2); const tx = fed ? -dx * 0.6 / Math.max(d, 1) * Math.min(d, 3) + Math.cos(n * 1.6) * 0.6 : Math.cos(q.a) * q.R, tz = fed ? -dz * 0.6 / Math.max(d, 1) * Math.min(d, 3) + Math.sin(n * 1.6) * 0.6 : Math.sin(q.a) * q.R; q.d.position.x += (tx - q.d.position.x) * dt * 1.2; q.d.position.z += (tz - q.d.position.z) * dt * 1.2; q.d.rotation.y = fed ? Math.atan2(-dx, -dz) : q.a + Math.PI / 2; q.d.position.y = Math.sin(this.t * 2 + n) * 0.03; }); }
      else if (t.kind === 'fireflies') { t.o.visible = night && !this.gone(t); if (t.o.visible) t.fl.forEach((f) => { const ph = f.userData.ph; f.position.set(Math.sin(this.t * 0.7 + ph) * 1.5, 0.6 + Math.sin(this.t * 1.3 + ph * 2) * 0.4, Math.cos(this.t * 0.5 + ph) * 1.5); f.material.opacity = 0.4 + 0.6 * Math.max(0, Math.sin(this.t * 3 + ph * 3)); }); }
      else if (t.kind === 'rock' && t.flipped) { if (t.bugM) { t.bugM.position.x += dt * 0.15; t.bugM.rotation.y = Math.sin(this.t * 4) * 0.3; } if (this.t - t.flipped > 45) { t.flipped = 0; t.o.userData.rock.rotation.z = 0; t.o.userData.rock.position.x = 0; if (t.bugM) t.o.remove(t.bugM); t.bugM = null; } }
      if (t.kind === 'feather' || t.kind === 'treasure') { const gl = t.o.children.find((o) => o.userData.glint); if (gl) { gl.material.opacity = 0.3 + 0.7 * Math.abs(Math.sin(this.t * 3 + t.x)); gl.position.y = 0.45 + Math.sin(this.t * 2) * 0.08; } }
    }
  }
  // is anyone else (online) sitting near this spot?
  remoteOn(P, lx, lz) { const w = P.W(lx, lz); return [...(this.g.net?.remotes?.values?.() || [])].some((r) => Math.hypot(r.pos.x - w.x, r.pos.z - w.z) < 1.5 && /sit/.test(r.anim || r.char?.emoteName || '')); }
  seatedNear(P, lx, lz, R) {
    const w = P.W(lx, lz), c = this.g.controller;
    let n = c.seat && Math.hypot(c.pos.x - w.x, c.pos.z - w.z) < R ? 1 : 0;
    for (const r of this.g.net?.remotes?.values?.() || []) if (Math.hypot(r.pos.x - w.x, r.pos.z - w.z) < R && (r.char?.emoteName === 'sit')) n++;
    return n;
  }
}
