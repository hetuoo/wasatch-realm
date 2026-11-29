import * as THREE from 'three';
import { GeoBuilder, mat } from '../util/geo.js';

// Boss fights with real mechanics. Bigfoot, the Giant of the Uintas, is the first boss built on this.
//
// Every attack is TELEGRAPHED: a red shape on the ground shows where it will land and gets brighter just before
// it does, so the fight is about reading him and moving, not just trading hits.
//   swipe      cone in front of him                          -> step or dodge out of the cone
//   pound      he leaps and slams: a circle where he lands, then shockwave rings roll outward -> JUMP over the ring
//   boulders   circles where his boulders will land           -> dodge out; the boulders stay on the ground a while
//   charge     a lane toward you, then he barrels down it     -> get a tree or a boulder between you: if he hits
//              it he's DAZED for a few seconds and takes double damage (the big moment of the fight)
// Three phases (he roars at 2/3 and 1/3 health): faster windups, more boulders, double rings, double swipes, and
// his eyes glow red at the end. The player's dodge roll (X / right mouse / B on a controller) makes them untouchable
// for a moment. The fight scales to the player: his health from their damage, his hits from their max health, so a
// young player with a bronze sword and a grown-up with steel both get a fight that's won by playing well.
// He never dies: at zero health he sits down, bows his head, and walks off into the trees.
// Added 2026-11-29 (with game/bigfoot-country.js for the hunt, the entrance and the drums):
//   golden boulder  from phase 2, the boulder thrown straight at you glows gold: hit it (F) just before it lands and
//                   it flies back at him: he's dazed (the second way to daze him, besides charging into a tree)
//   the vanish      when he turns furious (phase 3) he melts into the fog; you hear him circling and see the bushes
//                   shake... then a red circle appears under you and he drops out of the sky. Move!
//   the photo       when he sits down at the end, press P (or the button) for a photo with him. It's kept.

export const BIGFOOT = {
  name: 'Bigfoot', lvl: 24, hp: 400, speed: 3.2, run: 7.5, behavior: 'boss', ai: 'bigfoot', aggro: 26, radius: 1.3, dmg: [0, 0], boss: true,
  model: { kind: 'bigfoot' }, drops: [['coins', 250, 250, 1]],
  spawnLine: 'The trees creak. Something very big is watching you…',
};

const FUR = 0x8a6040, FUR_D = 0x664630, FUR_L = 0xa8805a, FACE = 0xc8a282, PAD = 0x5e4432;

function part(fn, material) {
  const b = new GeoBuilder(); fn(b);
  const m = new THREE.Mesh(b.build(), material);
  m.castShadow = true;
  return m;
}

// a big, hunched, shaggy low-poly Bigfoot, about twice the player's height
export function buildBigfoot(material) {
  const root = new THREE.Group();
  const hips = new THREE.Group(); hips.position.y = 2.1; root.add(hips);
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(s * 0.6, 0, 0); hips.add(leg);
    leg.add(part((b) => {
      b.add(new THREE.BoxGeometry(0.78, 1.25, 0.82), mat(0, -0.55, 0), new THREE.Color(FUR), 0.06);
      b.add(new THREE.BoxGeometry(0.66, 1.0, 0.7), mat(0, -1.55, 0.04), new THREE.Color(FUR_D), 0.06);
      b.add(new THREE.BoxGeometry(0.75, 0.3, 1.35), mat(0, -2.0, 0.3), new THREE.Color(PAD), 0.04);   // the famous feet
      for (let i = 0; i < 4; i++) b.add(new THREE.BoxGeometry(0.2, 0.25, 0.24), mat(-0.26 + i * 0.17, -1.98, 0.98), new THREE.Color(PAD));
    }, material));
    legs.push(leg);
  }
  const torso = new THREE.Group(); torso.position.y = 2.0; torso.rotation.x = 0.22; root.add(torso);
  torso.add(part((b) => {
    b.add(new THREE.BoxGeometry(2.1, 2.3, 1.4), mat(0, 1.1, 0), new THREE.Color(FUR), 0.07);
    b.add(new THREE.BoxGeometry(1.5, 1.4, 0.3), mat(0, 1.15, 0.62), new THREE.Color(FUR_L), 0.05);         // chest
    b.add(new THREE.BoxGeometry(2.5, 0.8, 1.55), mat(0, 2.05, -0.05), new THREE.Color(FUR_D), 0.08);         // big shoulders
    // shaggy tufts down the back and sides
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      b.add(new THREE.ConeGeometry(0.28, 0.7, 4), mat(Math.cos(a) * 1.0, 0.25 + (i % 3) * 0.5, Math.sin(a) * 0.7 - 0.1, 0, 1, 1, 1, Math.PI), new THREE.Color(i % 2 ? FUR_D : FUR), 0.1);
    }
    b.add(new THREE.ConeGeometry(0.5, 1.0, 5), mat(0, 2.55, -0.55, 0, 1, 1, 1, -0.9), new THREE.Color(FUR_D), 0.1);   // hump of fur behind the head
  }, material));
  const head = new THREE.Group(); head.position.set(0, 2.45, 0.45); torso.add(head);
  head.add(part((b) => {
    b.add(new THREE.BoxGeometry(1.05, 1.15, 1.0), mat(0, 0.45, 0), new THREE.Color(FUR), 0.06);
    b.add(new THREE.ConeGeometry(0.55, 0.7, 4), mat(0, 1.15, -0.1, Math.PI / 4), new THREE.Color(FUR_D), 0.08);   // pointed crown
    b.add(new THREE.BoxGeometry(0.82, 0.8, 0.2), mat(0, 0.35, 0.47), new THREE.Color(FACE), 0.04);        // face
    b.add(new THREE.BoxGeometry(0.95, 0.2, 0.3), mat(0, 0.72, 0.5), new THREE.Color(FUR_D));               // heavy brow
    b.add(new THREE.BoxGeometry(0.32, 0.22, 0.24), mat(0, 0.36, 0.6), new THREE.Color(0x8a6a52));         // nose
    b.add(new THREE.BoxGeometry(0.5, 0.1, 0.08), mat(0, 0.08, 0.58), new THREE.Color(0x3a2418));          // mouth
    for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.2, 0.42, 0.3), mat(s * 0.58, 0.4, 0.05), new THREE.Color(FUR_D), 0.05);   // ears / side fur
  }, material));
  // eyes have their own material so they can glow when he's angry
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a1008 });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), eyeMat); e.position.set(s * 0.2, 0.55, 0.58); head.add(e); }
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * 1.3, 2.0, 0.05); torso.add(arm);
    arm.add(part((b) => {
      b.add(new THREE.BoxGeometry(0.62, 1.5, 0.66), mat(0, -0.65, 0), new THREE.Color(FUR), 0.07);
      b.add(new THREE.BoxGeometry(0.55, 1.45, 0.6), mat(0, -2.05, 0.08), new THREE.Color(FUR_D), 0.07);
      b.add(new THREE.BoxGeometry(0.6, 0.5, 0.55), mat(0, -2.95, 0.12), new THREE.Color(PAD), 0.05);       // hands
      b.add(new THREE.ConeGeometry(0.25, 0.6, 4), mat(s * 0.3, -0.9, -0.1, 0, 1, 1, 1, s * 1.9), new THREE.Color(FUR_D), 0.1);
    }, material));
    arms.push(arm);
  }
  // the boulder he holds over his head before throwing (hidden until then)
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), new THREE.MeshLambertMaterial({ color: 0x8a8580, flatShading: true }));
  rock.position.set(0, 3.9, 0.3); rock.visible = false; rock.castShadow = true; torso.add(rock);
  // dizzy stars when he's dazed
  const stars = new THREE.Group(); stars.position.set(0, 1.6, 0); stars.visible = false; head.add(stars);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffe36b });
  for (let i = 0; i < 4; i++) { const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), starMat); const a = (i / 4) * Math.PI * 2; st.position.set(Math.cos(a) * 0.75, 0, Math.sin(a) * 0.75); stars.add(st); }
  return { root, hips, torso, head, legs, arms, rock, stars, eyeMat, body: torso, height: 5.6 };
}

