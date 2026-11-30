import * as THREE from 'three';
import { Character } from '../player/character.js';
import { toCharacter } from '../player/looks.js';
import { SPECS, TRUCK } from '../game/vehicles.js';

// seats you can ride along in (body units), per ride: SPECS[id].seats (Tacoma, ATV, side-by-side, rock crawler)
const seatsOf = (S) => S?.seats || [];
// put a character in seat `idx` of a ride's body (same seating maths as game/vehicles.js enter())
function seatIn(ch, body, K, idx, S = SPECS.tacoma) {
  const SE = seatsOf(S), [x, z] = SE[idx] || SE[0];
  body.add(ch.root);
  ch.root.position.set(x, S.seat.y - (0.98 * (ch.size || 1)) / K + 0.04, z);
  ch.root.rotation.set(0, 0, 0); ch.root.scale.setScalar(1 / K);
  ch.seated = true; ch.ride = 'truck';
}

// Online play: one shared world (see server/mp.mjs). Students and adventurers are all in it together.
//   under 16  you appear as a nickname (the same one every time); emotes + preset phrases only.
//   16+       your own name; typed chat and proximity voice, push to talk (hold Z), with other 16+ players only.
// Everyone's name tag shows where they are with their day: 📚 at school, 🏕 free adventure, 🧭 adventurer (16+).
// Progress stays in your own save: other players are just people walking around the same Utah.

