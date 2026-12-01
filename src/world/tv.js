// hetu tv in the family home: the TVs play the same channels as hetuu.net/tv, live, at the same moment.
// The guide comes through our server (/api/tv, server/ai-proxy.mjs); each channel is a loop of shows counted from a
// fixed start (epoch), so where we are in the loop is just (now - epoch) % cycle, exactly like the hetu tv page.
// The shows stream from archive.org into a <video> laid over the TV's screen in the room (archive.org doesn't allow
// its video to be drawn into WebGL, so the video sits on top of the canvas, warped with a CSS matrix to the four
// projected corners of the screen: it looks painted on, from any angle).
// The remote: channel up/down, the channel list, volume, power. Keys while it's open: ↑/↓ or PageUp/PageDown channel,
// M mute, Esc closes. Leaving the room turns the TV off.
import * as THREE from 'three';
import { STATIONS } from '../game/radio.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const VW = 640, VH = 480;
// MTV-style channels: a curated YouTube search that plays one video after another by itself (kid-filtered)
export const CHANNELS = [['🎵', 'Music Videos', 'kidz bop official music videos'], ['💃', 'Dance Party', 'just dance kids full songs'], ['🏰', 'Disney Songs', 'disney songs music video sing along'], ['📺', 'Cartoons', 'cartoons for kids full episodes'],
  ['🐭', 'Classic Toons', 'classic cartoons full episodes'], ['🦁', 'Wild Animals', 'nat geo kids animals'], ['🔬', 'Science Lab', 'scishow kids'], ['🚀', 'Space', 'space videos for kids'],
  ['⛏️', 'Minecraft', 'minecraft animation for kids'], ['🧱', 'LEGO', 'lego animation short'], ['🎨', 'Crafts', 'easy crafts for kids'], ['🎩', 'Magic', 'magic tricks for kids'], ['😂', 'Funny Animals', 'funny animals compilation for kids'], ['🦄', 'Unicorns', 'unicorn cartoon for kids']];   // the video element's own size (4:3, like the old shows); the matrix scales it

export class HetuTV {
  constructor(g) {
    this.g = g;
    this.on = false; this.ch = 0; this.vol = 0.7; this.muted = false;
    this.guide = null; this.skew = 0;
    this.box = document.createElement('div');
    this.box.id = 'tvscreen';
    this.box.innerHTML = `<video playsinline preload="auto"></video><iframe class="yt" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" title="YouTube"></iframe><div class="tv-static"></div><div class="tv-bug"></div><canvas class="viz" width="640" height="360"></canvas><button class="tv-exit">✕ Exit full screen</button>`;
    this.app = 'tv'; this.tab = 'home'; this.yt = null; this.ytAt = 0; this.results = []; this.ytPaused = false; this.full = false;
    this.chan = -1; this.music = null; this.pal = [new THREE.Color(0x8ab8ff), new THREE.Color(0xff8ad0), new THREE.Color(0xffd27a)];
    // YouTube tells us when a video ends (for the channels' autoplay) once we say we're listening
    addEventListener('message', (e) => {
      if (!/youtube(-nocookie)?\.com$/.test(new URL(e.origin || 'http://x').hostname) || e.source !== this.frame.contentWindow) return;
      let d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; }
      const st = d?.event === 'onStateChange' ? d.info : d?.info?.playerState;
      if (d?.info?.videoData?.title && this.yt && !this.yt.title) { this.yt.title = d.info.videoData.title; if (this.remoteOpen) this.drawRemote(); }
      if (st === 0 && this.app === 'yt' && performance.now() - (this._endT || 0) > 3000) { this._endT = performance.now(); this.nextYT(1); }
    });
    const hud = document.getElementById('hud');   // over the 3D view, under the HUD
    if (hud) hud.before(this.box); else document.body.appendChild(this.box);
    this.video = this.box.querySelector('video');
    this.frame = this.box.querySelector('iframe.yt');
    this.box.querySelector('.tv-exit').onclick = () => this.fullscreen(false);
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
  share() {
    const k = this.key; if (k == null) return;
    const st = { on: this.on, ch: this.ch, yt: this.app === 'yt' && this.yt ? this.yt.id : '', at: this.app === 'yt' ? Math.round(this.ytAt) : 0 };
    (this.shared ||= {})[k] = st;
    if (this.g.net?.online) this.g.net.send({ t: 'tvs', k, ...st });
  }
  onShared(m) {   // someone else changed a TV (or the server told us how they all are when we joined)
    (this.shared ||= {})[m.k] = { on: !!m.on, ch: m.ch | 0, yt: /^[\w-]{11}$/.test(m.yt || '') ? m.yt : '', at: +m.at || 0 };
    if (m.k === this.key) this.applyShared();
  }
  applyShared() {   // walking into a room (or someone changed its TV): show what's on
    const st = this.shared?.[this.key]; if (!st || !this.screen) return;
    if (st.on && !this.on) { this.ch = st.ch; this.power(true, true).then(() => { if (st.yt) this.playYT({ id: st.yt, title: '' }, st.at, true); }); return; }
    else if (!st.on && this.on) { this.power(false, true); return; }
    if (st.on && st.yt && this.yt?.id !== st.yt) { this.playYT({ id: st.yt, title: '' }, st.at, true); return; }
    if (st.on && !st.yt && this.app === 'yt') { this.backToTV(true); return; }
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
      this.stopYT(); this.stopMusic(); this.app = 'tv'; this.chan = -1; this.fullscreen(false); this.syncHole(false);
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
    if ((this.app === 'yt' || this.app === 'music') && !keep) { this.stopYT(); this.stopMusic(); this.chan = -1; this.app = 'tv'; }
    if (this.app === 'yt' || this.app === 'music') return;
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
    const fall = this.full ? 1 : Math.max(0.15, 1 - dist / 30);
    this.video.muted = this.muted;
    this.video.volume = Math.max(0, Math.min(1, this.vol * fall));
    if (this.music) this.music.el.volume = this.muted ? 0 : Math.max(0, Math.min(1, this.vol * fall));
    if (this.app === 'yt') { const v = this.muted ? 0 : Math.round(this.vol * fall * 100); if (Math.abs(v - (this._ytVol ?? -99)) >= 3) { this._ytVol = v; this.ytCmd('setVolume', [v]); } }
  }