// ------------------------------------------------------------------------------------------------- ground telegraphs
// raised a little so it shows through the grass, but people still stand in front of it
const TEL = new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 });
function decal(scene) {
  const g = new THREE.BufferGeometry();
  const m = new THREE.Mesh(g, TEL.clone());
  m.frustumCulled = false; m.renderOrder = 5;
  scene.add(m);
  return m;
}
// shapes are built in world space and hug the terrain
function setFan(m, T, cx, cz, r0, r1, a0, a1, segs = 28) {
  const pos = [];
  const P = (r, a) => { const x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r; return [x, T.heightAt(x, z) + 0.32, z]; };
  const rings = r0 > 0 ? 1 : 3;
  for (let k = 0; k < rings; k++) {
    const ra = r0 > 0 ? r0 : (r1 * k) / rings, rb = r0 > 0 ? r1 : (r1 * (k + 1)) / rings;
    for (let i = 0; i < segs; i++) {
      const aa = a0 + ((a1 - a0) * i) / segs, ab = a0 + ((a1 - a0) * (i + 1)) / segs;
      const p1 = P(ra, aa), p2 = P(rb, aa), p3 = P(rb, ab), p4 = P(ra, ab);
      pos.push(...p1, ...p2, ...p3, ...p1, ...p3, ...p4);
    }
  }
  m.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  m.geometry.computeBoundingSphere();
}
function setLane(m, T, x, z, yaw, len, w) {
  const pos = [], fx = Math.sin(yaw), fz = Math.cos(yaw), rx = fz, rz = -fx, n = 12;
  const P = (t, s) => { const px = x + fx * t + rx * s, pz = z + fz * t + rz * s; return [px, T.heightAt(px, pz) + 0.32, pz]; };
  for (let i = 0; i < n; i++) {
    const a = (len * i) / n, b = (len * (i + 1)) / n;
    const p1 = P(a, -w / 2), p2 = P(b, -w / 2), p3 = P(b, w / 2), p4 = P(a, w / 2);
    pos.push(...p1, ...p2, ...p3, ...p1, ...p3, ...p4);
  }
  m.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  m.geometry.computeBoundingSphere();
}

const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const TIPS = {
  swipe: 'He’s winding up a swipe! Get out of the red!',
  pound: 'He’s going to POUND the ground! Jump over the shockwave!',
  boulder: 'Boulders! Move out of the red circles!',
  charge: 'He’s going to CHARGE! Get behind a tree or a boulder!',
  stun: 'He’s dazed! Hit him now!',
};

export class Bosses {
  constructor(g) {
    this.g = g;
    this.fx = [];          // telegraphs, shockwaves, boulders in flight / on the ground
    this.rocks = [];       // boulders lying on the ground (charge obstacles)
    this.bar = document.createElement('div');
    this.bar.id = 'bossbar';
    this.bar.innerHTML = '<div class="bb-name"></div><div class="bb-track"><i class="bb-fill"></i><i class="bb-lag"></i><b class="bb-n1"></b><b class="bb-n2"></b></div><div class="bb-sub"></div>';
    document.getElementById('hud').appendChild(this.bar);
    this.fighting = null;
    this.tipped = new Set();
    this.wins = 0;
  }
  get T() { return this.g.terrain; }