const DELAY = 0.15;              // render other players this far in the past, so their motion is smooth
const VOICE_RANGE = 45;          // units (about the width of a town square) - beyond this you can't hear them
const STUN = [{ urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' }];

class Remote {
  constructor(net, p) {
    this.net = net; this.id = p.id; this.name = p.name;
    this.buf = [];                      // [time, x, y, z, yaw, anim, ride, seat]
    this.pos = new THREE.Vector3(p.x, p.y, p.z); this.yaw = p.yaw || 0; this.anim = p.anim; this.speed = 0;
    this.build(p.look);
    const tag = document.createElement('div');
    tag.className = 'mp-tag';
    tag.innerHTML = `<span class="st"></span><span class="nm"></span><span class="bub"></span>`;
    tag.querySelector('.nm').textContent = p.name;
    net.tags.appendChild(tag);
    this.tag = tag; this.bubT = 0;
    this.grown = !!p.grown;
    this.voice = !!p.voice;
    this.setTag(p.tag);
  }
  // their day, on the name tag: at school (with how far along), free adventure, or a 16+ adventurer
  setTag(t) {
    this.status = t || null;
    const el = this.tag.querySelector('.st');
    if (!t) { el.textContent = ''; el.className = 'st'; return; }
    el.className = 'st ' + t.s;
    el.textContent = t.s === 'school' ? `📚 At school${t.of ? ` ${t.dn}/${t.of}` : ''}` : t.s === 'free' ? '🏕 Free adventure' : '🧭 Adventurer';
    if (t.lv != null && t.s !== 'adv') el.textContent += ` · 🎓 ${t.lv}`;
  }
  build(look) {
    if (this.char) this.net.g.scene.remove(this.char.root);
    this.char = new Character(toCharacter(look || {}), { showCape: false });
    this.char.root.position.copy(this.pos);
    this.net.g.scene.add(this.char.root);
    if (this.rideId) { const id = this.rideId; this.rideId = null; this.setRide(id); }   // new look while riding: sit the new body back in
  }
  // show the truck / bike / scooter they're on, with them in the seat (same seating as game/vehicles.js enter())
  setRide(id) {
    id = SPECS[id] ? id : null;
    if (id === this.rideId) return;
    const scene = this.net.g.scene, ch = this.char;
    if (this.ride) { scene.remove(this.ride.root); this.ride = null; }
    this.rideId = id;
    if (!id) { scene.add(ch.root); ch.root.scale.setScalar(1); ch.seated = false; ch.ride = null; return; }
    const S = SPECS[id], K = S.K(ch.size || 1), m = S.build({});
    m.root.scale.setScalar(K);
    for (const w of m.wheels) if (!w.onBody) w.steer.position.y = S.R;
    scene.add(m.root);
    m.body.add(ch.root);
    ch.root.position.set(S.seat.x, S.stand ? S.seat.y : S.seat.y - (0.98 * (ch.size || 1)) / K + 0.04, S.seat.z);
    ch.root.rotation.set(0, 0, 0); ch.root.scale.setScalar(1 / K);
    ch.seated = S.kind === 'truck'; ch.ride = S.kind;
    this.ride = { root: m.root, m, S, K };
  }
  push(t, s) { this.buf.push([t, ...s]); if (this.buf.length > 30) this.buf.shift(); }
  say(text) { const b = this.tag.querySelector('.bub'); b.textContent = text; this.tag.classList.add('talk'); this.bubT = 5; }
  emote(e) { this.char.emote(e); this.say({ wave: '👋', cheer: '🎉', dance: '💃', sit: '🪑', point: '👉', laugh: '😄', heart: '❤️', thumbs: '👍' }[e] || '✨'); this.bubT = 2.5; }
  update(dt, now) {
    // interpolate between the two snapshots around (now - DELAY)
    const t = now - DELAY, b = this.buf;
    let a = null, c = null;
    for (let i = b.length - 1; i >= 0; i--) { if (b[i][0] <= t) { a = b[i]; c = b[i + 1] || b[i]; break; } }
    if (!a && b.length) a = c = b[0];
    if (a) {
      const k = c === a ? 1 : Math.min(1, (t - a[0]) / Math.max(1e-3, c[0] - a[0]));
      const nx = a[1] + (c[1] - a[1]) * k, ny = a[2] + (c[2] - a[2]) * k, nz = a[3] + (c[3] - a[3]) * k;
      const d = Math.hypot(nx - this.pos.x, nz - this.pos.z);
      this.speed += ((d > 30 ? 0 : d / Math.max(dt, 1e-3)) - this.speed) * Math.min(1, dt * 10);
      this.pos.set(nx, ny, nz);
      let dy = c[4] - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      this.yaw += dy * Math.min(1, dt * 12);
      this.anim = c[5];
      this.setRide(c[6]);
      this.seatCode = c[7] ?? null;
      this.radio = c[8] ?? -1;
    }
    if (this.ridingAlong(this.seatCode)) {   // a passenger: the truck carries them
      this.char.update(dt, { speed: 0, grounded: true, swimming: false, vy: 0, seated: true, ride: 'truck', steer: 0 });
      if (this.bubT > 0 && (this.bubT -= dt) <= 0) this.tag.classList.remove('talk');
      this.hidden = false;
      this.char.root.getWorldPosition(this.pos);
      return;
    }
    // someone inside a house (rooms float far above the town) or outside while I'm indoors: not visible from here
    const vis = Math.abs(this.pos.y - (this.net.g.controller.pos.y)) < 300;
    this.char.root.visible = vis; if (this.ride) this.ride.root.visible = vis;
    this.hidden = !vis;
    if (this.ride) {
      const { root, m, S, K } = this.ride;
      root.position.copy(this.pos); root.rotation.y = this.yaw;
      for (const w of m.wheels) w.spin.rotation.x += (this.speed / ((m.R || S.R) * K)) * dt;
      this.char.update(dt, { speed: 0, wind: S.kind !== 'truck' ? this.speed : 0, grounded: true, swimming: false, vy: 0, seated: S.kind === 'truck', ride: S.kind, steer: 0, crank: performance.now() / 300, kick: 0, air: false, coast: this.speed < 1 });
    } else {
      const r = this.char.root;
      r.position.copy(this.pos); r.rotation.y = this.yaw;
      this.char.update(dt, { speed: this.speed, grounded: true, swimming: this.anim === 'swim', vy: 0, sprint: this.speed > 9 });
    }
    if (this.bubT > 0 && (this.bubT -= dt) <= 0) this.tag.classList.remove('talk');
  }
  remove() { if (this.ride) this.net.g.scene.remove(this.ride.root); this.char.root.removeFromParent(); this.tag.remove(); }
  // riding along in someone's truck: seat code = driverId * 8 + seat. Returns true while seated in a truck we can see.
  ridingAlong(code) {
    const net = this.net, g = net.g, ch = this.char;
    let body = null, K = TRUCK.K, S = null;
    if (code != null && !this.rideId) {
      const hostId = Math.floor(code / 8);
      const host = hostId === net.me?.id ? (seatsOf(g.garage.cur?.spec).length ? g.garage.cur : null) : null;
      if (host) { body = host.m.body; K = host.K; S = host.spec; }
      else { const r = net.remotes.get(hostId); if (seatsOf(r?.ride?.S).length) { body = r.ride.m.body; K = r.ride.K; S = r.ride.S; } }
      if (body && ch.root.parent !== body) {
        seatIn(ch, body, K, code % 8, S);
        if (hostId === net.me?.id) g.hud?.chat(`${this.name} hopped on with you! 🏁`, 'good');
      }
    }
    if (!body && ch.root.parent !== g.scene && !this.rideId) {   // got out (or the truck went away): back on their feet
      g.scene.add(ch.root); ch.root.scale.setScalar(1); ch.seated = false; ch.ride = null;
    }
    this.seat = body ? code : null;
    return !!body;
  }
}

export class Net {
  constructor(g) {
    this.g = g;
    this.ws = null; this.world = null; this.me = null; this.remotes = new Map();
    this.team = new Set();   // teammates' ids (learn: game/team.js)
    this.tags = document.createElement('div'); this.tags.id = 'mp-tags'; document.body.appendChild(this.tags);
    this.sendT = 0; this.lastSent = null; this.t0 = performance.now();
    this.peers = new Map();             // id -> { pc, audio, src, panner, gain }
    this.mic = null; this.micTrack = null; this.voiceOn = false; this.talking = false; this.ac = null;
    this.tagT = 0; this.lastTag = '';
    this.status = 'offline'; this.onStatus = () => {};
    this.v = new THREE.Vector3();
  }
  now() { return (performance.now() - this.t0) / 1000; }
  get online() { return this.ws?.readyState === 1 && !!this.me; }
  count() { return this.remotes.size + (this.me ? 1 : 0); }

  connect({ name = '', look = {}, grown = false, nk = '', voice = true } = {}) {
    this.disconnect();
    return new Promise((resolve) => {
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${location.host}${location.pathname.replace(/[^/]*$/, '')}mp`);
      this.ws = ws; this.setStatus('connecting');
      const p = this.g.controller.pos;
      ws.onopen = () => ws.send(JSON.stringify({ t: 'join', name, look, grown, nk, voice, tag: this.myTag(), x: p.x, y: p.y, z: p.z }));
      ws.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch { return; } this.handle(m, resolve); };
      ws.onclose = () => { if (this.ws === ws) { this.clear(); this.setStatus('offline'); resolve?.({ ok: false, why: 'Could not reach the server.' }); } };
      ws.onerror = () => {};
    });
  }
  disconnect() {
    this.ptt(false);
    for (const id of [...this.peers.keys()]) this.dropPeer(id);
    if (this.ws) { const ws = this.ws; this.ws = null; try { ws.close(); } catch {} }
    this.clear(); this.setStatus('offline');
  }
  clear() {
    for (const r of this.remotes.values()) r.remove();
    this.remotes.clear();
    for (const id of [...this.peers.keys()]) this.dropPeer(id);
    this.me = null; this.world = null;
  }
  setStatus(s) { this.status = s; this.onStatus(s); }
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }

  handle(m, resolve) {
    const now = this.now();
    switch (m.t) {
      case 'denied': this.ws?.close(); resolve?.({ ok: false, why: m.why }); break;
      case 'welcome':
        this.me = { id: m.id, name: m.name }; this.world = 'realm'; this.phrases = m.phrases; this.emotes = m.emotes;
        this.grown = !!m.grown; this.voiceAllowed = !!m.voice; this.textAllowed = !!m.text; this.voiceOn = this.voiceAllowed && this.wantVoice !== false;
        for (const p of m.players) { const r = new Remote(this, p); r.push(now, [p.x, p.y, p.z, p.yaw, p.anim, p.ride, p.seat]); r.tag.classList.toggle('mic', r.voice); this.remotes.set(p.id, r); }
        if (m.hour != null) this.g.sky.hour = m.hour;
        if (m.records) this.g.trails?.setRecords(m.records, m.weekRecords);
        for (const f of m.fires || []) this.g.crafting.spawnFire(f.x, f.z, f.left, true);
        this.setStatus('online');
        this.syncPeers();
        resolve?.({ ok: true, name: m.name, grown: this.grown });
        break;
      case 'join': if (!this.remotes.has(m.p.id)) { const r = new Remote(this, m.p); r.push(now, [m.p.x, m.p.y, m.p.z, m.p.yaw, m.p.anim, m.p.ride, m.p.seat]); this.remotes.set(m.p.id, r); r.tag.classList.toggle('mic', r.voice); this.g.hud?.chat(`${m.p.name} joined the world.`, 'dim'); this.onStatus(this.status); this.syncPeers(); } break;
      case 'leave': { const r = this.remotes.get(m.id); if (r) { this.g.hud?.chat(`${r.name} left.`, 'dim'); r.remove(); this.remotes.delete(m.id); this.dropPeer(m.id); this.onStatus(this.status); } break; }
      case 'snap': for (const s of m.p) { const r = this.remotes.get(s[0]); if (r) r.push(now, s.slice(1)); } break;
      case 'look': this.remotes.get(m.id)?.build(m.look); break;
      case 'tag': this.remotes.get(m.id)?.setTag(m.tag); break;
      case 'talk': this.remotes.get(m.id)?.tag.classList.toggle('talking', !!m.on); break;
      case 'emote': if (m.id === this.me?.id) this.g.character.emote?.(m.e); else this.remotes.get(m.id)?.emote(m.e); break;
      case 'say': {
        const who = m.id === this.me?.id ? 'You' : this.remotes.get(m.id)?.name;
        if (m.id !== this.me?.id) this.remotes.get(m.id)?.say(m.text);
        this.g.hud?.chat(`${who}: ${m.text}`, 'say');
        break;
      }
      case 'voice': { const r = this.remotes.get(m.id); if (r) { r.voice = m.on; r.tag.classList.toggle('mic', m.on); if (!m.on) r.tag.classList.remove('talking'); } this.syncPeers(); break; }
      case 'rtc': this.onRtc(m.from, m.d); break;
      case 'fire': this.g.crafting.spawnFire(m.x, m.z, m.left, true); break;
      case 'party': if (m.e === 'work') this.g.projects?.help(m.pts, this.remotes.get(m.from)?.name); else this.g.team?.onMessage(m); break;
      case 'race': this.g.trails?.onNet(m); break;
      case 'time': {
        const s = this.g.sky; let d = m.hour - s.hour; d = ((d % 24) + 36) % 24 - 12;
        if (m.skip || Math.abs(d) > 0.05) s.hour = m.hour;
        if (m.skip) this.g.hud?.chat(`${m.skip === this.me?.name ? 'You' : m.skip} moved the clock on… ${s.clockText()}`, 'dim');
        break;
      }
    }
  }

  // ------------------------------------------------------------------ per frame
  update(dt) {
    if (!this.ws) return;
    const now = this.now();
    for (const r of this.remotes.values()) r.update(dt, now);
    // send my state 10x a second
    this.sendT -= dt;
    if (this.online && this.sendT <= 0) {
      this.sendT = 0.1;
      const g = this.g, c = g.controller, ride = g.garage?.cur;
      const P = ride?.pos || c.pos;
      const tp = this.lastSent && (Math.hypot(P.x - this.lastSent.x, P.z - this.lastSent.z) > 12 || Math.abs(P.y - this.lastSent.y) > 50);   // a jump (door, Go to, waystone), not running
      this.send({ t: 's', x: P.x, y: P.y, z: P.z, yaw: ride ? ride.yaw ?? c.facing : c.facing, anim: c.swimming ? 'swim' : 'walk', ride: ride?.id || null, seat: this.seatCode ?? undefined, rd: ride?.spec.kind === 'truck' && g.radio?.ch >= 0 ? g.radio.ch : undefined, tp: tp || undefined });
      this.lastSent = { x: P.x, y: P.y, z: P.z };
    }
    // my name-tag status (at school / free adventure), when it changes
    if (this.online && (this.tagT -= dt) <= 0) {
      this.tagT = 2;
      const t = this.myTag(), k = JSON.stringify(t);
      if (k !== this.lastTag) { this.lastTag = k; this.send({ t: 'tag', tag: t }); }
    }
    this.placeTags();
    this.updateVoice();
  }
  myTag() {
    const g = this.g, L = g.learner;
    const Q0 = g.quests, q0 = Q0?.tracked && Q0.state[Q0.tracked]?.status === 'active' ? Q0.tracked : null;
    if (g.adventure || !L) return { s: 'adv', qid: q0, qs: q0 ? Q0.state[q0].step : null };
    const tr = L.trail(), st = g.guide?.study?.();
    const Q = g.quests, qid = Q?.tracked && Q.state[Q.tracked]?.status === 'active' ? Q.tracked : null;
    return { s: st?.active ? 'school' : 'free', lv: L.scholarLevel, dn: tr.reduce((a, t) => a + Math.min(t.done, t.goal), 0), of: tr.reduce((a, t) => a + t.goal, 0), qid, qs: qid ? Q.state[qid].step : null };
  }
  placeTags() {
    const cam = this.g.camera, W = innerWidth, H = innerHeight;
    for (const r of this.remotes.values()) {
      this.v.copy(r.pos); this.v.y += 2.5;
      const d = this.v.distanceTo(cam.position);
      this.v.project(cam);
      const vis = !r.hidden && this.v.z < 1 && d < 160 && Math.abs(this.v.x) < 1.1 && Math.abs(this.v.y) < 1.1;
      r.tag.style.display = vis ? '' : 'none';
      if (vis) r.tag.style.transform = `translate(${((this.v.x + 1) / 2) * W}px, ${((1 - this.v.y) / 2) * H}px) translate(-50%, -100%) scale(${Math.max(0.6, Math.min(1, 40 / d))})`;
    }
  }

  // ------------------------------------------------------------------ riding along in someone's truck
  candidates(px, pz, out) {
    if (!this.online || this.g.passenger) return;
    for (const r of this.remotes.values()) {
      const SE = seatsOf(r.ride?.S);
      if (!SE.length || r.hidden) continue;
      const d = Math.hypot(r.pos.x - px, r.pos.z - pz);
      if (d > 5 || r.speed > 4) continue;
      const taken = new Set([...this.remotes.values()].filter((o) => o.seat != null && Math.floor(o.seat / 8) === r.id).map((o) => o.seat % 8));
      const idx = SE.findIndex((_, i) => !taken.has(i));
      if (idx < 0) { out.push({ d: d - 2, label: `${r.name}’s ${r.ride.S.name} is full`, run: () => {} }); continue; }
      out.push({ d: d - 2.5, label: `Ride with ${r.name}`, sub: `${r.ride.S.name} · seat ${idx + 2}`, run: () => this.board(r, idx) });
    }
  }
  board(r, idx) {
    const g = this.g, c = g.controller;
    this.seatCode = r.id * 8 + idx;
    g.passenger = { id: r.id, idx };
    seatIn(g.character, r.ride.m.body, r.ride.K, idx, r.ride.S);
    if (g.character.blob) g.character.blob.visible = false;
    this.savedDist = c.distTarget; c.distTarget = r.ride.S.cam.dist; c.focusH = r.ride.S.cam.focus;
    g.hud?.chat(`You hopped on ${r.name}’s ${r.ride.S.name}. E to get out.`, 'good');
    g.hud?.sfx?.('blip');
  }
  unboard(why) {
    const g = this.g, c = g.controller, P = g.passenger;
    if (!P) return;
    const r = this.remotes.get(P.id);
    g.passenger = null; this.seatCode = null;
    const ch = g.character;
    g.scene.add(ch.root); ch.root.scale.setScalar(1); ch.seated = false; ch.ride = null;
    if (ch.blob) ch.blob.visible = true;
    const yaw = r?.yaw ?? c.facing, side = P.idx === 2 ? 1 : -1, base = r?.pos || c.pos;
    c.teleport(base.x + Math.cos(yaw) * 2.6 * -side, base.z - Math.sin(yaw) * 2.6 * -side);
    c.distTarget = this.savedDist || 7.5; c.focusH = undefined;
    if (why) g.hud?.chat(why, 'dim');
  }
  // every frame while riding along: the truck carries you, the camera follows it
  rideAlong(dt) {
    const g = this.g, c = g.controller, P = g.passenger;
    const r = this.remotes.get(P.id);
    if (!this.online || !r || !seatsOf(r.ride?.S).length) return this.unboard(r ? `${r.name} got off.` : 'The driver left.');
    if (g.character.root.parent !== r.ride.m.body) seatIn(g.character, r.ride.m.body, r.ride.K, P.idx, r.ride.S);   // the ride model was rebuilt
    // passengers earn rider XP too (riding together)
    if (r.speed > 2) { this._pxp = (this._pxp || 0) + dt; if (this._pxp >= 1) { this._pxp -= 1; g.garage._group = true; g.garage.addXP(1, false); } }
    c.pos.copy(r.pos); c.facing = r.yaw; c.vel.set(0, 0, 0);
    g.character.update(dt, { speed: 0, grounded: true, swimming: false, vy: 0, seated: true, ride: 'truck', steer: 0 });
    c.updateCamera(dt, 0);
  }

  // jump next to another player (the say menu's "Go to" buttons); the next state update is flagged as a teleport
  // teams (game/team.js does the rest)
  invite(id) { this.send({ t: 'party', e: 'invite', to: id }); }
  acceptInvite(id) { this.send({ t: 'party', e: 'accept', from: id }); }
  leaveTeam() { this.send({ t: 'party', e: 'leave' }); }
  teamStep(quest, step) { if (this.team.size) this.send({ t: 'party', e: 'step', quest, step }); }

  goTo(id) {
    const r = this.remotes.get(id), g = this.g;
    if (!r) return false;
    const a = Math.random() * Math.PI * 2, x = r.pos.x + Math.cos(a) * 6, z = r.pos.z + Math.sin(a) * 6;
    if (g.garage?.cur) g.garage.cur.place(x, z, r.yaw);
    else g.controller.teleport(x, z);
    g.hud?.chat(`You went to ${r.name}.`, 'good');
    return true;
  }

  // ------------------------------------------------------------------ talking (everyone: phrases; 16+: typed text too)
  sayPhrase(i) { this.send({ t: 'say', i }); }
  sayText(text) { if (this.textAllowed) this.send({ t: 'say', text }); }
  emote(e) { this.send({ t: 'emote', e }); }
  sendLook(look) { this.send({ t: 'look', look }); }

  // ------------------------------------------------------------------ proximity voice (16+ only), push to talk
  // Every 16+ player with voice on is in a small mesh with the others (they can hear people near them right away).
  // The microphone is only asked for the first time you hold Z, and it only sends while Z is held.
  async setVoice(on) {
    this.wantVoice = on;
    if (!this.voiceAllowed) return false;
    if (!on) { this.ptt(false); if (this.mic) { this.mic.getTracks().forEach((t) => t.stop()); this.mic = null; this.micTrack = null; } }
    this.voiceOn = on;
    this.send({ t: 'voice', on });
    this.syncPeers();
    return on;
  }
  async getMic() {
    if (this.micTrack) return this.micTrack;
    if (this._micP) return this._micP;
    this._micP = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      .then((m) => { this.mic = m; this.micTrack = m.getAudioTracks()[0]; this.micTrack.enabled = false; for (const P of this.peers.values()) P.sender?.replaceTrack(this.micTrack).catch(() => {}); return this.micTrack; })
      .catch(() => { this.g.hud?.chat('The microphone was blocked, so you can listen but not talk. Allow the mic in your browser to talk.', 'warn'); return null; })
      .finally(() => { this._micP = null; });
    return this._micP;
  }
  // hold to talk
  async ptt(on) {
    if (on && (!this.online || !this.voiceAllowed || !this.voiceOn)) return;
    if (on === this.talking) return;
    this.talking = on;
    if (on) { this.audio(); const t = await this.getMic(); if (!t) { this.talking = false; this.onTalk?.(); return; } t.enabled = this.talking; }
    else if (this.micTrack) this.micTrack.enabled = false;
    this.send({ t: 'talk', on: this.talking });
    this.onTalk?.();
  }
  audio() {
    if (!this.ac) this.ac = new AudioContext();
    if (this.ac.state === 'suspended') this.ac.resume();
    return this.ac;
  }
  // a call exists between me and every other 16+ player who also has voice on; the lower id starts it
  syncPeers() {
    if (!this.me) return;
    for (const r of this.remotes.values()) {
      const want = this.voiceAllowed && this.voiceOn && r.grown && r.voice;
      if (want && !this.peers.has(r.id) && this.me.id < r.id) this.call(r.id);
      if (!want && this.peers.has(r.id)) this.dropPeer(r.id);
    }
  }
  peer(id, init) {
    let P = this.peers.get(id);
    if (P) return P;
    const pc = new RTCPeerConnection({ iceServers: STUN });
    P = { pc };
    this.peers.set(id, P);
    if (init) { const tr = pc.addTransceiver('audio', { direction: 'sendrecv' }); P.sender = tr.sender; if (this.micTrack) tr.sender.replaceTrack(this.micTrack).catch(() => {}); }
    pc.onicecandidate = (e) => e.candidate && this.send({ t: 'rtc', to: id, d: { ice: e.candidate } });
    pc.ontrack = (e) => {
      const stream = e.streams[0] || new MediaStream([e.track]);
      // Chrome only feeds a remote stream into WebAudio while a (muted) media element plays it
      const el = new Audio(); el.muted = true; el.srcObject = stream; el.play().catch(() => {});
      const ac = this.audio();
      const src = ac.createMediaStreamSource(stream);
      const panner = new PannerNode(ac, { panningModel: 'HRTF', distanceModel: 'linear', refDistance: 4, maxDistance: VOICE_RANGE, rolloffFactor: 1 });
      const gain = ac.createGain(); gain.gain.value = 1.4;
      src.connect(gain).connect(panner).connect(ac.destination);
      Object.assign(P, { el, src, panner, gain });
    };
    pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) this.dropPeer(id); };
    return P;
  }
  async call(id) {
    const { pc } = this.peer(id, true);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    this.send({ t: 'rtc', to: id, d: { sdp: pc.localDescription } });
  }
  async onRtc(from, d) {
    if (!d || !this.voiceOn || !this.remotes.get(from)?.grown) return;
    const P = this.peer(from, false), pc = P.pc;
    try {
      if (d.sdp) {
        await pc.setRemoteDescription(d.sdp);
        if (d.sdp.type === 'offer') {
          // answer able to send too, so the mic can be switched on later without renegotiating
          const tr = pc.getTransceivers()[0];
          if (tr) { tr.direction = 'sendrecv'; P.sender = tr.sender; if (this.micTrack) await tr.sender.replaceTrack(this.micTrack); }
          const a = await pc.createAnswer(); await pc.setLocalDescription(a); this.send({ t: 'rtc', to: from, d: { sdp: pc.localDescription } });
        }
      } else if (d.ice) await pc.addIceCandidate(d.ice);
    } catch {}
  }
  dropPeer(id) {
    const P = this.peers.get(id);
    if (!P) return;
    try { P.pc.close(); } catch {}
    try { P.src?.disconnect(); P.el && (P.el.srcObject = null); } catch {}
    this.peers.delete(id);
  }
  updateVoice() {
    if (!this.peers.size || !this.ac) return;
    const cam = this.g.camera, L = this.ac.listener, t = this.ac.currentTime;
    const f = new THREE.Vector3(); cam.getWorldDirection(f);
    if (L.positionX) {
      L.positionX.setValueAtTime(cam.position.x, t); L.positionY.setValueAtTime(cam.position.y, t); L.positionZ.setValueAtTime(cam.position.z, t);
      L.forwardX.setValueAtTime(f.x, t); L.forwardY.setValueAtTime(f.y, t); L.forwardZ.setValueAtTime(f.z, t);
      L.upX.setValueAtTime(0, t); L.upY.setValueAtTime(1, t); L.upZ.setValueAtTime(0, t);
    }
    for (const [id, P] of this.peers) {
      const r = this.remotes.get(id);
      if (!r || !P.panner) continue;
      P.panner.positionX.setValueAtTime(r.pos.x, t); P.panner.positionY.setValueAtTime(r.pos.y + 1.6, t); P.panner.positionZ.setValueAtTime(r.pos.z, t);
      r.tag.classList.toggle('near', r.pos.distanceTo(this.g.controller.pos) < VOICE_RANGE);
    }
  }
}
