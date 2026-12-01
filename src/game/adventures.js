// Family Adventures (g.adv): short, hands-on scenes that pop up right where you are, made for a kid and a grown-up
// to play TOGETHER (or solo, with Skye filling in). 🎪 button / U opens the picker.
//   🐔 Chicken Chase · 🦖 Dino Dig · 🦋 Bug Safari · 🐰 Lost Bunny · 🥚 Egg Hunt · 🌈 Rainbow Hunt · 💎 Treasure Together
// Online, everyone on your team plays the SAME scene: the host sends where it is and a seed, every critter moves by the
// same seeded path on every screen, and whatever anyone catches/digs/finds counts for everyone (party 'adv' messages,
// server/mp.mjs). Grown-ups get coaching ideas while they play; kids near a grown-up get a family bonus on coins.
// Each ends in a treasure chest: coins, plus gear for the wardrobe (game/gear.js) the first time each day.
import * as THREE from 'three';
import { GEAR } from './gear.js';
import { buildPetModel } from '../learn/pets.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NUM = ['zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });
const glow = (c, k = 0.8) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: k, flatShading: true });
const M = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sc) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); if (sc) o.scale.set(...sc); o.castShadow = true; return o; };
const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, s = 7) => new THREE.CylinderGeometry(a, b, h, s), cone = (r, h, s = 6) => new THREE.ConeGeometry(r, h, s);
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function label(text, color = '#fff', bg = '#e0609a') {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = bg; x.beginPath(); x.arc(64, 64, 58, 0, 7); x.fill(); x.lineWidth = 8; x.strokeStyle = '#fff'; x.stroke();
  x.fillStyle = color; x.font = 'bold 76px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 64, 70);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false })); s.scale.set(0.7, 0.7, 1); s.renderOrder = 5; return s;
}

// ---------------------------------------------------------------------------------------------- little models
const MODELS = {
  chicken() { const g = new THREE.Group(), b = new THREE.Group(); g.add(b);
    b.add(M(ico(0.26, 1), lam(0xffffff), 0, 0.32, 0, 0, 0, 0, [1, 0.9, 1.25]), M(ico(0.15, 1), lam(0xffffff), 0, 0.58, 0.18), M(box(0.07, 0.1, 0.12), lam(0xe8402e), 0, 0.74, 0.17), M(cone(0.05, 0.1, 4), lam(0xffb020), 0, 0.57, 0.34, Math.PI / 2), M(box(0.05, 0.08, 0.04), lam(0xe8402e), 0, 0.49, 0.3));
    for (const s of [-1, 1]) b.add(M(box(0.04, 0.05, 0.03), lam(0x111111), s * 0.07, 0.62, 0.3), M(cyl(0.02, 0.02, 0.2, 4), lam(0xffb020), s * 0.08, 0.1, 0), M(box(0.06, 0.16, 0.24), lam(0xf2f2f2), s * 0.24, 0.34, -0.02));
    b.add(M(box(0.16, 0.18, 0.08), lam(0xf2f2f2), 0, 0.42, -0.3, -0.5));
    g.userData.body = b; return g; },
  coop() { const g = new THREE.Group();
    g.add(M(box(2.2, 1.4, 1.6), lam(0xc8463a), 0, 0.9, 0), M(box(2.5, 0.12, 1.9), lam(0x6a3a2a), 0, 1.7, 0, 0, 0, 0.0), M(cone(1.7, 0.9, 4), lam(0x8a3a2a), 0, 2.15, 0, 0, Math.PI / 4, 0, [1, 1, 0.75]), M(box(0.6, 0.7, 0.05), lam(0x3a2010), 0, 0.6, 0.81), M(box(0.5, 0.06, 1.4), lam(0x9a6a3a), 0, 0.3, 1.4, -0.4));
    for (const x of [-0.9, 0.9]) for (const z of [-0.7, 0.7]) g.add(M(box(0.12, 0.25, 0.12), lam(0x6a3a2a), x, 0.12, z));
    return g; },
  mound() { const g = new THREE.Group(); g.add(M(ico(0.9, 1), lam(0x9a6a3a), 0, 0, 0, 0, 0, 0, [1, 0.45, 1]), M(ico(0.5, 0), lam(0x7a5028), 0.3, 0.15, 0.2, 0, 0, 0, [1, 0.5, 1])); return g; },
  bone() { const g = new THREE.Group(), m = lam(0xf4ecd8); g.add(M(cyl(0.07, 0.07, 0.7), m, 0, 0, 0, 0, 0, Math.PI / 2)); for (const s of [-1, 1]) g.add(M(ico(0.11), m, s * 0.37, 0.06, 0), M(ico(0.11), m, s * 0.37, -0.06, 0)); return g; },
  skeleton() { const g = new THREE.Group(), m = lam(0xf4ecd8), spine = new THREE.Group(); g.add(spine); spine.position.y = 1.6;
    for (let i = 0; i < 9; i++) spine.add(M(ico(0.16 - i * 0.008), m, 0, Math.sin(i * 0.35) * 0.2, 1.0 - i * 0.35));
    const neck = new THREE.Group(); neck.position.set(0, 0.2, 1.1); spine.add(neck);
    for (let i = 0; i < 4; i++) neck.add(M(ico(0.12), m, 0, i * 0.28, i * 0.12));
    const head = new THREE.Group(); head.position.set(0, 1.15, 0.5); neck.add(head);
    head.add(M(box(0.4, 0.34, 0.6), m, 0, 0, 0.1), M(box(0.32, 0.1, 0.5), m, 0, -0.22, 0.12)); for (const s of [-1, 1]) head.add(M(ico(0.06), lam(0x111111), s * 0.18, 0.06, 0.15));
    for (let i = 0; i < 5; i++) spine.add(M(new THREE.TorusGeometry(0.42 - i * 0.04, 0.035, 4, 10, Math.PI), m, 0, -0.05, 0.6 - i * 0.22, 0, Math.PI / 2, Math.PI));
    for (const [z, s] of [[0.7, 1], [0.7, -1], [-0.8, 1], [-0.8, -1]]) { const leg = new THREE.Group(); leg.position.set(s * 0.3, 0, z); spine.add(leg); leg.add(M(cyl(0.07, 0.06, 0.8, 5), m, 0, -0.4, 0), M(cyl(0.06, 0.05, 0.7, 5), m, 0, -1.1, 0.1), M(box(0.2, 0.08, 0.3), m, 0, -1.48, 0.15)); }
    for (let i = 0; i < 6; i++) spine.add(M(ico(0.11 - i * 0.012), m, 0, -0.05 - i * 0.06, -2.1 - i * 0.3));
    g.userData = { spine, head, neck }; return g; },
  carrot() { const g = new THREE.Group(); g.add(M(cone(0.12, 0.5, 6), lam(0xff8a1a), 0, 0.25, 0, Math.PI)); for (let i = 0; i < 3; i++) g.add(M(box(0.04, 0.3, 0.04), lam(0x3aa84a), (i - 1) * 0.05, 0.6, 0, 0, 0, (i - 1) * 0.3)); return g; },
  egg(n, col) { const g = new THREE.Group(); g.add(M(ico(0.3, 2), lam(col), 0, 0.36, 0, 0, 0, 0, [0.85, 1.15, 0.85]), M(cyl(0.255, 0.255, 0.06, 12), lam(0xffffff), 0, 0.36, 0)); const l = label(String(n), '#fff', '#' + new THREE.Color(col).multiplyScalar(0.7).getHexString()); l.position.y = 1.05; g.add(l); return g; },
  gem(col) { const g = new THREE.Group(); const m = M(new THREE.OctahedronGeometry(0.32, 0), glow(col, 0.6), 0, 0.6, 0); g.add(m); g.userData.spin = m; return g; },
  plate() { const g = new THREE.Group(); g.add(M(cyl(0.75, 0.85, 0.16, 14), lam(0x8a8a92), 0, 0.08, 0)); const ring = M(new THREE.TorusGeometry(0.6, 0.06, 4, 18), glow(0x6ad0ff, 0.5), 0, 0.18, 0, Math.PI / 2); g.add(ring); g.userData.ring = ring; return g; },
  gate() { const g = new THREE.Group(), st = lam(0xb8b0a0); for (const s of [-1, 1]) g.add(M(box(0.5, 3, 0.5), st, s * 1.6, 1.5, 0)); g.add(M(box(3.8, 0.5, 0.6), st, 0, 3.2, 0)); const wall = M(box(2.7, 2.9, 0.08), new THREE.MeshBasicMaterial({ color: 0x9a6aff, transparent: true, opacity: 0.45, depthWrite: false }), 0, 1.45, 0); g.add(wall); g.userData.wall = wall; return g; },
  chest() { const g = new THREE.Group(), w = lam(0x9a5a2a), gold = glow(0xffd23a, 0.4); g.add(M(box(1.2, 0.7, 0.8), w, 0, 0.35, 0), M(box(1.25, 0.12, 0.85), gold, 0, 0.62, 0)); const lid = new THREE.Group(); lid.position.set(0, 0.7, -0.4); g.add(lid); lid.add(M(cyl(0.4, 0.4, 1.2, 8, 1), w, 0, 0, 0.4, 0, 0, Math.PI / 2, [1, 1, 1])); lid.add(M(box(0.22, 0.26, 0.1), gold, 0, -0.05, 0.85)); g.userData.lid = lid; return g; },
  rainbow() { const g = new THREE.Group(), cols = [0xe8402e, 0xff8a1a, 0xffd23a, 0x3aa84a, 0x3a7ad8, 0x8a4ae0]; g.userData.arcs = cols.map((c, i) => { const a = M(new THREE.TorusGeometry(4.2 - i * 0.32, 0.16, 6, 32, Math.PI), glow(c, 0.5), 0, 0, 0); a.visible = false; g.add(a); return a; }); return g; },
  burrow() { const g = new THREE.Group(); g.add(M(ico(1.1, 1), lam(0x7ab83a), 0, 0, 0, 0, 0, 0, [1, 0.5, 1]), M(new THREE.CircleGeometry(0.45, 12), lam(0x2a1a10), 0, 0.3, 0.95, -0.3)); return g; },
  helper() { const g = new THREE.Group(); g.add(M(ico(0.22, 1), glow(0x5ab0ff, 0.4), 0, 0, 0)); for (const s of [-1, 1]) g.add(M(box(0.3, 0.04, 0.16), glow(0x9ad8ff, 0.4), s * 0.25, 0.05, 0, 0, 0, s * 0.3)); g.add(M(cone(0.05, 0.1, 4), lam(0xffb020), 0, 0, 0.24, Math.PI / 2)); return g; },
};