  // ------------------------------------------------------------------ setup when a boss creature appears / engages
  scale(c) {
    this.wins = this.g.player.flags.bigfootWins || 0;
    // health from the player's damage: about 34 ordinary hits (or 17 while he's dazed)
    const g = this.g, P = g.player, lvl = P.skills.combatLevel;
    const hitChance = Math.min(0.95, Math.max(0.25, 0.72 + (lvl - c.def.lvl) * 0.02 + P.attack * 0.005));
    const maxHit = Math.floor(2 + P.attack * 0.6 + P.skills.level('combat') * 0.35);
    const expected = hitChance * (1 + maxHit) / 2;
    const rematch = 1 + Math.min(this.wins, 6) * 0.15;
    c.hpMax = Math.round(Math.max(120, Math.min(1400, expected * 34 * rematch)));
    c.hp = c.hpMax;
    c.rage = 1 + Math.min(this.wins, 6) * 0.06;     // rematches are a little faster too
  }
  ai(c) {
    return (c.bf ||= { st: 'idle', t: 0, cool: 1.2, phase: 1, last: null, combo: 0, engaged: false, lag: 1 });
  }

  // ------------------------------------------------------------------ per frame, for each boss creature
  update(c, dt, dist) {
    const g = this.g, A = this.ai(c), p = g.controller.pos, T = this.T;
    if (!c.hpMax) this.scale(c);
    const d = c.def, playerAlive = !g.dead && !g.room;
    const homeD = Math.hypot(c.pos.x - c.home.x, c.pos.z - c.home.z);
    // leash: walk away (or get knocked out) and he goes home and rests
    if (A.engaged && (!playerAlive || dist > 70 || homeD > 55)) {
      A.engaged = false; A.st = 'home'; this.clearFx(); this.hideBar();
      c.material.opacity = 1; c.material.transparent = false; c.root.visible = true; c.air = 0; A.land = null; A.vanished = false;   // never left invisible in the fog
      g.bigfootCountry?.endCine();
    }
    if (!A.engaged && A.st !== 'home' && playerAlive && dist < d.aggro) this.engage(c);
    const P = (A.phase === 3 ? 0.68 : A.phase === 2 ? 0.84 : 1) / c.rage;   // windup multiplier
    A.t += dt;
    c.speedNow = 0;
    if (['swipe', 'pound', 'charge'].includes(A.st) && !A.tel && !(A.st === 'charge' && A.t >= 1.15 * P) && !(A.st === 'pound' && A.t >= 1.0 * P)) A.tel = decal(g.scene);
    const face = (tx, tz, k = 6) => { const w = Math.atan2(tx - c.pos.x, tz - c.pos.z); c.facing += angDiff(w, c.facing) * (1 - Math.exp(-dt * k)); };
    const move = (tx, tz, spd) => {
      const dx = tx - c.pos.x, dz = tz - c.pos.z, l = Math.hypot(dx, dz) || 1;
      c.pos.x += (dx / l) * spd * dt; c.pos.z += (dz / l) * spd * dt;
      g.colliders.resolve(c.pos, d.radius * 0.8);
      face(tx, tz); c.speedNow = spd;
    };
    switch (A.st) {
      case 'home': {
        if (homeD > 2) move(c.home.x, c.home.z, d.run);
        else { A.st = 'idle'; c.hp = c.hpMax; A.phase = 1; }
        break;
      }
      case 'idle': {   // pacing his clearing
        if (A.t > 3) { A.t = 0; A.wander = { x: c.home.x + (Math.random() - 0.5) * 16, z: c.home.z + (Math.random() - 0.5) * 16 }; }
        if (A.wander && Math.hypot(A.wander.x - c.pos.x, A.wander.z - c.pos.z) > 1.5) move(A.wander.x, A.wander.z, d.speed);
        break;
      }
      case 'intro': {  // the big entrance roar (the camera work is in bigfoot-country.js)
        face(p.x, p.z, 4);
        if (A.t > (A.introDur || 2.2)) { A.st = 'chase'; A.t = 0; }
        break;
      }
      case 'vanish': {   // phase 3: gone into the fog... circling... then he drops on you
        c.material.transparent = true;
        c.material.opacity = Math.max(0, 1 - A.t * 1.6);
        c.root.visible = c.material.opacity > 0.02;
        // he circles you out there: footfalls and shaking brush, never in the same place twice
        A.step = (A.step || 0) - dt;
        if (A.step <= 0 && A.t > 0.8 && A.t < 3.6) {
          A.step = 0.55;
          const a = Math.random() * Math.PI * 2, r = 11 + Math.random() * 4, sx = p.x + Math.sin(a) * r, sz = p.z + Math.cos(a) * r;
          g.particles.burst(new THREE.Vector3(sx, T.heightAt(sx, sz) + 1.2, sz), 0x4e7a3a, 8, 1.2, 0.7);
          const BC = g.bigfootCountry, dest = BC?.out(sx, sz, r);
          if (dest) BC.knock(dest, 0, 0.35);
        }
        if (A.t > 3.0 && !A.land) { A.land = { x: p.x + g.controller.vel.x * 0.3, z: p.z + g.controller.vel.z * 0.3 }; A.tel = decal(g.scene); }
        if (A.land) { setFan(A.tel, T, A.land.x, A.land.z, 0, 3.8, 0, Math.PI * 2, 24); this.glow(A.tel, (A.t - 3.0) / 1.3); }
        if (A.t > 4.3) {
          c.pos.x = A.land.x; c.pos.z = A.land.z; c.air = 10;
          c.material.opacity = 1; c.root.visible = true;
          A.st = 'drop'; A.t = 0;
        }
        break;
      }
      case 'drop': {   // falling out of the fog onto the red circle
        c.air = Math.max(0, 10 - A.t * A.t * 70);
        if (c.air <= 0) {
          c.material.transparent = false;
          this.drop(A.tel); A.tel = null;
          this.boom(c, 'stomp', 1.2);
          g.particles.burst(new THREE.Vector3(c.pos.x, c.pos.y + 0.3, c.pos.z), 0x9a8060, 30, 2.6, 0.9);
          const dd = Math.hypot(p.x - c.pos.x, p.z - c.pos.z);
          if (dd < 4.0) this.hurt(0.26, c, (p.x - c.pos.x) / (dd || 1), (p.z - c.pos.z) / (dd || 1), 13);
          this.wave(c, 0); this.wave(c, 0.65);
          A.land = null; A.vanished = true;
          this.recover(c, 1.8);   // a big opening: he's off balance after the drop
        }
        break;
      }
      case 'chase': {
        A.cool -= dt;
        face(p.x, p.z);
        if (dist > 3.6) move(p.x, p.z, d.run * c.rage * (A.phase === 3 ? 1.15 : 1));
        if (A.cool <= 0) this.choose(c, dist);
        break;
      }
      case 'swipe': {
        if (A.t < 0.35 * P) face(p.x, p.z, 5);                     // he tracks you a little early in the windup
        A.yaw = c.facing;
        setFan(A.tel, T, c.pos.x, c.pos.z, 0, 5.4, c.facing - 0.95, c.facing + 0.95, 16);
        this.glow(A.tel, A.t / (0.75 * P));
        if (A.t >= 0.75 * P) {
          this.boom(c, 'hit');
          const dx = p.x - c.pos.x, dz = p.z - c.pos.z, dd = Math.hypot(dx, dz);
          if (dd < 5.6 && Math.abs(angDiff(Math.atan2(dx, dz), c.facing)) < 1.0) this.hurt(0.16, c, dx / (dd || 1), dz / (dd || 1), 9);
          c.lunge = 1;
          if (A.phase === 3 && !A.combo) { A.combo = 1; A.t = 0.3 * P; break; }   // and again
          A.combo = 0; this.drop(A.tel); A.tel = null; this.recover(c, 0.6);
        }
        break;
      }
      case 'pound': {
        // crouch, leap toward you, slam
        const W = 1.0 * P;
        if (A.t < W * 0.55) { face(p.x, p.z, 5); A.land = { x: c.pos.x + Math.sin(c.facing) * Math.min(6, Math.max(0, dist - 2)), z: c.pos.z + Math.cos(c.facing) * Math.min(6, Math.max(0, dist - 2)) }; }
        setFan(A.tel, T, A.land.x, A.land.z, 0, 3.6, 0, Math.PI * 2, 24);
        this.glow(A.tel, A.t / W);
        if (A.t >= W * 0.55 && A.t < W) {   // in the air
          const k = (A.t - W * 0.55) / (W * 0.45);
          c.pos.x += (A.land.x - c.pos.x) * Math.min(1, dt * 6); c.pos.z += (A.land.z - c.pos.z) * Math.min(1, dt * 6);
          c.air = Math.sin(k * Math.PI) * 3.5;
        }
        if (A.t >= W) {
          c.air = 0; this.drop(A.tel); A.tel = null;
          this.boom(c, 'stomp', 0.9);
          g.particles.burst(new THREE.Vector3(c.pos.x, c.pos.y + 0.3, c.pos.z), 0x9a8060, 24, 2.2, 0.8);
          const dd = Math.hypot(p.x - c.pos.x, p.z - c.pos.z);
          if (dd < 3.8) this.hurt(0.24, c, (p.x - c.pos.x) / (dd || 1), (p.z - c.pos.z) / (dd || 1), 12);
          this.wave(c, 0);
          if (A.phase >= 2) this.wave(c, 0.65);
          this.recover(c, 1.4);   // a big opening after a slam
        }
        break;
      }
      case 'boulder': {
        const W = 0.95 * P;
        face(p.x, p.z, 5);
        c.parts.rock.visible = A.t < W;
        if (A.t >= W) {
          c.parts.rock.visible = false;
          const n = A.phase === 3 ? 3 : A.phase === 2 ? 2 : 1;
          const v = g.controller.vel;
          for (let i = 0; i < n; i++) {
            // the first aims where you're heading; the others land around you so there's somewhere to go
            const a = Math.random() * Math.PI * 2, off = i === 0 ? 0 : 3.8 + Math.random() * 2;
            const tx = p.x + v.x * 0.45 + Math.cos(a) * off, tz = p.z + v.z * 0.45 + Math.sin(a) * off;
            const gold = i === 0 && A.phase >= 2 && Math.random() < 0.6;
            this.throwRock(c, tx, tz, gold ? 1.7 : 1.15 + i * 0.28, gold);
            if (gold) this.tip('gold', g.guideTalk?.T?.bfGolden || 'A golden boulder! Hit it with F just before it lands to knock it back at him!');
          }
          this.boom(c, 'swing');
          this.recover(c, 0.7);
        }
        break;
      }
      case 'charge': {
        const W = 1.15 * P;
        if (A.t < W) {
          if (A.t < W * 0.6) { face(p.x, p.z, 7); A.yaw = c.facing; }
          A.len = Math.min(30, Math.max(14, dist + 8));
          setLane(A.tel, T, c.pos.x, c.pos.z, A.yaw, A.len, 3.2);
          this.glow(A.tel, A.t / W);
          A.ran = 0; A.hitP = false;
          break;
        }
        this.drop(A.tel); A.tel = null;
        const spd = 22 * c.rage, fx = Math.sin(A.yaw), fz = Math.cos(A.yaw);
        const step = spd * dt;
        c.facing = A.yaw; c.speedNow = spd;
        // what's in front of him? a tree, a building, one of his boulders, or a wall of rock
        const ax = c.pos.x + fx * (d.radius + 0.6 + step), az = c.pos.z + fz * (d.radius + 0.6 + step);
        const gy = T.heightAt(ax, az);
        const rock = this.rocks.find((r) => Math.hypot(r.x - ax, r.z - az) < r.r + 0.6);
        const wall = g.colliders.blocks(ax, gy + 1.5, az, gy) || gy - c.pos.y > 1.6;
        if (rock || wall) {
          if (rock) { this.shatter(rock); }
          this.stun(c);
          break;
        }
        c.pos.x += fx * step; c.pos.z += fz * step; A.ran += step;
        if (Math.random() < 0.4) g.particles.burst(new THREE.Vector3(c.pos.x, c.pos.y + 0.2, c.pos.z), 0x9a8060, 2, 0.6, 0.3);
        const dd = Math.hypot(p.x - c.pos.x, p.z - c.pos.z);
        if (!A.hitP && dd < d.radius + 1.1) { A.hitP = true; this.hurt(0.26, c, fx, fz, 16); }
        if (A.ran >= A.len) this.recover(c, 1.1);
        break;
      }
      case 'stunned': {
        c.parts.stars.visible = true;
        c.parts.stars.rotation.y += dt * 4;
        if (A.t > 3.6) { c.parts.stars.visible = false; A.st = 'chase'; A.t = 0; A.cool = 0.4; this.sub(); }
        break;
      }
      case 'roar': {   // a phase change: untouchable for a moment, shoves you back
        face(p.x, p.z, 4);
        if (A.t > 0.4 && !A.shoved) {
          A.shoved = true; this.boom(c, 'boss', 0.7);
          const dd = Math.hypot(p.x - c.pos.x, p.z - c.pos.z);
          if (dd < 9) { const v = g.controller.vel; v.x += ((p.x - c.pos.x) / (dd || 1)) * 14; v.z += ((p.z - c.pos.z) / (dd || 1)) * 14; v.y = 5; g.controller.grounded = false; }
        }
        if (A.t > 2) {
          if (A.phase === 3 && !A.vanished) {
            A.st = 'vanish'; A.t = 0; A.land = null;
            g.hud.showBanner('He’s gone into the fog…', 'Listen. Watch the bushes. Then MOVE!');
            this.tipNow(g.guideTalk?.T?.bfVanish || 'Where did he go?! Listen... watch for the red circle!');
          } else { A.st = 'chase'; A.t = 0; A.cool = 0.5; }
        }
        break;
      }
      case 'recover': {
        if (A.t > A.rec) { A.st = 'chase'; A.t = 0; A.cool = (A.phase === 3 ? 0.35 : A.phase === 2 ? 0.6 : 0.9) / c.rage; }
        break;
      }
    }
    c.pos.y = T.heightAt(c.pos.x, c.pos.z) + (c.air || 0);
    this.animate(c, dt);
    if (A.engaged) this.drawBar(c, dt);
  }

