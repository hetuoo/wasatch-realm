import * as THREE from 'three';
// Town projects (phase 5: lasting changes). After the town council (quest civ1), Marshal Ostrander lets you pick what
// Provo builds next. Every answer you get right first try is a day's work (hands-on activities count double), and the
// project rises on the edge of town in three stages: surveyor's stakes, the frame, finished. It stays in your world
// for good, and then you pick the next one. Saved in player.flags.projects = { cur, pts, done: [] }.
export const PROJECTS = {
  park: { icon: '🛝', name: 'Playground', need: 30, line: 'a playground: slide, swings and a sandbox' },
  library: { icon: '📚', name: 'Library', need: 36, line: 'a brick library with tall windows' },
  pool: { icon: '🏊', name: 'Swimming pool', need: 42, line: 'a swimming pool with a diving board' },
};
const STAGE = ['Stakes in the ground', 'Going up', 'Finished!'];
const C = (h) => new THREE.Color(h);
const M = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });

export class Projects {
  constructor(g) { this.g = g; this.built = {}; this.spots = null; }
  get S() { const f = this.g.player.flags; return (f.projects ||= { cur: null, pts: 0, done: [] }); }
  stage(id) { const S = this.S; if (S.done.includes(id)) return 3; if (S.cur !== id) return 0; const P = PROJECTS[id]; return S.pts >= P.need ? 3 : S.pts >= P.need * 0.5 ? 2 : 1; }
  available() { return Object.keys(PROJECTS).filter((id) => !this.S.done.includes(id) && id !== this.S.cur); }

