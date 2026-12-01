// Gear in the world (g.style): puts worn gear on your character (and tells other players), and runs the powers —
// faster shoes, higher jumps, wings that float while you hold jump, a light at night, pets that find you coins —
// plus trails of sparkles / hearts / rainbow / dino tracks / butterflies / leaves behind anyone wearing one.
import * as THREE from 'three';
import { GEAR } from './gear.js';
import { Character } from '../player/character.js';
import { toCharacter } from '../player/looks.js';
import { wornGear } from '../player/gearlook.js';

const TRAIL = {
  sparkles: { n: 2, cols: [0xffffff, 0xfff0a0, 0xffb0f0], size: 0.07, up: 1.2, life: 0.9, shape: 'star' },
  hearts: { n: 1, cols: [0xff6aa8, 0xff3a7a, 0xffb0d0], size: 0.12, up: 0.9, life: 1.1, shape: 'heart' },
  rainbow: { n: 3, rainbow: true, size: 0.09, up: 0.3, life: 1.3, shape: 'ball' },
  tracks: { n: 0, step: true, cols: [0x5a3a22], size: 0.32, up: 0, life: 4, shape: 'track' },
  butterflies: { n: 0.4, cols: [0xf08a2a, 0x7ac8ff, 0xffd23a, 0xff6ad5], size: 0.16, up: 1.4, life: 2.2, shape: 'fly' },
  leaves: { n: 1, cols: [0xe0a020, 0xc8463a, 0x7ab83a], size: 0.1, up: 0.6, life: 1.4, shape: 'leaf' },
};

