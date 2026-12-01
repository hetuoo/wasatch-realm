import * as THREE from 'three';
import { GeoBuilder, mat, chain, BOX } from '../util/geo.js';
import { mulberry32 } from '../util/noise.js';
import { Character } from '../player/character.js';
import { FIRST_NAMES } from '../data/npcs.js';
import { SHOP_KINDS, stockFor } from '../game/shops.js';

// Walk into any house. The inside is built when you step through the door and thrown away when you leave.
// Rooms sit high above their own house (same x/z, y = ROOM_Y): the minimap, quests and online positions stay
// right, two players in the same house see each other inside, and nothing outside can be seen or reached.
// Each room is built from the house's own seed, so it's the same room every visit and for every player.
export const ROOM_Y = 3000;
const H0 = 3.2;                      // ceiling height (a church is taller)
const C = (h) => new THREE.Color(h);
const PLANK = [0x8a5f3a, 0x7d5533, 0x93673f].map(C), BEAM = C(0x4f3420), WOOD = C(0x7a5232), WOOD_D = C(0x553620);
const STONE = C(0x9a9286), STONE_D = C(0x787066), CREAM = C(0xf2ead8), IRON = C(0x3a3a40), BRASS = C(0xc9a24a);
const CLOTHS = [0xb8453a, 0x3f6fa8, 0x4f8a5a, 0xc89a3a, 0x7a4f8a, 0x2f6f6f].map(C);
const GOODS = [0xd94f4f, 0xe8a83a, 0x7fb04a, 0x4f8fd0, 0xc8a070, 0xe0e0d0, 0x9a6ad0].map(C);

export class Interiors {
  constructor(g, houses) {
    this.g = g; this.houses = houses;
    this.cur = null;
    this.winMat = new THREE.MeshBasicMaterial({ color: 0xcfe6f5 });           // daylight through the panes
    this.roomMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.fade = document.createElement('div');
    Object.assign(this.fade.style, { position: 'fixed', inset: 0, background: '#0d0b09', opacity: 0, pointerEvents: 'none', transition: 'opacity .22s', zIndex: 40 });
    document.body.appendChild(this.fade);
  }

  // local (house) <-> world, matching towns.js mat(x, y, z, ry)
  toWorld(h, lx, lz) { const c = Math.cos(h.ry), s = Math.sin(h.ry); return { x: h.x + lx * c + lz * s, z: h.z - lx * s + lz * c }; }
  toLocal(h, x, z) { const dx = x - h.x, dz = z - h.z, c = Math.cos(h.ry), s = Math.sin(h.ry); return { lx: dx * c - dz * s, lz: dx * s + dz * c }; }
  // rooms are built in design units and scaled like their house (h.K), so furniture fits a full-size character
  dl(h, x, z) { const l = this.toLocal(h, x, z), k = h.K || 1; return { lx: l.lx / k, lz: l.lz / k }; }
  dw(h, lx, lz) { const k = h.K || 1; return this.toWorld(h, lx * k, lz * k); }
  doorZ(h) { return h.doorZ ?? h.d / 2; }
  label(h) { return h.label ? h.label : h.church ? 'Go into the church' : h.shop ? `Go into the ${SHOP_KINDS[h.shop].name}` : h.style === 'cabin' ? 'Go into the cabin' : 'Go inside'; }

  candidates(px, pz, out) {
    const g = this.g;
    if (this.cur) {
      const R = this.cur, l = this.dl(R.h, px, pz);
      if (l.lz > R.D / 2 - 1.7 && Math.abs(l.lx) < 1.4) out.push({ d: 0.2, label: 'Go outside', run: () => this.exit() });
      for (const it of R.uses) {
        if (it.when && !it.when()) continue;
        const d = Math.hypot(l.lx - it.lx, l.lz - it.lz);
        if (d < it.r) out.push({ d: d - it.r + 0.5, label: it.label, sub: it.sub, run: it.run });
      }
      return;
    }
    let best = null, bd = 2.2;
    const py = g.controller.pos.y;
    for (const h of this.houses) {
      if (Math.abs(h.x - px) > 30 || Math.abs(h.z - pz) > 30) continue;
      // extra spots around a house (house-local world units): a back door onto a deck, a chair to sit in
      for (const s of h.spots || []) {
        if (s.when && !s.when(g)) continue;
        if (s.minY !== undefined && py < s.minY) continue;
        if (s.maxY !== undefined && py > s.maxY) continue;
        const sp = this.toWorld(h, s.lx, s.lz), d = Math.hypot(sp.x - px, sp.z - pz);
        if (d < s.r) out.push({ d: d - s.r + 0.6, label: s.label, sub: s.sub, run: () => s.run(this, g) });
      }
      if (h.noDoor) continue;
      if (h.doorMaxY !== undefined && py > h.doorMaxY) continue;
      const dp = this.toWorld(h, 0, this.doorZ(h) + 0.9), d = Math.hypot(dp.x - px, dp.z - pz);
      if (d < bd) { bd = d; best = h; }
    }
    if (best) out.push({ d: bd - 1.2, label: this.label(best), sub: best.town?.name, run: () => this.enter(best) });
  }

  // spawn (optional): { lx, lz, face } in the room's design units (face: local yaw, 0 = looking toward the door wall)
  async enter(h, spawn) {
    const g = this.g;
    if (this.cur || this.busy) return;
    this.busy = true;
    this.fade.style.opacity = 1;
    await new Promise((r) => setTimeout(r, 230));
    this.build(h);
    this.place(h, spawn);
    this.savedDist = g.controller.distTarget; g.controller.distTarget = 5.2 * Math.min(1.25, h.K || 1);
    g.hud.sfx?.('blip');
    if (h.shop) g.hud.chat(`${this.cur.keeperName}: “${SHOP_KINDS[h.shop].greet}”`, 'say');
    this.fade.style.opacity = 0;
    this.busy = false;
  }

