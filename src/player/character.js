import * as THREE from 'three';
import { GeoBuilder, mat } from '../util/geo.js';

// Chunky low-poly humanoid assembled from primitives. Every limb is ONE merged,
// vertex-coloured mesh so a whole person is ~12 draw calls (towns full of NPCs stay cheap).
const MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

export const OUTFIT = {
  skin: 0xf0c09a, hair: 0x5a3a22, hairStyle: 'short', beard: false, hat: 'explorer', hatColor: 0x8a6a3a,
  tunic: 0x3f8f5a, tunicDark: 0x2f6e45, belt: 0x6b4226, pants: 0x5b4a7a, boots: 0x4a3222,
  cape: 0xc8463a, pack: true, apron: null, skirt: null, scale: 1,
};

export const TOOL_TIER_COLORS = { 1: 0xc98a4a, 2: 0xa8acb0, 3: 0xdfe4ea, 4: 0x8fe6ff };

const G = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl: (rt, rb, h, s) => new THREE.CylinderGeometry(rt, rb, h, s),
  ico: (r, d = 0) => new THREE.IcosahedronGeometry(r, d),
  cone: (r, h, s) => new THREE.ConeGeometry(r, h, s),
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
    this.root = new THREE.Group();
    this.body = pivot(this.root, 0, 0, 0);
    this.body.scale.setScalar(o.scale);
    this.hips = pivot(this.body, 0, 0.98, 0);
    this.torso = pivot(this.hips, 0, 0.02, 0);
    this.capePivot = pivot(this.torso, 0, 0.72, -0.27);
    this.neck = pivot(this.torso, 0, 0.8, 0);
    this.head = pivot(this.neck, 0, 0.27, 0);
    const builders = new Map();
    const B = (piv) => { let b = builders.get(piv); if (!b) builders.set(piv, (b = new GeoBuilder())); return b; };
    const add = (piv, geo, m, color) => B(piv).add(geo, m, new THREE.Color(color));

    // ---- torso ----
    const T = this.torso;
    add(T, G.cyl(0.33, 0.29, 0.72, 7), mat(0, 0.38, 0), o.tunic);
    add(T, G.cyl(0.31, 0.36, 0.26, 7), mat(0, 0.02, 0), o.tunicDark);
    add(T, G.cyl(0.315, 0.315, 0.1, 7), mat(0, 0.16, 0), o.belt);
    add(T, G.box(0.14, 0.12, 0.06), mat(0, 0.16, 0.31), 0xe8c050);
    add(T, G.cyl(0.2, 0.3, 0.1, 7), mat(0, 0.76, 0), o.tunicDark);
    if (o.skirt) add(T, G.cyl(0.34, 0.48, 0.62, 8), mat(0, -0.22, 0), o.skirt);
    if (o.apron) add(T, G.box(0.46, 0.75, 0.04), mat(0, 0.05, 0.33), o.apron);
    if (o.pack) {
      add(T, G.box(0.5, 0.55, 0.26), mat(0, 0.42, -0.36), 0x9a6b3c);
      add(T, G.cyl(0.12, 0.12, 0.6, 7), mat(0, 0.78, -0.36, 0, 1, 1, 1, 0, Math.PI / 2), 0x5a7aa0);
      add(T, G.box(0.36, 0.2, 0.08), mat(0, 0.3, -0.52), 0x7a5230);
    }
    if (o.cape) add(this.capePivot, G.box(0.6, 0.85, 0.04), mat(0, -0.43, 0), o.cape);
    this.capePivot.visible = !!opts.showCape;

    // ---- head ----
    const H = this.head;
    add(H, G.ico(0.3, 1), mat(0, 0, 0, 0, 1, 1.05, 0.98), o.skin);
    if (o.hairStyle !== 'bald') {
      add(H, G.ico(0.32, 1), mat(0, 0.07, -0.04, 0, 1.02, 0.85, 1.02), o.hair);
      add(H, G.box(0.46, 0.1, 0.12), mat(0, 0.2, 0.22), o.hair);
    }
    if (o.hairStyle === 'long') add(H, G.box(0.56, 0.62, 0.22), mat(0, -0.18, -0.16), o.hair);
    if (o.hairStyle === 'bun') add(H, G.ico(0.15, 0), mat(0, 0.3, -0.24), o.hair);
    if (o.beard) {
      add(H, G.box(0.44, 0.26, 0.2), mat(0, -0.2, 0.17), o.hair);
      add(H, G.box(0.3, 0.16, 0.12), mat(0, -0.38, 0.17), o.hair);
    }
    for (const s of [-1, 1]) {
      add(H, G.box(0.07, 0.1, 0.04), mat(s * 0.11, 0.02, 0.28), 0x2a1f1a);
      add(H, G.box(0.06, 0.12, 0.08), mat(s * 0.3, 0, 0), o.skin);
    }
    add(H, G.box(0.07, 0.08, 0.1), mat(0, -0.06, 0.3), 0xe2a884);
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
    }

    // ---- arms ----
    const arm = (side) => {
      const sh = pivot(T, side * 0.42, 0.66, 0);
      add(sh, G.ico(0.13, 0), mat(0, 0, 0), o.tunic);
      add(sh, G.cyl(0.1, 0.09, 0.36, 6), mat(0, -0.2, 0), o.tunic);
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
      const hip = pivot(this.hips, side * 0.16, 0, 0);
      add(hip, G.cyl(0.13, 0.11, 0.44, 6), mat(0, -0.22, 0), o.pants);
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

  // state: { speed, grounded, swimming, vy, sprint }
  update(dt, s) {
    this.t += dt;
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

    const kk = this.attackT > 0 ? 1 - Math.exp(-dt * 30) : k;
    const setA = (obj, prop, v) => { obj.rotation[prop] += (v - obj.rotation[prop]) * kk; };
    set(L.hip, 'x', -tgt.lh); set(R.hip, 'x', -tgt.rh);
    set(L.knee, 'x', tgt.lk); set(R.knee, 'x', tgt.rk);
    setA(AL.sh, 'x', -tgt.la); setA(AR.sh, 'x', -tgt.ra);
    setA(AL.sh, 'z', tgt.laz); setA(AR.sh, 'z', tgt.raz);
    setA(AL.el, 'x', tgt.le); setA(AR.el, 'x', tgt.re);
    setA(this.torso, 'y', tgt.torsoY); setA(this.torso, 'x', tgt.torsoX);
    set(this.head, 'x', tgt.headX); set(this.head, 'y', tgt.headY);
    set(this.body, 'x', lean + tilt);
    this.body.position.y += (bodyY - this.body.position.y) * k;
    const flap = Math.min(s.speed / 12, 1);
    set(this.capePivot, 'x', -0.1 - flap * 0.9 - Math.sin(this.t * 9) * 0.06 * flap);
    if (this.blob) this.blob.visible = s.grounded && !s.swimming;
  }
}