  engage(c) {
    const A = this.ai(c), g = this.g;
    if (this.camWas == null) { this.camWas = g.controller.distTarget; g.controller.distTarget = Math.max(g.controller.distTarget, 14); }   // see him and the ground around you
    A.engaged = true; A.st = 'intro'; A.t = 0; A.cool = 1;
    this.fighting = c; this.tipped.clear();
    // the movie entrance (black bars, low camera, the roar, the title); shorter on a rematch
    const BC = g.bigfootCountry;
    if (BC) A.introDur = BC.entrance(c, this.wins);
    else { g.hud.showBanner('Bigfoot', this.wins ? `Rematch ${this.wins + 1}: the Giant of the Uintas` : 'The Giant of the Uintas'); this.boom(c, 'boss', 0.6); }
    this.bar.classList.add('on');
    setTimeout(() => { if (A.engaged && !this.wins) this.tip('dodge', 'Press X (or right-click) to dodge roll. You can’t be hurt mid-roll!'); }, 2500);
  }

  // pick the next attack from where you are and what he did last (never the same thing three times running)
  choose(c, dist) {
    const A = this.ai(c);
    const opts = dist < 4.8 ? [['swipe', 5], ['pound', 3], ['charge', 0.5]]
      : dist < 13 ? [['pound', 3], ['boulder', 3], ['charge', 3], ['swipe', 0]]
      : [['boulder', 4], ['charge', 4], ['pound', 1]];
    const pool = opts.filter(([k, w]) => w > 0 && !(k === A.last && A.last2 === k));
    let r = Math.random() * pool.reduce((s, o) => s + o[1], 0), pick = pool[0][0];
    for (const [k, w] of pool) { r -= w; if (r <= 0) { pick = k; break; } }
    if (pick === 'swipe' && dist > 6) return;   // keep walking in
    A.last2 = A.last; A.last = pick; A.st = pick; A.t = 0; A.combo = 0;
    if (pick !== 'boulder') A.tel = decal(this.g.scene);
    if (pick === 'pound') A.land = { x: c.pos.x, z: c.pos.z };
    this.tip(pick, TIPS[pick]);
    if (pick === 'charge') this.boom(c, 'boss', 0.25);
  }
  recover(c, s) { const A = this.ai(c); A.st = 'recover'; A.t = 0; A.rec = s; }
  stun(c) {
    const A = this.ai(c), g = this.g;
    A.st = 'stunned'; A.t = 0; c.speedNow = 0;
    this.boom(c, 'hit', 1.0);
    g.particles.burst(new THREE.Vector3(c.pos.x, c.pos.y + 4, c.pos.z), 0xffe36b, 14, 1.2, 1);
    g.hud.showBanner('Bigfoot is dazed!', 'Hit him now: double damage');
    this.tip('stun', TIPS.stun);
    this.sub('💫 DAZED: double damage!');
  }