  // ---------------------------------------------------------------- YouTube on the smart TV
  ytCmd(func, args = []) { try { this.frame.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*'); } catch {} }
  playYT(item, at = null, quiet = false) {
    if (!this.on || !item?.id) return;
    this.app = 'yt'; this.yt = item; this.ytAt = at || this.now(); this.ytPaused = false; this._ytVol = null;
    this.video.pause();
    const start = item.live ? 0 : Math.max(0, Math.floor(this.now() - this.ytAt));
    this.frame.src = `https://www.youtube-nocookie.com/embed/${item.id}?autoplay=1&enablejsapi=1&controls=0&rel=0&modestbranding=1&playsinline=1&iv_load_policy=3&disablekb=1&start=${start}&origin=${encodeURIComponent(location.origin)}`;
    this.frame.onload = () => { this.applyVolume(); setTimeout(() => this.ytCmd('playVideo'), 400); try { this.frame.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'tv', channel: 'widget' }), '*'); } catch {} };
    this.stopMusic(); this.palette(`https://i.ytimg.com/vi/${item.id}/mqdefault.jpg`);
    this.box.classList.add('ytmode'); this.box.classList.remove('tuning');
    this.bug.innerHTML = `<b>▶</b> YouTube<span>${esc(item.title || '')}</span>`; this.bug.classList.add('show'); clearTimeout(this._bugT); this._bugT = setTimeout(() => this.bug.classList.remove('show'), 4500);
    if (!quiet) this.share();
    if (this.remoteOpen) this.drawRemote();
  }
  stopYT() { if (this.frame.getAttribute('src')) { this.frame.removeAttribute('src'); try { this.frame.src = 'about:blank'; } catch {} } this.yt = null; this.box.classList.remove('ytmode'); }
  backToTV(quiet = false) { this.stopYT(); this.stopMusic(); this.chan = -1; this.app = 'tv'; if (!quiet) this.share(); this.tune(this.ch, true, true); if (this.remoteOpen) this.drawRemote(); }
  ytAllowed() { const p = this.g.profile, mode = p?.settings?.ytMode; if (this.g.adventure || p?.role === 'parent') return 'search'; return mode || (document.body.classList.contains('young') ? 'tiles' : 'search'); }
  // a channel: its search, shuffled, then one after another (YouTube says when each ends)
  async playChannel(i) {
    const n = CHANNELS.length; this.chan = ((i % n) + n) % n; const [, name, q] = CHANNELS[this.chan];
    this.bug.innerHTML = `<b>📡</b> ${esc(name)}`; this.bug.classList.add('show');
    await this.search(q, true);
    const pick = this.results.filter((r) => !r.live && r.dur && r.dur < 1500);
    this.results = (pick.length >= 3 ? pick : this.results).sort(() => Math.random() - 0.5);
    if (this.results[0]) this.playYT(this.results[0]);
  }
  // the music app: a radio station through WebAudio, so the room lights and the TV visualizer hear the real music
  playMusic(i) {
    if (!this.on) return;
    this.stopYT(); this.stopMusic(); this.video.pause(); this.app = 'music'; this.chan = -1;
    const st = STATIONS[i], el = new Audio(); el.crossOrigin = 'anonymous'; el.src = st.url; el.preload = 'none';
    const m = this.music = { i, el, an: null, data: null };
    try { const ac = (this.g.hud.audio ||= new AudioContext()); if (ac.state === 'suspended') ac.resume(); const src = ac.createMediaElementSource(el), an = ac.createAnalyser(); an.fftSize = 256; src.connect(an).connect(ac.destination); m.an = an; m.data = new Uint8Array(an.frequencyBinCount); } catch {}
    el.onerror = () => { if (this.music !== m || m.plain) return; m.plain = true; m.an = null; const e2 = new Audio(); e2.src = st.url; m.el = e2; e2.play().catch(() => {}); this.applyVolume(); };   // a station that won't share its sound: plays, lights fake the beat
    el.play().catch(() => {});
    this.box.classList.add('musicmode'); this.box.classList.remove('tuning');
    this.bug.innerHTML = `<b>🎵</b> ${esc(st.name)}<span>${esc(st.sub)}</span>`; this.bug.classList.add('show'); clearTimeout(this._bugT); this._bugT = setTimeout(() => this.bug.classList.remove('show'), 5000);
    this.pal = [new THREE.Color().setHSL(Math.random(), 0.9, 0.6), new THREE.Color().setHSL(Math.random(), 0.9, 0.6), new THREE.Color().setHSL(Math.random(), 0.9, 0.6)];
    this.applyVolume(); if (this.remoteOpen) this.drawRemote();
  }
  stopMusic() { const m = this.music; if (!m) return; try { m.el.pause(); m.el.removeAttribute('src'); m.el.load(); } catch {} this.music = null; this.box.classList.remove('musicmode'); }
  // the colours of what's on (a YouTube thumbnail can be read; archive.org video can't): for the room's smart lights
  palette(url) {
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => { try { const c = document.createElement('canvas'); c.width = 16; c.height = 9; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 16, 9); const d = x.getImageData(0, 0, 16, 9).data, cols = [];
      for (let i = 0; i < d.length; i += 4) { const col = new THREE.Color(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255), hsl = col.getHSL({}); cols.push([hsl.s * (0.3 + hsl.l), col]); }
      cols.sort((a, b) => b[0] - a[0]); this.pal = [cols[0][1], cols[8][1], cols[20][1]].map((c) => { const h = c.getHSL({}); return new THREE.Color().setHSL(h.h, Math.max(0.6, h.s), 0.55); }); } catch {} };
    img.src = url;
  }
  // how loud / which colours right now (0..1): real for the music app, a beat for videos, a flicker for old TV
  ambient(t) {
    if (!this.on) return { lvl: 0, bass: 0, pal: this.pal };
    const m = this.music;
    if (m?.an) { m.an.getByteFrequencyData(m.data); let lo = 0, all = 0; for (let i = 0; i < m.data.length; i++) { all += m.data[i]; if (i < 8) lo += m.data[i]; } return { lvl: all / m.data.length / 160, bass: lo / 8 / 255, pal: this.pal, real: true }; }
    if (this.app === 'yt' || this.app === 'music') { const b = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2 * 118 / 60)), 6); return { lvl: 0.35 + 0.25 * Math.sin(t * 1.3) + 0.4 * b, bass: b, pal: this.pal }; }
    return { lvl: 0.4 + 0.2 * Math.sin(t * 7) * Math.sin(t * 2.3), bass: 0.2, pal: [new THREE.Color(0x9ab8ff), new THREE.Color(0xffe0b0), new THREE.Color(0xb0d8ff)] };
  }
  drawViz(t) {
    const cv = this.box.querySelector('.viz'), x = cv.getContext('2d'), m = this.music; if (!m) return;
    const W2 = cv.width, H2 = cv.height; x.fillStyle = 'rgba(10,6,24,0.35)'; x.fillRect(0, 0, W2, H2);
    const n = 48; for (let i = 0; i < n; i++) {
      const v = m.an ? m.data[Math.floor(i * m.data.length / n * 0.8)] / 255 : Math.abs(Math.sin(t * 3 + i * 0.4) * Math.sin(t * 1.7 + i * 0.13)) * (0.5 + 0.5 * Math.pow(Math.max(0, Math.sin(t * 12.3)), 6));
      const h = v * H2 * 0.85, c = new THREE.Color().setHSL((i / n + t * 0.05) % 1, 0.9, 0.6);
      x.fillStyle = `#${c.getHexString()}`; x.fillRect(i * (W2 / n) + 2, H2 - h, W2 / n - 4, h);
    }
    x.fillStyle = '#fff'; x.font = 'bold 26px system-ui'; x.fillText('🎵 ' + (STATIONS[m.i]?.name || ''), 20, 40);
  }
  async search(q, quiet = false) {
    if (!quiet) this.chan = -1;
    this.ytQuery = q; this.results = []; this.searching = true; this.drawRemote();
    const kid = this.g.adventure || this.g.profile?.role === 'parent' ? 0 : 1;
    try { const r = await fetch(`/api/yt/search?q=${encodeURIComponent(q)}&kid=${kid}`, { cache: 'no-store' }); const j = await r.json(); this.results = j.items || []; this.searchErr = j.ok ? '' : j.why || 'Nothing found.'; }
    catch { this.searchErr = 'YouTube didn’t answer. Try again.'; }
    this.searching = false; this.drawRemote();
  }
  nextYT(d = 1) { if (!this.results.length) return; const i = this.results.findIndex((x) => x.id === this.yt?.id); this.playYT(this.results[(i + d + this.results.length) % this.results.length]); }

  // full screen: the picture fills the window (Esc or ✕ to go back to the room)
  fullscreen(on) {
    this.full = !!on && this.on;
    this.box.classList.toggle('full', this.full);
    if (this.full) { this.box.style.transform = 'none'; this.box.style.visibility = 'visible'; document.exitPointerLock?.(); this.closeRemote(); }
    this.applyVolume();
    this.g.hud?.sfx?.('blip');
  }

  // the hole: the TV screen in the 3D scene is drawn see-through, and the picture sits BEHIND the canvas, so anyone
  // standing in front of the TV is drawn over it (instead of the picture floating over everything)
  syncHole(want = true) {
    const S = this.screen, g = this.g;
    want = want && this.on && !!S && !this.full;
    if (want && this.hole?.userData.S !== S) { this.syncHole(false); }
    if (want && !this.hole) {
      const geo = new THREE.BufferGeometry().setFromPoints([S.world[0], S.world[1], S.world[2], S.world[0], S.world[2], S.world[3]]);
      const mat = new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }', blending: THREE.NoBlending, side: THREE.DoubleSide, toneMapped: false });
      this.hole = new THREE.Mesh(geo, mat); this.hole.userData.S = S; this.hole.frustumCulled = false; g.scene.add(this.hole);
    } else if (!want && this.hole) { g.scene.remove(this.hole); this.hole.geometry.dispose(); this.hole = null; }
    if (g.post) g.post.noBloom = !!this.hole;   // bloom would bleed light into the hole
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
    const G = this.guide, chs = G?.channels || [], young = document.body.classList.contains('young'), yt = this.ytAllowed();
    const now = G && this.app === 'tv' ? this.at(this.ch) : null;
    const nowLine = this.app === 'music' ? `<b>🎵 ${esc(STATIONS[this.music?.i]?.name || '')}</b>` : this.app === 'yt' ? `<b>${this.chan >= 0 ? '📡 ' + esc(CHANNELS[this.chan][1]) : '▶ YouTube'}</b> ${esc(this.yt?.title || '')}` : G ? `<b>CH ${this.ch + 2}</b> ${esc(chs[this.ch]?.name || '')}<small>${esc(now?.seg.title || '')}</small>` : 'Tuning in…';
    const TILES = [['🐶', 'Bluey', 'bluey full episodes'], ['🐷', 'Peppa Pig', 'peppa pig full episodes'], ['🐾', 'Paw Patrol', 'paw patrol full episodes'], ['👩‍🏫', 'Ms Rachel', 'ms rachel songs for littles'],
      ['🔢', 'Numberblocks', 'numberblocks full episodes'], ['🍉', 'Cocomelon', 'cocomelon songs'], ['🦖', 'Dinosaurs', 'dinosaur cartoon for kids'], ['🐼', 'Baby animals', 'cute baby animals for kids'],
      ['🎵', 'Kids songs', 'kids songs sing along'], ['🧸', 'Sesame Street', 'sesame street full episodes'], ['🔬', 'Science', 'science for kids'], ['🎨', 'Drawing', 'art for kids hub drawing']];
    let body = '';
    if (this.tab === 'home') body = `<div class="tvr-apps">${yt !== 'off' ? '<button data-tab="chan" data-say="Channels"><span>📡</span>Channels<small>music videos & more</small></button>' : ''}<button data-tab="tv" data-say="hetu tv"><span>📺</span>hetu tv<small>live channels</small></button><button data-tab="music" data-say="Music"><span>🎵</span>Music<small>radio + lights</small></button>${yt !== 'off' ? '<button data-tab="yt" data-say="YouTube"><span>▶️</span>YouTube<small>shows & songs</small></button>' : ''}
      <button data-a="full" data-say="Full screen"><span>⛶</span>Full screen<small>fill the window</small></button></div>`;
    else if (this.tab === 'chan') body = `<div class="tvr-tiles chans">${CHANNELS.map(([ic, n], i) => `<button data-chan="${i}" class="${this.chan === i ? 'on' : ''}" data-say="${esc(n)}"><span>${ic}</span>${esc(n)}</button>`).join('')}</div><p class="tvr-note">Channels play one video after another, like real TV. ◂ CH ▸ to flip.</p>`;
    else if (this.tab === 'music') body = `<div class="tvr-list">${STATIONS.map((st, i) => (young && st.key === 2 ? '' : `<button data-mus="${i}" class="${this.music?.i === i ? 'on' : ''}" data-say="${esc(st.name)}"><b>${esc(st.era)}</b>${esc(st.name)}</button>`)).join('')}</div><p class="tvr-note">The room’s Cinematic lights dance to the music.</p>`;
    else if (this.tab === 'tv') body = `<div class="tvr-list">${chs.map((c, i) => `<button data-ch="${i}" class="${this.app === 'tv' && i === this.ch ? 'on' : ''}" title="${esc(c.about || '')}" data-say="${esc(c.name)}"><b>${i + 2}</b>${esc(c.name)}</button>`).join('')}</div>`;
    else if (this.tab === 'yt') {
      body = `${yt === 'search' ? `<form class="tvr-search"><input placeholder="Search YouTube…" maxlength="80" value="${esc(this.ytQuery || '')}"><button>🔍</button></form>` : ''}
        <div class="tvr-tiles">${TILES.map(([ic, n, q]) => `<button data-q="${esc(q)}" data-say="${esc(n)}" class="${this.ytQuery === q ? 'on' : ''}"><span>${ic}</span>${young ? '' : esc(n)}</button>`).join('')}</div>
        <div class="tvr-res">${this.searching ? '<p>Looking…</p>' : this.searchErr ? `<p>${esc(this.searchErr)}</p>` : this.results.map((r, i) => `<button data-r="${i}" class="${this.yt?.id === r.id ? 'on' : ''}" data-say="${esc(r.title)}"><img src="https://i.ytimg.com/vi/${r.id}/mqdefault.jpg" alt=""><span>${esc(r.title)}</span>${r.live ? '<i>LIVE</i>' : r.dur ? `<i>${Math.floor(r.dur / 60)}:${String(r.dur % 60).padStart(2, '0')}</i>` : ''}</button>`).join('')}</div>`;
    }
    this.panel.innerHTML = `<div class="tvr-head"><span>📺 Smart TV</span><button class="x" title="Close the remote (Esc)" data-say="Close">✕</button></div>
      <div class="tvr-tabs"><button data-tab="home" class="${this.tab === 'home' ? 'on' : ''}" data-say="Home">🏠</button>${yt !== 'off' ? `<button data-tab="chan" class="${this.tab === 'chan' ? 'on' : ''}" data-say="Channels">📡 Channels</button>` : ''}<button data-tab="tv" class="${this.tab === 'tv' ? 'on' : ''}" data-say="hetu tv">📺 hetu</button>${yt !== 'off' ? `<button data-tab="yt" class="${this.tab === 'yt' ? 'on' : ''}" data-say="YouTube">▶️ YouTube</button>` : ''}<button data-tab="music" class="${this.tab === 'music' ? 'on' : ''}" data-say="Music">🎵 Music</button></div>
      <div class="tvr-now">${nowLine}</div>
      <div class="tvr-body">${body}</div>
      <div class="tvr-keys">
        ${this.app === 'yt' ? `<button data-a="prev" data-say="Back">⏮</button><button data-a="pause" data-say="Pause">${this.ytPaused ? '▶' : '⏸'}</button><button data-a="next" data-say="Next">⏭</button>` : '<button data-a="down" title="Channel down (↓)" data-say="Channel down">◂ CH</button><button data-a="up" title="Channel up (↑)" data-say="Channel up">CH ▸</button>'}
        <button data-a="vdown" title="Quieter" data-say="Quieter">🔉</button>
        <button data-a="mute" title="Mute (M)" data-say="Mute">${this.muted ? '🔇' : '🔊'}</button>
        <button data-a="vup" title="Louder" data-say="Louder">🔊+</button>
        <button data-a="full" title="Full screen (F)" data-say="Full screen">⛶</button>
        <button data-a="off" class="off" title="Turn the TV off" data-say="Turn off">⏻</button>
      </div>`;
    const P = this.panel;
    P.querySelector('.x').onclick = () => this.closeRemote();
    P.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => this.act(b.dataset.a)));
    P.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { this.tab = b.dataset.tab; if (this.tab === 'tv' && this.app === 'yt') this.backToTV(); this.drawRemote(); }));
    P.querySelectorAll('[data-ch]').forEach((b) => (b.onclick = () => { if (this.app === 'yt') this.backToTV(); this.tune(+b.dataset.ch); }));
    P.querySelectorAll('[data-q]').forEach((b) => (b.onclick = () => this.search(b.dataset.q)));
    P.querySelectorAll('[data-chan]').forEach((b) => (b.onclick = () => this.playChannel(+b.dataset.chan)));
    P.querySelectorAll('[data-mus]').forEach((b) => (b.onclick = () => this.playMusic(+b.dataset.mus)));
    P.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => this.playYT(this.results[+b.dataset.r])));
    const f = P.querySelector('.tvr-search');
    if (f) { const inp = f.querySelector('input'); inp.onkeydown = (e) => e.stopPropagation(); f.onsubmit = (e) => { e.preventDefault(); if (inp.value.trim()) this.search(inp.value.trim()); }; }
  }
  act(a) {
    if (a === 'up') this.chan >= 0 ? this.playChannel(this.chan + 1) : this.tune(this.ch + 1);
    else if (a === 'down') this.chan >= 0 ? this.playChannel(this.chan - 1) : this.tune(this.ch - 1);
    else if (a === 'vup') { this.vol = Math.min(1, this.vol + 0.15); this.muted = false; this.applyVolume(); this.drawRemote(); }
    else if (a === 'vdown') { this.vol = Math.max(0, this.vol - 0.15); this.applyVolume(); this.drawRemote(); }
    else if (a === 'mute') { this.muted = !this.muted; this.applyVolume(); this.drawRemote(); }
    else if (a === 'off') this.power(false);
    else if (a === 'full') this.fullscreen(!this.full);
    else if (a === 'pause') { this.ytPaused = !this.ytPaused; this.ytCmd(this.ytPaused ? 'pauseVideo' : 'playVideo'); this.drawRemote(); }
    else if (a === 'next') this.nextYT(1);
    else if (a === 'prev') this.nextYT(-1);
  }
  onKey(e) {
    if (this.full && (e.code === 'Escape' || e.code === 'KeyF')) { this.fullscreen(false); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (!this.remoteOpen) return;
    if (e.code === 'KeyF') { this.fullscreen(true); e.preventDefault(); e.stopImmediatePropagation(); return; }
    const map = { ArrowUp: 'up', PageUp: 'up', ArrowRight: 'up', ArrowDown: 'down', PageDown: 'down', ArrowLeft: 'down', KeyM: 'mute' };
    if (e.code === 'Escape' || e.code === 'KeyE') { this.closeRemote(); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (map[e.code]) { this.act(map[e.code]); e.preventDefault(); e.stopImmediatePropagation(); }
  }
  leaveRoom() { this.power(false, true); }   // the TV stays on for everyone else; it just goes dark on your screen

  // ---------------------------------------------------------------- every frame: paint the video onto the screen
  update() {
    if (!this.on) { if (this.hole) this.syncHole(false); return; }
    const S = this.screen, g = this.g;
    if (!S) { this.power(false, true); return; }
    this.syncHole(true);
    if (this.full) { this.applyVolume(0); return; }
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
    if (this.app === 'music') { this.drawViz(performance.now() / 1000); return; }
    const v = this.video, C = this.cur;
    if (this.app === 'yt') return;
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
