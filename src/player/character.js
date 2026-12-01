import * as THREE from 'three';
import { GeoBuilder, mat } from '../util/geo.js';
import { gearOutfit, dressUp } from './gearlook.js';

// Chunky low-poly humanoid assembled from primitives. Every limb is ONE merged,
// vertex-coloured mesh so a whole person is ~12 draw calls (towns full of NPCs stay cheap).
const MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

export const OUTFIT = {
  skin: 0xf0c09a, hair: 0x5a3a22, hairStyle: 'short', beard: false, hat: 'explorer', hatColor: 0x8a6a3a,
  tunic: 0x3f8f5a, tunicDark: 0x2f6e45, belt: 0x6b4226, pants: 0x5b4a7a, boots: 0x4a3222,
  cape: 0xc8463a, pack: true, apron: null, skirt: null, scale: 1,
  // player-creator options (all optional; NPCs use the defaults)
  build: 'regular', height: 1, eyes: 0x2a1f1a, brows: true, mouth: 'smile', freckles: false, blush: false, glasses: null,
  top: 'tunic', accent: null, scarf: null,
};
const BUILD = { slim: 0.86, regular: 1, sturdy: 1.16 };

export const TOOL_TIER_COLORS = { 1: 0xc98a4a, 2: 0xa8acb0, 3: 0xdfe4ea, 4: 0x8fe6ff };

const G = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl: (rt, rb, h, s) => new THREE.CylinderGeometry(rt, rb, h, s),
  ico: (r, d = 0) => new THREE.IcosahedronGeometry(r, d),
  cone: (r, h, s) => new THREE.ConeGeometry(r, h, s),
  torus: (r, t, rs, ts, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, rs, ts, arc),
};