  // ------------------------------------------------------------------ hits on the player, scaled to their health
  hurt(frac, c, nx, nz, push) {
    const g = this.g, ctl = g.controller;
    if (ctl.dodgeT > 0) { g.overlay.hitsplat(ctl.pos.x, ctl.pos.y + 2.4, ctl.pos.z, 0, 'player'); g.hud.chat('Dodged!', 'good'); return; }
    let dmg = Math.max(2, Math.round(g.player.maxHp * frac * (c.rage || 1)));
    if (g.profile?.settings?.gentle) dmg = Math.max(1, Math.round(dmg * 0.6));
    g.combat.damagePlayer(dmg, c);
    ctl.vel.x += nx * push; ctl.vel.z += nz * push; ctl.vel.y = Math.max(ctl.vel.y, 4.5); ctl.grounded = false;
    ctl.shake = Math.max(ctl.shake || 0, 0.5);
  }
  // damage the player does to him (called from creatures.resolvePlayerHit)
  adjust(c, dmg) {
    const A = this.ai(c);
    if (!A.engaged) this.engage(c);
    if (A.st === 'roar' || A.st === 'intro' || A.st === 'vanish' || (A.st === 'drop' && c.air > 1)) return 0;
    return A.st === 'stunned' ? dmg * 2 : dmg;
  }
  // after a hit lands: phase changes
  afterHit(c) {
    const A = this.ai(c), f = c.hp / c.hpMax;
    const ph = f > 0.66 ? 1 : f > 0.33 ? 2 : 3;
    if (ph > A.phase && c.hp > 0) {
      A.phase = ph; this.clearFx(); A.tel = null; c.parts.rock.visible = false; c.parts.stars.visible = false; c.air = 0; this.sub();
      A.st = 'roar'; A.t = 0; A.shoved = false;
      this.g.hud.showBanner(ph === 2 ? 'Bigfoot is getting angry!' : 'Bigfoot is FURIOUS!', ph === 2 ? 'Two shockwaves now. Keep jumping!' : 'Faster. More boulders. Hang in there!');
      if (ph === 3) c.parts.eyeMat.color.set(0xff3020);
    }
  }

