// Toys (g.toys, Y to use; buy them in the wardrobe's 🧸 Toys tab): a bubble wand (anyone can pop the bubbles), a
// kickball (kick it to each other: kicks go out online), a kite on a string, a frisbee your pet chases, a sparkler
// for the night, and a jump rope (count the jumps out loud!). Online, toy events go to players nearby (server/mp.mjs
// 'toy': a word and some numbers, nothing else) so you play with the same bubbles and the same ball.
import * as THREE from 'three';
import { GEAR } from './gear.js';

const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });
const NUM = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
const TC = [0, 0xd8362a, 0x3a7ad8, 0xffc82a, 0xff6ad5];

export class Toys {
  constructor(g) {
    this.g = g; this.t = 0; this.bubbles = []; this.balls = new Map(); this.kites = new Map(); this.sparks = new Map(); this.discs = []; this.rope = null;
    this.bubGeo = new THREE.IcosahedronGeometry(0.28, 2);
  }
  get me() { return this.g.net?.online ? this.g.net.me?.id ?? 0 : 0; }
  toy() { const W = this.g.player.wardrobe, id = W.worn.toy; return id ? { id, kind: GEAR[id]?.toy, tier: W.tier(id) } : null; }
  send(k, o = {}) { if (this.g.net?.online) this.g.net.send({ t: 'toy', k, ...o }); }
  say(t) { this.g.guide?.say(t, { now: true }); }

  // ------------------------------------------------------------------ Y
  use() {
    const g = this.g, T = this.toy();
    if (!T) { g.hud.chat('🧸 No toy yet! Find toys in the 👗 shop (O), on the Toys tab.', 'dim'); g.wardrobeUI?.show('toy'); return; }
    const c = g.controller, f = c.facing, p = c.pos, ahead = { x: p.x + Math.sin(f) * 0.8, y: p.y + 1.3, z: p.z + Math.cos(f) * 0.8 };
    switch (T.kind) {
      case 'bubbles': { const s = (Math.random() * 1e6) | 0, n = [0, 8, 12, 16, 22][T.tier]; this.blow(ahead, f, s, n, T.tier); this.send('bub', { x: ahead.x, y: ahead.y, z: ahead.z, vx: f, s, i: n, vz: T.tier }); g.hud.sfx('coin1', 10); break; }
      case 'ball': { const id = this.me; if (this.balls.has(id)) { this.removeBall(id); this.send('ballx', { i: id }); } else { const b = { x: ahead.x + Math.sin(f) * 1.2, y: p.y + 1, z: ahead.z + Math.cos(f) * 1.2 }; this.placeBall(id, b, T.tier); this.send('ball', { i: id, x: b.x, y: b.y, z: b.z, s: T.tier }); this.say(this.young() ? 'Kick the ball! Run into it!' : 'Ball out! Run into it to kick it.'); } break; }
      case 'kite': { const on = !this.kites.has(this.me); this.setKite(this.me, on, T.tier); this.send('kite', { i: this.me, s: on ? T.tier : 0 }); if (on) { this.kiteT = this.t; this.say('Up goes the kite!'); } break; }
      case 'frisbee': { this.throwDisc(ahead, f, T.tier, true); this.send('fris', { x: ahead.x, y: ahead.y, z: ahead.z, vx: f, s: T.tier }); g.character.emote?.('point'); break; }
      case 'sparkler': { const on = !this.sparks.has(this.me); on ? this.sparks.set(this.me, { tier: T.tier }) : this.sparks.delete(this.me); this.send('spark', { i: this.me, s: on ? T.tier : 0 }); break; }
      case 'rope': { if (!this.rope) { this.rope = { t0: this.t, n: 0, tier: T.tier }; this.send('rope', { i: this.me }); } break; }
    }
  }
  young() { return document.body.classList.contains('young'); }

