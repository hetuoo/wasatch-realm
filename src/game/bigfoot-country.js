import * as THREE from 'three';
import { buildBigfoot } from './boss.js';

// Bigfoot country: the forest east of Kamas, toward the High Uintas. Everything that makes the Bigfoot story feel
// like a real hunt, on top of the fight itself (game/boss.js):
//   mood         walk in and the fog closes, the light goes grey-green, the birds stop; far-off wood knocks and
//                the odd long whoop from somewhere in the trees (all sound is made here with WebAudio, panned to
//                where it comes from)
//   knocking     stand by a tree and knock (E): three knocks... and something knocks BACK, from the direction you
//                should go. Skye points that way. A real tracking tool, and kids love it.
//   footprints   on the last hunt (The Giant of the Uintas) a trail of giant fresh prints runs from the snack
//                clearing to his lair
//   the glimpse  once on the way in: he steps across between the trees ahead, looks at you, and is gone
//   the fight    a movie entrance (black bars, low camera, the roar, a title card) and drums that speed up each phase
const ZONE_R = 170;            // how far from his clearing / lair the forest feels like his
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class BigfootCountry {
  constructor(g) {
    this.g = g;
    this.k = 0;                 // how deep in his forest (0 outside .. 1)
    this.ambT = 6;              // seconds to the next far-off sound
    this.knockCool = 0;
    this.knocks = 0;
    this.trail = null;
    this.glimpsed = false;
    this.music = null;
    this.cine = null;
    this.bars = document.createElement('div');
    this.bars.id = 'cine';
    this.bars.innerHTML = '<i class="cb-top"></i><i class="cb-bot"></i><div class="cb-title"><b></b><span></span></div>';
    document.body.appendChild(this.bars);
  }
  get Q() { return this.g.quests; }
  // is the Bigfoot story going (or done), so his forest should feel like his?
  storyOn() { const Q = this.Q; return ['bf_tracks', 'bf_bait', 'bf_face'].some((id) => Q.state[id]); }
  places() { return { clearing: this.Q.place('bf_clearing'), lair: this.Q.place('bf_lair') }; }

  // ------------------------------------------------------------------ sound (WebAudio, nothing to download)
  get ac() { const h = this.g.hud; return h.muted ? null : (h.audio ||= new AudioContext()); }
  // a sound out in the world: panned left/right from the camera, quieter the further away
  out(x, z, dist) {
    const ac = this.ac; if (!ac) return null;
    const cam = this.g.camera, v = new THREE.Vector3(x, cam.position.y, z).applyMatrix4(cam.matrixWorldInverse);
    const pan = ac.createStereoPanner(); pan.pan.value = Math.max(-1, Math.min(1, v.x / (Math.hypot(v.x, v.z) || 1)));
    const gain = ac.createGain(); gain.gain.value = Math.max(0.05, Math.min(1, 26 / Math.max(8, dist)));
    gain.connect(pan).connect(ac.destination);
    return gain;
  }
  // one wood knock: a hollow thump plus a short crack
  knock(dest, at = 0, loud = 1) {
    const ac = this.ac; if (!ac || !dest) return;
    const t = ac.currentTime + at;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.12);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55 * loud, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(dest); o.start(t); o.stop(t + 0.25);
    const n = ac.createBufferSource(), buf = ac.createBuffer(1, ac.sampleRate * 0.06, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    n.buffer = buf;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 1.4;
    const ng = ac.createGain(); ng.gain.value = 0.5 * loud;
    n.connect(bp).connect(ng).connect(dest); n.start(t);
  }
  // the long rising whoop people say they hear in the Uintas at night
  whoop(dest) {
    const ac = this.ac; if (!ac || !dest) return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter(), vib = ac.createOscillator(), vg = ac.createGain();
    o.type = 'triangle'; lp.type = 'lowpass'; lp.frequency.value = 1400;
    o.frequency.setValueAtTime(260, t); o.frequency.linearRampToValueAtTime(520, t + 0.9); o.frequency.linearRampToValueAtTime(430, t + 2.3);
    vib.frequency.value = 5; vg.gain.value = 9; vib.connect(vg).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.5); g.gain.setValueAtTime(0.22, t + 1.8); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    o.connect(lp).connect(g).connect(dest); o.start(t); vib.start(t); o.stop(t + 2.7); vib.stop(t + 2.7);
  }
  snap(dest) {   // a twig breaking
    const ac = this.ac; if (!ac || !dest) return;
    const n = ac.createBufferSource(), buf = ac.createBuffer(1, ac.sampleRate * 0.05, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    n.buffer = buf; const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
    n.connect(hp).connect(dest); n.start();
  }
  // somewhere out there, toward `bias` (a point) part of the time
  farSpot(bias, chance = 0.6) {
    const p = this.g.controller.pos;
    let a = Math.random() * Math.PI * 2;
    if (bias && Math.random() < chance) a = Math.atan2(bias.x - p.x, bias.z - p.z) + (Math.random() - 0.5) * 0.5;
    const d = 45 + Math.random() * 40;
    return { x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d, d };
  }

  // ------------------------------------------------------------------ per frame
  update(dt) {
    const g = this.g;
    if (!g.started || !g.quests) return;
    const p = g.controller.pos, { clearing, lair } = this.places();
    const fight = g.bosses?.fighting;
    let want = 0;
    if (clearing && lair && this.storyOn() && !g.room) {
      const d = Math.min(Math.hypot(p.x - clearing.x, p.z - clearing.z), Math.hypot(p.x - lair.x, p.z - lair.z));
      want = 1 - Math.min(1, Math.max(0, (d - ZONE_R * 0.45) / (ZONE_R * 0.55)));
    }
    if (fight) want = 1;
    this.k += (want - this.k) * Math.min(1, dt * 0.8);
    const vanish = fight?.bf?.st === 'vanish';
    g.sky.fogMul = 1 - this.k * 0.9 - (vanish ? 0.06 : 0);
    g.sky.gloom = this.k * 0.38 + (vanish ? 0.2 : 0);
    this.knockCool = Math.max(0, this.knockCool - dt);
    // far-off sounds while you're in his forest (not mid-fight: the drums have that)
    if (this.k > 0.5 && !fight) {
      this.ambT -= dt;
      if (this.ambT <= 0) {
        this.ambT = 14 + Math.random() * 16;
        const s = this.farSpot(lair, 0.5), dest = this.out(s.x, s.z, s.d * 1.6);
        if (Math.random() < 0.7) { const n = 2 + (Math.random() * 2 | 0); for (let i = 0; i < n; i++) this.knock(dest, i * 0.42, 0.7); }
        else this.whoop(dest);
      }
    }
    this.updateTrail();
    this.updateGlimpse(dt);
    this.updateMusic(dt, fight);
    this.updateCine(dt);
  }

  // ------------------------------------------------------------------ knock on a tree (E)
  candidates(x, z, out) {
    if (this.k < 0.4 || this.g.bosses?.fighting || this.knockCool > 0) return;
    const tree = this.g.veg.nearestNode(x, z, 2.6);
    if (!tree || tree.kind !== 'tree' || tree.type === 'bush') return;
    out.push({ d: 1.5, label: 'Knock on the tree 🪵', sub: 'Something out there might knock back…', run: () => this.knockTree(tree) });
  }
  knockTree(tree) {
    const g = this.g, p = g.controller.pos, { lair } = this.places();
    this.knockCool = 7;
    this.knocks++;
    g.controller.faceToward?.(tree.x, tree.z);
    g.character.attack();
    const me = this.out(tree.x, tree.z, 3);
    for (let i = 0; i < 3; i++) this.knock(me, i * 0.38, 1);
    // ...the answer comes from the way to his lair (once you're close, from right around you)
    const close = lair && Math.hypot(lair.x - p.x, lair.z - p.z) < 45;
    setTimeout(() => {
      if (!this.g.started) return;
      const s = close ? this.farSpot(null) : this.farSpot(lair, 0.95);
      const dest = this.out(s.x, s.z, s.d);
      const n = 3;
      for (let i = 0; i < n; i++) this.knock(dest, i * 0.5, 1);
      setTimeout(() => {
        const pt = { x: p.x + (s.x - p.x) * 0.35, z: p.z + (s.z - p.z) * 0.35 };
        g.guide?.point?.(pt.x, pt.z, 1.4, 5);
        const T = g.guideTalk?.T || {};
        g.guide?.say(close ? (T.bfClose || 'He’s RIGHT here somewhere…') : this.knocks === 1 ? (T.bfKnockBack || 'Did you hear that?! Something knocked back!') : (T.bfThatWay || 'It came from that way!'), { hold: 4500, now: true });
      }, 900);
    }, 1800 + Math.random() * 1200);
  }

  // ------------------------------------------------------------------ fresh footprints to the lair (last hunt)
  updateTrail() {
    const Q = this.Q, on = Q.state.bf_face?.status === 'active' && Q.curStep('bf_face')?.type === 'kill';
    if (on && !this.trail) this.buildTrail();
    if (!on && this.trail) { this.g.scene.remove(this.trail); this.trail.geometry.dispose(); this.trail = null; }
  }
  buildTrail() {
    const g = this.g, T = g.terrain, { clearing, lair } = this.places();
    if (!clearing || !lair) return;
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
    const x = cv.getContext('2d');
    x.fillStyle = 'rgba(46,30,18,0.82)';
    x.beginPath(); x.ellipse(32, 78, 21, 44, 0, 0, Math.PI * 2); x.fill();
    for (const [tx, ty, r] of [[14, 26, 7], [24, 18, 7], [35, 16, 7], [45, 20, 6], [53, 29, 6]]) { x.beginPath(); x.arc(tx, ty, r, 0, Math.PI * 2); x.fill(); }
    const tex = new THREE.CanvasTexture(cv);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const geo = new THREE.PlaneGeometry(1.0, 2.0); geo.rotateX(-Math.PI / 2);
    const L = Math.hypot(lair.x - clearing.x, lair.z - clearing.z), n = Math.floor(L / 3.2);
    const im = new THREE.InstancedMesh(geo, mat, n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(1, 1, 1);
    const yaw = Math.atan2(lair.x - clearing.x, lair.z - clearing.z), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    let k = 0;
    for (let i = 1; i < n - 1; i++) {
      const f = i / n, wig = Math.sin(f * 9) * 3.5;
      const side = i % 2 ? 0.55 : -0.55;
      const px = clearing.x + (lair.x - clearing.x) * f + rx * (wig + side), pz = clearing.z + (lair.z - clearing.z) * f + rz * (wig + side);
      if (T.waterLevelAt(px, pz) > T.heightAt(px, pz)) continue;
      q.setFromAxisAngle(up, yaw + Math.cos(f * 9) * 0.3);
      im.setMatrixAt(k++, m.compose(new THREE.Vector3(px, T.heightAt(px, pz) + 0.07, pz), q, s));
    }
    im.count = k; im.renderOrder = 2; im.frustumCulled = false;
    g.scene.add(im);
    this.trail = im;
  }

  // ------------------------------------------------------------------ the glimpse: he crosses ahead and is gone
  updateGlimpse(dt) {
    const g = this.g, G = this.gl;
    if (G) {
      G.t += dt;
      const k = Math.min(1, G.t / G.dur);
      G.pos.set(G.a.x + (G.b.x - G.a.x) * k, 0, G.a.z + (G.b.z - G.a.z) * k);
      G.pos.y = g.terrain.heightAt(G.pos.x, G.pos.z);
      G.parts.root.position.copy(G.pos);
      // he walks, stops halfway to stare at you, then goes
      const stare = G.t > G.dur * 0.42 && (G.stare || 0) < 1.6;
      if (stare) { G.stare = (G.stare || 0) + dt; G.t -= dt; const p = g.controller.pos; G.parts.root.rotation.y = Math.atan2(p.x - G.pos.x, p.z - G.pos.z); }
      else { G.parts.root.rotation.y = Math.atan2(G.b.x - G.a.x, G.b.z - G.a.z); G.ph += dt * 6; G.parts.legs.forEach((l, i) => (l.rotation.x = Math.sin(G.ph + i * Math.PI) * 0.5)); }
      if (k > 0.8) G.mat.opacity = Math.max(0, 1 - (k - 0.8) / 0.2);
      if (k >= 1) { g.scene.remove(G.parts.root); this.gl = null; }
      return;
    }
    if (this.glimpsed || g.bosses?.fighting) return;
    const Q = this.Q;
    if (!(Q.state.bf_face?.status === 'active' || (Q.state.bf_bait?.status === 'active' && Q.curStep('bf_bait')?.type === 'visit'))) return;
    const { lair, clearing } = this.places(), p = g.controller.pos;
    const target = Q.state.bf_face?.status === 'active' ? lair : clearing;
    const d = Math.hypot(target.x - p.x, target.z - p.z);
    if (d > 95 || d < 45 || this.k < 0.6) return;
    this.glimpsed = true;
    // somewhere ahead, between you and where you're going, crossing left to right
    const a = Math.atan2(target.x - p.x, target.z - p.z), cx = p.x + Math.sin(a) * 30, cz = p.z + Math.cos(a) * 30;
    const rx = Math.cos(a), rz = -Math.sin(a);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: 1 });
    const parts = buildBigfoot(mat);
    g.scene.add(parts.root);
    this.gl = { parts, mat, t: 0, dur: 6, ph: 0, pos: new THREE.Vector3(), a: { x: cx - rx * 12, z: cz - rz * 12 }, b: { x: cx + rx * 14, z: cz + rz * 14 } };
    this.snap(this.out(cx, cz, 30));
    g.guide?.point?.(cx, cz, 2, 4);
    const T = g.guideTalk?.T || {};
    setTimeout(() => g.guide?.say(T.bfGlimpse || 'Shhh! Look! Over there, between the trees!', { hold: 5000, now: true }), 400);
  }

  // ------------------------------------------------------------------ boss drums: faster each phase
  updateMusic(dt, fight) {
    const ac = this.g.hud.audio;
    const on = !!fight && fight.alive && fight.bf?.engaged && !this.g.dead;
    if (!on) { if (this.music) { const m = this.music; m.master.gain.setTargetAtTime(0, ac.currentTime, 0.6); setTimeout(() => { m.drone.stop(); }, 2500); this.music = null; } return; }
    if (!this.ac) return;
    if (!this.music) {
      const master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
      master.gain.setTargetAtTime(0.5, ac.currentTime, 0.8);
      const drone = ac.createOscillator(), lp = ac.createBiquadFilter(), dg = ac.createGain();
      drone.type = 'sawtooth'; drone.frequency.value = 55; lp.type = 'lowpass'; lp.frequency.value = 180; dg.gain.value = 0.07;
      drone.connect(lp).connect(dg).connect(master); drone.start();
      this.music = { master, drone, lp, next: ac.currentTime + 0.2, beat: 0 };
    }
    const M = this.music, ph = fight.bf.phase || 1, bpm = ph === 3 ? 138 : ph === 2 ? 116 : 98, spb = 60 / bpm;
    M.lp.frequency.setTargetAtTime(ph === 3 ? 420 : ph === 2 ? 280 : 180, ac.currentTime, 0.5);
    while (M.next < ac.currentTime + 0.25) {
      const t = M.next, b = M.beat++ % 8;
      const drum = (f0, f1, len, vol) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(M.master); o.start(t); o.stop(t + len + 0.02); };
      if (b === 0 || b === 3 || b === 4 || (ph >= 2 && b === 6)) drum(110, 40, 0.35, 0.9);     // big drum
      if (b === 2 || b === 6) drum(220, 120, 0.18, 0.35);                                        // tom
      if (ph === 3 && b % 2 === 1) drum(330, 200, 0.08, 0.18);                                   // rattling fast hits
      M.next += spb / 2;
    }
  }

  // ------------------------------------------------------------------ the movie entrance
  // called by the boss when the fight starts; the camera is taken for `dur` seconds
  entrance(c, rematch) {
    const g = this.g, dur = rematch ? 2.6 : 4.2;
    // find a spot to film him from with nothing in the way: try angles around him (your side first) and keep the
    // one whose camera spot and sight line are furthest from any tree
    const p = g.controller.pos, base = Math.atan2(p.x - c.pos.x, p.z - c.pos.z);
    let best = base, bestScore = -1;
    for (let i = 0; i < 16; i++) {
      const a = base + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8);
      let clear = 99;
      for (const r of [2.5, 4.5, 6.5, 8.5]) {
        const x = c.pos.x + Math.sin(a) * r, z = c.pos.z + Math.cos(a) * r;
        const n = g.veg.nearestNode(x, z, 6);
        if (n && n.kind === 'tree') clear = Math.min(clear, Math.hypot(n.x - x, n.z - z));
      }
      const score = clear - i * 0.05;
      if (score > bestScore) { bestScore = score; best = a; }
      if (clear >= 6) break;
    }
    this.cine = { c, t: 0, dur, rematch, ang: best };
    g.controller.enabled = false;
    document.body.classList.add('cine-on');
    this.bars.querySelector('.cb-title b').textContent = 'BIGFOOT';
    this.bars.querySelector('.cb-title span').innerHTML = esc(rematch ? `Rematch ${rematch + 1}` : 'Giant of the Uintas');
    this.bars.classList.remove('title'); void this.bars.offsetWidth;
    setTimeout(() => this.bars.classList.add('title'), rematch ? 500 : 1500);
    return dur;
  }
  updateCine(dt) {
    const C = this.cine, g = this.g;
    if (!C) return;
    C.t += dt;
    const c = C.c, cam = g.camera, p = g.controller.pos;
    // low and close in front of him, looking up at his face, then easing back to your normal view
    const ax = Math.sin(C.ang), az = Math.cos(C.ang), l = 1, side = { x: -az, z: ax };
    const look = new THREE.Vector3(c.pos.x, c.pos.y + 4.6, c.pos.z);
    const k = Math.min(1, C.t / C.dur);
    const dist = 6.5 + k * 2.5, swing = (k - 0.5) * 3;
    const want = new THREE.Vector3(c.pos.x + (ax / l) * dist + side.x * swing, c.pos.y + 1.3 + k * 1.2, c.pos.z + (az / l) * dist + side.z * swing);
    const blend = C.t < C.dur - 0.9 ? 1 : Math.max(0, (C.dur - C.t) / 0.9);
    cam.position.lerp(want, blend);
    const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
    const normalLook = cam.position.clone().add(fwd);
    cam.lookAt(normalLook.lerp(look, blend));
    if (C.t > (C.rematch ? 0.4 : 1.1) && !C.roared) { C.roared = true; g.hud.sfx('boss'); g.controller.shake = Math.max(g.controller.shake || 0, 1.0); }
    if (C.t >= C.dur) this.endCine();
  }
  endCine() {
    if (!this.cine) return;
    this.cine = null;
    this.g.controller.enabled = !this.g.challenge.open && !this.g.dialogue.npc;
    document.body.classList.remove('cine-on');
    setTimeout(() => this.bars.classList.remove('title'), 600);
  }
}