  // ------------------------------------------------------------------ shockwaves and boulders
  wave(c, delay) {
    const m = decal(this.g.scene);
    m.material.color.set(0xffb030); m.material.opacity = 0;
    this.fx.push({ kind: 'wave', m, x: c.pos.x, z: c.pos.z, r: 1, t: -delay, hit: false, max: 17, c });
  }
  throwRock(c, tx, tz, flight, gold = false) {
    const g = this.g;
    const tel = decal(g.scene);
    setFan(tel, this.T, tx, tz, 0, 2.6, 0, Math.PI * 2, 20);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(gold ? 1.05 : 0.9, 0), new THREE.MeshLambertMaterial({ color: gold ? 0xe8b830 : 0x8a8580, emissive: gold ? 0x6a4a00 : 0x000000, flatShading: true }));
    rock.castShadow = true; g.scene.add(rock);
    const from = new THREE.Vector3(c.pos.x, c.pos.y + 5.5, c.pos.z);
    this.fx.push({ kind: 'rock', m: rock, tel, from, to: new THREE.Vector3(tx, this.T.heightAt(tx, tz) + 0.7, tz), t: 0, flight, c, gold });
  }
  // the player swings (game/creatures.js swing): a golden boulder about to land near them goes right back at him
  trySwat(pos) {
    // a forgiving window: any time in the last part of its fall, while it's within a few steps of you
    const f = this.fx.find((r) => r.kind === 'rock' && r.gold && !r.back && r.t / r.flight > 0.5 && Math.hypot(r.m.position.x - pos.x, r.m.position.z - pos.z) < 6 && r.m.position.y - pos.y < 12);
    if (!f) return false;
    const g = this.g, c = f.c;
    this.drop(f.tel); f.tel = null;
    f.back = true; f.t = 0; f.flight = 0.55;
    f.from = f.m.position.clone();
    f.to = new THREE.Vector3(c.pos.x, c.pos.y + 3.5, c.pos.z);
    g.hud.sfx('hit'); g.controller.shake = Math.max(g.controller.shake || 0, 0.4);
    g.particles.burst(f.from.clone(), 0xffd84a, 14, 1.4, 0.6);
    return true;
  }
  shatter(r) {
    const g = this.g;
    g.particles.burst(new THREE.Vector3(r.x, this.T.heightAt(r.x, r.z) + 0.8, r.z), 0x8a8580, 16, 1.6, 1);
    g.scene.remove(r.m); this.rocks = this.rocks.filter((x) => x !== r);
  }
  updateFx(dt) {
    const g = this.g, p = g.controller.pos, ctl = g.controller;
    for (const f of [...this.fx]) {
      f.t += dt;
      if (f.kind === 'wave') {
        if (f.t < 0) continue;
        f.r = 1 + f.t * 11;
        setFan(f.m, this.T, f.x, f.z, Math.max(0.2, f.r - 0.9), f.r + 0.9, 0, Math.PI * 2, 48);
        f.m.material.opacity = 0.65 * (1 - f.r / f.max);
        const dd = Math.hypot(p.x - f.x, p.z - f.z);
        const onGround = ctl.grounded || p.y - this.T.heightAt(p.x, p.z) < 0.45;
        if (!f.hit && Math.abs(dd - f.r) < 1.0 && onGround && !g.dead) { f.hit = true; this.hurt(0.13, f.c, (p.x - f.x) / (dd || 1), (p.z - f.z) / (dd || 1), 7); }
        if (f.r >= f.max) this.dropFx(f);
      } else if (f.kind === 'rock') {
        const k = Math.min(1, f.t / f.flight);
        f.m.position.lerpVectors(f.from, f.to, k); f.m.position.y += Math.sin(k * Math.PI) * 7;
        f.m.rotation.x += dt * 6; f.m.rotation.z += dt * 4;
        this.glow(f.tel, k);
        if (f.back) { if (f.c.alive) f.to.set(f.c.pos.x, f.c.pos.y + 3.5, f.c.pos.z); f.m.position.y -= Math.sin(k * Math.PI) * 4; }   // a flat, fast line straight back at him
        if (k >= 1 && f.back) {
          this.fx = this.fx.filter((x) => x !== f); g.scene.remove(f.m);
          const c = f.c;
          g.particles.burst(f.to.clone(), 0xffd84a, 26, 2.2, 1);
          if (c.alive && c.bf?.engaged) {
            c.hp = Math.max(1, c.hp - Math.round(c.hpMax * 0.07)); c.flash = 1;
            this.afterHit(c);
            if (c.bf.st !== 'roar' && c.bf.st !== 'vanish') { this.clearFx(); this.stun(c); }
            g.hud.showBanner('Right back at you!', 'Bigfoot is dazed: hit him now!');
          }
          continue;
        }
        if (k >= 1) {
          this.drop(f.tel); this.fx = this.fx.filter((x) => x !== f);
          g.particles.burst(f.to.clone(), 0x9a8060, 14, 1.6, 0.8);
          this.boom(f.c, 'stomp', 0.35);
          const dd = Math.hypot(p.x - f.to.x, p.z - f.to.z);
          if (dd < 2.7) this.hurt(0.2, f.c, (p.x - f.to.x) / (dd || 1), (p.z - f.to.z) / (dd || 1), 8);
          // it stays on the ground for a while: something to hide behind when he charges
          this.rocks.push({ m: f.m, x: f.to.x, z: f.to.z, r: 1.0, until: performance.now() / 1000 + 9 });
          if (this.rocks.length > 8) this.shatter(this.rocks[0]);
        }
      }
    }
    const now = performance.now() / 1000;
    for (const r of [...this.rocks]) {
      if (r.until < now) this.shatter(r);
      else if (!g.dead) {   // you can't walk through them either
        const dx = p.x - r.x, dz = p.z - r.z, dd = Math.hypot(dx, dz);
        if (dd < r.r + 0.42 && p.y < this.T.heightAt(r.x, r.z) + 1.6) { const k = (r.r + 0.42 - dd) / (dd || 1); p.x += dx * k; p.z += dz * k; }
      }
    }
  }
  glow(m, k) { if (!m?.material) return; k = Math.min(1, Math.max(0, k)); m.material.opacity = 0.22 + k * 0.42 + (k > 0.7 ? Math.sin(performance.now() / 40) * 0.1 : 0); m.material.color.setRGB(1, 0.18 - k * 0.12, 0.12 - k * 0.08); }
  drop(m) { if (m) { this.g.scene.remove(m); m.geometry.dispose(); } }
  dropFx(f) { this.drop(f.m); this.fx = this.fx.filter((x) => x !== f); }
  clearFx() {
    for (const f of this.fx) { this.drop(f.tel); f.kind === 'wave' ? this.drop(f.m) : this.g.scene.remove(f.m); }
    this.fx = [];
    const c = this.fighting; if (c?.bf?.tel) { this.drop(c.bf.tel); c.bf.tel = null; }
    if (c?.parts) { c.parts.rock.visible = false; c.parts.stars.visible = false; }
  }
  boom(c, sfx, shake = 0) {
    const g = this.g;
    g.hud.sfx(sfx);
    const d = Math.hypot(c.pos.x - g.controller.pos.x, c.pos.z - g.controller.pos.z);
    if (shake && d < 40) g.controller.shake = Math.max(g.controller.shake || 0, shake * (1 - d / 40));
  }
  tipNow(text) { this.g.guide?.say(text, { hold: 3800, now: true }); }
  tip(k, text) {
    if (this.tipped.has(k) || this.wins > 1) return;
    this.tipped.add(k);
    this.g.guide?.say(text, { hold: 3200, speak: false });
  }

  // ------------------------------------------------------------------ the boss bar
  drawBar(c, dt) {
    const A = this.ai(c), f = Math.max(0, c.hp / c.hpMax);
    A.lag += (f - A.lag) * Math.min(1, dt * (f < A.lag ? 2.5 : 10));
    const el = this.bar;
    el.querySelector('.bb-name').textContent = `Bigfoot${this.wins ? ` · Rematch ${this.wins + 1}` : ''}`;
    el.querySelector('.bb-fill').style.width = `${f * 100}%`;
    el.querySelector('.bb-lag').style.width = `${A.lag * 100}%`;
    el.classList.toggle('rage', A.phase === 3);
    el.classList.toggle('dazed', A.st === 'stunned');
    if (!this._sub) el.querySelector('.bb-sub').textContent = A.phase === 1 ? 'Giant of the Uintas' : A.phase === 2 ? 'Angry' : 'Furious';
  }
  sub(t) { this._sub = t || null; this.bar.querySelector('.bb-sub').textContent = t || ''; }
  hideBar() {
    this.bar.classList.remove('on'); this.fighting = null; this.sub();
    if (this.camWas != null) { this.g.controller.distTarget = this.camWas; this.camWas = null; }
  }

  // ------------------------------------------------------------------ he yields instead of dying
  defeated(c) {
    const g = this.g;
    this.clearFx(); this.hideBar();
    c.bf.st = 'yield'; c.yieldT = 0;
    this.wins++;
    g.player.flags.bigfootWins = this.wins;   // saved with the player
    g.hud.showBanner('You beat Bigfoot!', this.wins > 1 ? `Rematch ${this.wins} won` : 'The Giant of the Uintas bows his head');
    g.hud.sfx('fanfare');
    setTimeout(() => g.guide?.say(this.wins > 1 ? 'You did it again! He’ll be back, and tougher.' : 'You beat Bigfoot! Look, he’s not angry anymore. I think he respects you!', { hold: 6000 }), 1500);
    // while he sits there: a photo with him (P, or the button)
    setTimeout(() => g.photo?.offer(c), 2600);
  }
  updateDead(c, dt) {
    c.yieldT = (c.yieldT || 0) + dt;
    const t = c.yieldT, parts = c.parts;
    if (t < 6) {
      // sit back on the ground, then bow
      parts.hips.position.y += (1.0 - parts.hips.position.y) * Math.min(1, dt * 3);
      parts.torso.position.y += (0.9 - parts.torso.position.y) * Math.min(1, dt * 3);
      for (const l of parts.legs) l.rotation.x += (-1.4 - l.rotation.x) * Math.min(1, dt * 3);
      parts.head.rotation.x = t > 2 ? Math.min(0.6, (t - 2) * 0.5) : 0;
      parts.eyeMat.color.set(0x1a1008);
      if (t > 3 && !c.hearted) { c.hearted = true; this.g.particles.burst(new THREE.Vector3(c.pos.x, c.pos.y + 4.5, c.pos.z), 0xff6a8a, 10, 0.8, 1.2); }
    } else {
      // stand and lumber off into the trees, fading
      parts.hips.position.y += (2.1 - parts.hips.position.y) * Math.min(1, dt * 3);
      parts.torso.position.y += (2.0 - parts.torso.position.y) * Math.min(1, dt * 3);
      parts.head.rotation.x *= 0.9;
      c.facing = c.awayYaw ??= c.facing + Math.PI;
      c.pos.x += Math.sin(c.facing) * 3 * dt; c.pos.z += Math.cos(c.facing) * 3 * dt;
      c.pos.y = this.T.heightAt(c.pos.x, c.pos.z);
      c.phase += dt * 4;
      parts.legs.forEach((l, i) => (l.rotation.x = Math.sin(c.phase + i * Math.PI) * 0.5));
      if (t > 9) { c.material.transparent = true; c.material.opacity = Math.max(0, 1 - (t - 9) / 2); }
    }
    c.root.position.copy(c.pos); c.root.rotation.y = c.facing;
    return t > 11.5;   // remove
  }

  // ------------------------------------------------------------------ pose + animation
  animate(c, dt) {
    const A = this.ai(c), parts = c.parts;
    c.root.position.copy(c.pos); c.root.rotation.y = c.facing;
    c.material.emissive.setRGB(c.flash, c.flash * 0.2, c.flash * 0.2);
    c.phase += dt * (c.speedNow * 0.9 + 0.6);
    const sw = Math.min(c.speedNow / 7, 1);
    parts.legs.forEach((l, i) => (l.rotation.x = Math.sin(c.phase + i * Math.PI) * 0.55 * sw));
    let armX = [Math.sin(c.phase + Math.PI) * 0.5 * sw, Math.sin(c.phase) * 0.5 * sw], lean = 0.22, crouch = 0;
    const st = A.st, W = A.t;
    if (st === 'swipe') { const k = Math.min(1, W / 0.6); armX = [-2.4 * k, -0.6 * k]; if (c.lunge > 0) armX = [0.9, 0.2]; lean = 0.22 + (c.lunge > 0 ? 0.35 : -0.1 * k); }
    else if (st === 'pound') { armX = [-2.8, -2.8]; crouch = c.air ? 0 : Math.min(1, W * 2) * 0.5; }
    else if (st === 'boulder') { armX = [-3.0, -3.0]; lean = 0.05; }
    else if (st === 'charge') { lean = 0.55; armX = [0.6 + Math.sin(c.phase) * 0.6, 0.6 - Math.sin(c.phase) * 0.6]; if (A.t < 1) parts.legs[0].rotation.x = Math.sin(A.t * 18) * 0.4; }
    else if (st === 'roar' || st === 'intro') { armX = [-2.2, -2.2]; lean = -0.15; parts.head.rotation.x = -0.4; }
    else if (st === 'stunned') { lean = 0.4 + Math.sin(A.t * 3) * 0.08; armX = [0.3, 0.3]; parts.head.rotation.z = Math.sin(A.t * 3) * 0.25; }
    else if (st === 'recover') { lean = 0.4; armX = [0.4, 0.4]; }
    if (st !== 'roar' && st !== 'intro') parts.head.rotation.x += (0 - parts.head.rotation.x) * Math.min(1, dt * 6);
    if (st !== 'stunned') parts.head.rotation.z *= 0.9;
    parts.arms.forEach((a, i) => { a.rotation.x += (armX[i] - a.rotation.x) * Math.min(1, dt * 10); a.rotation.z = (i ? -1 : 1) * 0.12; });
    parts.torso.rotation.x += (lean - parts.torso.rotation.x) * Math.min(1, dt * 8);
    parts.torso.position.y = 2.0 - crouch + Math.abs(Math.sin(c.phase)) * 0.08 * sw;
    parts.hips.position.y = 2.1 - crouch;
  }

  // ------------------------------------------------------------------ rematch at his clearing (after the quest)
  candidates(x, z, out) {
    const g = this.g;
    if (!g.quests?.isDone('bf_face')) return;
    this.wins = g.player.flags.bigfootWins || 0;
    const pl = g.quests.place('bf_lair');
    if (!pl) return;
    const d = Math.hypot(pl.x - x, pl.z - z);
    if (d > 5) return;
    if (g.creatures.list.some((c) => c.def.ai === 'bigfoot' && c.alive)) return;
    out.push({ d, label: `Knock on Bigfoot’s stump (rematch ${this.wins + 1})`, sub: 'He comes back a little tougher every time', run: () => {
      const a = Math.random() * Math.PI * 2;
      const c = g.creatures.spawn('bigfoot', pl.x + Math.cos(a) * 14, pl.z + Math.sin(a) * 14, { tag: 'bf_rematch' });
      c.home.set(pl.x, 0, pl.z);
      g.hud.chat('Knock knock knock… The forest goes quiet.', 'warn');
    } });
  }
}
