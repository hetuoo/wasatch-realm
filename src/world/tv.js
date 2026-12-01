// hetu tv in the family home: the TVs play the same channels as hetuu.net/tv, live, at the same moment.
// The guide comes through our server (/api/tv, server/ai-proxy.mjs); each channel is a loop of shows counted from a
// fixed start (epoch), so where we are in the loop is just (now - epoch) % cycle, exactly like the hetu tv page.
// The shows stream from archive.org into a <video> laid over the TV's screen in the room (archive.org doesn't allow
// its video to be drawn into WebGL, so the video sits on top of the canvas, warped with a CSS matrix to the four
// projected corners of the screen: it looks painted on, from any angle).
// The remote: channel up/down, the channel list, volume, power. Keys while it's open: ↑/↓ or PageUp/PageDown channel,
// M mute, Esc closes. Leaving the room turns the TV off.
import * as THREE from 'three';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const VW = 640, VH = 480;   // the video element's own size (4:3, like the old shows); the matrix scales it

export class HetuTV {
  constructor(g) {
    this.g = g;
    this.on = false; this.ch = 0; this.vol = 0.7; this.muted = false;
    this.guide = null; this.skew = 0;
    this.box = document.createElement('div');
    this.box.id = 'tvscreen';
    this.box.innerHTML = `<video playsinline preload="auto"></video><div class="tv-static"></div><div class="tv-bug"></div>`;
    const hud = document.getElementById('hud');   // over the 3D view, under the HUD
    if (hud) hud.before(this.box); else document.body.appendChild(this.box);
    this.video = this.box.querySelector('video');
    this.staticEl = this.box.querySelector('.tv-static');
    this.bug = this.box.querySelector('.tv-bug');
    this.video.addEventListener('playing', () => this.box.classList.remove('tuning'));
    this.video.addEventListener('waiting', () => this.box.classList.add('tuning'));
    this.video.addEventListener('ended', () => this.tune(this.ch, true));
    this.video.addEventListener('error', () => { if (this.on) setTimeout(() => this.tune(this.ch, true), 2500); });
    this.panel = document.createElement('div');
    this.panel.id = 'tvremote';
    document.body.appendChild(this.panel);
    this.remoteOpen = false;
    addEventListener('keydown', (e) => this.onKey(e), true);
    this._v = new THREE.Vector3();
  }

  get screen() { return this.g.interiors?.cur?.screens?.[0] || null; }
  // ---- one TV for everyone: each room's TV is on (and on the same channel) for the whole family (server/mp.mjs 'tvs')
  get key() { return this.g.interiors?.cur?.h?.seed ?? null; }
  share() { const k = this.key; if (k == null) return; (this.shared ||= {})[k] = { on: this.on, ch: this.ch }; if (this.g.net?.online) this.g.net.send({ t: 'tvs', k, on: this.on, ch: this.ch }); }
  onShared(m) {   // someone else changed a TV (or the server told us how they all are when we joined)
    (this.shared ||= {})[m.k] = { on: !!m.on, ch: m.ch | 0 };
    if (m.k === this.key) this.applyShared();
  }
  applyShared() {   // walking into a room (or someone changed its TV): show what's on
    const st = this.shared?.[this.key]; if (!st || !this.screen) return;
    if (st.on && !this.on) { this.ch = st.ch; this.power(true, true); }
    else if (!st.on && this.on) this.power(false, true);
    else if (st.on && st.ch !== this.ch) this.tune(st.ch, false, true);
  }

  async loadGuide() {
    if (this.guide && Date.now() - this.guide.t < 10 * 60 * 1000) return this.guide;
    const r = await fetch('/api/tv', { cache: 'no-store' });
    if (!r.ok) throw new Error('guide ' + r.status);
    const j = await r.json();
    this.skew = j.now - Date.now() / 1000;   // our server's clock, so every TV in the family is on the same frame
    this.guide = { ...j, t: Date.now() };
    return this.guide;
  }
  now() { return Date.now() / 1000 + this.skew; }
  // which show is on channel i right now, and how far into it
  at(i) {
    const c = this.guide.channels[i];
    if (!c || !c.cycle) return null;
    let pos = (this.now() - this.guide.epoch) % c.cycle;
    for (const s of c.segments) { if (pos < s.dur) return { seg: s, off: pos }; pos -= s.dur; }
    return { seg: c.segments[0], off: 0 };
  }