// ---------------------------------------------------------------------------------------------- the adventures
// each: { name, icon, blurb, theme, prefer: [gear ids], coach: [ideas for the grown-up], setup(A), update(A,dt,t), candidates?(A,px,pz,out), onGot(A,i,remote), total(A), done(A) }
const ADV = {
  chickens: {
    name: 'Chicken Chase', icon: '🐔', blurb: 'The chickens got out! Catch them all!', theme: 'animal', prefer: ['pet_duck', 'bunny_ears'],
    hello: 'Oh no! The chickens got out! Catch them!', coach: ['Count the chickens out loud together: one, two, three…', 'Ask: how many are still out? How do you know?', 'Race her to a chicken, and let her win!', 'Try: “Can you catch the one by the tree?”'],
    setup(A) {
      A.n = 5 + Math.min(4, (A.extra || 0) * 2);
      A.coop = MODELS.coop(); A.place(A.coop, 0, 0); A.coop.rotation.y = Math.PI;
      A.chk = Array.from({ length: A.n }, (_, i) => { const c = MODELS.chicken(); const r = A.r; c.userData.p = { a: r() * 6.3, b: r() * 6.3, R: 5 + r() * 7, w: 0.12 + r() * 0.1, ox: (r() - 0.5) * 6, oz: 4 + r() * 6 }; A.group.add(c); return c; });
    },
    update(A, dt, t) {
      const P = A.local();
      A.chk.forEach((c, i) => {
        const u = c.userData;
        if (A.got.has(i)) { // fly home and roost on the coop
          const tgt = A.world((i % 4 - 1.5) * 0.5, 0.2 + Math.floor(i / 4) * 0.35, 1.0 + Math.floor(i / 4) * 0.1);
          if (!u.home) u.home = 0; u.home = Math.min(1, u.home + dt * 1.2);
          c.position.lerp(new THREE.Vector3(tgt.x, A.gy(tgt.x, tgt.z) + 1.75 + Math.sin(u.home * Math.PI) * 2, tgt.z), u.home < 1 ? 0.12 : 1);
          c.rotation.y = Math.PI; u.body.rotation.z = u.home < 1 ? Math.sin(t * 30) * 0.3 : 0; return;
        }
        const p = u.p, ang = p.a + A.T(t) * p.w, x = p.ox + Math.cos(ang) * p.R, z = p.oz + Math.sin(ang * 1.3 + p.b) * p.R * 0.7;
        const w = A.world(x, 0, z), prev = c.position.clone();
        c.position.set(w.x, A.gy(w.x, w.z) + Math.abs(Math.sin(t * 9 + i)) * 0.12, w.z);
        if (prev.distanceToSquared(c.position) > 1e-6) c.rotation.y = Math.atan2(c.position.x - prev.x, c.position.z - prev.z);
        u.body.rotation.x = Math.sin(t * 9 + i) * 0.15;
        if (P && Math.hypot(P.x - w.x, P.z - w.z) < A.reach(1.4)) A.catch(i);
      });
    },
    onGot(A, i, remote) { const n = A.got.size; A.burst(A.chk[i].position, 0xffffff, 16); A.sfx('cluck'); if (n < A.n) A.say(`${NUM[n]}! ${A.n - n === 1 ? 'One more!' : `${NUM[A.n - n]} more!`}`); },
    total: (A) => A.n, doneSay: (A) => `All ${A.n} chickens are home!`,
  },

  dino: {
    name: 'Dino Dig', icon: '🦖', blurb: 'Dig up dinosaur bones and build a dinosaur!', theme: 'dino', prefer: ['pet_dino', 'dino_hood', 'dino_suit', 'trail_dino'],
    hello: 'Dino bones are buried here! Dig!', coach: ['Take turns digging: you dig one, she digs one.', 'Ask: which bone is the biggest? The smallest?', 'Ask her: what do you think this dinosaur ate?', 'Roar together when it stands up!'],
    setup(A) {
      A.n = 4; A.digs = {};
      A.m = Array.from({ length: A.n }, (_, i) => { const a = (i / A.n) * Math.PI * 2 + A.r() * 0.6, R = 5 + A.r() * 3; const m = MODELS.mound(); A.place(m, Math.cos(a) * R, Math.sin(a) * R); m.userData.sp = A.sparkle(m.position); return m; });
    },
    candidates(A, px, pz, out) { A.m.forEach((m, i) => { if (A.got.has(i)) return; const d = Math.hypot(m.position.x - px, m.position.z - pz); if (d < 2.6) out.push({ d: d - 2, label: '⛏️ Dig!', run: () => A.dig(i) }); }); },
    onGot(A, i) { const m = A.m[i]; m.scale.setScalar(0.35); A.unsparkle(m.userData.sp); const b = MODELS.bone(); b.position.copy(m.position).add(new THREE.Vector3(0, 1.0, 0)); A.group.add(b); A.spin.push(b); A.burst(m.position, 0xf4ecd8, 18); A.sfx('get'); const n = A.got.size; if (n < A.n) A.say(`A bone! ${NUM[A.n - n]} more!`); },
    total: (A) => A.n,
    finale(A, then) { A.puzzle(() => { A.rise(); setTimeout(then, 3200); }); },
    doneSay: () => 'You built a dinosaur! Roar!',
  },

  bugs: {
    name: 'Bug Safari', icon: '🦋', blurb: 'Catch the butterflies and ladybugs!', theme: 'bug', prefer: ['bug_net', 'butterfly_wings', 'pet_butterfly', 'trail_butterflies'],
    hello: 'Bugs everywhere! Walk into them to catch!', coach: ['Ask: what colors are the butterflies?', 'Count the ladybug’s spots together.', 'Ask: how many legs does a bug have? (six!)', 'Tiptoe! Bugs like quiet feet.'],
    setup(A) {
      A.n = 7 + Math.min(3, A.extra || 0); A.kinds = [];
      A.b = Array.from({ length: A.n }, (_, i) => { const lady = i % 3 === 2, col = lady ? 0 : 1 + (i % 3); A.kinds.push(lady ? 'ladybug' : ['', 'orange', 'blue', 'yellow'][col]);
        const m = buildPetModel(lady ? 'ladybug' : 'butterfly', lady ? 1 : col); const r = A.r; m.root.userData.p = { a: r() * 6.3, R: 3 + r() * 8, w: 0.15 + r() * 0.15, h: lady ? 0 : 0.2 + r() * 0.8, oz: r() * 6 - 1 }; A.group.add(m.root); return m; });
    },
    update(A, dt, t) {
      const P = A.local();
      A.b.forEach((m, i) => {
        if (A.got.has(i)) { m.root.visible = false; return; }
        const p = m.root.userData.p, a = p.a + A.T(t) * p.w, w = A.world(Math.cos(a) * p.R, 0, p.oz + Math.sin(a * 1.7) * p.R * 0.6);
        m.root.position.set(w.x, A.gy(w.x, w.z) + p.h, w.z); m.root.rotation.y = a + Math.PI / 2; m.animate?.(t + i, 1);
        if (P && Math.hypot(P.x - w.x, P.z - w.z) < A.reach(A.has('bug_net') ? 2.2 : 1.5)) A.catch(i);
      });
    },
    onGot(A, i) { A.burst(A.b[i].root.position, 0xfff0a0, 14); A.sfx('get'); const n = A.got.size; if (n < A.n) A.say(`Got one! ${NUM[A.n - n]} more!`); },
    total: (A) => A.n,
    finale(A, then) { const lady = A.kinds.filter((k) => k === 'ladybug').length; A.ask(`How many ladybugs did we catch?`, '🐞', lady, then); },
    doneSay: () => 'What a bug safari!',
  },

  bunny: {
    name: 'Lost Bunny', icon: '🐰', blurb: 'A hungry bunny is lost. Feed it and take it home!', theme: 'animal', prefer: ['pet_bunny', 'bunny_slippers', 'bunny_ears'],
    hello: 'A little bunny is lost and hungry!', coach: ['Ask: what do bunnies like to eat?', 'Count the carrots together as you feed them.', 'Ask: where do you think bunnies live?', 'Let her lead the bunny home. Cheer when it gets there!'],
    setup(A) {
      A.n = 3; A.bun = buildPetModel('bunny'); A.place(A.bun.root, 0, 3); A.home = A.world(0, 0, 18); A.burrowM = MODELS.burrow(); A.place(A.burrowM, 0, 18);
      A.c = Array.from({ length: A.n }, (_, i) => { const a = A.r() * 6.3, R = 7 + A.r() * 6; const c = MODELS.carrot(); A.place(c, Math.cos(a) * R, Math.sin(a) * R); c.userData.sp = A.sparkle(c.position); return c; });
      A.fed = 0;
    },
    candidates(A, px, pz, out) {
      A.c.forEach((c, i) => { if (A.got.has(i)) return; const d = Math.hypot(c.position.x - px, c.position.z - pz); if (d < 2.4) out.push({ d: d - 2, label: '🥕 Pick the carrot', run: () => A.catch(i) }); });
      const b = A.bun.root.position, d = Math.hypot(b.x - px, b.z - pz), have = [...A.got].filter((i) => i < 10).length;
      if (d < 2.6 && A.fed < have) out.push({ d: d - 2.5, label: '🥕 Feed the bunny', run: () => A.catch(10 + A.fed) });
    },
    update(A, dt, t) {
      const b = A.bun.root, fed = [...A.got].filter((i) => i >= 10 && i < 20).length;
      A.fed = fed;
      if (fed >= A.n && !A.got.has(20)) { // hop home along the path
        const to = A.home, d = Math.hypot(to.x - b.position.x, to.z - b.position.z);
        if (d > 1.2) { b.position.x += ((to.x - b.position.x) / d) * dt * 2.4; b.position.z += ((to.z - b.position.z) / d) * dt * 2.4; b.rotation.y = Math.atan2(to.x - b.position.x, to.z - b.position.z); }
        else if (A.host || !A.online) A.catch(20);
      }
      b.position.y = A.gy(b.position.x, b.position.z) + Math.abs(Math.sin(t * (fed >= A.n ? 8 : 2))) * (fed >= A.n ? 0.3 : 0.04);
      A.bun.animate?.(t, fed >= A.n ? 2 : 0);
    },
    onGot(A, i) {
      if (i < 10) { const c = A.c[i]; c.visible = false; A.unsparkle(c.userData.sp); A.sfx('get'); const n = [...A.got].filter((x) => x < 10).length; A.say(n < A.n ? `A carrot! ${NUM[A.n - n]} more!` : 'Now feed the bunny!'); }
      else if (i < 20) { A.burst(A.bun.root.position, 0xff6aa8, 12); A.sfx('eat'); const f = [...A.got].filter((x) => x >= 10 && x < 20).length; A.say(f < A.n ? `Yum! ${NUM[f]}!` : 'Full! Follow the bunny home!'); }
      else { for (let k = 0; k < 3; k++) { const kid = buildPetModel('bunny'); kid.root.scale.setScalar(0.6); A.place(kid.root, (k - 1) * 0.8, 19.2); A.extraAnim.push(kid); } A.burst(A.burrowM.position, 0xff6aa8, 24); }
    },
    total: () => 1, progress: (A) => [...A.got].filter((i) => i >= 20).length,
    hud: (A) => `🥕 ${[...A.got].filter((i) => i < 10).length}/${A.n} · 😋 ${[...A.got].filter((i) => i >= 10 && i < 20).length}/${A.n}`,
    doneSay: () => 'The bunny found its family!',
  },

  eggs: {
    name: 'Egg Hunt', icon: '🥚', blurb: 'Find the eggs in number order: 1, 2, 3…', theme: 'animal', prefer: ['pet_duck', 'pet_kitten', 'kitty_ears'],
    hello: 'Find egg number one!', coach: ['Ask: which number comes next?', 'Give hot and cold hints: “You’re getting warmer!”', 'Count the eggs in the basket together.', 'Hide behind a tree and let her find you too!'],
    setup(A) {
      A.n = 5 + Math.min(3, A.extra || 0);
      const cols = [0xff6aa8, 0x6ad0ff, 0xffd23a, 0x8ae86a, 0xb08aff, 0xff8a3a, 0x3ad8c8, 0xff5a5a];
      A.e = Array.from({ length: A.n }, (_, i) => { const a = A.r() * 6.3, R = 5 + A.r() * 11; const e = MODELS.egg(i + 1, cols[i % cols.length]); A.place(e, Math.cos(a) * R, Math.sin(a) * R); return e; });
    },
    update(A, dt, t) {
      const P = A.local(), next = A.got.size;
      A.e.forEach((e, i) => {
        if (A.got.has(i)) { e.visible = false; return; }
        e.children[0].rotation.y = t * 0.5; e.position.y = A.gy(e.position.x, e.position.z) + (i === next ? Math.abs(Math.sin(t * 4)) * 0.2 : 0);
        if (P && Math.hypot(P.x - e.position.x, P.z - e.position.z) < A.reach(1.3)) { if (i === next) A.catch(i); else if (!A.nagT || t - A.nagT > 6) { A.nagT = t; A.say(`That's ${NUM[i + 1].toLowerCase()}. Find ${NUM[next + 1].toLowerCase()} first!`); } }
      });
      if (next < A.n) A.point(A.e[next].position, t);
    },
    onGot(A, i) { A.burst(A.e[i].position, 0xffffff, 14); A.sfx('get'); const n = A.got.size; if (n < A.n) A.say(`${NUM[i + 1]}! Now find ${NUM[n + 1].toLowerCase()}!`); },
    total: (A) => A.n, doneSay: (A) => `All ${A.n} eggs! You counted to ${A.n}!`,
  },

  rainbow: {
    name: 'Rainbow Hunt', icon: '🌈', blurb: 'Find every color and make a rainbow!', theme: 'sparkle', prefer: ['trail_rainbow', 'fairy_wings', 'tiara'],
    hello: 'Let’s make a rainbow! Find red!', coach: ['Name the color together before she grabs it.', 'Ask: what else is red? Orange? Yellow?', 'Sing a rainbow song as you go!', 'Ask: which color is your favorite?'],
    setup(A) {
      A.n = 6; A.names = ['red', 'orange', 'yellow', 'green', 'blue', 'purple']; const cols = [0xe8402e, 0xff8a1a, 0xffd23a, 0x3aa84a, 0x3a7ad8, 0x8a4ae0];
      A.rb = MODELS.rainbow(); A.place(A.rb, 0, -2); A.rb.position.y += 0.2;
      A.g = cols.map((c, i) => { const a = A.r() * 6.3, R = 6 + A.r() * 9; const m = MODELS.gem(c); A.place(m, Math.cos(a) * R, Math.sin(a) * R); return m; });
    },
    update(A, dt, t) {
      const P = A.local(), next = A.got.size;
      A.g.forEach((m, i) => { if (A.got.has(i)) { m.visible = false; return; } m.userData.spin.rotation.y = t * 2; m.userData.spin.position.y = 0.6 + Math.sin(t * 2 + i) * 0.15 + (i === next ? 0.3 : 0);
        if (P && Math.hypot(P.x - m.position.x, P.z - m.position.z) < A.reach(1.4)) { if (i === next) A.catch(i); else if (!A.nagT || t - A.nagT > 6) { A.nagT = t; A.say(`That's ${A.names[i]}! Find ${A.names[next]} first!`); } } });
      if (next < A.n) A.point(A.g[next].position, t);
    },
    onGot(A, i) { A.rb.userData.arcs[i].visible = true; A.burst(A.rb.position.clone().add(new THREE.Vector3(0, 3, 0)), [0xe8402e, 0xff8a1a, 0xffd23a, 0x3aa84a, 0x3a7ad8, 0x8a4ae0][i], 20); A.sfx('get'); if (i < 5) A.say(`${A.names[i][0].toUpperCase() + A.names[i].slice(1)}! Now find ${A.names[i + 1]}!`); },
    total: (A) => A.n, doneSay: () => 'A whole rainbow! So pretty!',
  },

  treasure: {
    name: 'Treasure Together', icon: '💎', blurb: 'Magic gates only open when TWO friends stand on the stones!', theme: 'sparkle', prefer: ['crown', 'star_wand', 'hero_cape', 'trail_sparkles'],
    hello: 'Stand on the stones together!', coach: ['Hold hands (in real life!) and step on together: 1, 2, 3, go!', 'Let her tell you which stone to stand on.', 'Ask: what do you think is in the treasure chest?', 'High-five at every gate!'],
    setup(A) {
      A.n = 3; A.gates = [];
      for (let i = 0; i < A.n; i++) { const z = 6 + i * 9; const gt = MODELS.gate(); A.place(gt, 0, z); const pl = [-2.4, 2.4].map((x) => { const p = MODELS.plate(); A.place(p, x, z - 2.2); return p; }); A.gates.push({ gt, pl, on: 0 }); }
      A.helper = MODELS.helper(); A.group.add(A.helper); A.helper.visible = false;
    },
    update(A, dt, t) {
      const next = A.got.size, people = A.people();
      A.gates.forEach((G, i) => {
        if (A.got.has(i)) { G.gt.userData.wall.visible = false; G.pl.forEach((p) => p.userData.ring.material.emissive.setHex(0xffd23a)); return; }
        G.gt.userData.wall.material.opacity = 0.35 + Math.sin(t * 3) * 0.1;
        if (i !== next) return;
        const occ = G.pl.map((p) => people.some((q) => Math.hypot(q.x - p.position.x, q.z - p.position.z) < 0.95));
        G.pl.forEach((p, k) => p.userData.ring.material.emissive.setHex(occ[k] ? 0x8ae86a : 0x6ad0ff));
        // playing alone: after a moment on one stone, Skye flies over and stands on the other
        if (!A.mates().length && occ.some(Boolean) && !occ.every(Boolean)) {
          G.on += dt; const other = G.pl[occ[0] ? 1 : 0].position;
          if (G.on > 1.2) { A.helper.visible = true; A.helper.position.lerp(new THREE.Vector3(other.x, other.y + 0.6 + Math.sin(t * 6) * 0.1, other.z), 0.15); if (!G.said) { G.said = 1; A.say('I’ll stand on this one!'); } if (A.helper.position.distanceTo(other) < 0.9) occ[occ[0] ? 1 : 0] = true; }
        } else if (!occ.some(Boolean)) G.on = 0;
        if (occ.every(Boolean)) A.catch(i);
      });
      if (A.got.size >= A.n) A.helper.visible = false;
      if (next < A.n) A.point(A.gates[next].pl[0].position, t);
    },
    onGot(A, i) { A.burst(A.gates[i].gt.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 0x9a6aff, 28); A.sfx('levelup'); A.say(i < 2 ? 'It opened! High five!' : 'The last gate! Treasure!'); A.cheer(); },
    total: (A) => A.n, chestAt: (A) => [0, 6 + A.n * 9 - 3], doneSay: () => 'We did it together!',
  },
};
export const ADVENTURES = ADV;

