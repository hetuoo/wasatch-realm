// Tag! A family tag game, online (server/mp.mjs runs it and decides every tag, so nobody's lag cheats anyone).
//   Start one anywhere (T menu -> 🏷️ Start a tag game here): a ring appears on the ground around you, for everyone.
//   Others walk into the ring and press E to join; the starter presses E to start when 2+ are in. 5-second countdown,
//   a random player is It. It tags runners by catching them (the server checks who's within reach); the new It counts
//   to 3 (frozen 2 s) and can't tag straight back for 3 s. Stay inside the ring. 3-minute rounds: the least time spent
//   as It wins. Leave from the T menu, or walk out of the ring before it starts.
import * as THREE from 'three';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export class TagGame {
  constructor(g) {
    this.g = g;
    this.games = new Map();     // id -> { ...server summary, obj: ring mesh group }
    this.mine = null;           // the game I'm in
    this.frozenUntil = 0;
    this.hud = document.createElement('div'); this.hud.id = 'taghud';
    document.body.appendChild(this.hud);
    this.mark = makeMarker();   // the red "IT" cone above whoever is It
    g.scene.add(this.mark); this.mark.visible = false;
  }
  get net() { return this.g.net; }
  get myId() { return this.net?.me?.id; }
  nameOf(id) { return id === this.myId ? 'You' : this.net.remotes.get(id)?.name || 'Someone'; }
  posOf(id) { if (id === this.myId) return this.g.controller.pos; return this.net.remotes.get(id)?.pos || null; }

  // ---------------------------------------------------------------- actions
  canStart() { return this.net?.online && !this.mine && !this.g.room; }
  start() {
    const g = this.g;
    if (!this.net?.online) { g.hud.chat('Tag needs at least 2 players online. Ask someone in the family to hop on!', 'dim'); return; }
    if (g.room) { g.hud.chat('Head outside to start a tag game!', 'dim'); return; }
    if (this.mine) { g.hud.chat('You’re already in a tag game.', 'dim'); return; }
    this.net.send({ t: 'tg', e: 'new' });
  }
  join(G) { this.net.send({ t: 'tg', e: 'join', id: G.id }); }
  begin() { this.net.send({ t: 'tg', e: 'start' }); }
  leave() { if (this.mine) this.net.send({ t: 'tg', e: 'leave' }); }

  // ---------------------------------------------------------------- from the server
  welcome(list) { for (const G of this.games.values()) this.drop(G.id); for (const s of list || []) this.upsert(s); }
  onMsg(m) {
    const g = this.g;
    if (m.e === 'game') {
      const was = this.games.get(m.g.id), inNow = m.g.players.includes(this.myId), wasIn = this.mine === m.g.id;
      const G = this.upsert(m.g);
      if (inNow && !wasIn) { this.mine = G.id; g.hud.chat(G.host === this.myId ? '🏷️ Tag game ready! Others can join at the ring. Press E at the flag to start when 2+ are in.' : `🏷️ You joined ${this.nameOf(G.host)}’s tag game!`, 'good'); g.hud.sfx?.('blip'); }
      if (!inNow && wasIn) { this.mine = null; g.hud.chat('You left the tag game.', 'dim'); }
      if (!was && !inNow && G.host !== this.myId) g.hud.chat(`🏷️ ${this.nameOf(G.host)} started a tag game! Find the ring and press E at the flag to join.`, 'quest');
      if (inNow && G.state === 'count' && was?.state !== 'count') { g.hud.sfx?.('quest'); this.leaveRide(); }
      if (inNow && G.state === 'run' && was?.state !== 'run') {
        g.hud.sfx?.('fanfare');
        if (G.it === this.myId) this.becameIt(null); else g.hud.chat(`🏃 Go! ${this.nameOf(G.it)} is It. RUN!`, 'quest');
      }
    } else if (m.e === 'tagged') {
      const G = this.games.get(m.id); if (!G) return;
      G.it = m.it;
      if (this.mine !== G.id) return;
      if (m.it === this.myId) this.becameIt(m.by);
      else if (m.by === this.myId) { g.hud.chat(`🏷️ You tagged ${this.nameOf(m.it)}! RUN!`, 'good'); g.hud.sfx?.('get'); }
      else g.hud.chat(`🏷️ ${this.nameOf(m.by)} tagged ${this.nameOf(m.it)}!`, 'dim');
    } else if (m.e === 'end') {
      const G = this.games.get(m.id), mine = this.mine === m.id;
      this.drop(m.id);
      if (!mine) return;
      this.mine = null; this.g.controller.enabled = true;
      if (m.results?.length) this.showResults(m.results);
      else if (m.why) g.hud.chat(`🏷️ Tag game over. ${m.why}`, 'dim');
    }
  }
  becameIt(by) {
    const g = this.g;
    this.frozenUntil = performance.now() + 2000;   // count to 3, then chase
    g.hud.chat(by != null ? `🏷️ ${this.nameOf(by)} tagged you! You’re It! Count to 3…` : '🏷️ You’re It! Count to 3…', 'quest');
    g.hud.sfx?.('miss');
    document.body.classList.remove('tag-flash'); void document.body.offsetWidth; document.body.classList.add('tag-flash');
  }
  leaveRide() { const g = this.g; if (g.garage?.driving) g.garage.exit(); if (g.passenger) g.net.unboard?.(); }
  showResults(rs) {
    const g = this.g, me = this.myId, best = rs[0]?.ms;
    const won = rs.filter((r) => r.ms === best).some((r) => r.id === me);
    this.hud.innerHTML = `<div class="tg-end"><b>🏷️ Tag is over!</b><ol>${rs.map((r) => `<li class="${r.id === me ? 'me' : ''}">${r.ms === best ? '🏆 ' : ''}${esc(r.id === me ? 'You' : r.name)} <small>It for ${mmss(r.ms)}</small></li>`).join('')}</ol><small>Least time as It wins!</small></div>`;
    this.hud.style.display = 'block';
    clearTimeout(this._endT); this._endT = setTimeout(() => { this.hud.style.display = 'none'; }, 9000);
    g.hud.sfx?.('fanfare');
    if (won) { g.player.add('coins', 15); g.hud.chat('🏆 You won tag! (+15 coins)', 'good'); }
    else g.hud.chat('🏷️ Good game! Play again from the T menu.', 'dim');
  }

  // ---------------------------------------------------------------- rings in the world
  upsert(s) {
    let G = this.games.get(s.id);
    if (!G) { G = { ...s }; G.obj = this.ring(s); this.g.scene.add(G.obj); this.games.set(s.id, G); }
    else Object.assign(G, s);
    G.recvAt = performance.now();
    G.obj.userData.mat.color.set(G.state === 'run' ? 0xff4a3a : G.state === 'count' ? 0xffa83a : 0xffd84a);
    return G;
  }
  drop(id) { const G = this.games.get(id); if (!G) return; this.g.scene.remove(G.obj); G.obj.traverse((o) => o.geometry?.dispose()); this.games.delete(id); }
  ring(s) {
    const t = this.g.terrain, grp = new THREE.Group(), N = 96, pts = [];
    for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, x = s.x + Math.cos(a) * s.r, z = s.z + Math.sin(a) * s.r; pts.push(x, t.heightAt(x, z) + 0.35, z); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.9 });
    grp.add(new THREE.Line(geo, mat));
    // little glowing posts around the edge so the ring reads from far away
    const pm = new THREE.MeshBasicMaterial({ color: 0xffd84a });
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, x = s.x + Math.cos(a) * s.r, z = s.z + Math.sin(a) * s.r; const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.1, 6), pm); m.position.set(x, t.heightAt(x, z) + 0.55, z); grp.add(m); }
    // the flag at the middle: where you join and start
    const gy = t.heightAt(s.x, s.z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.2, 6), new THREE.MeshLambertMaterial({ color: 0xdddddd })); pole.position.set(s.x, gy + 1.6, s.z); grp.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.8), new THREE.MeshBasicMaterial({ map: flagTex(), side: THREE.DoubleSide })); flag.position.set(s.x + 0.66, gy + 2.75, s.z); grp.add(flag);
    grp.userData.mat = mat; grp.userData.posts = pm; grp.userData.flag = flag;
    pm.color = mat.color;   // posts follow the ring colour
    return grp;
  }

  // ---------------------------------------------------------------- E prompts (at the flag)
  candidates(px, pz, out) {
    if (!this.net?.online || this.g.room) return;
    for (const G of this.games.values()) {
      const d = Math.hypot(px - G.x, pz - G.z);
      if (d > 4) continue;
      const n = G.players.length, mine = this.mine === G.id;
      if (!mine && G.state !== 'count') out.push({ d: d - 2, label: `Join the tag game`, sub: `${n} player${n === 1 ? '' : 's'} · ${this.nameOf(G.host)}’s game`, run: () => this.join(G) });
      else if (mine && G.state === 'lobby' && G.host === this.myId) out.push({ d: d - 2, label: n >= 2 ? `Start tag! (${n} players)` : 'Waiting for someone to join…', sub: n >= 2 ? 'everyone in the ring plays' : 'others join at this flag', run: () => (n >= 2 ? this.begin() : null) });
      else if (mine && G.state === 'lobby') out.push({ d: d - 2, label: `Waiting for ${this.nameOf(G.host)} to start…`, sub: `${n} players`, run: () => {} });
    }
  }

  // ---------------------------------------------------------------- every frame
  update(dt, t) {
    const g = this.g, G = this.mine ? this.games.get(this.mine) : null;
    for (const X of this.games.values()) X.obj.userData.flag.rotation.y = Math.sin(t * 2 + X.id) * 0.3;
    // whoever's It wears the red marker
    const itPos = G?.state === 'run' ? this.posOf(G.it) : null;
    this.mark.visible = !!itPos;
    if (itPos) { this.mark.position.set(itPos.x, itPos.y + 2.9 + Math.sin(t * 5) * 0.12, itPos.z); this.mark.rotation.y = t * 2; }
    for (const r of this.net?.remotes?.values?.() || []) r.tag?.classList.toggle('it', !!G && G.state === 'run' && G.it === r.id);
    if (!G) { if (!this._endT || this.hud.querySelector('.tg-end') == null) this.hud.style.display = 'none'; return; }
    const C = g.controller, d = Math.hypot(C.pos.x - G.x, C.pos.z - G.z);
    // before it starts, walking out of the ring = leaving the game; once it's on, the ring is a wall
    if (G.state === 'lobby' && d > G.r + 8 && !g.room) { this.leave(); return; }
    if (G.state !== 'lobby' && d > G.r - 0.6) {
      const k = (G.r - 0.6) / d; C.pos.x = G.x + (C.pos.x - G.x) * k; C.pos.z = G.z + (C.pos.z - G.z) * k;
      if (!this._wallT || t - this._wallT > 3) { this._wallT = t; g.hud.chat('🏷️ Stay inside the ring!', 'dim'); }
    }
    if (G.state !== 'lobby' && (g.garage?.driving || g.passenger)) this.leaveRide();
    // the new It counts to 3 before chasing
    const frozen = performance.now() < this.frozenUntil;
    if (frozen !== this._frozen) { this._frozen = frozen; if (!g.challenge?.open && !g.workshop?.active) C.enabled = !frozen; }
    // the HUD strip
    const now = Date.now(), iAmIt = G.it === this.myId;
    let html;
    if (G.state === 'lobby') html = `<div class="tg-bar">🏷️ Tag · ${G.players.length} in the ring<small>${G.host === this.myId ? 'Press E at the flag to start' : `Waiting for ${esc(this.nameOf(G.host))} to start`}</small></div>`;
    else if (G.state === 'count') html = `<div class="tg-bar count">Get ready… <b>${Math.max(1, Math.ceil((G.goAt - now) / 1000))}</b></div>`;
    else html = `<div class="tg-bar ${iAmIt ? 'it' : ''}">${iAmIt ? (frozen ? `You’re It! Count… <b>${Math.ceil((this.frozenUntil - performance.now()) / 700)}</b>` : '🏷️ YOU’RE IT! Catch someone!') : `🏃 ${esc(this.nameOf(G.it))} is It. Run!`}<small>${mmss(G.endsAt - now)} left</small></div>`;
    if (html !== this._html) { this._html = html; this.hud.innerHTML = html; }
    this.hud.style.display = 'block';
  }
}

function makeMarker() {
  const grp = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.6, 8), new THREE.MeshBasicMaterial({ color: 0xff3a2a }));
  cone.rotation.x = Math.PI; grp.add(cone);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffe04a }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.45; grp.add(ring);
  return grp;
}
function flagTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 80; const x = c.getContext('2d');
  x.fillStyle = '#ff4a3a'; x.fillRect(0, 0, 128, 80); x.fillStyle = '#fff'; x.font = 'bold 40px sans-serif'; x.textAlign = 'center'; x.fillText('TAG', 64, 54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