  // ------------------------------------------------------------------ online
  onMessage(m) {
    const from = m.from;
    if (m.k === 'bub') this.blow({ x: m.x, y: m.y, z: m.z }, m.vx, m.s, Math.min(30, m.i | 0), m.vz | 0);
    else if (m.k === 'ball') this.placeBall(m.i, { x: m.x, y: m.y, z: m.z }, m.s | 0);
    else if (m.k === 'ballx') this.removeBall(m.i);
    else if (m.k === 'kick') { const b = this.balls.get(m.i); if (b) { b.p.set(m.x, m.y, m.z); b.v.set(m.vx, m.vy, m.vz); } }
    else if (m.k === 'kite') this.setKite(from, !!m.s, m.s | 0);
    else if (m.k === 'fris') this.throwDisc({ x: m.x, y: m.y, z: m.z }, m.vx, m.s | 0, false);
    else if (m.k === 'spark') m.s ? this.sparks.set(from, { tier: m.s }) : this.sparks.delete(from);
    else if (m.k === 'gift' && m.i === this.g.net.me?.id) {
      const who = this.g.net.remotes.get(from)?.name || 'Someone';
      this.g.player.add('bouquet', 1);
      this.g.hud.chat(`💐 ${who} gave you flowers!`, 'good'); this.g.hud.sfx('quest');
      this.g.particles?.burst(this.g.controller.pos.clone().setY(this.g.controller.pos.y + 2), 0xff6aa8, 20, 1, 1.4);
      this.say(`${who.split(' ')[0]} gave you flowers!`);
    }
  }
  // flowers for someone nearby (T menu)
  give(rid) {
    const g = this.g; if (!g.player.remove('bouquet', 1)) return;
    this.send('gift', { i: rid });
    if (g.net?.online) g.net.emote('heart'); else g.character.emote('heart');
    g.nature?.find('moments', 'bouquet');
  }

