import * as THREE from 'three';

// Chunky low-poly adventurer assembled from primitives, animated procedurally.
const LAMBERT = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });

export const OUTFIT = {
  skin: 0xf0c09a, hair: 0x5a3a22, tunic: 0x3f8f5a, tunicDark: 0x2f6e45, belt: 0x6b4226,
  pants: 0x5b4a7a, boots: 0x4a3222, cape: 0xc8463a, pack: 0x9a6b3c, metal: 0xc9cdd4,
};

function part(geo, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, LAMBERT(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
function pivot(parent, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export class Character {
  constructor(outfit = OUTFIT) {
    const o = outfit;
    this.root = new THREE.Group();
    this.body = pivot(this.root, 0, 0, 0); // used for lean / swim tilt
    this.hips = pivot(this.body, 0, 0.98, 0);

    // torso
    this.torso = pivot(this.hips, 0, 0.02, 0);
    this.torso.add(part(new THREE.CylinderGeometry(0.33, 0.29, 0.72, 7), o.tunic, 0, 0.38, 0));
    this.torso.add(part(new THREE.CylinderGeometry(0.31, 0.36, 0.26, 7), o.tunicDark, 0, 0.02, 0));
    this.torso.add(part(new THREE.CylinderGeometry(0.315, 0.315, 0.1, 7), o.belt, 0, 0.16, 0));
    this.torso.add(part(new THREE.BoxGeometry(0.14, 0.12, 0.06), 0xe8c050, 0, 0.16, 0.31));
    // collar
    this.torso.add(part(new THREE.CylinderGeometry(0.2, 0.3, 0.1, 7), o.tunicDark, 0, 0.76, 0));
    // backpack + bedroll
    const pack = part(new THREE.BoxGeometry(0.5, 0.55, 0.26), o.pack, 0, 0.42, -0.36);
    this.torso.add(pack);
    this.torso.add(part(new THREE.CylinderGeometry(0.12, 0.12, 0.6, 7), 0x5a7aa0, 0, 0.78, -0.36).rotateZ(Math.PI / 2));
    this.torso.add(part(new THREE.BoxGeometry(0.36, 0.2, 0.08), 0x7a5230, 0, 0.3, -0.52));

    // cape (hinged at the shoulders)
    this.capePivot = pivot(this.torso, 0, 0.72, -0.27);
    const cape = part(new THREE.BoxGeometry(0.6, 0.85, 0.04), o.cape, 0, -0.43, 0);
    this.capePivot.add(cape);
    this.capePivot.visible = false; // backpack look by default; toggle with C

    // head
    this.neck = pivot(this.torso, 0, 0.8, 0);
    this.head = pivot(this.neck, 0, 0.27, 0);
    const skull = part(new THREE.IcosahedronGeometry(0.3, 1), o.skin);
    skull.scale.set(1, 1.05, 0.98);
    this.head.add(skull);
    // hair cap + fringe
    const hair = part(new THREE.IcosahedronGeometry(0.32, 1), o.hair, 0, 0.07, -0.04);
    hair.scale.set(1.02, 0.85, 1.02);
    this.head.add(hair);
    this.head.add(part(new THREE.BoxGeometry(0.46, 0.1, 0.12), o.hair, 0, 0.2, 0.22));
    // eyes, nose, ears
    for (const s of [-1, 1]) {
      this.head.add(part(new THREE.BoxGeometry(0.07, 0.1, 0.04), 0x2a1f1a, s * 0.11, 0.02, 0.28));
      this.head.add(part(new THREE.BoxGeometry(0.06, 0.12, 0.08), o.skin, s * 0.3, 0, 0));
    }
    this.head.add(part(new THREE.BoxGeometry(0.07, 0.08, 0.1), 0xe2a884, 0, -0.06, 0.3));
    // explorer hat
    this.hat = pivot(this.head, 0, 0.2, 0);
    this.hat.add(part(new THREE.CylinderGeometry(0.5, 0.52, 0.05, 9), 0x8a6a3a, 0, 0, 0));
    this.hat.add(part(new THREE.CylinderGeometry(0.27, 0.32, 0.26, 9), 0x8a6a3a, 0, 0.14, 0));
    this.hat.add(part(new THREE.CylinderGeometry(0.325, 0.325, 0.06, 9), 0x5a3a22, 0, 0.05, 0));
    this.hat.rotation.x = -0.08;

    // arms
    const arm = (side) => {
      const sh = pivot(this.torso, side * 0.42, 0.66, 0);
      sh.add(part(new THREE.IcosahedronGeometry(0.13, 0), o.tunic, 0, 0, 0));
      sh.add(part(new THREE.CylinderGeometry(0.1, 0.09, 0.36, 6), o.tunic, 0, -0.2, 0));
      const el = pivot(sh, 0, -0.38, 0);
      el.add(part(new THREE.CylinderGeometry(0.085, 0.075, 0.32, 6), o.skin, 0, -0.16, 0));
      const hand = pivot(el, 0, -0.36, 0);
      hand.add(part(new THREE.IcosahedronGeometry(0.09, 0), o.skin));
      sh.rotation.z = side * 0.08;
      return { sh, el, hand };
    };
    this.armL = arm(-1);
    this.armR = arm(1);

    // legs
    const leg = (side) => {
      const hip = pivot(this.hips, side * 0.16, 0, 0);
      hip.add(part(new THREE.CylinderGeometry(0.13, 0.11, 0.44, 6), o.pants, 0, -0.22, 0));
      const knee = pivot(hip, 0, -0.46, 0);
      knee.add(part(new THREE.CylinderGeometry(0.1, 0.09, 0.36, 6), o.pants, 0, -0.17, 0));
      knee.add(part(new THREE.CylinderGeometry(0.115, 0.11, 0.2, 6), o.boots, 0, -0.32, 0));
      const foot = part(new THREE.BoxGeometry(0.2, 0.12, 0.32), o.boots, 0, -0.44, 0.06);
      knee.add(foot);
      return { hip, knee };
    };
    this.legL = leg(-1);
    this.legR = leg(1);

    // tools (shown while gathering)
    this.tools = {};
    const axe = new THREE.Group();
    axe.add(part(new THREE.CylinderGeometry(0.035, 0.04, 0.95, 5), 0x8a5a32, 0, 0.3, 0));
    axe.add(part(new THREE.BoxGeometry(0.05, 0.26, 0.3), o.metal, 0, 0.68, 0.13));
    this.tools.axe = axe;
    const pick = new THREE.Group();
    pick.add(part(new THREE.CylinderGeometry(0.035, 0.04, 0.95, 5), 0x8a5a32, 0, 0.3, 0));
    const head = part(new THREE.ConeGeometry(0.06, 0.75, 5), o.metal, 0, 0.72, 0);
    head.rotation.x = Math.PI / 2;
    pick.add(head);
    this.tools.pick = pick;
    const basket = new THREE.Group();
    basket.add(part(new THREE.CylinderGeometry(0.16, 0.12, 0.18, 7), 0xb08a4a, 0, 0, 0.1));
    this.tools.basket = basket;
    for (const t of Object.values(this.tools)) {
      t.rotation.x = Math.PI / 2;
      t.visible = false;
      this.armR.hand.add(t);
    }

    // blob shadow keeps the character grounded even when the sun is low
    const blob = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false })
    );
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.04;
    this.blob = blob;
    this.root.add(blob);

    this.phase = 0;
    this.t = 0;
    this.action = null; // 'chop' | 'mine' | 'forage'
  }

  setTool(name) {
    for (const [k, t] of Object.entries(this.tools)) t.visible = k === name;
  }

  // state: { speed (horizontal u/s), grounded, swimming, vy, sprint }
  update(dt, s) {
    this.t += dt;
    const L = this.legL, R = this.legR, AL = this.armL, AR = this.armR;
    const k = 1 - Math.exp(-dt * 14); // smoothing factor
    const set = (obj, prop, v) => { obj.rotation[prop] += (v - obj.rotation[prop]) * k; };
    let lean = 0, bodyY = 0, tilt = 0;

    const tgt = {
      lh: 0, rh: 0, lk: 0, rk: 0, la: 0, ra: 0, le: -0.15, re: -0.15, laz: -0.08, raz: 0.08,
      torsoY: 0, torsoX: 0, headX: 0, hipsY: 0,
    };

    if (this.action) {
      // gathering swing
      const sw = (this.t * (this.action === 'forage' ? 5 : 3.2)) % (Math.PI * 2);
      const swing = Math.sin(sw);
      if (this.action === 'forage') {
        tgt.ra = 1.1 + swing * 0.3; tgt.re = -0.6; tgt.la = 0.9 - swing * 0.3; tgt.le = -0.6;
        tgt.torsoX = 0.35; tgt.lk = 0.5; tgt.rk = 0.5; tgt.lh = -0.3; tgt.rh = -0.3; bodyY = -0.12;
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
      const stride = s.sprint ? 1.0 : 0.8;
      this.phase += dt * (s.speed * (s.sprint ? 0.95 : 1.15) + 2);
      const p = this.phase;
      tgt.lh = Math.sin(p) * stride; tgt.rh = Math.sin(p + Math.PI) * stride;
      tgt.lk = Math.max(0, -Math.cos(p)) * 1.3 + 0.15; tgt.rk = Math.max(0, Math.cos(p)) * 1.3 + 0.15;
      tgt.la = Math.sin(p + Math.PI) * stride * 0.9; tgt.ra = Math.sin(p) * stride * 0.9;
      tgt.le = -0.6 - (s.sprint ? 0.5 : 0.2); tgt.re = tgt.le;
      tgt.torsoY = Math.sin(p) * 0.15;
      bodyY = Math.abs(Math.sin(p)) * 0.12 - 0.03;
      lean = s.sprint ? 0.28 : 0.12;
      tgt.headX = -lean * 0.6;
    } else {
      // idle breathing
      const b = Math.sin(this.t * 1.8);
      tgt.torsoX = b * 0.02; tgt.la = b * 0.03; tgt.ra = -b * 0.03;
      tgt.headX = Math.sin(this.t * 0.5) * 0.05;
      tgt.torsoY = Math.sin(this.t * 0.37) * 0.08;
      bodyY = b * 0.01;
    }
    set(L.hip, 'x', -tgt.lh); set(R.hip, 'x', -tgt.rh);
    set(L.knee, 'x', tgt.lk); set(R.knee, 'x', tgt.rk);
    set(AL.sh, 'x', -tgt.la); set(AR.sh, 'x', -tgt.ra);
    set(AL.sh, 'z', tgt.laz); set(AR.sh, 'z', tgt.raz);
    set(AL.el, 'x', tgt.le); set(AR.el, 'x', tgt.re);
    set(this.torso, 'y', tgt.torsoY); set(this.torso, 'x', tgt.torsoX);
    set(this.head, 'x', tgt.headX);
    set(this.body, 'x', lean + tilt);
    this.body.position.y += (bodyY - this.body.position.y) * k;
    // cape flutters with speed
    const flap = Math.min(s.speed / 12, 1);
    set(this.capePivot, 'x', -0.1 - flap * 0.9 - Math.sin(this.t * 9) * 0.06 * flap);
    this.blob.visible = s.grounded && !s.swimming;
  }
}