  remote() {
    if (!this.screen) return;
    if (!this.on) this.power(true);
    this.openRemote();
  }
  async power(on, quiet = false) {   // quiet: following the shared state (don't send it back out)
    const g = this.g;
    if (on === this.on) return;
    this.on = on;
    if (!quiet) this.share();
    if (!on) {
      this.video.pause(); this.video.removeAttribute('src'); this.video.load();
      this.box.style.display = 'none';
      this.closeRemote();
      g.hud.sfx?.('blip');
      return;
    }
    this.box.style.display = 'block';
    this.box.classList.add('tuning');
    this.bug.textContent = 'hetu tv';
    g.hud.sfx?.('blip');
    try { await this.loadGuide(); }
    catch { this.bug.textContent = 'No signal… (hetu tv is off the air)'; return; }
    if (!this.on) return;
    if (this.ch >= this.guide.channels.length) this.ch = 0;
    this.tune(this.ch);
  }
  // put channel i on (keep: same channel, the next show: no banner, no static burst)
  tune(i, keep = false, quiet = false) {
    if (!this.on || !this.guide) return;
    const n = this.guide.channels.length;
    const was = this.ch;
    this.ch = ((i % n) + n) % n;
    if (!quiet && !keep && was !== this.ch) this.share();
    const c = this.guide.channels[this.ch], now = this.at(this.ch);
    if (!now) return;
    if (!keep) { this.box.classList.add('tuning'); this.g.hud.sfx?.('blip'); }
    const v = this.video, start = now.seg.from + now.off;
    this.cur = { seg: now.seg, end: now.seg.from + now.seg.dur, start, t0: performance.now() };
    if (v.dataset.src !== now.seg.src) { v.dataset.src = now.seg.src; v.src = now.seg.src; }
    const go = () => { try { v.currentTime = start; } catch {} v.play().catch(() => {}); };
    if (v.readyState >= 1) go(); else v.addEventListener('loadedmetadata', go, { once: true });
    this.applyVolume();
    this.banner = { text: `CH ${this.ch + 2} · ${c.name}`, sub: now.seg.title, t: performance.now() };
    this.bug.innerHTML = `<b>${this.ch + 2}</b> ${esc(c.name)}<span>${esc(now.seg.title)}</span>`;
    this.bug.classList.add('show'); clearTimeout(this._bugT); this._bugT = setTimeout(() => this.bug.classList.remove('show'), 4500);
    if (this.remoteOpen) this.drawRemote();
  }
  applyVolume(dist = 0) {
    const fall = Math.max(0.15, 1 - dist / 30);
    this.video.muted = this.muted;
    this.video.volume = Math.max(0, Math.min(1, this.vol * fall));
  }