function shapeGeo(kind, s) {
  if (kind === 'heart') { const h = new THREE.Shape(); h.moveTo(0, -s); h.bezierCurveTo(s * 1.4, 0, s * 0.6, s * 1.1, 0, s * 0.4); h.bezierCurveTo(-s * 0.6, s * 1.1, -s * 1.4, 0, 0, -s); return new THREE.ShapeGeometry(h, 6); }
  if (kind === 'star') { const h = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, r = i % 2 ? s * 0.4 : s; h[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ShapeGeometry(h); }
  if (kind === 'track') { const g = new THREE.CircleGeometry(s * 0.5, 7); g.rotateX(-Math.PI / 2); return g; }
  if (kind === 'fly') return new THREE.PlaneGeometry(s, s * 0.7);
  if (kind === 'leaf') return new THREE.PlaneGeometry(s, s * 0.6);
  return new THREE.IcosahedronGeometry(s * 0.6, 0);
}

export class Style {
  constructor(g) {
    this.g = g; this.parts = []; this.light = new THREE.PointLight(0xffd890, 0, 14, 1.6); g.scene.add(this.light);
    this.findT = 120; this.geo = {};
  }
  get W() { return this.g.player.wardrobe; }

  // the look other players and the character use: your saved look + the gear you have on
  look() { const p = this.g.profile; return { ...(p?.outfit || {}), ...this.W.lookFields() }; }
  apply({ send = true } = {}) {
    const g = this.g, p = g.profile; if (!p) return;
    const old = g.character;
    const ch = new Character(toCharacter(this.look(), p.role === 'parent'), { showCape: false });
    ch.root.position.copy(old.root.position); ch.root.rotation.copy(old.root.rotation);
    g.scene.remove(old.root); g.scene.add(ch.root);
    g.character = ch; g.controller.char = ch;
    if (old.seatEmote) ch.emote?.(old.seatEmote.name, old.seatEmote.opt);
    // a worn pet walks with you; with none worn, the pet you earned on the Naturecraft path comes back
    const pet = this.W.worn.pet && GEAR[this.W.worn.pet];
    if (pet) g.world.givePet(pet.pet, this.W.tier(pet.id), true);
    else if (g.player.flags.pet) g.world.givePet(g.player.flags.pet, 1, true);
    else g.world.givePet(null);
    if (send) g.net?.sendLook?.(this.look());
    this.powers();
  }
  powers() {
    const c = this.g.controller, W = this.W;
    c.gear = { speed: W.power('speed'), jump: W.power('jump'), glide: W.power('glide') };
    this.lightR = W.power('light');
  }

  // ------------------------------------------------------------------ every frame
  update(dt, t) {
    const g = this.g; if (!g.started || !g.profile) return;
    // a light at night (lantern, wand, gold tiara)
    const night = g.sky ? (g.sky.hour < 6.5 || g.sky.hour > 19) : false;
    const want = this.lightR && (night || g.room) ? 1.6 + this.lightR * 0.25 : 0;
    this.light.intensity += (want - this.light.intensity) * Math.min(1, dt * 3);
    this.light.distance = 6 + (this.lightR || 0) * 1.5;
    this.light.position.copy(g.controller.pos).add(new THREE.Vector3(0, 2.2, 0));
    // pets find coins: every 2-3 minutes of real play
    const fp = this.W.power('finder');
    if (fp && g.world.pet && performance.now() - (g._lastInput || 0) < 60000 && !g.room) {
      this.findT -= dt;
      if (this.findT <= 0) { this.findT = 130 + Math.random() * 60; this.petFind(fp); }
    }
    // trails: the local player and everyone online
    const who = [[g.character, g.controller.pos, Math.hypot(g.controller.vel.x, g.controller.vel.z), g.controller.grounded]];
    for (const r of g.net?.remotes?.values?.() || []) {
      const ch = r.char; if (!ch?.root) continue;
      const P = ch.root.position, lp = (ch._lp ||= P.clone()), sp = Math.hypot(P.x - lp.x, P.z - lp.z) / Math.max(dt, 1e-3); lp.copy(P);
      who.push([ch, P, sp, true]);
    }
    for (const [ch, pos, sp, ground] of who) {
      const tr = wornGear(ch.outfit).trail?.g.trail; if (!tr || sp < 0.8) continue;
      const T = TRAIL[tr];
      if (T.step) { ch._trk = (ch._trk || 0) + sp * dt; if (ch._trk > 1.1 && ground) { ch._trk = 0; ch._side = -(ch._side || 1); this.emit(T, pos, ch.root.rotation.y, ch._side); } continue; }
      ch._trc = (ch._trc || 0) + T.n * dt * 12;
      while (ch._trc >= 1) { ch._trc--; this.emit(T, pos, ch.root.rotation.y, 0); }
    }
    // particles
    const cam = g.camera;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i]; p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) { g.scene.remove(p.m); p.m.material.dispose(); this.parts.splice(i, 1); continue; }
      p.m.position.addScaledVector(p.v, dt);
      if (p.flat) { p.m.material.opacity = 0.55 * (1 - k * k); continue; }
      p.v.y -= p.fall * dt;
      if (p.rain) p.m.material.color.setHSL((t * 0.5 + p.h) % 1, 1, 0.6);
      if (p.fly) p.m.rotation.z = Math.sin(t * 20 + p.h * 9) * 0.6;
      else if (cam) p.m.quaternion.copy(cam.quaternion);
      p.m.material.opacity = 1 - k * k;
      p.m.scale.setScalar(p.fly ? 1 : 1 - k * 0.5);
    }
  }
  emit(T, pos, yaw, side) {
    if (this.parts.length > 260) return;
    const key = T.shape + T.size, geo = (this.geo[key] ||= shapeGeo(T.shape, T.size));
    const col = T.rainbow ? 0xff6ad5 : T.cols[Math.floor(Math.random() * T.cols.length)];
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    const g = this.g, h = Math.random();
    if (T.step) {
      const x = pos.x + Math.cos(yaw) * side * 0.18, z = pos.z - Math.sin(yaw) * side * 0.18;
      m.position.set(x, Math.max(g.terrain.heightAt(x, z), pos.y) + 0.03, z); m.rotation.y = yaw; m.material.opacity = 0.55;
      this.parts.push({ m, v: new THREE.Vector3(), age: 0, life: T.life, flat: true }); g.scene.add(m); return;
    }
    m.position.set(pos.x + (Math.random() - 0.5) * 0.6, pos.y + 0.3 + Math.random() * 0.9, pos.z + (Math.random() - 0.5) * 0.6);
    const v = new THREE.Vector3((Math.random() - 0.5) * 0.6, T.up * (0.5 + Math.random() * 0.6), (Math.random() - 0.5) * 0.6);
    this.parts.push({ m, v, age: 0, life: T.life * (0.7 + Math.random() * 0.5), fall: T.shape === 'leaf' ? 0.8 : T.shape === 'fly' ? -0.2 : 0.4, rain: T.rainbow, fly: T.shape === 'fly' || T.shape === 'leaf', h });
    g.scene.add(m);
  }

  // your pet trots over with coins it found
  petFind(n) {
    const g = this.g, pet = g.world.pet; if (!pet) return;
    g.player.add('coins', n);
    const name = (GEAR[this.W.worn.pet]?.name || 'Your pet').toLowerCase();
    g.hud.coinBurst?.(n, null, `Your ${name} found ${n} coin${n > 1 ? 's' : ''}!`);
    g.hud.sfx('coins');
    for (let i = 0; i < 10; i++) this.emit(TRAIL.sparkles, pet.m.root.position, 0, 0);
    g.playlog?.add?.('pet', { n });
  }
}