function pivot(parent, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export class Character {
  constructor(outfit = {}, opts = {}) {
    const o = (this.outfit = { ...OUTFIT, ...outfit });
    if (o.beard === true) o.beard = 'full';
    o._gear = gearOutfit(o);   // worn gear (game/gear.js): colours and built-in hats first, the extras after the body
    const bw = (this.bw = BUILD[o.build] || 1);
    this.size = o.scale * (o.height || 1);
    this.root = new THREE.Group();
    this.body = pivot(this.root, 0, 0, 0);
    this.body.scale.setScalar(this.size);
    this.hips = pivot(this.body, 0, 0.98, 0);
    this.torso = pivot(this.hips, 0, 0.02, 0);
    this.capePivot = pivot(this.torso, 0, 0.74, -0.3);   // moved behind the backpack below if there is one
    this.capeLow = pivot(this.capePivot, 0, -0.44, 0);
    this.neck = pivot(this.torso, 0, 0.8, 0);
    this.head = pivot(this.neck, 0, 0.27, 0);
    const builders = new Map();
    const B = (piv) => { let b = builders.get(piv); if (!b) builders.set(piv, (b = new GeoBuilder())); return b; };
    const add = (piv, geo, m, color) => B(piv).add(geo, m, new THREE.Color(color));

    // ---- torso ----
    const T = this.torso;
    const top = o.top || 'tunic', acc = o.accent ?? o.tunicDark;
    add(T, G.cyl(0.33 * bw, 0.29 * bw, 0.72, 7), mat(0, 0.38, 0), o.tunic);
    add(T, G.cyl(0.31 * bw, 0.36 * bw, 0.26, 7), mat(0, 0.02, 0), top === 'overalls' ? o.pants : top === 'dress' ? o.tunic : o.tunicDark);
    if (top === 'tunic' || top === 'jacket') {
      add(T, G.cyl(0.315 * bw, 0.315 * bw, 0.1, 7), mat(0, 0.16, 0), o.belt);
      add(T, G.box(0.14, 0.12, 0.06), mat(0, 0.16, 0.31 * bw), 0xe8c050);
    }
    add(T, G.cyl(0.2 * bw, 0.3 * bw, 0.1, 7), mat(0, 0.76, 0), top === 'hoodie' ? o.tunic : o.tunicDark);
    if (top === 'hoodie') {
      add(T, G.ico(0.24, 1), mat(0, 0.78, -0.2 * bw, 0, 1.2 * bw, 0.7, 0.8), o.tunic);                        // hood down on the back
      add(T, G.box(0.36 * bw, 0.16, 0.05), mat(0, 0.3, 0.29 * bw), acc);                                      // front pocket
      for (const sx of [-1, 1]) add(T, G.box(0.025, 0.16, 0.025), mat(sx * 0.06, 0.62, 0.31 * bw), 0xf2f2f2); // drawstrings
    } else if (top === 'jacket') {
      add(T, G.box(0.16 * bw, 0.62, 0.05), mat(0, 0.44, 0.3 * bw), acc);                                      // shirt under the open jacket
      for (const sx of [-1, 1]) add(T, G.box(0.12, 0.16, 0.06), mat(sx * 0.14 * bw, 0.7, 0.27 * bw, 0, 1, 1, 1, 0, sx * 0.3), o.tunicDark); // collar
    } else if (top === 'overalls') {
      add(T, G.box(0.42 * bw, 0.32, 0.05), mat(0, 0.3, 0.29 * bw), o.pants);                                  // bib
      for (const sx of [-1, 1]) { add(T, G.box(0.07, 0.5, 0.05), mat(sx * 0.15 * bw, 0.5, 0.3 * bw), o.pants); add(T, G.box(0.06, 0.06, 0.03), mat(sx * 0.15 * bw, 0.44, 0.33 * bw), 0xe8c050); }
    } else if (top === 'vest') {
      for (const sx of [-1, 1]) add(T, G.box(0.2 * bw, 0.6, 0.05), mat(sx * 0.17 * bw, 0.42, 0.29 * bw), acc);
    }
    const skirt = o.skirt ?? (top === 'dress' ? o.tunic : null);
    if (skirt) add(T, G.cyl(0.34 * bw, 0.48 * bw, 0.62, 8), mat(0, -0.22, 0), skirt);
    if (o.scarf) {
      add(T, G.torus(0.2 * bw, 0.07, 5, 9), mat(0, 0.78, 0.01, 0, 1, 1, 1, Math.PI / 2), o.scarf);
      add(T, G.box(0.12, 0.32, 0.05), mat(0.1, 0.56, 0.3 * bw, 0, 1, 1, 1, 0.1, 0.12), o.scarf);
    }
    if (o.apron) add(T, G.box(0.46, 0.75, 0.04), mat(0, 0.05, 0.33), o.apron);
    if (o.pack) {
      const pk = typeof o.pack === 'number' ? o.pack : 0x9a6b3c;
      add(T, G.box(0.5, 0.55, 0.26), mat(0, 0.42, -0.36 * bw), pk);
      add(T, G.cyl(0.12, 0.12, 0.6, 7), mat(0, 0.78, -0.36 * bw, 0, 1, 1, 1, 0, Math.PI / 2), 0x5a7aa0);
      add(T, G.box(0.36, 0.2, 0.08), mat(0, 0.3, -0.52 * bw), new THREE.Color(pk).multiplyScalar(0.8).getHex());
    }
    if (o.cape) {
      // two hinged halves, wider at the hem, so it ripples instead of swinging like a board
      if (o.pack) this.capePivot.position.z = -0.56 * bw;
      this.capePivot.position.z = Math.min(this.capePivot.position.z, -0.3 * bw);
      const cd = new THREE.Color(o.cape).multiplyScalar(0.8).getHex();
      add(this.capePivot, G.box(0.66 * bw, 0.1, 0.12), mat(0, 0.02, 0.05), cd);   // collar over the shoulders
      add(this.capePivot, (() => { const g = G.box(1, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) * (y > 0 ? 0.6 : 0.7) * bw, y * 0.46 - 0.22, p.getZ(i) * 0.04); } return g; })(), mat(), o.cape);
      add(this.capeLow, (() => { const g = G.box(1, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) * (y > 0 ? 0.7 : 0.8) * bw, y * 0.46 - 0.21, p.getZ(i) * 0.04); } return g; })(), mat(), o.cape);
    }
    this.capePivot.visible = !!(opts.showCape || o.showCape);

    // ---- head ----
    const H = this.head;
    add(H, G.ico(0.3, 1), mat(0, 0, 0, 0, 1, 1.05, 0.98), o.skin);
    const hs = o.hairStyle || 'short', hair = o.hair;
    const cap = (sy = 0.85) => add(H, G.ico(0.32, 1), mat(0, 0.07, -0.04, 0, 1.02, sy, 1.02), hair);
    const fringe = () => add(H, G.box(0.46, 0.1, 0.12), mat(0, 0.2, 0.22), hair);
    switch (hs) {
      case 'bald': break;
      case 'buzz': add(H, G.ico(0.318, 1), mat(0, 0.035, -0.015, 0, 1.0, 0.9, 1.0), hair); break;
      case 'long':
        // cap, fringe, a curtain down the back to the shoulders, and locks framing the face
        cap(); fringe();
        add(H, G.box(0.62, 0.66, 0.16), mat(0, -0.14, -0.22), hair);
        add(H, G.cyl(0.33, 0.3, 0.3, 8), mat(0, 0.0, -0.06, 0, 1, 1, 0.9), hair);
        for (const sx of [-1, 1]) add(H, G.box(0.1, 0.5, 0.18), mat(sx * 0.29, -0.16, 0.02, 0, 1, 1, 1, 0, sx * 0.06), hair);
        break;
      case 'bun': cap(); fringe(); add(H, G.ico(0.15, 0), mat(0, 0.3, -0.24), hair); break;
      case 'ponytail':
        cap(); fringe();
        // tie at the back of the crown, the tail hangs down and a little away from the neck
        add(H, G.cyl(0.075, 0.075, 0.07, 6), mat(0, 0.14, -0.33, 0, 1, 1, 1, 1.3), 0xd94f6a);
        add(H, G.cone(0.11, 0.55, 6), mat(0, -0.12, -0.42, 0, 1, 1, 1, Math.PI + 0.3), hair);
        break;
      case 'pigtails':
        cap(); fringe();
        for (const sx of [-1, 1]) { add(H, G.ico(0.075, 0), mat(sx * 0.32, 0.08, -0.08), 0xd94f6a); add(H, G.cone(0.11, 0.44, 6), mat(sx * 0.4, -0.14, -0.08, 0, 1, 1, 1, Math.PI, sx * 0.35), hair); }
        break;
      case 'braids':
        cap(); fringe();
        for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) add(H, G.ico(0.065, 0), mat(sx * 0.27, -0.08 - i * 0.11, 0.06 + i * 0.03), hair);
        break;
      case 'curly':
        cap(0.9);
        for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, r = 0.29; add(H, G.ico(0.1, 0), mat(Math.cos(a) * r, 0.12 + Math.sin(i * 1.7) * 0.06, Math.sin(a) * r * 0.95 - 0.03), hair); }
        add(H, G.ico(0.14, 0), mat(0, 0.3, 0), hair);
        break;
      case 'afro': add(H, G.ico(0.44, 1), mat(0, 0.2, -0.06, 0, 1.05, 0.92, 1), hair); add(H, G.box(0.46, 0.07, 0.1), mat(0, 0.2, 0.25), hair); break;
      case 'spiky':
        cap(0.8);
        for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; add(H, G.cone(0.08, 0.24, 4), mat(Math.cos(a) * 0.17, 0.33, Math.sin(a) * 0.17 - 0.02, 0, 1, 1, 1, Math.sin(a) * 0.5, -Math.cos(a) * 0.5), hair); }
        add(H, G.cone(0.09, 0.3, 4), mat(0, 0.4, 0), hair);
        break;
      case 'mohawk':
        add(H, G.ico(0.305, 1), mat(0, 0.05, -0.02, 0, 1.0, 0.8, 1.0), new THREE.Color(hair).lerp(new THREE.Color(o.skin), 0.55));
        for (let i = 0; i < 5; i++) add(H, G.box(0.08, 0.2, 0.12), mat(0, 0.32 - Math.abs(i - 2) * 0.03, 0.18 - i * 0.11), hair);
        break;
      case 'sidepart':
        cap(); add(H, G.box(0.5, 0.12, 0.16), mat(0.05, 0.2, 0.2, 0, 1, 1, 1, 0, -0.2), hair);
        break;
      default: cap(); fringe();
    }
    switch (o.beard) {
      case 'full':
        add(H, G.box(0.44, 0.26, 0.2), mat(0, -0.2, 0.17), hair);
        add(H, G.box(0.3, 0.16, 0.12), mat(0, -0.38, 0.17), hair);
        break;
      case 'stubble': add(H, G.box(0.46, 0.2, 0.2), mat(0, -0.2, 0.13), new THREE.Color(hair).lerp(new THREE.Color(o.skin), 0.6)); break;
      case 'goatee': add(H, G.box(0.16, 0.16, 0.1), mat(0, -0.32, 0.25), hair); add(H, G.box(0.22, 0.04, 0.05), mat(0, -0.11, 0.3), hair); break;
      case 'mustache': add(H, G.box(0.26, 0.06, 0.06), mat(0, -0.11, 0.3), hair); break;
    }
    const isBeard = o.beard && o.beard !== 'stubble';
    for (const s of [-1, 1]) {
      add(H, G.box(0.075, 0.1, 0.04), mat(s * 0.11, 0.02, 0.28), o.eyes ?? 0x2a1f1a);
      add(H, G.box(0.025, 0.03, 0.02), mat(s * 0.11 + 0.017, 0.045, 0.3), 0xffffff);                 // eye sparkle
      if (o.brows !== false && hs !== 'bald') add(H, G.box(0.1, 0.03, 0.03), mat(s * 0.11, 0.115, 0.285, 0, 1, 1, 1, 0, s * -0.12), hair);
      add(H, G.box(0.06, 0.12, 0.08), mat(s * 0.3, 0, 0), o.skin);
      if (o.blush) add(H, G.box(0.08, 0.04, 0.02), mat(s * 0.17, -0.07, 0.265), 0xf08a8a);
      if (o.freckles) for (let i = 0; i < 3; i++) add(H, G.box(0.02, 0.02, 0.02), mat(s * (0.13 + i * 0.03), -0.03 - (i % 2) * 0.025, 0.282), 0xa0603a);
    }
    add(H, G.box(0.07, 0.08, 0.1), mat(0, -0.06, 0.3), new THREE.Color(o.skin).multiplyScalar(0.9).getHex());
    if (!isBeard) {
      if (o.mouth === 'grin') add(H, G.box(0.14, 0.05, 0.03), mat(0, -0.16, 0.282), 0xffffff), add(H, G.box(0.16, 0.02, 0.03), mat(0, -0.19, 0.28), 0x8a3a2a);
      else if (o.mouth === 'calm') add(H, G.box(0.1, 0.022, 0.03), mat(0, -0.16, 0.282), 0x8a3a2a);
      else { add(H, G.box(0.08, 0.025, 0.03), mat(0, -0.17, 0.283), 0x8a3a2a); for (const s of [-1, 1]) add(H, G.box(0.03, 0.025, 0.03), mat(s * 0.05, -0.155, 0.28), 0x8a3a2a); }
    }
    if (o.glasses) {
      const fc = o.glasses === 'sun' ? 0x1a1a1a : o.glasses === 'red' ? 0xc8463a : 0x2a2a2e;
      for (const s of [-1, 1]) {
        if (o.glasses === 'square' || o.glasses === 'sun') add(H, G.box(0.13, 0.11, 0.02), mat(s * 0.11, 0.02, 0.305), o.glasses === 'sun' ? 0x15181c : fc);
        else add(H, G.torus(0.065, 0.014, 4, 10), mat(s * 0.11, 0.02, 0.305), fc);
        add(H, G.box(0.1, 0.02, 0.02), mat(s * 0.23, 0.04, 0.22, s * 0.6), fc);
      }
      add(H, G.box(0.08, 0.02, 0.02), mat(0, 0.04, 0.31), fc);
      if (o.glasses === 'square') for (const s of [-1, 1]) add(H, G.box(0.1, 0.08, 0.015), mat(s * 0.11, 0.02, 0.3), 0xd8eef8);
    }
    const hc = o.hatColor;
    switch (o.hat) {
      case 'explorer':
        add(H, G.cyl(0.5, 0.52, 0.05, 9), mat(0, 0.2, 0, 0, 1, 1, 1, -0.08), hc);
        add(H, G.cyl(0.27, 0.32, 0.26, 9), mat(0, 0.34, -0.01, 0, 1, 1, 1, -0.08), hc);
        add(H, G.cyl(0.325, 0.325, 0.06, 9), mat(0, 0.25, 0, 0, 1, 1, 1, -0.08), 0x5a3a22);
        break;
      case 'hood':
        add(H, G.ico(0.38, 1), mat(0, 0.08, -0.13, 0, 1.04, 1.05, 0.9), hc);
        add(H, G.cone(0.2, 0.4, 6), mat(0, 0.12, -0.38, 0, 1, 1, 1, -1.9), hc);
        break;
      case 'cap':
        add(H, G.cyl(0.33, 0.33, 0.16, 9), mat(0, 0.24, 0), hc);
        add(H, G.box(0.36, 0.04, 0.22), mat(0, 0.18, 0.3), hc);
        break;
      case 'helmet':
        add(H, G.cyl(0.34, 0.36, 0.3, 8), mat(0, 0.2, 0), 0xa8acb0);
        add(H, G.box(0.08, 0.3, 0.06), mat(0, 0.02, 0.34), 0xa8acb0);
        add(H, G.cone(0.08, 0.2, 5), mat(0, 0.44, 0), 0xd94f4f);
        break;
      case 'bandana':
        add(H, G.box(0.64, 0.2, 0.62), mat(0, -0.12, 0.04), hc);
        add(H, G.cyl(0.33, 0.33, 0.12, 9), mat(0, 0.22, 0), 0x2a2a2a);
        break;
      case 'wizard':
        add(H, G.cyl(0.55, 0.55, 0.05, 10), mat(0, 0.2, 0), hc);
        add(H, G.cone(0.32, 0.9, 8), mat(0.06, 0.65, -0.05, 0, 1, 1, 1, -0.15, 0.1), hc);
        break;
      case 'crown':
        add(H, G.cyl(0.3, 0.3, 0.14, 8), mat(0, 0.27, 0), 0xf0c33c);
        for (let i = 0; i < 6; i++) add(H, G.cone(0.05, 0.14, 4), mat(Math.cos(i) * 0.28, 0.4, Math.sin(i) * 0.28), 0xf0c33c);
        break;
      case 'bonnet':
        add(H, G.ico(0.36, 1), mat(0, 0.08, -0.06, 0, 1, 0.95, 1), hc);
        add(H, G.cyl(0.42, 0.42, 0.04, 10), mat(0, 0.06, 0.12, 0, 1, 1, 1, -1.2), hc);
        break;
      case 'beanie':
        add(H, G.ico(0.345, 1), mat(0, 0.12, -0.02, 0, 1, 0.9, 1), hc);
        add(H, G.cyl(0.345, 0.35, 0.1, 10), mat(0, 0.1, -0.01), new THREE.Color(hc).multiplyScalar(0.8).getHex());
        add(H, G.ico(0.09, 0), mat(0, 0.45, -0.02), 0xf4f4f4);
        break;
      case 'cowboy':
        add(H, G.cyl(0.58, 0.6, 0.05, 12), mat(0, 0.2, 0), hc);
        for (const s of [-1, 1]) add(H, G.box(0.14, 0.05, 0.6), mat(s * 0.54, 0.26, 0, 0, 1, 1, 1, 0, s * 0.7), hc);
        add(H, G.cyl(0.26, 0.32, 0.3, 8), mat(0, 0.36, 0), hc);
        add(H, G.cyl(0.322, 0.322, 0.06, 8), mat(0, 0.25, 0), 0x3a2414);
        break;
      case 'headband': add(H, G.cyl(0.31, 0.31, 0.07, 10), mat(0, 0.14, 0, 0, 1, 1, 1, -0.12), hc); break;
      case 'bow':
        for (const s of [-1, 1]) add(H, G.cone(0.1, 0.18, 4), mat(0.12 + s * 0.1, 0.3, -0.05, 0, 1, 1, 1, 0, s * Math.PI / 2), hc);
        add(H, G.ico(0.05, 0), mat(0.12, 0.3, -0.05), hc);
        break;
      case 'headphones':
        add(H, G.torus(0.34, 0.03, 5, 12, Math.PI), mat(0, 0.02, 0, 0, 1, 1, 1, 0, 0), hc);
        for (const s of [-1, 1]) add(H, G.cyl(0.11, 0.11, 0.08, 9), mat(s * 0.33, 0.0, 0, 0, 1, 1, 1, 0, Math.PI / 2), 0x222226);
        break;
      case 'flowers':
        for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; add(H, G.ico(0.06, 0), mat(Math.cos(a) * 0.31, 0.2, Math.sin(a) * 0.31), [0xf06aa0, 0xffd84a, 0xffffff, 0x9a7af0][i % 4]); }
        add(H, G.torus(0.31, 0.02, 4, 12), mat(0, 0.2, 0, 0, 1, 1, 1, Math.PI / 2), 0x4a8a3a);
        break;
    }

    // ---- arms ----
    const arm = (side) => {
      const sh = pivot(T, side * 0.42 * bw, 0.66, 0);
      add(sh, G.ico(0.13, 0), mat(0, 0, 0), o.tunic);
      add(sh, G.cyl(0.1 * Math.sqrt(bw), 0.09 * Math.sqrt(bw), 0.36, 6), mat(0, -0.2, 0), top === 'vest' || top === 'overalls' ? o.tunic : o.tunic);
      const el = pivot(sh, 0, -0.38, 0);
      add(el, G.cyl(0.085, 0.075, 0.32, 6), mat(0, -0.16, 0), o.skin);
      add(el, G.ico(0.09, 0), mat(0, -0.36, 0), o.skin);
      const hand = pivot(el, 0, -0.36, 0);
      sh.rotation.z = side * 0.08;
      return { sh, el, hand };
    };
    this.armL = arm(-1);
    this.armR = arm(1);

    // ---- legs ----
    const leg = (side) => {
      const hip = pivot(this.hips, side * 0.16 * bw, 0, 0);
      add(hip, G.cyl(0.13 * Math.sqrt(bw), 0.11 * Math.sqrt(bw), 0.44, 6), mat(0, -0.22, 0), o.pants);
      const knee = pivot(hip, 0, -0.46, 0);
      add(knee, G.cyl(0.1, 0.09, 0.36, 6), mat(0, -0.17, 0), o.pants);
      add(knee, G.cyl(0.115, 0.11, 0.2, 6), mat(0, -0.32, 0), o.boots);
      add(knee, G.box(0.2, 0.12, 0.32), mat(0, -0.44, 0.06), o.boots);
      return { hip, knee };
    };
    this.legL = leg(-1);
    this.legR = leg(1);

    for (const [piv, b] of builders) {
      const m = new THREE.Mesh(b.build(), MAT);
      m.castShadow = !opts.noShadow;
      piv.add(m);
    }

    // ---- held items (built lazily) ----
    this.held = {};
    this.heldGroup = new THREE.Group();
    this.armR.hand.add(this.heldGroup);
    dressUp(this, o);

    if (!opts.noBlob) {
      const blob = new THREE.Mesh(
        new THREE.CircleGeometry(0.55, 16),
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false })
      );
      blob.rotation.x = -Math.PI / 2;
      blob.position.y = 0.04;
      this.blob = blob;
      this.root.add(blob);
    }

    this.phase = Math.random() * 6;
    this.t = Math.random() * 10;
    this.action = null;     // 'chop' | 'mine' | 'forage' | 'fish' | 'craft' | 'smith' | 'cook'
    this.attackT = 0;       // >0 while a weapon swing plays
    this.attackDur = 0.45;
    this.ko = 0;            // knocked-out blend
    this.talking = 0;
    this.weaponName = null;
  }

  // name: 'axe' | 'pick' | 'rod' | 'basket' | 'hammer' | 'sword' | null ; tier colours the metal
  hold(name, tier = 1) {
    const key = name ? name + tier : null;
    if (this.heldKey === key) return;
    this.heldKey = key;
    this.heldGroup.clear();
    if (!name) return;
    if (!this.held[key]) {
      const b = new GeoBuilder();
      const metal = TOOL_TIER_COLORS[tier] || 0xc9cdd4;
      const wood = 0x8a5a32;
      const C = (c) => new THREE.Color(c);
      switch (name) {
        case 'axe':
          b.add(G.cyl(0.035, 0.04, 0.95, 5), mat(0, 0.3, 0), C(wood));
          b.add(G.box(0.05, 0.26, 0.3), mat(0, 0.68, 0.13), C(metal));
          break;
        case 'pick':
          b.add(G.cyl(0.035, 0.04, 0.95, 5), mat(0, 0.3, 0), C(wood));
          b.add(G.cone(0.06, 0.75, 5), mat(0, 0.72, 0, 0, 1, 1, 1, Math.PI / 2), C(metal));
          break;
        case 'hammer':
          b.add(G.cyl(0.03, 0.035, 0.6, 5), mat(0, 0.2, 0), C(wood));
          b.add(G.box(0.14, 0.14, 0.26), mat(0, 0.48, 0), C(0x6b6b70));
          break;
        case 'rod':
          b.add(G.cyl(0.02, 0.035, 1.9, 5), mat(0, 0.8, 0), C(tier > 1 ? 0x2f6e45 : wood));
          b.add(G.cyl(0.06, 0.06, 0.06, 8), mat(0.04, 0.1, 0, 0, 1, 1, 1, 0, Math.PI / 2), C(0x333333));
          break;
        case 'basket':
          b.add(G.cyl(0.16, 0.12, 0.18, 7), mat(0, 0, 0.1), C(0xb08a4a));
          break;
        case 'sword':
          b.add(G.box(0.05, 0.22, 0.05), mat(0, 0.02, 0), C(0x5a3a22));
          b.add(G.box(0.26, 0.05, 0.08), mat(0, 0.14, 0), C(0xe8c050));
          b.add(G.box(0.07, 0.85, 0.025), mat(0, 0.58, 0), C(metal));
          b.add(G.cone(0.05, 0.12, 4), mat(0, 1.06, 0, Math.PI / 4, 1, 1, 0.35), C(metal));
          break;
      }
      const m = new THREE.Mesh(b.build(), MAT);
      m.castShadow = true;
      const g = new THREE.Group();
      g.add(m);
      g.rotation.x = Math.PI / 2;
      this.held[key] = g;
    }
    this.heldGroup.add(this.held[key]);
  }

  attack() { this.attackT = this.attackDur; }
  // opt.hold: keep the pose until something ends it (sitting in a chair until you move); opt.lift: seat height under you
  // opt.recline: how far back the seat leans (deck lounge chairs); opt.arms: 'rest' (on armrests) or 'lap';
  // opt.legs: 'down' (shins hang over the edge) or 'out' (straight along a deep couch cushion)
  emote(name, opt = {}) { this.emoteName = name; this.emoteDur = this.emoteT = name === 'sit' ? 8 : name === 'dance' ? 4 : 2.6; this.emoteHold = !!opt.hold; this.emoteLift = opt.lift || 0; this.emoteRecline = opt.recline || 0; this.emoteArms = opt.arms || 'lap'; this.emoteLegs = opt.legs || 'down'; }

  // state: { speed, grounded, swimming, vy, sprint }
  update(dt, s) {
    this.t += dt;
    if (this.gearFx?.length) for (const f of this.gearFx) f(dt, this.t, s);
    if (this.gearHand) this.gearHand.visible = !this.heldGroup.children.some((ch) => ch.visible);
    const L = this.legL, R = this.legR, AL = this.armL, AR = this.armR;
    const k = 1 - Math.exp(-dt * 14);
    const set = (obj, prop, v) => { obj.rotation[prop] += (v - obj.rotation[prop]) * k; };
    let lean = 0, bodyY = 0, tilt = 0;
    const tgt = {
      lh: 0, rh: 0, lk: 0, rk: 0, la: 0, ra: 0, le: -0.15, re: -0.15, laz: -0.08, raz: 0.08,
      torsoY: 0, torsoX: 0, headX: 0, headY: 0,
    };

    if (this.ko > 0) {
      // knocked out: lie down
      tilt = -Math.PI / 2 * Math.min(this.ko, 1);
      bodyY = 0.25 * Math.min(this.ko, 1);
      tgt.la = 0.5; tgt.ra = 0.3; tgt.laz = -1.2; tgt.raz = 1.2;
    } else if (s.ride === 'bike') {
      // pedalling: legs follow the cranks, hands on the bar, leaning in when you push hard
      const c = s.crank || 0, st = s.steer || 0;
      tgt.lh = 0.95 + Math.sin(c) * 0.42; tgt.rh = 0.95 + Math.sin(c + Math.PI) * 0.42;
      tgt.lk = 1.05 + Math.cos(c) * 0.45; tgt.rk = 1.05 + Math.cos(c + Math.PI) * 0.45;
      if (s.air) { tgt.lh = tgt.rh = 1.25; tgt.lk = tgt.rk = 1.5; }
      tgt.la = 1.15 + st * 0.12; tgt.ra = 1.15 - st * 0.12; tgt.le = -0.35; tgt.re = -0.35; tgt.laz = -0.25; tgt.raz = 0.25;
      tgt.torsoX = s.air ? 0.55 : 0.38; tgt.headX = -0.3; tgt.headY = -st * 0.2;
      bodyY = 0;
    } else if (s.ride === 'scooter') {
      // one foot on the deck, the other kicks the ground while you push
      const k = s.kick || 0, kicking = k > 0;
      tgt.lh = 0.15; tgt.lk = 0.3;
      tgt.rh = kicking ? 0.1 - Math.sin(k) * 0.65 : -0.35; tgt.rk = kicking ? 0.35 + Math.max(0, Math.cos(k)) * 0.5 : 0.55;
      if (s.air) { tgt.lh = 0.6; tgt.lk = 1.1; tgt.rh = 0.4; tgt.rk = 1.2; }
      tgt.la = 0.95; tgt.ra = 0.95; tgt.le = -0.5; tgt.re = -0.5; tgt.laz = -0.2; tgt.raz = 0.2;
      tgt.torsoX = 0.15; tgt.headY = -(s.steer || 0) * 0.2;
      bodyY = kicking ? -Math.max(0, Math.sin(k)) * 0.08 : 0;
    } else if (s.seated) {
      // behind the wheel: thighs forward, shins down, hands on the wheel, glancing into turns
      const st = s.steer || 0;
      tgt.lh = 1.45; tgt.rh = 1.45; tgt.lk = 1.35; tgt.rk = 1.35;
      tgt.la = 1.05 + st * 0.18; tgt.ra = 1.05 - st * 0.18; tgt.le = -0.55; tgt.re = -0.55; tgt.laz = 0.22; tgt.raz = -0.22;
      tgt.headY = -st * 0.25; tgt.torsoX = -0.08;
    } else if (this.action) {
      const a = this.action;
      const rate = a === 'forage' || a === 'cook' || a === 'craft' ? 5 : a === 'smith' ? 6 : 3.2;
      const sw = (this.t * rate) % (Math.PI * 2);
      const swing = Math.sin(sw);
      if (a === 'forage' || a === 'cook' || a === 'craft') {
        tgt.ra = 1.1 + swing * 0.3; tgt.re = -0.6; tgt.la = 0.9 - swing * 0.3; tgt.le = -0.6;
        tgt.torsoX = a === 'craft' ? 0.15 : 0.35; tgt.lk = 0.5; tgt.rk = 0.5; tgt.lh = -0.3; tgt.rh = -0.3; bodyY = -0.12;
      } else if (a === 'fish') {
        const bob = Math.sin(this.t * 2.2) * 0.08;
        tgt.ra = 1.05 + bob; tgt.re = -0.35; tgt.la = 0.8 + bob; tgt.le = -0.7; tgt.laz = 0.35; tgt.raz = -0.1;
        tgt.torsoX = 0.05;
      } else if (a === 'smith') {
        const up = swing > 0 ? swing : swing * 1.4;
        tgt.ra = 1.3 + up * 0.9; tgt.re = -0.7; tgt.la = 0.7; tgt.le = -0.9; tgt.torsoX = 0.25 - up * 0.1;
      } else {
        const up = swing > 0 ? swing : swing * 1.6;
        tgt.ra = 1.5 + up * 0.95; tgt.la = 1.4 + up * 0.9; tgt.re = -0.5; tgt.le = -0.5;
        tgt.raz = -0.2; tgt.laz = 0.3;
        tgt.torsoX = 0.15 - up * 0.25; tgt.torsoY = -0.3;
        tgt.lh = -0.25; tgt.rh = 0.2; tgt.lk = 0.3; tgt.rk = 0.15;
      }
    } else if (s.swimming) {
      this.phase += dt * 6;
      const p = this.phase;
      tilt = s.speed > 0.5 ? 1.1 : 0.25;
      tgt.ra = 1.8 + Math.sin(p) * 1.3; tgt.la = 1.8 + Math.sin(p + Math.PI) * 1.3;
      tgt.lh = Math.sin(p * 2) * 0.4; tgt.rh = -Math.sin(p * 2) * 0.4; tgt.lk = 0.3; tgt.rk = 0.3;
      bodyY = Math.sin(this.t * 2) * 0.05;
    } else if (!s.grounded) {
      tgt.lh = -0.9; tgt.lk = 1.2; tgt.rh = 0.3; tgt.rk = 0.4;
      tgt.la = -0.4; tgt.ra = -0.4; tgt.laz = -0.9; tgt.raz = 0.9; tgt.le = -0.6; tgt.re = -0.6;
      if (s.vy < 0) { tgt.lh = -0.4; tgt.lk = 0.5; tgt.rh = -0.2; tgt.rk = 0.6; }
    } else if (s.speed > 0.3) {
      const stride = s.sprint ? 1.0 : s.speed < 4 ? 0.5 : 0.8;
      this.phase += dt * (s.speed * (s.sprint ? 0.95 : 1.15) + 2);
      const p = this.phase;
      tgt.lh = Math.sin(p) * stride; tgt.rh = Math.sin(p + Math.PI) * stride;
      tgt.lk = Math.max(0, -Math.cos(p)) * 1.3 * stride + 0.15; tgt.rk = Math.max(0, Math.cos(p)) * 1.3 * stride + 0.15;
      tgt.la = Math.sin(p + Math.PI) * stride * 0.9; tgt.ra = Math.sin(p) * stride * 0.9;
      tgt.le = -0.6 - (s.sprint ? 0.5 : 0.2); tgt.re = tgt.le;
      tgt.torsoY = Math.sin(p) * 0.15;
      bodyY = Math.abs(Math.sin(p)) * 0.12 * stride - 0.03;
      lean = s.sprint ? 0.28 : 0.12 * stride;
      tgt.headX = -lean * 0.6;
    } else {
      const b = Math.sin(this.t * 1.8);
      tgt.torsoX = b * 0.02; tgt.la = b * 0.03; tgt.ra = -b * 0.03;
      tgt.headX = Math.sin(this.t * 0.5) * 0.05;
      tgt.torsoY = Math.sin(this.t * 0.37) * 0.08;
      bodyY = b * 0.01;
      if (this.talking > 0) {
        // gesture while talking
        tgt.ra = 0.6 + Math.sin(this.t * 3.1) * 0.25; tgt.re = -1.1; tgt.raz = 0.3;
        tgt.headX = Math.sin(this.t * 2.3) * 0.08; tgt.headY = Math.sin(this.t * 1.3) * 0.15;
      }
    }
    this.talking = Math.max(0, this.talking - dt);

    // weapon swing layered on top of everything (upper body only)
    if (this.attackT > 0) {
      this.attackT = Math.max(0, this.attackT - dt);
      const p = 1 - this.attackT / this.attackDur; // 0..1
      const wind = p < 0.35 ? p / 0.35 : 1 - (p - 0.35) / 0.65;
      const strike = p < 0.35 ? 0 : Math.min(1, (p - 0.35) / 0.25);
      tgt.ra = 2.6 * wind + 0.4 * strike; tgt.re = -0.4; tgt.raz = -0.35 + strike * 0.5;
      tgt.torsoY = 0.5 * wind - 0.6 * strike; tgt.torsoX = 0.15 * strike;
      tgt.la = 0.5; tgt.laz = -0.4;
    }

    // emotes (online play): a short whole-body animation layered over standing/walking
    if (this.emoteT > 0 && (s.speed || 0) > 1.5 && this.emoteName !== 'cheer' && this.emoteName !== 'wave') { this.emoteHold = false; this.emoteT = Math.min(this.emoteT, 0.2); }   // walking off ends it
    if (this.emoteHold && this.emoteT > 0) this.emoteT = Math.max(this.emoteT, 1);
    if (this.emoteT > 0 && this.ko <= 0 && !s.ride && !s.swimming) {
      this.emoteT -= dt;
      const e = this.emoteName, w = this.t * 9, in_ = Math.min(1, (this.emoteDur - this.emoteT) * 4) * Math.min(1, this.emoteT * 4);
      const T = {};
      if (e === 'wave') Object.assign(T, { ra: 2.7, raz: -0.25 + Math.sin(w) * 0.35, re: -0.5 });
      else if (e === 'cheer') { Object.assign(T, { ra: 2.9, la: 2.9, raz: -0.35, laz: 0.35, re: -0.2, le: -0.2, headX: -0.25 }); bodyY = Math.abs(Math.sin(w * 0.6)) * 0.28 * in_; }
      else if (e === 'dance') { const d = Math.sin(w * 0.55); Object.assign(T, { torsoY: d * 0.45, ra: 1.6 + d * 0.8, la: 1.6 - d * 0.8, re: -1.2, le: -1.2, lh: d * 0.35, rh: -d * 0.35, lk: 0.4, rk: 0.4, headY: -d * 0.25 }); bodyY = Math.abs(d) * 0.12 * in_; }
      else if (e === 'sit' && this.emoteLift > 0.05) {
        // on a seat: hips just above the cushion (thigh thickness), thighs level, shins hanging, back against the
        // backrest (lounge chairs lean further), arms on the armrests or hands resting on the lap
        const sz = this.size || 1, rec = this.emoteRecline || 0;
        Object.assign(T, { lh: 1.5 + rec * 0.6, rh: 1.5 + rec * 0.6, lk: 1.45 + rec * 0.2, rk: 1.45 + rec * 0.2, torsoX: -0.06 - rec * 0.55, headX: rec * 0.35 });
        if (this.emoteLegs === 'out') Object.assign(T, { lk: 0.12, rk: 0.18 });   // a deep couch: legs out along the cushion
        if (this.emoteArms === 'rest') Object.assign(T, { la: 0.15 + rec * 0.4, ra: 0.15 + rec * 0.4, le: -1.3, re: -1.3, laz: 0.18, raz: -0.18 });
        else Object.assign(T, { la: 0.28, ra: 0.28, le: -0.75, re: -0.75, laz: -0.12, raz: 0.12 });
        bodyY = (this.emoteLift + 0.12 * sz - 0.98 * sz) * in_;
      }
      else if (e === 'sit') { Object.assign(T, { lh: 1.5, rh: 1.5, lk: 1.55, rk: 1.55, la: 0.5, ra: 0.5, le: -0.9, re: -0.9 }); bodyY = -0.62 * in_; }
      else if (e === 'point') Object.assign(T, { ra: 1.6, re: -0.05, raz: 0.05, headY: 0.1 });
      else if (e === 'laugh') { Object.assign(T, { torsoX: 0.25 + Math.sin(w * 1.4) * 0.12, la: 0.6, ra: 0.6, le: -1.5, re: -1.5, headX: -0.2 }); }
      else if (e === 'heart' || e === 'thumbs') Object.assign(T, { ra: 1.25, la: e === 'heart' ? 1.25 : 0.1, re: -1.25, le: e === 'heart' ? -1.25 : -0.15, raz: e === 'heart' ? 0.35 : 0, laz: e === 'heart' ? -0.35 : -0.1, headX: -0.1 });
      for (const [k2, v] of Object.entries(T)) tgt[k2] += (v - tgt[k2]) * in_;
      if (this.emoteT <= 0) this.emoteName = null;
    }

    const kk = this.attackT > 0 ? 1 - Math.exp(-dt * 30) : k;
    const setA = (obj, prop, v) => { obj.rotation[prop] += (v - obj.rotation[prop]) * kk; };
    set(L.hip, 'x', -tgt.lh); set(R.hip, 'x', -tgt.rh);
    set(L.knee, 'x', tgt.lk); set(R.knee, 'x', tgt.rk);
    setA(AL.sh, 'x', -tgt.la); setA(AR.sh, 'x', -tgt.ra);
    setA(AL.sh, 'z', tgt.laz); setA(AR.sh, 'z', tgt.raz);
    setA(AL.el, 'x', tgt.le); setA(AR.el, 'x', tgt.re);
    setA(this.torso, 'y', tgt.torsoY); setA(this.torso, 'x', tgt.torsoX);
    set(this.head, 'x', tgt.headX); set(this.head, 'y', tgt.headY);
    if (this.dodge > 0) {
      // dodge roll: tuck and somersault forward around the middle of the body
      const th = this.dodge * Math.PI * 2, h = 0.95;
      Object.assign(tgt, { lh: 1.6, rh: 1.6, lk: 2.0, rk: 2.0, la: 1.2, ra: 1.2, le: -1.4, re: -1.4, headX: 0.5 });
      this.body.rotation.x = th;
      this.body.position.y = h - h * Math.cos(th) + Math.sin(this.dodge * Math.PI) * 0.15;
      this.body.position.z = -h * Math.sin(th);
      this._rolled = true;
    } else {
      if (this._rolled) { this._rolled = false; this.body.rotation.x = 0; this.body.position.z = 0; }
      set(this.body, 'x', lean + tilt);
      this.body.position.y += (bodyY - this.body.position.y) * k;
    }
    const flap = Math.min((s.wind ?? s.speed) / 12, 1);
    // cape: trails BEHIND you (positive x tips the hem backward), the lower half ripples a beat later
    const sw = Math.sin(this.t * (6 + flap * 6));
    set(this.capePivot, 'x', 0.08 + flap * 0.62 + sw * 0.05 * flap);
    set(this.capeLow, 'x', 0.05 + flap * 0.35 + Math.sin(this.t * (6 + flap * 6) - 1.2) * (0.06 + 0.12 * flap));
    if (this.blob) this.blob.visible = s.grounded && !s.swimming;
  }
}