  place(h, spawn) {
    const g = this.g, p = spawn ? this.dw(h, spawn.lx, spawn.lz) : this.dw(h, 0, this.cur.D / 2 - 1.1);
    const face = h.ry + (spawn ? spawn.face ?? Math.PI : Math.PI);
    g.controller.teleport(p.x, p.z);
    g.controller.facing = face;
    g.controller.yaw = face;               // camera behind you, looking into the room (forward = local -z)
    g.controller.pitch = 0.5;
  }
  // straight from one room to another (stairs between floors)
  async switchTo(h, spawn) {
    if (!this.cur || this.busy) return;
    this.busy = true;
    this.fade.style.opacity = 1;
    await new Promise((r) => setTimeout(r, 230));
    this.teardown();
    this.build(h);
    this.place(h, spawn);
    this.g.hud.sfx?.('blip');
    this.fade.style.opacity = 0;
    this.busy = false;
  }
  // out a different door than the one you came in (a slider onto the deck): world x/z and the way to face
  async exitTo(x, z, yaw) {
    const g = this.g;
    if (!this.cur || this.busy) return;
    this.busy = true;
    this.fade.style.opacity = 1; await new Promise((r) => setTimeout(r, 230));
    this.teardown();
    g.controller.teleport(x, z);
    g.controller.facing = yaw; g.controller.yaw = yaw;
    g.controller.distTarget = this.savedDist || 7.5;
    this.fade.style.opacity = 0;
    this.busy = false;
  }

  async exit(quiet = false) {
    const g = this.g, R = this.cur;
    if (!R || this.busy) return;
    this.busy = true;
    if (!quiet) { this.fade.style.opacity = 1; await new Promise((r) => setTimeout(r, 230)); }
    this.teardown();
    const p = this.toWorld(R.h, 0, this.doorZ(R.h) + 1.5);
    g.controller.teleport(p.x, p.z);
    g.controller.facing = R.h.ry; g.controller.yaw = R.h.ry;   // facing out into the street
    g.controller.distTarget = this.savedDist || 7.5;
    this.fade.style.opacity = 0;
    this.busy = false;
  }
  // where you'd stand if you walked out right now (saves made indoors put you here)
  doorOut() { const R = this.cur; return R ? this.toWorld(R.h, 0, this.doorZ(R.h) + 1.5) : null; }

  teardown() {
    const R = this.cur;
    if (!R) return;
    this.g.tv?.leaveRoom?.();
    this.g.scene.remove(R.group);
    R.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    if (R.keeper) this.g.scene.remove(R.keeper.root);
    this.cur = null; this.g.room = null; this.g.controller.room = null;
  }

