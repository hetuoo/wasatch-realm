import * as THREE from 'three';
// Trail runs: timed off-road courses in the foothills. Ride through the start arch on any ride and the clock
// starts; hit every checkpoint ring in order; the finish pays rider XP (more for a medal, more again for a new best).
// Online, every run is a race: the server opens a lobby at the arch, anyone else who rides through in the next few
// seconds joins, and you all get the same countdown; a live board shows who's at which ring; each arch shows its record.
// Courses are laid out once from a seed (same for everyone): from a start above a real town, each checkpoint steps
// on toward the next across drivable ground (no water, no towns, no cliffs). Best times live in profile.rider.best.
const COURSES = [
  { id: 'alpine', name: 'Alpine Ridge Run', town: 'Alpine', n: 8, seed: 11 },
  { id: 'eagle', name: 'Eagle Mountain Dust Trail', town: 'Eagle Mountain', n: 9, seed: 23 },
  { id: 'cedar', name: 'Cedar Fort Hill Climb', town: 'Cedar Fort', n: 7, seed: 5 },
  { id: 'mapleton', name: 'Mapleton Canyon Scramble', town: 'Mapleton', n: 8, seed: 41 },
  { id: 'santaquin', name: 'Santaquin Orchard Rally', town: 'Santaquin', n: 8, seed: 17 },
];
const STEP = 70, RING = 9;
const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