// ---------------------------------------------------------------------------------------------- the engine
export class Adventures {
  constructor(g) { this.g = g; this.cur = null; this.t = 0; this.pending = null; }
  def(id) { return ADV[id] ? { id, ...ADV[id] } : null; }
  get online() { return !!this.g.net?.online; }
  grownUp() { const p = this.g.profile; return !!p && (p.role === 'parent' || this.g.adventure); }
  young() { return document.body.classList.contains('young'); }

  // ---------------------------------------------------------------- the picker
  menu() {
    const g = this.g; if (!g.profile || g.wardrobeUI?.open) return;
    let el = document.getElementById('advmenu');
    if (!el) { el = document.createElement('div'); el.id = 'advmenu'; document.body.appendChild(el); }
    const near = this.online ? [...g.net.remotes.values()].filter((r) => Math.hypot(r.pos.x - g.controller.pos.x, r.pos.z - g.controller.pos.z) < 400) : [];
    const today = this.today();
    this.with = new Set([...near.filter((r) => g.net.team.has(r.id)).map((r) => r.id)]);
    el.innerHTML = `<div class="am-card"><div class="am-head"><h2>🎪 Family Adventures</h2><button class="am-x" data-say="Close">✕</button></div>
      ${near.length ? `<div class="am-with"><b>Play together with:</b> ${near.map((r) => `<button class="am-p ${this.with.has(r.id) ? 'on' : ''}" data-id="${r.id}" data-say="${esc(r.name)}">${r.grown ? '🧑' : '🧒'} ${esc(r.name)}</button>`).join('')}</div>` : `<div class="am-with dim">${this.online ? 'Nobody else is online right now. You can play with Skye!' : 'Playing solo: Skye will help. Go online (Esc menu) to play together!'}</div>`}
      <div class="am-grid">${Object.entries(ADV).map(([id, a]) => `<button class="am-a" data-a="${id}" data-say="${esc(a.name)}"><span class="am-ic">${a.icon}</span><b>${esc(a.name)}</b><small>${esc(a.blurb)}</small>${today[id] ? '<i class="am-done">✔ today</i>' : '<i class="am-gift">🎁 prize</i>'}</button>`).join('')}</div>
      ${this.grownUp() ? '<p class="am-tip">👪 Grown-ups: every adventure gives you ideas for talking and playing together while you go. Kids get a ❤️ family bonus on coins when you’re close by.</p>' : ''}</div>`;
    el.classList.add('on'); this.menuOpen = true; document.exitPointerLock?.();
    const close = () => { el.classList.remove('on'); this.menuOpen = false; removeEventListener('keydown', key, true); g.relock?.(); };
    const key = (e) => { if (e.code === 'Escape' || e.code === 'KeyU') { e.preventDefault(); e.stopImmediatePropagation(); close(); } };
    addEventListener('keydown', key, true);
    el.querySelector('.am-x').onclick = close;
    el.querySelectorAll('.am-p').forEach((b) => (b.onclick = () => { const id = +b.dataset.id; this.with.has(id) ? this.with.delete(id) : this.with.add(id); b.classList.toggle('on'); }));
    el.querySelectorAll('.am-a').forEach((b) => (b.onclick = () => { close(); this.begin(b.dataset.a); }));
  }