  // one spot per project, on open, dry, flat ground just outside Provo (same for everyone)
  findSpots() {
    const g = this.g, T = g.terrain, tw = g.TOWNS.find((t) => t.name === 'Provo'); if (!tw) return {};
    const ok = (x, z) => T.inBounds(x, z) && T.waterLevelAt(x, z) <= T.heightAt(x, z) && T.normalAt(x, z).y > 0.97 && !(T.roadAt?.(x, z)) && !g.TOWNS.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 12);
    const out = {}, used = [];
    for (const id of Object.keys(PROJECTS)) {
      search: for (let r = tw.r + 22; r < tw.r + 140; r += 6) for (let a = 0.3; a < 6.6; a += 0.17) {
        const x = tw.x + Math.cos(a) * r, z = tw.z + Math.sin(a) * r;
        if (used.some((u) => Math.hypot(u.x - x, u.z - z) < 30)) continue;
        if ([[-9, -9], [9, -9], [-9, 9], [9, 9], [0, 0]].every(([dx, dz]) => ok(x + dx, z + dz))) { out[id] = { x, z, ry: Math.atan2(tw.x - x, tw.z - z) }; used.push({ x, z }); break search; }
      }
    }
    return out;
  }
  // ---------- work: called for every answer (learner.record)
  work(res) {
    if (!res?.firstTry || res.rushed) return;
    const pts = res.act ? 2 : 1;
    if (this.g.net?.team?.size) this.g.net.send({ t: 'party', e: 'work', pts });   // your team's projects get the day of work too
    this.add(pts);
  }
  // a teammate's right answer
  help(pts, who) { if (!this.S.cur || !(pts === 1 || pts === 2)) return; this._helped = (this._helped || 0) + pts; this.add(pts, who); }
  add(pts, who) {
    const S = this.S; if (!S.cur) return;
    const id = S.cur, P = PROJECTS[id], before = this.stage(id);
    S.pts += pts;
    const after = this.stage(id);
    if (after !== before) {
      this.g.hud.showBanner(`${P.icon} ${P.name}: ${STAGE[after - 1]}`, after === 3 ? 'Built by your hard work. It’s in Provo for good!' : `Keep learning: ${Math.max(0, P.need - S.pts)} more days of work`);
      this.g.hud.sfx('fanfare');
      if (after === 3) { S.done.push(id); S.cur = null; S.pts = 0; this.g.guide?.say?.(`The ${P.name.toLowerCase()} is finished! Go see it on the edge of Provo. Marshal Ostrander has another project when you’re ready.`, { hold: 8000 }); }
      this.refresh(); this.g.save?.();
    } else if (who && this._helped >= 4) { this._helped = 0; this.g.hud.chat(`🏗️ ${who} is helping build your ${P.name.toLowerCase()}! ${Math.min(S.pts, P.need)} / ${P.need}`, 'good'); }
    else if (!who && (S.pts % 4 === 0 || (S.pts % 4 === 1 && pts === 2))) this.g.hud.chat(`🏗️ ${P.name}: ${Math.min(S.pts, P.need)} / ${P.need} days of work`, 'good');
  }
  start(id) {
    const S = this.S; if (S.cur || S.done.includes(id) || !PROJECTS[id]) return;
    S.cur = id; S.pts = 0;
    this.refresh(); this.g.save?.();
    this.g.hud.showBanner(`${PROJECTS[id].icon} Provo is building ${PROJECTS[id].line}!`, 'Every answer you get right first try is a day of work');
  }
  // the dialogue option at Ostrander
  dialogueOptions(def, opts, close) {
    const g = this.g;
    if (def.id !== 'ostrander' || !g.quests.isDone('civ1') || g.adventure) return;
    const S = this.S;
    if (S.cur) { const P = PROJECTS[S.cur]; opts.push({ label: `🏗️ How’s the ${P.name.toLowerCase()} coming?`, fn: () => { close(); g.hud.chat(`${P.icon} ${P.name}: ${S.pts} / ${P.need} days of work. ${STAGE[this.stage(S.cur) - 1]}.`, 'good'); } }); return; }
    const av = this.available(); if (!av.length) return;
    opts.push({ label: '🏗️ Pick Provo’s next project', fn: () => { close(); this.choose(); } });
  }
  choose() {
    const g = this.g, av = this.available();
    g.ui.openModal('projects', `<div class="mhead">🏗️ Provo’s next project<button class="x">✕</button></div><div class="mbody">
      <p class="gr-note">The council has the money for one project at a time. What does the town need most? Every answer you get right first try is a day of work on it (hands-on work counts double).</p>
      ${av.map((id) => `<div class="gr-row ready"><span class="gr-ic">${PROJECTS[id].icon}</span><div><b>${PROJECTS[id].name}</b><p>${PROJECTS[id].line} · ${PROJECTS[id].need} days of work</p></div><button class="go" data-proj="${id}">Build it</button></div>`).join('')}
      ${this.S.done.length ? `<p class="gr-note">Already built: ${this.S.done.map((d) => PROJECTS[d].icon + ' ' + PROJECTS[d].name).join(', ')}</p>` : ''}</div>`);
    g.ui.modalEl.querySelectorAll('[data-proj]').forEach((b) => (b.onclick = () => { g.ui.closeModal(); this.start(b.dataset.proj); g.relock?.(); }));
  }

  // ---------- the buildings
  update() {
    if (!this.g.started) return;
    if (!this.spots) { this.spots = this.findSpots(); this.refresh(); }
  }
  refresh() {
    if (!this.spots) return;
    for (const id of Object.keys(PROJECTS)) {
      const st = this.stage(id), cur = this.built[id];
      if (cur?.st === st) continue;
      if (cur) this.g.scene.remove(cur.grp);
      delete this.built[id];
      const sp = this.spots[id]; if (!st || !sp) continue;
      const grp = this.model(id, st);
      grp.position.set(sp.x, this.g.terrain.heightAt(sp.x, sp.z), sp.z); grp.rotation.y = sp.ry;
      grp.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      this.g.scene.add(grp); this.built[id] = { st, grp };
      if (st === 3 && !cur?.collide) this.collide(id, sp);
    }
  }
  collide(id, sp) {
    const T = this.g.terrain, y = T.heightAt(sp.x, sp.z), col = this.g.colliders;
    if (id === 'library') col.addBox(sp.x, sp.z, 12, 9, sp.ry, 7, y);
  }
  model(id, st) {
    const grp = new THREE.Group(), add = (geo, c, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, M(c)); m.position.set(x, y, z); m.rotation.y = ry; grp.add(m); return m; };
    const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    // the lot: packed dirt while it's being built, then grass + a path
    add(B(18, 0.12, 16), st < 3 ? 0x9a7a56 : 0x6aa84a, 0, 0.06, 0);
    // a sign out front
    add(B(0.15, 1.6, 0.15), 0x6a4a2a, -6, 0.8, 7.8); add(B(2.4, 1.0, 0.12), st < 3 ? 0xf0d878 : 0x3a6a9a, -6, 1.7, 7.8);
    if (st === 1) {   // surveyor's stakes with orange flags, string lines, a pile of materials
      for (const [x, z] of [[-6, -5], [6, -5], [-6, 5], [6, 5]]) { add(B(0.1, 0.9, 0.1), 0xd8c8a0, x, 0.45, z); add(B(0.3, 0.2, 0.02), 0xf07a2a, x + 0.15, 0.85, z); }
      for (const z of [-5, 5]) add(B(12, 0.02, 0.02), 0xf0f0f0, 0, 0.5, z);
      for (const x of [-6, 6]) add(B(0.02, 0.02, 10), 0xf0f0f0, x, 0.5, 0);
      for (let i = 0; i < 4; i++) add(B(3, 0.25, 0.4), 0xb08a5a, 4, 0.2 + i * 0.26, 6.5, i * 0.2);
      return grp;
    }
    const done = st === 3;
    if (id === 'park') {
      // slide tower, slide, swings, sandbox, benches, trees
      for (const [x, z] of [[-3, -2], [-1, -2], [-3, 0], [-1, 0]]) add(B(0.2, 2.6, 0.2), 0x3a7ad8, x, 1.3, z);
      add(B(2.4, 0.15, 2.4), 0xe0a040, -2, 1.6, -1);
      if (done) { add(new THREE.ConeGeometry(1.7, 1.2, 4), 0xd83a3a, -2, 3.2, -1, Math.PI / 4); const sl = add(B(0.8, 0.1, 3.4), 0xf0c020, -2, 0.85, 1.8); sl.rotation.x = 0.5; }
      for (const s of [-1, 1]) { const l = add(B(0.15, 3, 0.15), 0x3a7ad8, 3.5 + s * 1.8, 1.4, -1.5); l.rotation.z = s * 0.18; }
      add(B(3.8, 0.15, 0.15), 0x3a7ad8, 3.5, 2.9, -1.5);
      if (done) for (const x of [2.8, 4.2]) { add(B(0.02, 2.2, 0.02), 0x888888, x - 0.2, 1.8, -1.5); add(B(0.02, 2.2, 0.02), 0x888888, x + 0.2, 1.8, -1.5); add(B(0.6, 0.06, 0.3), 0x2a2a2a, x, 0.7, -1.5); }
      add(B(3, 0.3, 3), 0x8a6a44, 3.5, 0.15, 3.5); if (done) add(B(2.6, 0.32, 2.6), 0xe8d8a8, 3.5, 0.16, 3.5);
      if (done) for (const [x, z] of [[-6, 4], [-6, -4]]) { add(B(2, 0.12, 0.6), 0x8a6a44, x, 0.55, z); for (const k of [-0.8, 0.8]) add(B(0.1, 0.5, 0.5), 0x333333, x + k, 0.25, z); }
      if (done) for (const [x, z] of [[7, -6], [-7.5, 6.5], [7, 6]]) { add(new THREE.CylinderGeometry(0.2, 0.3, 2, 6), 0x5a4632, x, 1, z); add(new THREE.IcosahedronGeometry(1.4, 0), 0x4f8a34, x, 2.8, z); }
    } else if (id === 'library') {
      const h = done ? 5.5 : 3;
      if (done) { add(B(11, h, 8), 0xa45a44, 0, h / 2, 0); add(B(11.6, 0.4, 8.6), 0xe8e0cc, 0, h + 0.2, 0); add(new THREE.CylinderGeometry(0, 6.5, 2, 4, 1), 0x6a5a4a, 0, h + 1.4, 0, Math.PI / 4).scale.set(1, 1, 0.75); }
      else { for (const [x, z] of [[-5.5, -4], [5.5, -4], [-5.5, 4], [5.5, 4], [0, 4], [0, -4], [-5.5, 0], [5.5, 0]]) add(B(0.3, h, 0.3), 0xc8a878, x, h / 2, z); add(B(11, 0.3, 8), 0xc8a878, 0, h, 0); add(B(11, 0.5, 8), 0x9a9a9a, 0, 0.25, 0); }
      if (done) {
        for (const x of [-2.4, -0.8, 0.8, 2.4]) add(new THREE.CylinderGeometry(0.3, 0.3, 4.6, 10), 0xf0ece0, x, 2.5, 4.6);
        add(B(6.2, 0.5, 1.6), 0xe8e0cc, 0, 5.0, 4.6); add(B(6.4, 0.4, 2), 0xd8d0bc, 0, 0.2, 4.8);
        add(B(1.6, 2.6, 0.1), 0x5a3a2a, 0, 1.6, 4.02);
        for (const x of [-4.2, 4.2]) for (const y of [1.6, 3.8]) add(B(1.4, 1.5, 0.1), 0x9fc4d8, x, y, 4.02);
        add(B(2.8, 0.6, 0.1), 0x2a4a7a, 0, 4.5, 5.45);
      }
    } else {   // pool
      add(B(14, 0.3, 10), 0xd8d4c8, 0, 0.15, 0);
      add(B(10, 0.32, 6), done ? 0x3ab0e0 : 0x8a8a8a, 0, 0.17, 0);
      if (done) {
        for (const [w, d, x, z] of [[10.4, 0.2, 0, 3.1], [10.4, 0.2, 0, -3.1], [0.2, 6.4, 5.1, 0], [0.2, 6.4, -5.1, 0]]) add(B(w, 0.4, d), 0xf2f0ea, x, 0.3, z);
        add(B(0.6, 0.12, 2.4), 0x3a7ad8, -5.6, 0.9, 0).rotation.y = Math.PI / 2;
        for (const s of [-1, 1]) add(B(0.1, 2.4, 0.1), 0xf2f0ea, 6, 1.2, 1.5 * s);
        add(B(1.2, 0.1, 1.2), 0xf2f0ea, 6, 2.4, 0); add(B(1.2, 0.8, 0.1), 0xd83a3a, 6, 2.9, -0.55);
        for (let i = 0; i < 12; i++) add(B(0.08, 1.2, 0.08), 0xc0c0c0, -7 + i * (14 / 11), 0.6, 5);
        add(B(14, 0.06, 0.06), 0xc0c0c0, 0, 1.2, 5);
        for (const x of [-3, 0, 3]) { const u = add(new THREE.ConeGeometry(1.2, 0.5, 8), [0xd83a3a, 0xf0c020, 0x3a7ad8][(x + 3) / 3], x, 2.2, -4.2); add(B(0.06, 2, 0.06), 0xdddddd, x, 1, -4.2); }
      } else for (let i = 0; i < 3; i++) add(B(2, 0.5, 1), 0x9a9a9a, 6, 0.3 + i * 0.5, 4);
    }
    return grp;
  }
}