  // ------------------------------------------------------------------ building a room
  build(h) {
    const g = this.g, rng = mulberry32(h.seed + 11);
    const k = h.K || 1, W = Math.max(3.6, h.w / k - 0.5), D = Math.max(3.4, h.d / k - 0.5), H = h.church ? 5.6 : H0;
    const b = new GeoBuilder(), gl = new GeoBuilder();
    const solids = [];                                      // furniture you bump into: local boxes
    const uses = [];                                        // things you can press E on
    const screens = [];                                     // TV screens: { corners: [[x,y,z] x4: top-left, top-right, bottom-right, bottom-left] }
    const box = (x, y, z, w, hh, d, c, ry = 0, rx = 0, rz = 0) => b.add(BOX, mat(x, y, z, ry, w, hh, d, rx, rz), c);
    const geo = (G, m, c) => b.add(G, m, c);
    const solid = (x, z, w, d) => solids.push({ x, z, hw: w / 2, hd: d / 2 });
    const wood = h.style === 'cabin' || h.style === 'shack';
    const wallC = wood ? C(0x9a6a42) : h.style === 'stone' ? C(0xb8b0a2) : h.wallC.clone().lerp(CREAM, 0.35);
    // floor: planks across the room
    if (h.floorC) box(0, -0.05, 0, W, 0.1, D, h.floorC);   // one-piece floor (carpet)
    else for (let z = -D / 2, i = 0; z < D / 2; z += 0.42, i++) box(0, -0.05, z + 0.21, W, 0.1, 0.4, PLANK[(i * 7 + (i >> 1)) % 3]);
    // walls: four separate meshes (back, front, left, right) so the one between the camera and you can fade out,
    // dollhouse style. Each carries its own wainscot, skirting, windows and (front) the door.
    const WB = [0, 1, 2, 3].map(() => new GeoBuilder()), WP = [0, 1, 2, 3].map(() => new GeoBuilder()), WS = [0, 1, 2, 3].map(() => new GeoBuilder());
    const wbox = (i, x, y, z, w, hh, d, c) => WB[i].add(BOX, mat(x, y, z, 0, w, hh, d), c);
    [[0, -D / 2 - 0.1, W + 0.4, 0.2], [0, D / 2 + 0.1, W + 0.4, 0.2], [-W / 2 - 0.1, 0, 0.2, D], [W / 2 + 0.1, 0, 0.2, D]].forEach(([x, z, w, d], i) => {
      const along = i < 2, ix = along ? x : x + Math.sign(x) * -0.11, iz = along ? z + Math.sign(z) * -0.11 : z;
      wbox(i, x, H / 2, z, w, H, d, wallC);
      if (!wood) wbox(i, ix, 0.5, iz, along ? W : 0.03, 1.0, along ? 0.03 : D, WOOD);
      wbox(i, ix, 1.02, iz, along ? W : 0.07, 0.07, along ? 0.07 : D, WOOD_D);
      wbox(i, ix, 0.06, iz, along ? W : 0.06, 0.12, along ? 0.06 : D, WOOD_D);
      if (wood) for (let y = 0.3; y < H; y += 0.42) wbox(i, ix, y, iz, along ? W : 0.06, 0.05, along ? 0.06 : D, WOOD_D);
    });
    box(0, H + 0.08, 0, W + 0.4, 0.16, D + 0.4, wood ? C(0x6b4a2e) : C(0xe8e0d0));
    if (!h.custom) for (let x = -W / 2 + 0.8; x < W / 2; x += 1.6) box(x, H - 0.12, 0, 0.22, 0.24, D, BEAM);   // (a modern house has a flat ceiling)
    // the door you came in through (closed behind you), with its frame
    wbox(1, 0, 1.1, D / 2 - 0.02, 1.15, 2.2, 0.08, C(0x6b4226));
    for (const s of [-1, 1]) wbox(1, s * 0.68, 1.15, D / 2 - 0.03, 0.16, 2.3, 0.1, WOOD_D);
    wbox(1, 0, 2.32, D / 2 - 0.03, 1.5, 0.16, 0.1, WOOD_D);
    wbox(1, 0.4, 1.05, D / 2 - 0.08, 0.08, 0.08, 0.08, BRASS);
    box(0, 0.01, D / 2 - 0.6, 1.3, 0.02, 0.8, C(0x8a4a3a));                       // doormat
    // windows: daylight panes (their own material, lit by the time of day); local +z of each faces into the room
    const win = (i, x, z, ry, w = 0.9) => {
      const m = mat(x, 1.75, z, ry), B = WB[i];
      WP[i].add(BOX, chain(m, mat(0, 0, 0, 0, w, 1.0, 0.04)), C(0xffffff));
      for (const k of [-1, 1]) { B.add(BOX, chain(m, mat(k * (w / 2 + 0.05), 0, 0.03, 0, 0.1, 1.2, 0.1)), WOOD_D); B.add(BOX, chain(m, mat(0, k * 0.55, 0.03, 0, w + 0.2, 0.1, 0.1)), WOOD_D); }
      B.add(BOX, chain(m, mat(0, 0, 0.04, 0, 0.06, 1.0, 0.05)), WOOD_D); B.add(BOX, chain(m, mat(0, 0, 0.04, 0, w, 0.06, 0.05)), WOOD_D);
      B.add(BOX, chain(m, mat(0, -0.62, 0.1, 0, w + 0.3, 0.07, 0.24)), WOOD);
    };
    if (!h.church) {   // (a church has its own stained glass)
      win(2, -W / 2 + 0.01, D / 2 - 1.05, Math.PI / 2, 0.8);
      win(3, W / 2 - 0.01, D / 2 - 1.05, -Math.PI / 2, 0.8);
      if (!h.custom) for (const k of W > 5 ? [-1, 1] : [0]) win(0, k * W * 0.28, -D / 2 + 0.01, 0);
    }
    // a lantern hanging from the middle beam
    const lamp = (x, z) => {
      box(x, H - 0.45, z, 0.03, 0.7, 0.03, IRON);
      box(x, H - 0.85, z, 0.32, 0.06, 0.32, IRON); box(x, H - 1.25, z, 0.32, 0.06, 0.32, IRON);
      gl.add(BOX, mat(x, H - 1.05, z, 0, 0.24, 0.34, 0.24), C(0xffd27a));
    };
    if (!h.custom) lamp(0, 0);
    const lights = [new THREE.PointLight(0xffd6a8, 13, 12, 1.6)];
    lights[0].position.set(0, H - 1.2, 0);
    let fire = null;
    const fireplace = (x, z, ry) => {   // against a wall; ry turns it to face into the room
      const m = mat(x, 0, z, ry), at = (q) => chain(m, q);
      b.add(BOX, at(mat(0, 0.75, 0, 0, 1.9, 1.5, 0.7)), STONE);
      b.add(BOX, at(mat(0, 0.45, 0.2, 0, 1.0, 0.9, 0.4)), C(0x1c1612));
      b.add(BOX, at(mat(0, 1.55, 0.05, 0, 2.2, 0.16, 0.85)), WOOD_D);
      b.add(BOX, at(mat(0, 2.4, -0.1, 0, 1.2, 1.6, 0.5)), STONE_D);
      b.add(BOX, at(mat(0, 0.06, 0.6, 0, 1.9, 0.12, 0.6)), STONE_D);
      for (let i = 0; i < 3; i++) b.add(new THREE.CylinderGeometry(0.07, 0.08, 0.6, 5), at(mat(-0.15 + i * 0.15, 0.12, 0.25, 0, 1, 1, 1, 0, Math.PI / 2)), WOOD);
      const pos = new THREE.Vector3(0, 0.35, 0.25).applyMatrix4(m);
      fire = { pos, flames: [] };
      const fl = new THREE.PointLight(0xff8a3a, 14, 8, 1.5); fl.position.copy(pos).add(new THREE.Vector3(0, 0.6, 0)); lights.push(fl); fire.light = fl;
      const w = new THREE.Vector3(x, 0, z), r = Math.abs(Math.sin(ry)) > 0.5;
      solid(w.x, w.z, r ? 0.9 : 2.0, r ? 2.0 : 0.9);
      return pos;
    };
    const shelf = (x, z, ry, w, rows = 3, goods = GOODS) => {
      const m = mat(x, 0, z, ry), at = (q) => chain(m, q);
      for (const s of [-1, 1]) b.add(BOX, at(mat(s * w / 2, 1.1, 0, 0, 0.08, 2.2, 0.45)), WOOD_D);
      for (let r = 0; r < rows; r++) {
        const y = 0.35 + r * 0.65;
        b.add(BOX, at(mat(0, y, 0, 0, w, 0.06, 0.45)), WOOD);
        for (let gx = -w / 2 + 0.2; gx < w / 2 - 0.1; gx += 0.26 + rng() * 0.12) {
          const c = goods[Math.floor(rng() * goods.length)], tall = 0.18 + rng() * 0.22;
          if (rng() < 0.45) b.add(new THREE.CylinderGeometry(0.09, 0.1, tall, 7), at(mat(gx, y + 0.03 + tall / 2, 0)), c);
          else b.add(BOX, at(mat(gx, y + 0.03 + tall / 2, 0, rng() * 0.3, 0.2, tall, 0.25)), c);
        }
      }
      const r = Math.abs(Math.sin(ry)) > 0.5; solid(x, z, r ? 0.5 : w, r ? w : 0.5);
    };
    const table = (x, z, w = 1.4, d = 0.9, stools = 2) => {
      box(x, 0.78, z, w, 0.08, d, WOOD);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(x + sx * (w / 2 - 0.1), 0.38, z + sz * (d / 2 - 0.1), 0.09, 0.76, 0.09, WOOD_D);
      for (let i = 0; i < stools; i++) {
        const sx = x + (i % 2 ? 1 : -1) * (w / 2 + 0.35), sz = z + (i > 1 ? 0.3 : -0.1);
        geo(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 8), mat(sx, 0.48, sz), WOOD);
        for (let k = 0; k < 3; k++) box(sx + Math.cos(k * 2.1) * 0.13, 0.23, sz + Math.sin(k * 2.1) * 0.13, 0.05, 0.46, 0.05, WOOD_D);
      }
      solid(x, z, w, d);
    };
    const barrel = (x, z) => { geo(new THREE.CylinderGeometry(0.34, 0.38, 0.9, 9), mat(x, 0.45, z), C(0x7a5232)); for (const y of [0.15, 0.75]) geo(new THREE.CylinderGeometry(0.37, 0.39, 0.05, 9), mat(x, y, z), IRON); solid(x, z, 0.7, 0.7); };
    const sack = (x, z, c = C(0xd8c8a0)) => { geo(new THREE.IcosahedronGeometry(0.32, 0), mat(x, 0.3, z, rng() * 3, 1, 1.2, 0.9), c); };
    const crate = (x, z, s = 0.6) => { box(x, s / 2, z, s, s, s, C(0xa77a4a), rng() * 0.4); solid(x, z, s, s); };
    const rug = (x, z, w, d) => { box(x, 0.012, z, w, 0.02, d, CLOTHS[Math.floor(rng() * CLOTHS.length)]); box(x, 0.016, z, w * 0.75, 0.02, d * 0.7, C(0xe8d8b0)); box(x, 0.02, z, w * 0.55, 0.02, d * 0.45, CLOTHS[Math.floor(rng() * CLOTHS.length)]); };
    const counter = (x, z, w) => {
      box(x, 0.5, z, w, 1.0, 0.7, WOOD); box(x, 1.03, z, w + 0.1, 0.07, 0.8, C(0x8a6040));
      for (let k = -w / 2 + 0.35; k < w / 2; k += 0.7) box(x + k, 0.5, z + 0.36, 0.5, 0.75, 0.02, WOOD_D);
      solid(x, z, w, 0.7);
    };
    let keeperAt = null;
    const K = h.shop;
    if (h.church) {
      // ---- the church: pews either side of a red runner, a raised altar with candles and flowers, stained glass
      const GL = [0x3f6fd0, 0xd04a4a, 0xe8b83a, 0x4aa86a, 0x8a5ad8].map(C);
      box(0, 0.015, 0.4, 1.2, 0.03, D - 3.2, C(0x9a2a2a)); box(0, 0.02, 0.4, 0.9, 0.03, D - 3.4, C(0xb8402e));
      for (let z = -D / 2 + 3.6, row = 0; z < D / 2 - 2.2; z += 1.35, row++) for (const s of [-1, 1]) {
        const px = s * (0.95 + (W / 2 - 1.3) / 2), pw = W / 2 - 1.3;
        box(px, 0.48, z, pw, 0.09, 0.48, WOOD); box(px, 0.85, z - 0.24, pw, 0.75, 0.08, WOOD);
        for (const e of [-1, 1]) box(px + e * pw / 2, 0.55, z - 0.05, 0.08, 1.1, 0.62, WOOD_D);
        box(px, 0.22, z, pw - 0.1, 0.06, 0.06, WOOD_D);
        solid(px, z - 0.05, pw, 0.62);
        if (row === 1 && s > 0) uses.push({ lx: px - pw / 2 - 0.6, lz: z, r: 1.4, label: 'Sit for a moment', sub: 'rest and heal', run: () => this.rest('You sit quietly for a while. You feel rested.') });
      }
      // sanctuary: two steps up, altar with a white cloth, candles, flowers, a lectern
      const az = -D / 2 + 1.3;
      box(0, 0.1, az + 0.3, W - 0.6, 0.2, 2.6, C(0x8a6a4a)); box(0, 0.25, az, W - 1.6, 0.1, 1.6, C(0x9a7a5a));
      box(0, 0.75, az - 0.1, 2.2, 0.9, 0.8, C(0x8a5f3a)); box(0, 1.22, az - 0.1, 2.35, 0.05, 0.95, CREAM); box(0, 0.95, az + 0.31, 0.5, 0.5, 0.02, C(0xc9a24a));
      for (const sx of [-0.8, 0.8]) { geo(new THREE.CylinderGeometry(0.04, 0.05, 0.4, 6), mat(sx, 1.45, az - 0.2), CREAM); gl.add(new THREE.ConeGeometry(0.04, 0.12, 5), mat(sx, 1.71, az - 0.2), C(0xffc860)); }
      for (const sx of [-1.6, 1.6]) { geo(new THREE.CylinderGeometry(0.16, 0.12, 0.5, 8), mat(sx, 0.55, az + 0.4), C(0xc9a24a)); for (let f = 0; f < 5; f++) geo(new THREE.IcosahedronGeometry(0.12, 0), mat(sx + Math.cos(f) * 0.12, 0.92 + (f % 2) * 0.1, az + 0.4 + Math.sin(f) * 0.12), C([0xf4f0e8, 0xe85a6a, 0xf2c94c][f % 3])); }
      box(W / 2 - 1.3, 0.75, az + 1.2, 0.5, 1.3, 0.5, WOOD_D); box(W / 2 - 1.3, 1.45, az + 1.3, 0.7, 0.06, 0.55, WOOD, 0, -0.3);
      solid(0, az, W - 1.6, 2.2);
      const pl = (c, i, d, x, y, z) => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); lights.push(l); };
      pl(0xffc870, 6, 6, 0, 2, az + 0.6);
      // tall stained-glass windows down both walls and a round one high in the back wall
      for (let i = 0; i < 3; i++) {
        const z = -D / 2 + 3 + i * ((D - 5) / 2);
        for (const [wi, sx, ry] of [[2, -W / 2 + 0.02, Math.PI / 2], [3, W / 2 - 0.02, -Math.PI / 2]]) {
          const m = (q) => chain(mat(sx, 2.8, z, ry), q);
          for (let k2 = 0; k2 < 3; k2++) WS[wi].add(BOX, m(mat(0, -0.9 + k2 * 0.9, 0.03, 0, 0.85, 0.85, 0.04)), GL[(i + k2 + wi) % GL.length]);
          WS[wi].add(BOX, m(mat(0, 1.4, 0.03, 0, 0.6, 0.6, 0.04, 0, Math.PI / 4)), GL[(i + 3) % GL.length]);
          for (const e of [-1, 1]) WB[wi].add(BOX, m(mat(e * 0.5, 0.1, 0.06, 0, 0.14, 3.2, 0.12)), STONE);
          WB[wi].add(BOX, m(mat(0, 0, 0.07, 0, 0.05, 2.7, 0.05)), C(0x3a3632));
        }
      }
      WS[0].add(new THREE.CylinderGeometry(1.0, 1.0, 0.04, 16), mat(0, H - 1.5, -D / 2 + 0.03, 0, 1, 1, 1, Math.PI / 2), GL[0]);
      WS[0].add(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 8), mat(0, H - 1.5, -D / 2 + 0.05, 0, 1, 1, 1, Math.PI / 2), GL[2]);
      lamp(0, -D / 4); lamp(0, D / 4);
      pl(0xffd6a8, 10, 12, 0, H - 1.2, -D / 4); pl(0xffd6a8, 10, 12, 0, H - 1.2, D / 4);
    } else if (h.custom) {
      // ---- a one-off room laid out by its own builder (the family home: world/home.js)
      h.custom({ b, gl, WB, WP, box, geo, wbox, win, solid, uses, lamp, fireplace, table, shelf, rug, counter, lights, screens, W, D, H, rng, room: this, g, h });
    } else if (!K) {
      // ---- a home: bed, fireplace, table and stools, shelf, chest, rug; sometimes a cat by the fire
      const bx = -W / 2 + 1.0, bz = -D / 2 + 1.15, blanket = CLOTHS[Math.floor(rng() * CLOTHS.length)];
      box(bx, 0.25, bz, 1.4, 0.3, 2.1, WOOD_D); box(bx, 0.5, bz, 1.25, 0.2, 1.95, CREAM); box(bx, 0.62, bz + 0.25, 1.3, 0.08, 1.45, blanket);
      box(bx, 0.68, bz - 0.7, 0.8, 0.14, 0.38, C(0xffffff)); box(bx, 0.75, bz - 1.02, 1.4, 1.0, 0.1, WOOD_D);
      solid(bx, bz, 1.4, 2.1);
      uses.push({ lx: bx + 0.9, lz: bz, r: 1.6, label: 'Take a nap', sub: 'rest until you feel better', run: () => this.rest('You curl up for a nap. Feeling much better!') });
      box(bx + 1.35, 0.4, bz + 0.65, 1.0, 0.55, 0.55, C(0x8a6040)); box(bx + 1.35, 0.7, bz + 0.65, 1.05, 0.06, 0.6, WOOD_D);   // chest
      solid(bx + 1.35, bz + 0.65, 1.0, 0.55);
      fireplace(W / 2 - 0.36, -0.2, -Math.PI / 2);
      if (rng() < 0.5) {   // the cat
        const cx = W / 2 - 1.3, cz = 0.4, fur = [0xe0a060, 0x5a5a60, 0xf2ece0, 0x2a2420][Math.floor(rng() * 4)];
        geo(new THREE.IcosahedronGeometry(0.22, 0), mat(cx, 0.15, cz, 0, 1.3, 0.6, 1), C(fur));
        box(cx + 0.24, 0.22, cz - 0.05, 0.18, 0.16, 0.18, C(fur));
        for (const s of [-1, 1]) geo(new THREE.ConeGeometry(0.04, 0.08, 4), mat(cx + 0.24, 0.33, cz - 0.05 + s * 0.06), C(fur));
        box(cx - 0.05, 0.08, cz + 0.22, 0.45, 0.06, 0.06, C(fur), 0.4);
        uses.push({ lx: cx, lz: cz, r: 1.3, label: 'Pet the cat', run: () => { g.hud.chat('Purrrr… 🐈', 'good'); g.hud.sfx?.('blip'); } });
      }
      table(-0.2, D / 2 - 1.7, 1.3, 0.85, 2);
      geo(new THREE.CylinderGeometry(0.18, 0.12, 0.1, 8), mat(-0.3, 0.87, D / 2 - 1.7), C(0xd8c8a8));
      geo(new THREE.IcosahedronGeometry(0.12, 0), mat(0.15, 0.9, D / 2 - 1.6, 0, 1.3, 0.8, 1), C(0xd9a05a));
      shelf(W * 0.15, -D / 2 + 0.3, 0, Math.min(1.6, W * 0.3), 3, [C(0xc8a070), C(0x8a6a4a), C(0xe0e0d0), C(0x6a8aa0), C(0xb86a3a)]);
      rug(0.1, 0, Math.min(2.4, W * 0.4), Math.min(1.6, D * 0.35));
      geo(new THREE.CylinderGeometry(0.18, 0.14, 0.35, 7), mat(-W / 2 + 0.4, 0.18, D / 2 - 0.45), C(0xb4613f));
      geo(new THREE.IcosahedronGeometry(0.3, 0), mat(-W / 2 + 0.4, 0.55, D / 2 - 0.45), C(0x4f8a3c));
      wbox(0, 0, 1.9, -D / 2 + 0.03, 0.8, 0.6, 0.04, WOOD_D); WB[0].add(BOX, mat(0, 1.9, -D / 2 + 0.05, 0, 0.68, 0.48, 0.03), C([0x7fa8c8, 0x9ac07a, 0xe0b070][Math.floor(rng() * 3)]));   // a painting
    } else {
      // ---- a shop: counter across the back with the keeper behind it, then goods to suit the trade
      const cz = -D / 2 + 1.55, cw = Math.min(W - 1.6, 3.4);
      counter(-W / 2 + 0.8 + cw / 2, cz, cw);
      keeperAt = { x: -W / 2 + 0.8 + cw / 2, z: cz - 0.75 };
      if (K === 'smith') {
        const fx = W / 2 - 0.95, fz = -D / 2 + 0.95;
        b.add(BOX, mat(fx, 0.5, fz, 0, 1.5, 1.0, 1.3), STONE);
        gl.add(BOX, mat(fx, 1.02, fz, 0, 1.1, 0.06, 0.9), C(0xff7a2a));
        b.add(BOX, mat(fx, 2.3, fz - 0.1, 0, 1.0, 1.6, 0.9), STONE_D);
        b.add(BOX, mat(fx, 1.75, fz + 0.15, 0, 1.4, 0.12, 1.1, 0.25), IRON);
        solid(fx, fz, 1.5, 1.3);
        const ff = new THREE.PointLight(0xff6a2a, 16, 7, 1.5); ff.position.set(fx, 1.5, fz + 0.4); lights.push(ff); fire = { pos: new THREE.Vector3(fx, 1.05, fz), flames: [], light: ff, coals: true };
        geo(new THREE.CylinderGeometry(0.3, 0.36, 0.7, 7), mat(W / 2 - 1.2, 0.35, 0.4), WOOD); box(W / 2 - 1.2, 0.82, 0.4, 0.55, 0.25, 0.3, IRON); box(W / 2 - 0.85, 0.86, 0.4, 0.3, 0.14, 0.18, IRON);
        solid(W / 2 - 1.2, 0.4, 0.8, 0.8);
        for (let i = 0; i < 5; i++) {   // swords and tools on the left wall
          const z = -1.1 + i * 0.4;
          box(-W / 2 + 0.06, 1.6, z, 0.05, 1.0, 0.07, i % 2 ? C(0xb8bcc4) : C(0x9a7a4a));
          box(-W / 2 + 0.08, 1.15, z, 0.07, 0.07, 0.24, WOOD_D);
        }
        box(-W / 2 + 0.06, 2.25, 0.3, 0.04, 0.08, 2.4, WOOD_D);
        geo(new THREE.CylinderGeometry(0.35, 0.35, 0.5, 8), mat(W / 2 - 0.5, 0.25, D / 2 - 1.2), C(0x3a4a5a));
      } else if (K === 'bakery') {
        const ox = W / 2 - 0.95, oz = -D / 2 + 0.95;
        b.add(BOX, mat(ox, 0.45, oz, 0, 1.6, 0.9, 1.4), C(0xa0523a));
        geo(new THREE.IcosahedronGeometry(0.85, 1), mat(ox, 0.95, oz, 0, 1, 0.75, 0.85), C(0xb4613f));
        gl.add(BOX, mat(ox - 0.02, 1.0, oz + 0.68, 0, 0.55, 0.35, 0.05), C(0xff9a3a));
        solid(ox, oz, 1.6, 1.4);
        const ff = new THREE.PointLight(0xff8a3a, 10, 6, 1.5); ff.position.set(ox, 1.1, oz + 1); lights.push(ff); fire = { pos: new THREE.Vector3(ox, 1, oz + 0.7), flames: [], light: ff, coals: true };
        const loaf = C(0xd9a05a), roll = C(0xe8b870);
        for (let i = 0; i < 6; i++) geo(new THREE.IcosahedronGeometry(0.12, 0), mat(-W / 2 + 1.0 + i * 0.4, 1.13, cz + 0.1, i, 1.6, 0.8, 1), i % 2 ? loaf : roll);
        shelf(-W / 2 + 0.3, 0.4, Math.PI / 2, 1.8, 3, [loaf, roll, C(0xc88a4a), C(0xf0dcae)]);
        for (let i = 0; i < 3; i++) sack(W / 2 - 0.5, 0.5 + i * 0.55);
      } else if (K === 'inn') {
        fireplace(W / 2 - 0.36, 0.3, -Math.PI / 2);
        for (let i = 0; i < 3; i++) barrel(-W / 2 + 0.6 + i * 0.8, -D / 2 + 0.45);
        for (let i = 0; i < 4; i++) geo(new THREE.CylinderGeometry(0.07, 0.06, 0.16, 7), mat(-W / 2 + 1.1 + i * 0.5, 1.15, cz), C(0xb8a080));
        table(-0.4, D / 2 - 1.9, 1.3, 0.85, 3);
        if (W > 5.5) table(W / 2 - 1.6, D / 2 - 1.9, 1.0, 0.8, 2);
        geo(new THREE.CylinderGeometry(0.12, 0.1, 0.12, 7), mat(-0.6, 0.88, D / 2 - 1.9), C(0x9a6a42));
        uses.push({ lx: W / 2 - 1.3, lz: 0.3, r: 1.7, label: 'Rest by the fire', sub: 'warm up and heal', run: () => this.rest('You sit by the fire and warm your hands. All better!') });
      } else if (K === 'tackle') {
        for (let i = 0; i < 6; i++) geo(new THREE.CylinderGeometry(0.02, 0.03, 2.2, 5), mat(-W / 2 + 0.12, 1.3, -1.1 + i * 0.3, 0, 1, 1, 1, 0.12, 0), i % 2 ? C(0x6b4226) : C(0x3a5a7a));
        for (let i = 0; i < 9; i++) box(W / 2 - 0.04, 1.2 + (i % 3) * 0.35, -0.6 + Math.floor(i / 3) * 0.35, 0.02, 0.02, 0.36, C(0xc8b890));   // a net on the wall
        for (let i = 0; i < 2; i++) { crate(W / 2 - 0.7, 0.6 + i * 0.75); geo(new THREE.IcosahedronGeometry(0.16, 0), mat(W / 2 - 0.7, 0.66, 0.6 + i * 0.75, 0, 1.8, 0.6, 0.8), C(0x8aa6b8)); }
        barrel(W / 2 - 0.6, D / 2 - 1.3);
      } else if (K === 'outfitter') {
        for (let i = 0; i < 3; i++) { const z = -1.3 + i * 0.8; box(-W / 2 + 0.05, 1.7, z, 0.03, 0.9, 0.7, C([0x9a6a42, 0x7a5232, 0xb8885a][i]), 0, 0, (i - 1) * 0.08); }   // hides on the wall
        for (let i = 0; i < 3; i++) { box(W / 2 - 0.5, 0.35, -0.4 + i * 0.7, 0.45, 0.6, 0.35, CLOTHS[i]); box(W / 2 - 0.5, 0.7, -0.4 + i * 0.7, 0.3, 0.12, 0.25, CLOTHS[i].clone().multiplyScalar(0.7)); }
        solid(W / 2 - 0.5, 0.3, 0.5, 2.2);
        geo(new THREE.TorusGeometry(0.22, 0.06, 5, 10), mat(-W / 2 + 0.6, 0.07, D / 2 - 1.0, 0, 1, 1, 1, Math.PI / 2), C(0xc8a86a));
        barrel(-W / 2 + 0.6, D / 2 - 1.8);
      }
      // everyone gets a stocked shelf on the back wall behind the keeper, and a little something by the door
      if (K !== 'smith' && K !== 'bakery') shelf(-W / 2 + 0.8 + cw / 2, -D / 2 + 0.3, 0, cw, 3);
      else shelf(-W / 2 + 0.8 + cw / 2, -D / 2 + 0.3, 0, Math.min(cw, 1.6), 2, K === 'bakery' ? [C(0xd9a05a), C(0xe8b870), C(0xc88a4a)] : [IRON, C(0xb8bcc4), C(0x9a7a4a)]);
      if (K === 'general') { barrel(W / 2 - 0.6, D / 2 - 1.3); sack(W / 2 - 0.6, D / 2 - 2.0); crate(W / 2 - 0.7, -0.2); shelf(W / 2 - 0.3, 0.6 - D * 0.1, -Math.PI / 2, 1.6, 3); }
      rug(0, D / 2 - 1.6, 1.8, 1.1);
    }

    // ---- assemble
    const group = new THREE.Group();
    const add = (B, material) => { if (B.empty) return; const m = new THREE.Mesh(B.build(), material); m.receiveShadow = true; group.add(m); return m; };
    add(b, this.roomMat); add(gl, this.glowMat);
    const walls = WB.map((B, i) => { const wg = new THREE.Group(); const m1 = add(B, this.roomMat), m2 = add(WP[i], this.winMat), m3 = add(WS[i], this.glowMat); for (const m of [m1, m2, m3]) if (m) { group.remove(m); wg.add(m); } group.add(wg); return wg; });
    for (const l of lights) group.add(l);
    if (fire) {   // flames
      for (let i = 0; i < (fire.coals ? 0 : 3); i++) {
        const f = new THREE.Mesh(new THREE.ConeGeometry(0.2 - i * 0.05, 0.6 - i * 0.12, 5), new THREE.MeshBasicMaterial({ color: [0xff7a1a, 0xffb02e, 0xffe27a][i], transparent: true, opacity: 0.9 }));
        f.position.copy(fire.pos).add(new THREE.Vector3(0, 0.3, 0)); group.add(f); fire.flames.push(f);
      }
    }
    const RY = h.roomY ?? ROOM_Y;
    group.position.set(h.x, RY, h.z);
    group.scale.setScalar(k);
    for (const l of lights) l.distance *= k;
    group.rotation.y = h.ry;
    g.scene.add(group);
    // the shopkeeper
    let keeper = null, keeperName = null;
    if (keeperAt) {
      const kr = mulberry32(h.seed + 5);
      keeperName = FIRST_NAMES[Math.floor(kr() * FIRST_NAMES.length)];
      const skin = [0xf0c09a, 0xe0a882, 0xc68a62, 0x9a6a48, 0x6a4a32][Math.floor(kr() * 5)];
      keeper = new Character({ skin, hair: [0x2a1a10, 0x5a3a22, 0x8a5a2a, 0xd8d8d8, 0x1a1a1a][Math.floor(kr() * 5)], hairStyle: kr() < 0.5 ? 'short' : kr() < 0.5 ? 'bun' : 'long', beard: kr() < 0.3,
        tunic: [0x3f8f5a, 0x8a3a3a, 0x3f6fa8, 0xc8a040, 0x6a4a8a][Math.floor(kr() * 5)], tunicDark: 0x3a3a3a, pants: 0x4a3a2e, apron: K === 'smith' ? 0x4a3a2e : 0xf0ece0, hat: K === 'bakery' ? 'none' : 'none', pack: false }, { showCape: false, noShadow: true });
      const kw = this.dw(h, keeperAt.x, keeperAt.z);
      keeper.root.position.set(kw.x, RY, kw.z);
      keeper.root.rotation.y = h.ry;
      g.scene.add(keeper.root);
      const stock = stockFor(K, h.town);
      uses.push({ lx: keeperAt.x, lz: keeperAt.z + 1.5, r: 2.3, label: `Trade with ${keeperName}`, sub: SHOP_KINDS[K].name, run: () => g.ui.openShop(h.town, keeperName, stock) });
    }
    group.updateMatrixWorld(true);
    for (const s of screens) s.world = s.corners.map((c) => new THREE.Vector3(...c).applyMatrix4(group.matrixWorld));
    this.cur = { h, W, D, group, solids, uses, fire, keeper, keeperName, lights, walls, screens };
    if (screens.length) setTimeout(() => this.g.tv?.applyShared?.(), 300);   // a TV someone left on is still on
    // what the player controller needs while indoors
    const self = this;
    g.controller.room = g.room = {
      floorY: RY,
      contains(x, z) { const l = self.dl(h, x, z); return Math.abs(l.lx) < W / 2 + 0.5 && Math.abs(l.lz) < D / 2 + 0.5; },
      leave() { self.teardown(); },
      resolve(pos, r) {
        const l = self.dl(h, pos.x, pos.z); r /= k;
        l.lx = Math.max(-W / 2 + r, Math.min(W / 2 - r, l.lx)); l.lz = Math.max(-D / 2 + r, Math.min(D / 2 - r, l.lz));
        for (const s of solids) {
          const dx = l.lx - s.x, dz = l.lz - s.z, px = s.hw + r - Math.abs(dx), pz = s.hd + r - Math.abs(dz);
          if (px > 0 && pz > 0) { if (px < pz) l.lx += Math.sign(dx || 1) * px; else l.lz += Math.sign(dz || 1) * pz; }
        }
        const w = self.dw(h, l.lx, l.lz); pos.x = w.x; pos.z = w.z;
      },
      // keeps the camera inside the room (walls and ceiling)
      blocks(x, y, z) { return y < RY + 0.2; },   // walls fade out instead of pushing the camera in (update())
      ceiling: RY + (H - 0.3) * k,
    };
  }

  rest(msg) {
    const g = this.g, P = g.player;
    if (P.hp >= P.maxHp) { g.hud.chat('You feel fine already, but a rest is nice.', 'dim'); return; }
    this.fade.style.opacity = 1;
    setTimeout(() => { P.heal(P.maxHp); g.hud.chat(msg, 'good'); this.fade.style.opacity = 0; }, 450);
  }

  update(dt, t) {
    const R = this.cur;
    if (!R) return;
    const g = this.g;
    if (R.fire) {
      R.fire.flames.forEach((m, i) => { const s = 0.85 + Math.sin(t * (9 + i * 3) + i) * 0.15; m.scale.set(s, 0.8 + Math.sin(t * (7 + i * 2)) * 0.25, s); m.rotation.y = t * (1 + i); });
      R.fire.light.intensity = (R.fire.coals ? 10 : 12) + Math.sin(t * 17) * 2 + Math.sin(t * 7) * 1.5;
    }
    if (R.keeper) {
      // the keeper turns to look at you
      const kp = R.keeper.root.position, p = g.controller.pos;
      const want = Math.atan2(p.x - kp.x, p.z - kp.z);
      let d = want - R.keeper.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
      R.keeper.root.rotation.y += d * Math.min(1, dt * 3);
      R.keeper.update(dt, { speed: 0, grounded: true, swimming: false, vy: 0 });
    }
    // dollhouse walls: hide a wall (and its windows) when the camera is on its far side
    const cl = this.dl(R.h, g.camera.position.x, g.camera.position.z);
    R.walls[0].visible = cl.lz > -R.D / 2; R.walls[1].visible = cl.lz < R.D / 2;
    R.walls[2].visible = cl.lx > -R.W / 2; R.walls[3].visible = cl.lx < R.W / 2;
    // daylight through the windows: bright by day, deep blue at night
    const night = g.shared.uNight.value;
    R.lights[0].intensity = 13 - night * 4;               // a cosy lamp at night, not a floodlight
    this.glowMat.color.setScalar(1 - night * 0.3);
    this.winMat.color.setRGB(0.81 - night * 0.7, 0.9 - night * 0.75, 0.96 - night * 0.6);
  }
}