  begin(id) {
    const g = this.g;
    // ask the chosen players who aren't on my team yet; they join when they say yes (onRoster resends the start)
    for (const rid of this.with || []) if (!g.net.team.has(rid)) g.net.invite(rid, id);
    this.start(id, { host: true, extra: (this.with?.size || 0) });
  }

  // ---------------------------------------------------------------- start / join
  spot() { // open ground a few steps ahead
    const g = this.g, c = g.controller, f = c.facing ?? 0;
    for (const d of [10, 8, 13, 6, 16]) for (const da of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 3.1]) {
      const x = c.pos.x + Math.sin(f + da) * d, z = c.pos.z + Math.cos(f + da) * d;
      if (g.terrain.waterLevelAt?.(x, z) > g.terrain.heightAt(x, z) - 0.2) continue;
      if (g.guide?.nav?.free && !g.guide.nav.free(x, z)) continue;
      return { x, z };
    }
    return { x: c.pos.x + 6, z: c.pos.z + 6 };
  }
  start(id, { host = false, seed, origin, extra = 0 } = {}) {
    const g = this.g, D = this.def(id); if (!D) return;
    if (g.room) { g.hud.chat('Go outside to start an adventure!', 'warn'); return; }
    this.stop(true);
    seed ??= (Math.random() * 2 ** 30) | 0;
    if (host) seed = (seed & ~7) | Math.min(7, extra);   // how many extra players: in the seed, so every screen builds the same scene
    origin ??= this.spot();
    const r = rng(seed);
    const group = new THREE.Group(); g.scene.add(group);
    const yaw = (seed % 628) / 100;   // the scene faces a seeded way
    const A = this.cur = {
      id, D, seed, host, origin, yaw, extra: seed & 7, group, r, got: new Set(), t0: this.t, spin: [], extraAnim: [], sparks: [], online: this.online,
      world: (x, y, z) => ({ x: origin.x + x * Math.cos(yaw) + z * Math.sin(yaw), y, z: origin.z - x * Math.sin(yaw) + z * Math.cos(yaw) }),
      gy: (x, z) => Math.max(g.terrain.heightAt(x, z), g.colliders.platformHeight?.(x, z) ?? -Infinity),
      place: (m, x, z) => { const w = A.world(x, 0, z); m.position.set(w.x, A.gy(w.x, w.z), w.z); m.rotation.y = yaw; group.add(m); return m; },
      T: (t) => (t - A.t0),
      local: () => g.controller.pos,
      mates: () => [...(g.net?.team || [])].map((id2) => g.net.remotes.get(id2)).filter(Boolean),
      people: () => [g.controller.pos, ...A.mates().map((m) => m.pos)],
      has: (gid) => Object.values(g.player.wardrobe.worn).includes(gid),
      reach: (r0) => r0 * (this.young() ? 1.25 : 1),
      catch: (i) => this.got(i),
      say: (t) => this.say(t),
      sfx: (k) => this.sfx(k),
      burst: (p, c, n) => g.particles?.burst(p.clone ? p.clone().add(new THREE.Vector3(0, 0.6, 0)) : p, c, n, 1.2, 1.2),
      sparkle: (p) => { const s = MODELS.gem(0xfff0a0); s.scale.setScalar(0.35); s.position.copy(p).add(new THREE.Vector3(0, 1.3, 0)); group.add(s); A.sparks.push(s); return s; },
      unsparkle: (s) => { if (s) s.visible = false; },
      point: (p, t) => { A.beam ||= (() => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.4, 12, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide })); group.add(b); return b; })(); A.beam.position.set(p.x, p.y + 6, p.z); A.beam.material.opacity = 0.18 + Math.sin(t * 3) * 0.06; },
      cheer: () => this.cheer(),
      dig: (i) => this.dig(i),
      puzzle: (done) => this.puzzle(done),
      rise: () => this.rise(),
      ask: (q, icon, answer, done) => this.ask(q, icon, answer, done),
    };
    D.setup(A);
    this.card();
    if (host) this.send('start', this.pack(origin), seed);
    this.say(D.hello);
    g.hud.sfx('quest');
    this.coachI = 0; this.coachT = 0;
    g.playlog?.add?.('adv', { a: id, with: A.mates().map((m) => m.name).join(', ') });
  }
  pack(o) { return (Math.round(o.x) + 20000) * 40000 + (Math.round(o.z) + 20000); }
  unpack(i) { return { x: Math.floor(i / 40000) - 20000, z: (i % 40000) - 20000 }; }
  send(k, i = 0, s = 0) { if (this.cur && this.online) this.g.net.advSend(this.cur.id, k, i, s); }

  onMessage(m) {
    const A = this.cur;
    if (m.k === 'start') {
      if (A && A.id === m.a && A.seed >> 3 === m.s >> 3) return;   // already playing this one
      const who = this.g.net.remotes.get(m.from)?.name || 'Your team';
      this.start(m.a, { host: false, seed: m.s, origin: this.unpack(m.i) });
      this.g.hud.chat(`${this.def(m.a).icon} You're playing ${this.def(m.a).name} with ${who}!`, 'good');
      return;
    }
    if (!A || A.id !== m.a) return;
    if (m.k === 'got') this.got(m.i, true);
    else if (m.k === 'sync') { for (let i = 0; i < 31; i++) if (m.i & (1 << i)) this.got(i, true); if (m.s) this.got(20, true); }
  }
  onRoster() { const A = this.cur; if (A && A.host && !A.ended) { this.send('start', this.pack(A.origin), A.seed); let bits = 0; for (const i of A.got) if (i < 31) bits |= 1 << i; this.send('sync', bits, A.got.has(20) ? 1 : 0); } }

  // ---------------------------------------------------------------- progress
  got(i, remote = false) {
    const A = this.cur; if (!A || A.got.has(i) || A.ended) return;
    A.got.add(i);
    A.D.onGot?.(A, i, remote);
    if (!remote) this.send('got', i);
    this.card();
    const prog = A.D.progress ? A.D.progress(A) : A.got.size;
    if (prog >= A.D.total(A)) this.finish();
  }
  dig(i) {
    const A = this.cur; if (!A) return;
    const n = (A.digs[i] = (A.digs[i] || 0) + 1), m = A.m[i];
    m.scale.set(1, Math.max(0.35, 1 - n * 0.22), 1);
    A.burst(m.position, 0x9a6a3a, 10); this.sfx('dig');
    this.g.character.emote?.('point');
    if (n >= 3) this.got(i); else if (this.young() && n === 1) this.say('Dig, dig! Again!');
  }

  finish() {
    const A = this.cur; if (!A || A.ended) return;
    A.ended = true;
    const end = () => {
      this.say(A.D.doneSay?.(A) || 'You did it!');
      this.cheer();
      const [cx, cz] = A.D.chestAt?.(A) || [2.5, -2];
      const ch = MODELS.chest(); A.place(ch, cx, cz); A.chest = ch; A.chestT = 0;
      A.burst(ch.position, 0xffd23a, 30);
      this.card();
    };
    if (A.D.finale) A.D.finale(A, end); else end();
  }
  openChest() {
    const A = this.cur, g = this.g; if (!A?.chest || A.opened) return;
    A.opened = true;
    A.chest.userData.lid.rotation.x = -1.9;
    A.burst(A.chest.position, 0xffd23a, 40); this.sfx('fanfare');
    const P = g.player, coins = 15 + A.D.total(A) * 3 + (A.mates().length ? 10 : 0);
    P.add('coins', coins, true); g.hud.coinBurst(coins, null);
    // gear the first time each day (a new piece from the adventure's theme, or an upgrade if you have them all)
    const today = this.today();
    let prize = null;
    if (!today[A.id]) {
      today[A.id] = 1; (P.flags.advDay ||= {}).d = this.dayKey(); P.flags.advDay.done = today;
      const W = P.wardrobe, lvl = g.wardrobeUI?.level?.() || 1;
      const fresh = [...A.D.prefer, ...Object.values(GEAR).filter((x) => x.theme === A.D.theme).map((x) => x.id)].find((id) => GEAR[id] && !W.owned[id]);
      if (fresh) { W.owned[fresh] = 1; prize = { id: fresh, tier: 1 }; }
      else { const up = Object.keys(W.owned).filter((id) => GEAR[id]?.theme === A.D.theme && W.owned[id] < 4 && lvl >= [0, 1, 3, 6, 10][W.owned[id] + 1]).sort((a, b) => W.owned[a] - W.owned[b])[0]; if (up) { W.owned[up]++; prize = { id: up, tier: W.owned[up] }; } }
      if (prize) { W.wear(prize.id); setTimeout(() => g.style.apply(), 900); }
    }
    this.prizeCard(coins, prize);
    g.playlog?.add?.('advdone', { a: A.id, coins, prize: prize?.id || '' });
    g.save?.();
    setTimeout(() => { if (this.cur === A) this.stop(); }, 25000);
  }
  dayKey() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
  today() { const f = this.g.player.flags.advDay; return f?.d === this.dayKey() ? f.done || {} : {}; }

  stop(silent = false) {
    const A = this.cur; if (!A) return;
    this.g.scene.remove(A.group);
    A.group.traverse((o) => { o.geometry?.dispose?.(); });
    this.cur = null;
    document.getElementById('advcard')?.classList.remove('on');
    document.getElementById('advq')?.classList.remove('on');
    if (!silent) this.g.relock?.();
  }

  // ---------------------------------------------------------------- every frame
  update(dt) {
    this.t += dt;
    const A = this.cur; if (!A) { this.offer(dt); return; }
    const t = this.t;
    A.D.update?.(A, dt, t);
    for (const b of A.spin) b.rotation.y += dt * 2;
    for (const s of A.sparks) if (s.visible) { s.rotation.y += dt * 3; s.position.y += Math.sin(t * 3) * 0.004; }
    for (const k of A.extraAnim) k.animate?.(t, 1);
    if (A.chest && !A.opened) { A.chestT += dt; A.chest.position.y = A.gy(A.chest.position.x, A.chest.position.z) + Math.abs(Math.sin(t * 3)) * 0.12; if (Math.hypot(A.chest.position.x - this.g.controller.pos.x, A.chest.position.z - this.g.controller.pos.z) < 2.2) this.openChest(); else A.point?.(A.chest.position, t); }
    // wandered far off: the beam points back
    const far = Math.hypot(A.origin.x - this.g.controller.pos.x, A.origin.z - this.g.controller.pos.z);
    if (far > 140 && !A.ended) { this.g.hud.chat(`${A.D.icon} ${A.D.name} stopped (you went too far).`, 'dim'); this.stop(); return; }
    // grown-ups: a new idea every ~25 s
    if (this.grownUp() && !A.ended) { this.coachT += dt; if (this.coachT > 25) { this.coachT = 0; this.coachI++; this.card(); } }
  }
  // Skye suggests one when a young player is free to play (school done for today) and hasn't had an adventure lately
  offer(dt) {
    const g = this.g, G = g.guide;
    if (!g.started || !g.profile || g.adventure || !this.young() || !G) return;
    this.offerT = (this.offerT ?? 150) - dt;
    if (this.offerT > 0) return;
    this.offerT = 240;
    const busy = g.room || g.dialogue?.npc || g.ui?.modalOpen || g.challenge?.open || g.sparkUI?.showing || g.workshop?.active || this.menuOpen || g.wardrobeUI?.open || G.target || G.cd;
    if (busy || G.study?.().active || G.remaining?.().length || performance.now() - (g._lastInput || 0) > 60000) return;
    const today = this.today(), ids = Object.keys(ADV).filter((id) => !today[id]);
    if (!ids.length) return;
    const id = ids[Math.floor(Math.random() * ids.length)], D = ADV[id];
    G.say(`Want to play ${D.name}?`, { now: true, hold: 12000, buttons: [{ label: `${D.icon} Yes!`, fn: () => this.begin(id) }, { label: '👋 Not now', fn: () => {} }] });
  }
  candidates(px, pz, out) { const A = this.cur; if (A && !A.ended) A.D.candidates?.(A, px, pz, out); }

  // ---------------------------------------------------------------- the card on screen
  card() {
    const A = this.cur; let el = document.getElementById('advcard');
    if (!el) { el = document.createElement('div'); el.id = 'advcard'; document.body.appendChild(el); }
    if (!A) { el.classList.remove('on'); return; }
    const tot = A.D.total(A), prog = A.D.progress ? A.D.progress(A) : A.got.size;
    const mates = A.mates();
    const dots = A.D.hud ? `<span class="ac-txt">${A.D.hud(A)}</span>` : tot <= 12 ? Array.from({ length: tot }, (_, i) => `<i class="${i < prog ? 'on' : ''}">${i < prog ? A.D.icon : '·'}</i>`).join('') : `<span class="ac-txt">${prog}/${tot}</span>`;
    const coach = this.grownUp() && !A.ended ? `<div class="ac-coach">💬 ${esc(A.D.coach[this.coachI % A.D.coach.length])}</div>` : '';
    el.innerHTML = `<div class="ac-top"><span class="ac-ic">${A.D.icon}</span><b>${esc(A.D.name)}</b>${mates.length ? `<span class="ac-with">with ${mates.map((m) => esc(m.name.split(' ')[0])).join(' & ')} ❤️</span>` : ''}<button class="ac-x" title="Stop">✕</button></div>
      <div class="ac-dots">${A.ended ? (A.opened ? '🎉 Done!' : '🎁 Find the treasure chest!') : dots}</div>${coach}`;
    el.classList.add('on');
    el.querySelector('.ac-x').onclick = () => this.stop();
  }

  // ---------------------------------------------------------------- talking, sounds, cheering
  say(t) { if (!t) return; this.g.guide?.say(t, { now: true }); }
  sfx(k) {
    const h = this.g.hud; if (k === 'cluck') { h.sfx('coin1', 2); return; } if (k === 'dig') { h.sfx('tick'); return; } if (k === 'eat') { h.sfx('coin1', 6); return; }
    h.sfx(k);
  }
  cheer() { const g = this.g; if (g.net?.online) g.net.emote('cheer'); else g.character.emote('cheer'); }

  // ---------------------------------------------------------------- dino: the bone puzzle, then it stands up and roars
  puzzle(done) {
    const g = this.g; let el = document.getElementById('advq');
    if (!el) { el = document.createElement('div'); el.id = 'advq'; document.body.appendChild(el); }
    const order = [1, 2, 3, 4].sort(() => Math.random() - 0.5);
    let pick = null, placed = 0;
    el.innerHTML = `<div class="aq-card"><h3>🦴 Build the dinosaur!</h3><p>Put each bone where the dots match its number.</p>
      <div class="aq-dino">${[['head', 1], ['neck', 2], ['back', 3], ['tail', 4]].map(([p, n]) => `<button class="aq-slot" data-n="${n}" data-say="${NUM[n]}">${'●'.repeat(n)}</button>`).join('')}</div>
      <div class="aq-bones">${order.map((n) => `<button class="aq-bone" data-n="${n}" data-say="${NUM[n]}">🦴<b>${n}</b></button>`).join('')}</div></div>`;
    el.classList.add('on'); document.exitPointerLock?.(); g.freeMouse = true;
    this.say('Match the bone to the dots!');
    el.querySelectorAll('.aq-bone').forEach((b) => (b.onclick = () => { el.querySelectorAll('.aq-bone').forEach((x) => x.classList.remove('sel')); b.classList.add('sel'); pick = +b.dataset.n; this.say(NUM[pick]); }));
    el.querySelectorAll('.aq-slot').forEach((s) => (s.onclick = () => {
      if (pick == null || s.classList.contains('done')) return;
      const n = +s.dataset.n;
      if (n === pick) { s.classList.add('done'); s.innerHTML = '🦴'; el.querySelector(`.aq-bone[data-n="${n}"]`).remove(); pick = null; placed++; g.hud.sfx('coin1', placed * 2); this.g.learner?.record?.({ skill: 'k.count', subject: 'math', level: 0, prompt: `dino:${n}`, review: false }, { firstTry: true, attempts: 1, hints: 0, ms: 3000, act: 'adventure' });
        if (placed === 4) { setTimeout(() => { el.classList.remove('on'); g.freeMouse = false; g.relock?.(); done(); }, 600); } }
      else { s.classList.add('no'); setTimeout(() => s.classList.remove('no'), 500); this.say(`Count the dots! Find ${NUM[pick].toLowerCase()}!`); }
    }));
  }
  rise() {
    const A = this.cur; if (!A) return;
    const sk = MODELS.skeleton(); A.place(sk, 0, 0); sk.scale.setScalar(0.01); A.sk = sk;
    const t0 = this.t;
    const anim = () => { if (this.cur !== A) return; const k = Math.min(1, (this.t - t0) / 1.6); sk.scale.setScalar(0.01 + k * 0.99); sk.userData.spine.rotation.x = (1 - k) * 0.8; if (k < 1) requestAnimationFrame(anim); else this.roar(); };
    anim();
    this.say('Look! It’s standing up!');
  }
  roar() {
    const A = this.cur; if (!A?.sk) return;
    const h = A.sk.userData.neck, t0 = this.t;
    try { const a = this.g.hud.audio || new AudioContext(); const o = a.createOscillator(), f = a.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(140, a.currentTime); o.frequency.exponentialRampToValueAtTime(60, a.currentTime + 1.2); f.gain.setValueAtTime(0.12, a.currentTime); f.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 1.3); o.connect(f); f.connect(a.destination); o.start(); o.stop(a.currentTime + 1.3); } catch {}
    const anim = () => { if (this.cur !== A) return; const k = (this.t - t0) / 1.4; h.rotation.x = -Math.sin(Math.min(1, k) * Math.PI) * 0.6; if (k < 1) requestAnimationFrame(anim); };
    anim();
    this.say('ROAR!');
  }
  // a quick counting question at the end (picture answers; spoken; counts as math)
  ask(q, icon, answer, done) {
    const g = this.g; let el = document.getElementById('advq');
    if (!el) { el = document.createElement('div'); el.id = 'advq'; document.body.appendChild(el); }
    const opts = [...new Set([answer, Math.max(0, answer - 1), answer + 1, answer + 2])].slice(0, 3).sort(() => Math.random() - 0.5);
    el.innerHTML = `<div class="aq-card"><h3>${icon} ${esc(q)}</h3><div class="aq-opts">${opts.map((n) => `<button data-n="${n}" data-say="${NUM[n] || n}"><span>${icon.repeat(Math.min(n, 6))}</span><b>${n}</b></button>`).join('')}</div></div>`;
    el.classList.add('on'); document.exitPointerLock?.(); g.freeMouse = true;
    this.say(q);
    let tries = 0; const t0 = performance.now();
    el.querySelectorAll('.aq-opts button').forEach((b) => (b.onclick = () => {
      tries++;
      if (+b.dataset.n === answer) {
        g.learner?.record?.({ skill: 'k.count', subject: 'math', level: 0, prompt: `adv:${q}`, review: false }, { firstTry: tries === 1, attempts: tries, hints: 0, ms: performance.now() - t0, act: 'adventure' });
        b.classList.add('yes'); this.say(`Yes! ${NUM[answer] || answer}!`);
        setTimeout(() => { el.classList.remove('on'); g.freeMouse = false; g.relock?.(); done(); }, 900);
      } else { b.classList.add('no'); this.say('Let’s count again!'); }
    }));
  }
  prizeCard(coins, prize) {
    let el = document.getElementById('advq');
    if (!el) { el = document.createElement('div'); el.id = 'advq'; document.body.appendChild(el); }
    const G = prize && GEAR[prize.id];
    el.innerHTML = `<div class="aq-card prize"><div class="aq-burst">${G ? G.icon : '🪙'}</div><h3>${G ? (prize.tier > 1 ? `Your ${esc(G.name)} is now ${['', '', 'Silver', 'Gold', 'Rainbow'][prize.tier]}!` : `You got: ${esc(G.name)}!`) : 'Treasure!'}</h3>
      <p>🪙 +${coins} coins${this.cur?.mates().length ? ' · ❤️ together bonus' : ''}</p>${G ? '<p class="dim">It’s on you now. Tap 👗 to see it!</p>' : ''}<button class="aq-ok">🎉 Yay!</button></div>`;
    el.classList.add('on');
    if (G) this.say(prize.tier > 1 ? `Your ${G.name.toLowerCase()} got fancier!` : `${G.say || G.name}`);
    const close = () => el.classList.remove('on');
    el.querySelector('.aq-ok').onclick = close; setTimeout(close, 8000);
  }
}