  // ---------------------------------------------------------------- the remote
  openRemote() {
    this.remoteOpen = true;
    this.g.controller.enabled = false;   // the arrows change channels while it's open, and don't get you off the couch
    document.exitPointerLock?.();
    this.drawRemote();
    this.panel.style.display = 'block';
  }
  closeRemote() {
    if (!this.remoteOpen) return;
    this.remoteOpen = false;
    this.panel.style.display = 'none';
    this.g.controller.enabled = true;
    this.g.relock?.();
  }
  drawRemote() {
    const G = this.guide, chs = G?.channels || [];
    const now = G ? this.at(this.ch) : null;
    this.panel.innerHTML = `<div class="tvr-head"><span>📺 hetu tv</span><button class="x" title="Close the remote (Esc)">✕</button></div>
      <div class="tvr-now">${G ? `<b>CH ${this.ch + 2}</b> ${esc(chs[this.ch]?.name || '')}<small>${esc(now?.seg.title || '')}</small>` : 'Tuning in…'}</div>
      <div class="tvr-keys">
        <button data-a="down" title="Channel down (↓)">◂ CH</button>
        <button data-a="up" title="Channel up (↑)">CH ▸</button>
        <button data-a="vdown" title="Quieter">🔉</button>
        <button data-a="mute" title="Mute (M)">${this.muted ? '🔇' : '🔊'}</button>
        <button data-a="vup" title="Louder">🔊+</button>
        <button data-a="off" class="off" title="Turn the TV off">⏻ Off</button>
      </div>
      <div class="tvr-list">${chs.map((c, i) => `<button data-ch="${i}" class="${i === this.ch ? 'on' : ''}" title="${esc(c.about || '')}"><b>${i + 2}</b>${esc(c.name)}</button>`).join('')}</div>
      <div class="tvr-tip">↑ ↓ change channel · Esc to watch · move to get up</div>`;
    const P = this.panel;
    P.querySelector('.x').onclick = () => this.closeRemote();
    P.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => this.act(b.dataset.a)));
    P.querySelectorAll('[data-ch]').forEach((b) => (b.onclick = () => this.tune(+b.dataset.ch)));
  }
  act(a) {
    if (a === 'up') this.tune(this.ch + 1);
    else if (a === 'down') this.tune(this.ch - 1);
    else if (a === 'vup') { this.vol = Math.min(1, this.vol + 0.15); this.muted = false; this.applyVolume(); this.drawRemote(); }
    else if (a === 'vdown') { this.vol = Math.max(0, this.vol - 0.15); this.applyVolume(); this.drawRemote(); }
    else if (a === 'mute') { this.muted = !this.muted; this.applyVolume(); this.drawRemote(); }
    else if (a === 'off') this.power(false);
  }
  onKey(e) {
    if (!this.remoteOpen) return;
    const map = { ArrowUp: 'up', PageUp: 'up', ArrowRight: 'up', ArrowDown: 'down', PageDown: 'down', ArrowLeft: 'down', KeyM: 'mute' };
    if (e.code === 'Escape' || e.code === 'KeyE') { this.closeRemote(); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (map[e.code]) { this.act(map[e.code]); e.preventDefault(); e.stopImmediatePropagation(); }
  }
  leaveRoom() { this.power(false, true); }   // the TV stays on for everyone else; it just goes dark on your screen

  // ---------------------------------------------------------------- every frame: paint the video onto the screen
  update() {
    if (!this.on) return;
    const S = this.screen, g = this.g;
    if (!S) { this.power(false); return; }
    const cam = g.camera, W = innerWidth, H = innerHeight, pts = [];
    for (const c of S.world) {
      const v = this._v.copy(c).project(cam);
      if (v.z > 1 || v.z < -1) { this.box.style.visibility = 'hidden'; return; }
      pts.push([(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]);
    }
    // seen from behind (the far side of the wall) -> hide
    const [a, b, c] = pts, cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (cross <= 0) { this.box.style.visibility = 'hidden'; return; }
    this.box.style.visibility = 'visible';
    this.box.style.transform = matrix3d(VW, VH, pts);
    const p = g.controller.pos, mid = S.world[0].clone().add(S.world[2]).multiplyScalar(0.5);
    this.applyVolume(Math.hypot(p.x - mid.x, p.z - mid.z));
    // stay on the live moment: if the stream was slow to start (or stalled), jump to where the show is now
    const v = this.video, C = this.cur;
    if (C && v.readyState >= 1 && !v.seeking) {
      const want = C.start + (performance.now() - C.t0) / 1000;
      if (Math.abs(v.currentTime - want) > 8 && want < C.end) { try { v.currentTime = want; } catch {} if (v.paused) v.play().catch(() => {}); }
    }
    // the show ran out (a segment ends partway through a file when there are breaks): on to the next one
    if (C && v.currentTime >= C.end - 0.2 && !v.paused) this.tune(this.ch, true);
  }
}

// CSS matrix3d that maps the rectangle (0,0)-(w,h) onto four screen points (top-left, top-right, bottom-right,
// bottom-left): a projective transform, solved from the two quads
function matrix3d(w, h, [p0, p1, p2, p3]) {
  const adj = (m) => [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4], m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5], m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]];
  const mm = (a, b) => { const c = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let s = 0; for (let k = 0; k < 3; k++) s += a[3 * i + k] * b[3 * k + j]; c[3 * i + j] = s; } return c; };
  const mv = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
  const basis = (q) => { const m = [q[0][0], q[1][0], q[2][0], q[0][1], q[1][1], q[2][1], 1, 1, 1], v = mv(adj(m), [q[3][0], q[3][1], 1]); return mm(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]); };
  const s = basis([[0, 0], [w, 0], [w, h], [0, h]]), d = basis([p0, p1, p2, p3]);
  const t = mm(d, adj(s)).map((x, _, arr) => x / arr[8]);
  return `matrix3d(${[t[0], t[3], 0, t[6], t[1], t[4], 0, t[7], 0, 0, 1, 0, t[2], t[5], 0, t[8]].map((x) => x.toFixed(8)).join(',')})`;
}
