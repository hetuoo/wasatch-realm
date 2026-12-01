// Thalia's room (her idea!): through the bedroom door in the basement. A canopy bed with fairy lights and plushies,
// her own TV (hetu tv, shared like every TV in the house), a gaming desk with a glowing RGB PC, two monitors and a
// pink gaming chair (sit down and play Star Catcher), a closet (her wardrobe), a toy box (her toys), a bookshelf
// (read Skye's story again), a fish tank, a beanbag, an easel, a dollhouse, a rainbow rug, LED strips and glow stars
// on the ceiling — and a "party lights" switch. Built by world/interiors.js like the other rooms (design units, y up
// from the floor, x across the room, -z toward the back wall).
import * as THREE from 'three';
import { mat } from '../util/geo.js';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const C = (h) => new THREE.Color(h);
const PINK = C(0xf6a8c8), PINK_D = C(0xe07aa6), LAV = C(0xc8a8f0), LAV_D = C(0x9a78d0), WH = C(0xfaf7f2), MINT = C(0x9ae0c8), GOLD = C(0xffd56a), DARK = C(0x22202a);
const RAINBOW = [0xff6a6a, 0xffa84a, 0xffe06a, 0x8ae86a, 0x6ab8ff, 0xb08aff].map(C);

export function bedroomFloor({ b, gl, WB, box, geo, wbox, solid, uses, lights, screens, W, D, H, room, g, h }) {
  const L = -W / 2, R = W / 2, BK = -D / 2, FR = D / 2;
  const light = (x, y, z, c = 0xffd8f0, i = 7, d = 8) => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); lights.push(l); return l; };

  // ---- walls dressed up: a pink stripe, white baseboards, glow stars on the ceiling, LED strip all the way round
  for (const [i, x, z, w, d] of [[0, 0, BK + 0.03, W, 0.04], [1, 0, FR - 0.03, W, 0.04], [2, L + 0.03, 0, 0.04, D], [3, R - 0.03, 0, 0.04, D]]) {
    wbox(i, x, 1.0, z, w, 0.12, d, PINK); wbox(i, x, 0.06, z, w, 0.12, d, WH);
  }
  const leds = [];
  RAINBOW.forEach((c, k) => { const f = k / 6, f2 = (k + 1) / 6; gl.add(BOX, mat(L + W * (f + f2) / 2, H - 0.06, BK + 0.06, 0, W / 6, 0.05, 0.05), c); gl.add(BOX, mat(L + W * (f + f2) / 2, H - 0.06, FR - 0.06, 0, W / 6, 0.05, 0.05), c); gl.add(BOX, mat(L + 0.06, H - 0.06, BK + D * (f + f2) / 2, 0, 0.05, 0.05, D / 6), c); gl.add(BOX, mat(R - 0.06, H - 0.06, BK + D * (f + f2) / 2, 0, 0.05, 0.05, D / 6), c); });
  for (let i = 0; i < 26; i++) { const x = L + 0.4 + ((i * 37) % 100) / 100 * (W - 0.8), z = BK + 0.4 + ((i * 61) % 100) / 100 * (D - 0.8); gl.add(new THREE.OctahedronGeometry(0.05 + (i % 3) * 0.02, 0), mat(x, H - 0.02, z, i, 1, 0.3, 1), C(i % 4 ? 0xfff6c0 : 0xc8f0ff)); }
  leds.push(light(0, H - 0.4, BK + 1.2, 0xff9ad8, 5, 7), light(0, H - 0.4, FR - 1.2, 0x9ad8ff, 5, 7));
  light(-1, H - 0.5, 0, 0xfff0e0, 9, 9);

  // ---- rainbow rug in the middle
  RAINBOW.forEach((c, k) => geo(new THREE.CylinderGeometry(1.5 - k * 0.22, 1.5 - k * 0.22, 0.02, 24), mat(0.2, 0.012 + k * 0.002, 0.3), c));

  // ---- the canopy bed (back-left corner), facing the room
  const bx = L + 1.25, bz = BK + 1.35;
  box(bx, 0.22, bz, 1.6, 0.3, 2.3, WH); box(bx, 0.48, bz, 1.5, 0.22, 2.2, C(0xfff0f6));                // frame, mattress
  box(bx, 0.62, bz + 0.25, 1.56, 0.08, 1.7, LAV); for (let i = 0; i < 6; i++) box(bx - 0.5 + (i % 3) * 0.5, 0.67, bz + 0.0 + Math.floor(i / 3) * 0.7, 0.18, 0.02, 0.16, PINK_D, 0.8);   // quilt with hearts
  box(bx, 1.0, bz - 1.12, 1.6, 1.4, 0.1, WH); geo(new THREE.CylinderGeometry(0.6, 0.6, 0.1, 18, 1, false, 0, Math.PI), mat(bx, 1.7, bz - 1.12, 0, 1, 1, 1, Math.PI / 2), WH);   // headboard with an arch
  for (const s of [-0.38, 0.38]) box(bx + s, 0.72, bz - 0.8, 0.6, 0.16, 0.36, s < 0 ? PINK : WH);          // pillows
  for (const [px, pz] of [[-0.78, -1.1], [0.78, -1.1], [-0.78, 1.1], [0.78, 1.1]]) box(bx + px, 1.25, bz + pz, 0.08, 2.5, 0.08, WH);
  box(bx, 2.5, bz, 1.66, 0.06, 2.3, PINK);                                                                      // canopy top
  for (const s of [-1, 1]) for (const e of [-1, 1]) box(bx + s * 0.8, 1.7, bz + e * 1.08, 0.04, 1.5, 0.3, PINK, 0, 0, s * 0.05);   // tied-back drapes
  for (let i = 0; i < 16; i++) { const f = i / 15; gl.add(new THREE.IcosahedronGeometry(0.035, 0), mat(bx - 0.8 + f * 1.6, 2.42 - Math.sin(f * Math.PI) * 0.12, bz + 1.12), C([0xfff0a0, 0xffb0e0, 0xa0e0ff][i % 3])); gl.add(new THREE.IcosahedronGeometry(0.035, 0), mat(bx - 0.8 + f * 1.6, 2.42 - Math.sin(f * Math.PI) * 0.12, bz - 1.12), C([0xfff0a0, 0xffb0e0, 0xa0e0ff][i % 3])); }
  light(bx, 2.2, bz, 0xffd8a0, 3, 4);
  // plushies: a bunny, a unicorn, a dino
  const plush = (px, pz, col, kind) => { geo(new THREE.IcosahedronGeometry(0.13, 1), mat(px, 0.8, pz), C(col)); geo(new THREE.IcosahedronGeometry(0.1, 1), mat(px, 0.98, pz + 0.04), C(col));
    if (kind === 'bunny') for (const s of [-1, 1]) geo(BOX, mat(px + s * 0.04, 1.12, pz, 0, 0.04, 0.16, 0.03), C(col));
    if (kind === 'unicorn') { geo(new THREE.ConeGeometry(0.025, 0.12, 5), mat(px, 1.1, pz + 0.1, 0, 1, 1, 1, 0.5), GOLD); geo(BOX, mat(px, 1.0, pz - 0.07, 0, 0.05, 0.12, 0.05), PINK_D); }
    if (kind === 'dino') for (let k = 0; k < 3; k++) geo(new THREE.ConeGeometry(0.03, 0.07, 4), mat(px, 0.94 - k * 0.06, pz - 0.08 - k * 0.03), C(0xffa84a)); };
  plush(bx - 0.45, bz - 0.55, 0xffffff, 'bunny'); plush(bx, bz - 0.5, 0xfff0fa, 'unicorn'); plush(bx + 0.45, bz - 0.55, 0x7ac86a, 'dino');
  solid(bx, bz, 1.7, 2.4);
  // nightstand with a lamp
  box(bx + 1.15, 0.3, bz - 0.85, 0.5, 0.6, 0.45, WH); box(bx + 1.15, 0.64, bz - 0.85, 0.06, 0.12, 0.06, GOLD); gl.add(new THREE.CylinderGeometry(0.1, 0.16, 0.2, 10), mat(bx + 1.15, 0.8, bz - 0.85), C(0xffe0f0)); solid(bx + 1.15, bz - 0.85, 0.5, 0.45);
  uses.push({ lx: bx + 1.0, lz: bz + 0.2, r: 1.4, when: () => !g.controller.seat, label: '😴 Lie down in bed', run: () => {
    const p = room.dw(h, bx, bz - 0.2);
    g.controller.sitAt(p.x, p.z, h.ry, 0.55 * (h.K || 1), undefined, { kind: 'couch', recline: 1.25, legs: 'out', arms: 'lap' });
    g.player.heal(g.player.maxHp); g.hud.chat('😴 So cozy! Sweet dreams… (move to get up)', 'good');
    if (document.body.classList.contains('young')) g.guide?.say('So cozy! Night night!', { now: true });
  } });

  // ---- the gaming desk (right wall): RGB tower, two monitors, rainbow keyboard, cat-ear headphones, pink chair
  const dx = R - 0.5, dz = -0.2;
  box(dx, 0.74, dz, 0.75, 0.05, 1.8, WH); for (const e of [-0.82, 0.82]) box(dx, 0.36, dz + e, 0.7, 0.72, 0.05, WH);
  box(dx + 0.05, 0.98, dz - 0.38, 0.05, 0.42, 0.72, DARK, 0, 0, 0); gl.add(BOX, mat(dx - 0.0, 0.98, dz - 0.38, 0, 0.02, 0.38, 0.68), C(0x5ad0ff));      // monitor 1
  box(dx + 0.05, 0.98, dz + 0.38, 0.05, 0.42, 0.72, DARK); gl.add(BOX, mat(dx - 0.0, 0.98, dz + 0.38, 0, 0.02, 0.38, 0.68), C(0xff7ad8));             // monitor 2
  for (const e of [-0.38, 0.38]) box(dx + 0.12, 0.8, dz + e, 0.06, 0.12, 0.06, DARK);
  RAINBOW.forEach((c, k) => gl.add(BOX, mat(dx - 0.22, 0.775, dz - 0.3 + k * 0.1, 0, 0.16, 0.012, 0.1), c));                                      // keyboard
  gl.add(new THREE.CylinderGeometry(0.03, 0.035, 0.015, 8), mat(dx - 0.22, 0.775, dz + 0.42), C(0xff7ad8));                                            // mouse
  box(dx + 0.05, 0.42, dz + 1.25, 0.45, 0.84, 0.28, WH); RAINBOW.forEach((c, k) => gl.add(BOX, mat(dx - 0.18, 0.12 + k * 0.12, dz + 1.25, 0, 0.012, 0.1, 0.2), c));   // the tower, glass side glowing
  gl.add(new THREE.TorusGeometry(0.06, 0.015, 5, 12), mat(dx - 0.18, 0.55, dz + 1.25, Math.PI / 2), C(0x6ab8ff)); gl.add(new THREE.TorusGeometry(0.06, 0.015, 5, 12), mat(dx - 0.18, 0.32, dz + 1.25, Math.PI / 2), C(0xff7ad8));   // fans
  geo(new THREE.TorusGeometry(0.11, 0.025, 5, 12, Math.PI), mat(dx + 0.15, 0.86, dz - 0.75, 0, 1, 1, 1, 0, 0), PINK_D);                             // headphones with cat ears
  for (const s of [-1, 1]) geo(new THREE.ConeGeometry(0.035, 0.07, 4), mat(dx + 0.15 + s * 0.06, 0.96, dz - 0.75), PINK_D);
  const pcGlow = light(dx - 0.3, 1.1, dz, 0xb08aff, 4, 3.5); leds.push(pcGlow);
  solid(dx, dz, 0.8, 1.9); solid(dx + 0.05, dz + 1.25, 0.5, 0.35);
  // the chair
  const cx = dx - 0.8, cz = dz;
  box(cx, 0.48, cz, 0.55, 0.12, 0.55, PINK); box(cx - 0.27, 0.95, cz, 0.1, 0.9, 0.55, PINK, 0, 0, -0.08); box(cx - 0.3, 1.35, cz, 0.12, 0.2, 0.4, WH, 0, 0, -0.08);
  for (const s of [-1, 1]) box(cx, 0.68, cz + s * 0.3, 0.4, 0.05, 0.06, DARK);
  box(cx, 0.24, cz, 0.06, 0.4, 0.06, DARK); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; box(cx + Math.cos(a) * 0.2, 0.04, cz + Math.sin(a) * 0.2, 0.4, 0.04, 0.05, DARK, -a); }
  uses.push({ lx: cx - 0.3, lz: cz, r: 1.2, when: () => !g.controller.seat, label: '🎮 Play on the computer', sub: 'Star Catcher', run: () => {
    const p = room.dw(h, cx, cz);
    g.controller.sitAt(p.x, p.z, h.ry + Math.PI / 2, 0.48 * (h.K || 1), undefined, { kind: 'chair', arms: 'rest' });
    import('../ui/minigame.js').then((m) => m.starCatcher(g));
  } });

  // ---- TV on the front wall over a white dresser, with a fish tank; a big beanbag to watch from
  const tx = -0.6, tz = FR - 0.08;
  box(tx, 1.55, tz, 1.9, 1.08, 0.06, DARK); box(tx, 1.55, tz - 0.035, 1.78, 0.96, 0.01, C(0x1e2a36));
  screens.push({ corners: [[tx + 0.89, 2.03, tz - 0.045], [tx - 0.89, 2.03, tz - 0.045], [tx - 0.89, 1.07, tz - 0.045], [tx + 0.89, 1.07, tz - 0.045]] });
  box(tx, 0.4, tz - 0.3, 1.8, 0.8, 0.5, WH); for (const k of [-0.6, 0, 0.6]) box(tx + k, 0.55, tz - 0.56, 0.4, 0.02, 0.02, GOLD); solid(tx, tz - 0.3, 1.8, 0.5);
  gl.add(BOX, mat(tx + 0.45, 0.98, tz - 0.3, 0, 0.6, 0.35, 0.3), C(0x5ab8ff)); box(tx + 0.45, 0.82, tz - 0.3, 0.62, 0.04, 0.32, C(0x8a7a6a));          // fish tank
  for (const [fx, fy, c] of [[-0.15, 1.0, 0xff8a2a], [0.1, 0.92, 0xffd23a], [0.0, 1.06, 0xff6ad5]]) gl.add(BOX, mat(tx + 0.45 + fx, fy, tz - 0.3, 0, 0.07, 0.04, 0.02), C(c));
  uses.push({ lx: tx + 0.45, lz: tz - 1.0, r: 0.9, label: '🐠 Feed the fish', run: () => { g.hud.chat('🐠 The fish wiggle up for their food! Blub blub.', 'good'); g.hud.sfx?.('coin1', 6); } });
  uses.push({ lx: tx - 0.4, lz: tz - 1.0, r: 1.0, when: () => !g.controller.seat, get label() { return g.tv?.on ? 'Use the remote' : 'Turn on the TV'; }, sub: 'hetu tv', run: () => g.tv?.remote() });
  geo(new THREE.IcosahedronGeometry(0.6, 1), mat(tx, 0.32, 0.6, 0, 1.2, 0.55, 1.1), LAV); geo(new THREE.IcosahedronGeometry(0.5, 1), mat(tx + 1.2, 0.28, 0.9, 0, 1.1, 0.5, 1.0), MINT);   // beanbags
  solid(tx, 0.6, 1.2, 1.1); solid(tx + 1.2, 0.9, 1.0, 0.9);
  for (const [sx, sz, c] of [[tx, 0.6, 'lav'], [tx + 1.2, 0.9, 'mint']]) uses.push({ lx: sx, lz: sz - 0.8, r: 1.1, when: () => !g.controller.seat, label: '🛋️ Flop on the beanbag', run: () => {
    const p = room.dw(h, sx, sz); g.controller.sitAt(p.x, p.z, h.ry, 0.36 * (h.K || 1), undefined, { kind: 'couch', recline: 0.5, legs: 'out', arms: 'lap' });
    g.hud.chat(g.tv?.on ? 'Comfy! (move to get up)' : 'Comfy! Press E for the TV. (move to get up)', 'good'); } });
  // sitting anywhere in here: look out of your own eyes (the TV fills the screen; scroll to zoom)
  uses.push({ lx: 0, lz: 0, r: 9, when: () => !!g.controller.seat, get label() { return g.controller.fp ? '🎥 Back to normal view' : '👀 First-person view'; }, sub: 'scroll to zoom', run: () => g.controller.setFirstPerson(!g.controller.fp) });
  uses.push({ lx: tx, lz: 0.6, r: 1.6, when: () => !!g.controller.seat, get label() { return g.tv?.on ? 'Use the remote' : 'Turn on the TV'; }, sub: 'hetu tv', run: () => g.tv?.remote() });

  // ---- closet (left wall, front): her wardrobe; toy box at the foot of the bed; bookshelf; easel; dollhouse
  const clz = FR - 1.3;
  box(L + 0.3, 1.1, clz, 0.55, 2.2, 1.5, WH); for (const e of [-0.37, 0.37]) { box(L + 0.58, 1.1, clz + e, 0.02, 2.0, 0.7, LAV); geo(new THREE.CylinderGeometry(0.025, 0.025, 0.05, 6), mat(L + 0.6, 1.1, clz + e * 0.15, 0, 1, 1, 1, 0, Math.PI / 2), GOLD); }
  solid(L + 0.3, clz, 0.6, 1.5);
  uses.push({ lx: L + 1.1, lz: clz, r: 1.2, label: '👗 Open my closet', sub: 'dress up', run: () => g.wardrobeUI?.show() });
  box(bx, 0.25, bz + 1.45, 1.1, 0.5, 0.5, PINK_D); box(bx, 0.52, bz + 1.45, 1.14, 0.06, 0.54, PINK); for (let i = 0; i < 3; i++) box(bx - 0.35 + i * 0.35, 0.3, bz + 1.71, 0.18, 0.18, 0.02, RAINBOW[i * 2]);
  solid(bx, bz + 1.45, 1.1, 0.5);
  uses.push({ lx: bx, lz: bz + 2.1, r: 1.0, label: '🧸 Open the toy box', run: () => g.wardrobeUI?.show('toy') });
  // bookshelf on the back wall
  const shx = 0.9; box(shx, 0.9, BK + 0.22, 1.2, 1.8, 0.35, WH);
  for (let r2 = 0; r2 < 4; r2++) { box(shx, 0.2 + r2 * 0.45, BK + 0.24, 1.14, 0.03, 0.33, C(0xeae4da)); for (let k = 0; k < 7; k++) box(shx - 0.48 + k * 0.155, 0.36 + r2 * 0.45, BK + 0.26, 0.11, 0.26 + (k % 3) * 0.03, 0.24, RAINBOW[(k + r2) % 6]); }
  solid(shx, BK + 0.22, 1.2, 0.4);
  uses.push({ lx: shx, lz: BK + 1.0, r: 1.0, label: '📖 Read a story', sub: 'Skye’s Secret', run: () => { const sp = g.spark?.S || g.learner?.s?.spark; const ch = Math.max(0, (sp?.story?.ch ?? 1) - 1); g.sparkUI?.showStory?.(ch); } });
  // an easel with her painting (a rainbow and a sun)
  const ex = R - 0.7, ez = FR - 0.8;
  for (const s of [-1, 1]) box(ex + s * 0.25, 0.8, ez, 0.05, 1.6, 0.05, C(0x9a6a3a), 0, 0.15 * s, 0); box(ex, 0.6, ez - 0.25, 0.05, 1.2, 0.05, C(0x9a6a3a), 0, -0.2);
  box(ex, 1.15, ez + 0.04, 0.7, 0.55, 0.03, WH); RAINBOW.forEach((c, k) => geo(new THREE.TorusGeometry(0.22 - k * 0.025, 0.012, 3, 12, Math.PI), mat(ex, 1.02, ez + 0.06), c));
  geo(new THREE.CircleGeometry(0.06, 10), mat(ex + 0.22, 1.32, ez + 0.06), GOLD);
  solid(ex, ez, 0.6, 0.4);
  uses.push({ lx: ex - 0.2, lz: ez - 0.8, r: 0.9, label: '🎨 Paint a picture', run: () => { g.hud.chat(['🎨 You paint a rainbow. Beautiful!', '🎨 You paint your family. Everyone is smiling!', '🎨 You paint a dinosaur eating a cupcake. Masterpiece!'][Math.floor(Math.random() * 3)], 'good'); g.character?.emote?.('cheer'); } });
  // dollhouse in the back-right corner
  const hx = R - 0.55, hz = BK + 0.5;
  box(hx, 0.4, hz, 0.8, 0.8, 0.5, C(0xffe0ec)); geo(new THREE.ConeGeometry(0.6, 0.4, 4), mat(hx, 1.0, hz, Math.PI / 4, 1, 1, 0.65), PINK_D);
  for (const [wx, wy] of [[-0.2, 0.25], [0.2, 0.25], [-0.2, 0.6], [0.2, 0.6]]) gl.add(BOX, mat(hx + wx, wy, hz + 0.26, 0, 0.16, 0.16, 0.01), C(0xfff2a0));
  solid(hx, hz, 0.8, 0.5);
  uses.push({ lx: hx - 0.4, lz: hz + 0.8, r: 0.9, label: '🏠 Play with the dollhouse', run: () => { g.hud.chat(['🏠 The little family has a tea party.', '🏠 Bedtime in the dollhouse. Shh!', '🏠 The puppy in the dollhouse wants a walk!'][Math.floor(Math.random() * 3)], 'good'); } });
  // a window (it's always a nice view) with curtains, posters
  wbox(2, L + 0.04, 1.6, -0.9, 0.04, 1.0, 1.2, C(0xbfe4ff)); for (const e of [-0.72, 0.72]) wbox(2, L + 0.07, 1.6, -0.9 + e, 0.05, 1.3, 0.3, PINK);
  wbox(2, L + 0.05, 2.2, -0.9, 0.06, 0.08, 1.6, WH);
  wbox(0, -1.2, 1.6, BK + 0.04, 0.6, 0.8, 0.02, MINT); wbox(0, -1.2, 1.6, BK + 0.05, 0.3, 0.3, 0.02, C(0x5aa84a));      // dino poster
  wbox(3, R - 0.04, 1.75, -1.6, 0.02, 0.7, 0.55, LAV); wbox(3, R - 0.05, 1.8, -1.6, 0.02, 0.25, 0.25, C(0xffffff));  // unicorn poster

  // ---- party lights! (the switch by the door)
  uses.push({ lx: L + 0.9, lz: FR - 0.4, r: 0.9, get label() { return h._party ? '💡 Normal lights' : '🎉 Party lights!'; }, run: () => {
    h._party = !h._party; g.hud.sfx?.(h._party ? 'levelup' : 'blip');
    clearInterval(h._partyT);
    if (h._party) { let t = 0; h._partyT = setInterval(() => { if (!h._party || g.interiors?.cur?.h !== h) { clearInterval(h._partyT); return; } t += 0.1; leds.forEach((l, i) => l.color.setHSL((t * 0.4 + i * 0.3) % 1, 1, 0.6)); }, 100); }
    else { leds[0]?.color.setHex(0xff9ad8); leds[1]?.color.setHex(0x9ad8ff); leds[2]?.color.setHex(0xb08aff); }
  } });
  // and the slow colour drift of the PC glow
  { let t = 0; clearInterval(h._pcT); h._pcT = setInterval(() => { if (g.interiors?.cur?.h !== h) { clearInterval(h._pcT); return; } t += 0.05; if (!h._party) pcGlow.color.setHSL((t * 0.1) % 1, 0.8, 0.6); }, 50); }

  // ---- the way out: back to the basement
  uses.push({ lx: 0, lz: FR - 0.6, r: 1.2, label: 'Back to the basement', run: () => room.switchTo(h.base, { lx: -7.75 + 1.0, lz: 0.8, face: Math.PI / 2 }) });
}