export class Trails {
  constructor(g) {
    this.g = g; this.courses = []; this.run = null; this.built = false; this.lobby = null; this.records = {}; this.week = {};
    const el = document.createElement('div'); el.id = 'trailrun'; document.getElementById('hud').appendChild(el); this.el = el;
  }
  // ---------- lay out every course (once the terrain is up)
  build() {
    const g = this.g, T = g.terrain;
    const ok = (x, z) => T.inBounds(x, z) && T.waterLevelAt(x, z) <= T.heightAt(x, z) + 0.05 && !g.TOWNS.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 25);
    const smooth = (a, b) => { for (let k = 1; k <= 6; k++) { const x = a.x + ((b.x - a.x) * k) / 6, z = a.z + ((b.z - a.z) * k) / 6; if (!ok(x, z) || T.normalAt(x, z).y < 0.78) return false; } return true; };
    for (const C of COURSES) {
      const tw = g.TOWNS.find((t) => t.name === C.town); if (!tw) continue;
      const R = rng(C.seed * 7919);
      // start: the rideable spot just outside town with the most climb around it
      let best = null;
      for (let a = 0; a < 6.28; a += 0.2) { const x = tw.x + Math.cos(a) * (tw.r + 40), z = tw.z + Math.sin(a) * (tw.r + 40); if (!ok(x, z)) continue; const h = T.heightAt(x + Math.cos(a) * 120, z + Math.sin(a) * 120); if (!best || h > best.h) best = { x, z, a, h }; }
      if (!best) continue;
      const pts = [{ x: best.x, z: best.z }]; let dir = best.a;
      for (let i = 0; i < C.n && pts.length <= C.n; i++) {
        const p = pts[pts.length - 1]; let pick = null;
        for (let tries = 0; tries < 24 && !pick; tries++) {
          const a = dir + (R() - 0.5) * (tries < 8 ? 1.2 : 3.0), q = { x: p.x + Math.sin(a) * STEP, z: p.z + Math.cos(a) * STEP, a };
          if (smooth(p, q) && pts.every((o) => Math.hypot(o.x - q.x, o.z - q.z) > STEP * 0.7)) pick = q;
        }
        if (!pick) break;
        dir = pick.a; pts.push({ x: pick.x, z: pick.z });
      }
      if (pts.length < 5) continue;
      const len = pts.reduce((s, p, i) => s + (i ? Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) : 0), 0);
      this.courses.push({ ...C, pts, len });
    }
    // the start arches stand all the time; checkpoint rings only show during your run
    const wood = new THREE.MeshLambertMaterial({ color: 0x6a4a2a }), flag = new THREE.MeshLambertMaterial({ color: 0xe0463a });
    for (const c of this.courses) {
      const s = c.pts[0], n = c.pts[1], yaw = Math.atan2(n.x - s.x, n.z - s.z), grp = new THREE.Group();
      for (const side of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 0.5), wood); post.position.set(side * 6, 3.5, 0); post.castShadow = true; grp.add(post); }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(13, 2.9, 0.4), flag); beam.position.y = 7.6; grp.add(beam);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(11, 2.7), new THREE.MeshBasicMaterial({ map: this.label(c), transparent: true }));
      sign.position.set(0, 7.6, 0.22); grp.add(sign); const back = sign.clone(); back.rotation.y = Math.PI; back.position.z = -0.22; grp.add(back);
      c.sign = sign.material;
      grp.position.set(s.x, T.heightAt(s.x, s.z), s.z); grp.rotation.y = yaw;
      g.scene.add(grp); c.arch = grp;
    }
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.75 });
    this.built = true;
  }
  label(c) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 252; const x = cv.getContext('2d'), rec = this.records[c.id], wk = this.week[c.id];
    x.fillStyle = '#e0463a'; x.fillRect(0, 0, 1024, 252); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = 'bold 60px Figtree, sans-serif'; x.fillText(`🏁 ${c.name}`, 512, 56);
    x.font = 'bold 42px Figtree, sans-serif'; x.fillStyle = '#ffe08a'; x.fillText(rec ? `🏆 Record: ${rec.name} · ${fmt(rec.ms / 1000)}` : '🏆 No record yet: set one!', 512, 136);
    x.fillStyle = '#ffffff'; x.fillText(wk ? `This week: ${wk.name} · ${fmt(wk.ms / 1000)}` : 'This week: nobody yet!', 512, 206);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  setRecords(recs, week) { this.records = { ...this.records, ...(recs || {}) }; if (week) this.week = { ...week }; for (const c of this.courses) if (c.sign) { c.sign.map?.dispose(); c.sign.map = this.label(c); c.sign.needsUpdate = true; } }
  online() { return !!(this.g.net?.online && this.g.net.me); }
  // messages from the server (net/mp.js)
  onNet(m) {
    const g = this.g, c = this.courses.find((x) => x.id === m.c);
    if (m.e === 'record') { this.records[m.c] = { name: m.name, ms: m.ms }; this.setRecords({}); return; }
    if (m.e === 'week') { this.week[m.c] = { name: m.name, ms: m.ms }; this.setRecords({}); return; }
    if (!c) return;
    if (m.e === 'busy') { const r = g.garage.cur; if (this.lobby?.c === c && r) { this.lobby = null; this.start(c, r); } return; }
    if (m.e === 'lobby') { this.lobby = { c, goAt: performance.now() + m.in, riders: m.riders }; if (m.riders.length > 1) g.hud.sfx('blip'); return; }
    if (m.e === 'go') { const r = g.garage.cur; if (this.lobby?.c !== c) return; this.lobby = null; if (!r) return this.leaveRace(c); this.start(c, r, m.riders); return; }
    const R = this.run; if (!R || R.c !== c || !R.race) return;
    if (m.e === 'cp') { const o = R.race.get(m.id); if (o) o.i = m.i; }
    else if (m.e === 'left') R.race.delete(m.id);
    else if (m.e === 'fin') {
      const o = R.race.get(m.id); if (o) { o.ms = m.ms; o.place = m.place; }
      const nth = ['', '🥇 1st', '🥈 2nd', '🥉 3rd'][m.place] || `${m.place}th`;
      if (m.id === g.net.me.id) R.place = m.place;
      else g.hud.chat(`🏁 ${m.name} finished ${nth} · ${fmt(m.ms / 1000)}`, 'good');
    }
  }
  leaveRace(c) { if (this.online()) this.g.net.send({ t: 'race', e: 'leave', c: c.id }); }
  board() {
    const R = this.run; if (!R?.race || R.race.size < 2) return '';
    const me = this.g.net.me.id, rows = [...R.race.entries()].map(([id, o]) => ({ id, ...o, name: id === me ? 'You' : this.g.net.remotes.get(id)?.name || 'Rider' }));
    const done = (o) => o.ms != null;
    rows.sort((a, b) => done(a) && done(b) ? a.ms - b.ms : done(a) ? -1 : done(b) ? 1 : b.i - a.i);   // finishers by time, then who's furthest along
    return `<ol class="tr-board">${rows.map((o) => `<li class="${o.id === me ? 'me' : ''}">${esc(o.name)} <span>${o.ms != null ? fmt(o.ms / 1000) : `ring ${o.i}`}</span></li>`).join('')}</ol>`;
  }
  best(id) { return (this.g.garage.rider().best ||= {})[id]; }
  par(c, spec) { return c.len / ((spec?.tune?.topDirt || 20) * 0.62); }   // gold time for the ride you're on

  // ---------- every frame
  update(dt) {
    const g = this.g;
    if (!this.built) { if (g.started && g.TOWNS && g.terrain) this.build(); return; }
    const r = g.garage.cur;
    if (!this.run) {
      if (!r) return;
      if (this.lobby) {   // waiting for the countdown
        const L = this.lobby, left = Math.max(0, (L.goAt - performance.now()) / 1000), s = L.c.pts[0], far = Math.hypot(r.pos.x - s.x, r.pos.z - s.z) > 25;
        this.el.classList.add('on');
        this.el.innerHTML = `<b>🏁 ${L.c.name}</b><span>${L.riders.length > 1 ? `${L.riders.length} racers` : 'Waiting for racers…'}</span><em>${left > 0.5 ? Math.ceil(left) : 'GO!'}</em>${far ? '<small>back to the arch!</small>' : ''}`;
        if (Math.ceil(left) !== this._cd && left < 3.5 && left > 0) { this._cd = Math.ceil(left); this.g.garage.pop(String(this._cd)); this.g.hud.sfx('blip'); }
        return;
      }
      for (const c of this.courses) { const s = c.pts[0]; if (Math.hypot(r.pos.x - s.x, r.pos.z - s.z) < RING) {
        if (this._skip === c.id) return;
        if (this.online()) { this.lobby = { c, goAt: performance.now() + 6000, riders: [this.g.net.me.id] }; this.g.net.send({ t: 'race', e: 'join', c: c.id }); this.g.hud.chat(`🏁 ${c.name}: race in 6 seconds! Anyone who rides through the arch now joins.`, 'good'); }
        else this.start(c, r);
        return;
      } }
      this._skip = null;
      return;
    }
    const R = this.run;
    if (!r || r.id !== R.ride) return this.stop('You got off. Trail run cancelled.');
    R.t += dt;
    const cp = R.c.pts[R.i];
    R.ring.rotation.y += dt;
    if (Math.hypot(r.pos.x - cp.x, r.pos.z - cp.z) < RING) {
      g.hud.sfx('coins'); g.garage.pop(R.i === R.c.pts.length - 1 ? 'FINISH!' : `CHECKPOINT ${R.i}/${R.c.pts.length - 1}`);
      if (R.race) { R.race.get(g.net.me.id).i = R.i; g.net.send({ t: 'race', e: 'cp', c: R.c.id, i: R.i }); }
      if (++R.i >= R.c.pts.length) return this.finish();
      this.placeRing();
    }
    if (R.t > this.par(R.c, r.spec) * 4) return this.stop('Out of time. Try the run again!');
    const b = this.best(R.c.id);
    this.el.innerHTML = `<b>🏁 ${R.c.name}</b><span>Checkpoint ${R.i}/${R.c.pts.length - 1}</span><em>${fmt(R.t)}</em>${b ? `<small>best ${fmt(b.t)}</small>` : ''}${this.board()}`;
  }
  start(c, r, riders) {
    const g = this.g;
    this.run = { c, i: 1, t: 0, ride: r.id, race: riders && riders.length > 1 ? new Map(riders.map((id) => [id, { i: 0 }])) : null, online: !!riders };
    this.run.ring = new THREE.Mesh(new THREE.TorusGeometry(RING - 1, 0.45, 8, 28), this.ringMat);
    g.scene.add(this.run.ring); this.placeRing();
    this.el.classList.add('on');
    g.garage.pop('GO!'); g.hud.sfx('fanfare');
    g.hud.chat(`🏁 ${c.name}: ${c.pts.length - 1} checkpoints${riders?.length > 1 ? `, ${riders.length} racers` : ''}. Follow the gold rings!`, 'good');
  }
  placeRing() {
    const R = this.run, p = R.c.pts[R.i], q = R.c.pts[R.i - 1], T = this.g.terrain;
    R.ring.position.set(p.x, T.heightAt(p.x, p.z) + RING - 1.5, p.z);
    R.ring.rotation.set(0, Math.atan2(p.x - q.x, p.z - q.z), 0);
    this.g.guide?.go?.({ kind: 'place', x: p.x, z: p.z, text: 'Next checkpoint', why: 'trail', silent: true });
  }
  finish() {
    const g = this.g, R = this.run, r = g.garage.cur, par = this.par(R.c, r?.spec), t = R.t;
    const medal = t <= par ? '🥇' : t <= par * 1.35 ? '🥈' : t <= par * 1.8 ? '🥉' : '';
    const B = (g.garage.rider().best ||= {}), prev = B[R.c.id], newBest = !prev || t < prev.t;
    if (newBest) B[R.c.id] = { t, ride: R.ride, medal };
    if (this.online()) g.net.send({ t: 'race', e: 'fin', c: R.c.id, ms: Math.round(t * 1000) });
    const racers = R.race?.size || 1, beat = R.race ? [...R.race.entries()].filter(([id, o]) => id !== g.net.me.id && o.ms == null).length : 0;   // still out on the course = you beat them
    const xp = 40 + (medal === '🥇' ? 60 : medal === '🥈' ? 35 : medal ? 15 : 0) + (newBest && prev ? 25 : 0) + (racers > 1 ? beat * 20 + (beat === racers - 1 ? 30 : 0) : 0);
    g.garage.addXP(xp); g.garage.saveRider(true);
    g.player.add('coins', medal ? 20 : 8);
    g.hud.showBanner(`${racers > 1 ? (beat === racers - 1 ? '🏆 You won! ' : `#${racers - beat} · `) : ''}${medal || '🏁'} ${fmt(t)}${newBest ? ' · NEW BEST!' : ''}`, `${R.c.name} · +${xp} rider XP${medal ? '' : ` · bronze is under ${fmt(par * 1.8)}`}`);
    g.hud.sfx('fanfare');
    this._skip = R.c.id;
    this.stop();
  }
  stop(why) {
    const R = this.run; if (!R) return;
    if (why && R.online) this.leaveRace(R.c);
    this.g.scene.remove(R.ring); this.run = null;
    this.el.classList.remove('on');
    this.g.guide?.stopLeading?.();
    if (why) this.g.hud.chat(why, 'dim');
  }
  // the garage lists the runs with your best times; "show me" sends Skye to the start
  html() {
    if (!this.courses.length) return '';
    return `<h4 class="gr-h">🏁 Trail runs <small>ride through a start arch to race the clock: medals pay rider XP</small></h4>` + this.courses.map((c) => {
      const b = this.best(c.id);
      const rec = this.records[c.id], wk = this.week[c.id];
      return `<div class="gr-trail"><b>${c.name}</b><small>near ${c.town} · ${c.pts.length - 1} checkpoints${rec ? `<br>🏆 ${esc(rec.name)} ${fmt(rec.ms / 1000)}` : ''}${wk ? ` · this week ${esc(wk.name)} ${fmt(wk.ms / 1000)}` : ''}</small><span>${b ? `you: ${b.medal || '🏁'} ${fmt(b.t)}` : 'not run yet'}</span><button data-trail="${c.id}">📍 Show me</button></div>`;
    }).join('');
  }
  showMe(id) {
    const c = this.courses.find((x) => x.id === id); if (!c) return;
    this.g.guide?.go?.({ kind: 'place', x: c.pts[0].x, z: c.pts[0].z, text: `🏁 ${c.name} start`, say: 'Follow me to the start arch!', why: 'trail' }, { now: true });
  }
}