  // ------------------------------------------------------------------ bubbles
  blow(at, f, seed, n, tier) {
    let s = seed >>> 0 || 1; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < n; i++) {
      const m = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x6ad0ff, emissiveIntensity: 0.25, transparent: true, opacity: 0.38, depthWrite: false });
      const b = new THREE.Mesh(this.bubGeo, m); const sc = 0.5 + r() * (tier >= 3 ? 1.6 : 0.9); b.scale.setScalar(sc);
      b.position.set(at.x, at.y, at.z); this.g.scene.add(b);
      const a = f + (r() - 0.5) * 1.4, sp = 0.6 + r() * 1.2;
      this.bubbles.push({ b, m, v: new THREE.Vector3(Math.sin(a) * sp, 0.25 + r() * 0.5, Math.cos(a) * sp), age: 0, life: 10 + r() * 8, ph: r() * 6, rainbow: tier >= 4 });
    }
  }
  pop(i, mine) {
    const B = this.bubbles[i]; this.g.scene.remove(B.b); B.m.dispose(); this.bubbles.splice(i, 1);
    this.g.particles?.burst(B.b.position.clone(), 0xbfe8ff, 6, 0.6, 0.4);
    if (mine) { this.g.hud.sfx('coin1', 11); this.popped = (this.popped || 0) + 1; if (this.popped === 1) this.g.nature?.find('moments', 'bubbles'); if (this.young() && this.popped % 5 === 0) this.say(`${NUM[Math.min(12, this.popped / 5 * 5)] || this.popped} bubbles! Pop!`); }
  }

  // ------------------------------------------------------------------ the ball
  placeBall(id, p, tier) {
    this.removeBall(id);
    const grp = new THREE.Group(), R = 0.32;
    grp.add(new THREE.Mesh(new THREE.IcosahedronGeometry(R, 1), lam(TC[tier] || TC[1])));
    for (let k = 0; k < 3; k++) { const band = new THREE.Mesh(new THREE.TorusGeometry(R * 1.01, 0.03, 4, 14), lam(0xffffff)); band.rotation.set(k * 1.05, k * 0.7, 0); grp.add(band); }
    grp.position.set(p.x, p.y, p.z); this.g.scene.add(grp);
    this.balls.set(id, { m: grp, p: new THREE.Vector3(p.x, p.y, p.z), v: new THREE.Vector3(), R, kickT: 0 });
  }
  removeBall(id) { const b = this.balls.get(id); if (b) { this.g.scene.remove(b.m); this.balls.delete(id); } }

  // ------------------------------------------------------------------ kites, frisbees, sparklers
  setKite(id, on, tier) {
    const k = this.kites.get(id); if (k) { this.g.scene.remove(k.grp); this.kites.delete(id); }
    if (!on) return;
    const grp = new THREE.Group(), kite = new THREE.Group(); grp.add(kite);
    const sh = new THREE.Shape(); sh.moveTo(0, 0.7); sh.lineTo(0.5, 0); sh.lineTo(0, -0.9); sh.lineTo(-0.5, 0); sh.closePath();
    const col = [0, 0xd8362a, 0x3a7ad8, 0xffc82a, 0xff6ad5][tier] || 0xd8362a;
    kite.add(new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide })));
    const tail = []; for (let i = 0; i < 6; i++) { const bow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.02), lam([0xffffff, 0xffd23a, 0x6ad0ff][i % 3])); kite.add(bow); tail.push(bow); }
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xffffff }));
    grp.add(line); this.g.scene.add(grp);
    this.kites.set(id, { grp, kite, tail, line, tier, h: [0, 9, 12, 15, 18][tier] || 10 });
  }
  throwDisc(at, f, tier, mine) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.05, 14), lam([0, 0xff8a1a, 0x3ad8c8, 0xffd23a, 0xff6ad5][tier] || 0xff8a1a));
    m.position.set(at.x, at.y, at.z); this.g.scene.add(m);
    this.discs.push({ m, f, t: 0, p0: { ...at }, mine, land: null });
  }

  // ------------------------------------------------------------------ every frame
  update(dt) {
    this.t += dt;
    const g = this.g, T = g.terrain, c = g.controller, p = c.pos;
    const people = [{ p, me: true, v: c.vel }];
    for (const r of g.net?.remotes?.values?.() || []) people.push({ p: r.pos, me: false, r });
    // bubbles drift, wobble and pop when someone runs into them
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const B = this.bubbles[i]; B.age += dt;
      B.v.x += Math.sin(this.t * 1.3 + B.ph) * dt * 0.3; B.v.z += Math.cos(this.t * 1.1 + B.ph) * dt * 0.3; B.v.multiplyScalar(1 - dt * 0.15);
      B.b.position.addScaledVector(B.v, dt);
      const gy = T.heightAt(B.b.position.x, B.b.position.z); if (B.b.position.y < gy + 0.4) { B.b.position.y = gy + 0.4; B.v.y = Math.abs(B.v.y) + 0.2; }
      if (B.rainbow) B.m.emissive.setHSL((this.t * 0.3 + B.ph) % 1, 1, 0.5);
      B.m.opacity = 0.38 * Math.min(1, (B.life - B.age) / 2);
      const hit = people.find((q) => Math.hypot(q.p.x - B.b.position.x, q.p.z - B.b.position.z) < 0.8 && Math.abs(q.p.y + 1 - B.b.position.y) < 1.4);
      if (hit || B.age > B.life) this.pop(i, hit?.me);
    }
    // balls: roll, bounce, and get kicked by whoever runs into them
    for (const [id, b] of this.balls) {
      b.v.y -= 22 * dt; b.p.addScaledVector(b.v, dt);
      const gy = Math.max(T.heightAt(b.p.x, b.p.z), g.colliders.platformHeight(b.p.x, b.p.z)) + b.R;
      if (T.waterLevelAt(b.p.x, b.p.z) > gy - b.R) { b.v.multiplyScalar(0.96); b.p.y = Math.max(b.p.y, T.waterLevelAt(b.p.x, b.p.z) + 0.1); b.v.y = Math.max(b.v.y, 0); }
      if (b.p.y < gy) { b.p.y = gy; if (b.v.y < -2) b.v.y *= -0.5; else b.v.y = 0; const fr = Math.exp(-dt * 1.2); b.v.x *= fr; b.v.z *= fr; const n = T.normalAt(b.p.x, b.p.z); b.v.x += n.x * 9 * dt; b.v.z += n.z * 9 * dt; }
      g.colliders.resolve?.(b.p, b.R);
      const sp = Math.hypot(b.v.x, b.v.z); if (sp > 0.05) { b.m.rotation.x += (b.v.z / b.R) * dt; b.m.rotation.z -= (b.v.x / b.R) * dt; }
      b.m.position.copy(b.p);
      // my feet kick it (anyone's ball); everyone else's kicks come in over the network
      const d = Math.hypot(p.x - b.p.x, p.z - b.p.z), ps = Math.hypot(c.vel.x, c.vel.z);
      if (d < 0.75 && this.t - b.kickT > 0.35 && b.p.y - p.y < 1.2) {
        b.kickT = this.t;
        const nx = (b.p.x - p.x) / (d || 1), nz = (b.p.z - p.z) / (d || 1), pow = Math.max(3, ps * 1.5);
        b.v.set(nx * pow + c.vel.x * 0.3, 2.5 + pow * 0.25, nz * pow + c.vel.z * 0.3);
        g.hud.sfx('tick'); this.kicks = (this.kicks || 0) + 1;
        this.send('kick', { i: id, x: b.p.x, y: b.p.y, z: b.p.z, vx: b.v.x, vy: b.v.y, vz: b.v.z });
        if (this.young() && this.kicks % 5 === 0) this.say(`${this.kicks} kicks! Great kicking!`);
      }
      if (Math.hypot(b.p.x - p.x, b.p.z - p.z) > 200 && id === this.me) this.removeBall(id);
    }
    // kites fly above and behind their flyer
    for (const [id, k] of this.kites) {
      const who = id === this.me ? { pos: p, yaw: c.facing } : (() => { const r = g.net?.remotes?.get(id); return r ? { pos: r.pos, yaw: r.yaw || 0 } : null; })();
      if (!who) { this.setKite(id, false); continue; }
      const wind = this.t * 0.7 + id, back = 6 + Math.sin(wind) * 1.5;
      const kx = who.pos.x - Math.sin(who.yaw) * back + Math.sin(wind * 1.3) * 2, kz = who.pos.z - Math.cos(who.yaw) * back + Math.cos(wind * 0.9) * 2, ky = Math.max(who.pos.y, T.heightAt(kx, kz)) + k.h + Math.sin(wind * 2) * 1.2;
      k.kite.position.set(kx, ky, kz); k.kite.lookAt(who.pos.x, who.pos.y + 1, who.pos.z); k.kite.rotation.z += Math.sin(this.t * 3 + id) * 0.2;
      k.tail.forEach((bow, i) => bow.position.set(Math.sin(this.t * 4 + i) * 0.2 * i * 0.3, -0.9 - i * 0.35, 0));
      const hand = new THREE.Vector3(who.pos.x + Math.sin(who.yaw + 0.5) * 0.4, who.pos.y + 1.3, who.pos.z + Math.cos(who.yaw + 0.5) * 0.4);
      k.line.geometry.setFromPoints([hand, k.kite.position]);
      if (id === this.me && this.kiteT != null && this.t - this.kiteT > 5) { this.kiteT = null; g.nature?.find('moments', 'kite'); }
    }
    // frisbees fly in a curve, land, and your pet fetches yours
    for (let i = this.discs.length - 1; i >= 0; i--) {
      const D = this.discs[i]; D.t += dt;
      if (!D.land) {
        const k = Math.min(1, D.t / 1.6), dist = 18 * k, curve = Math.sin(k * Math.PI) * 3;
        const x = D.p0.x + Math.sin(D.f) * dist + Math.cos(D.f) * curve, z = D.p0.z + Math.cos(D.f) * dist - Math.sin(D.f) * curve;
        const gy = T.heightAt(x, z) + 0.05;
        D.m.position.set(x, Math.max(gy, D.p0.y + Math.sin(k * Math.PI) * 2.5 - k * 1.2), z); D.m.rotation.y += dt * 18;
        if (k >= 1 || D.m.position.y <= gy + 0.01) { D.land = this.t; D.m.position.y = gy; }
      } else {
        const pet = D.mine ? g.world.pet : null;
        if (pet && !D.fetched) { const pp = pet.pos, dx = D.m.position.x - pp.x, dz = D.m.position.z - pp.z, dd = Math.hypot(dx, dz); pp.x += (dx / (dd || 1)) * Math.min(dd, dt * 10); pp.z += (dz / (dd || 1)) * Math.min(dd, dt * 10); pet.facing = Math.atan2(dx, dz); if (dd < 0.6) { D.fetched = true; this.say('Good catch! Fetch!'); g.hud.sfx('coin1', 5); } }
        if (D.fetched && pet) { D.m.position.set(pet.pos.x, pet.m.root.position.y + 0.5, pet.pos.z); if (Math.hypot(pet.pos.x - p.x, pet.pos.z - p.z) < 2) { g.scene.remove(D.m); this.discs.splice(i, 1); continue; } }
        if (this.t - D.land > (pet ? 15 : 6)) { g.scene.remove(D.m); this.discs.splice(i, 1); }
      }
    }
    // sparklers: a shower of sparks from the hand
    for (const [id, s] of this.sparks) {
      const who = id === this.me ? { pos: p, yaw: c.facing } : (() => { const r = g.net?.remotes?.get(id); return r ? { pos: r.pos, yaw: r.yaw || 0 } : null; })();
      if (!who) { this.sparks.delete(id); continue; }
      s.acc = (s.acc || 0) + dt * 30;
      if (s.acc > 1) { s.acc = 0; g.particles?.burst(new THREE.Vector3(who.pos.x + Math.sin(who.yaw + 0.6) * 0.5, who.pos.y + 1.5, who.pos.z + Math.cos(who.yaw + 0.6) * 0.5), [0, 0xffd23a, 0xffffff, 0xffb000, 0xff6ad5][s.tier] || 0xffd23a, 3, 0.8, 0.5); }
    }
    // jump rope: ten hops, counted out loud
    if (this.rope) {
      const R = this.rope, k = this.t - R.t0, hop = Math.floor(k / 0.55);
      if (hop > R.n && hop <= 10) { R.n = hop; c.vel.y = 5.2; c.grounded = false; g.hud.sfx('tick'); if (this.young()) this.say(NUM[hop]); }
      if (k > 6) { this.rope = null; this.say(this.young() ? 'Ten jumps! Yay!' : '10 jumps!'); g.character.emote?.('cheer'); }
    }
  }
}
