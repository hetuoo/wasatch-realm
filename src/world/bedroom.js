// Thalia's room (her idea!): through the pink-signed door in the basement. Big and roomy: the bed faces a big smart TV
// (lie down = first person on the screen, full screen from the remote), the door stays clear. Lighting modes on the LED
// strips (Cozy, Rainbow, Party with a disco ball, Galaxy, Ocean, Sunset, Off), a glowing name sign, a gaming desk with
// a glowing PC (Star Catcher), a claw machine that wins plushies (they show up on her shelf), a piano that plays (and
// teaches Twinkle Twinkle), a karaoke mic, a hanging egg chair, a reading teepee, a mini fridge, a closet (wardrobe), a
// toy box (toys), books (Skye's story), a fish tank, a lava lamp, a dollhouse, an easel, glow stars on the ceiling.
// Built by world/interiors.js (design units; x across, -z toward the back wall; y up from the floor). Meshes that change
// colour go into `lights` (they're added to the room group with the lamps).
import * as THREE from 'three';
import { mat } from '../util/geo.js';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const C = (h) => new THREE.Color(h);
const PINK = C(0xf6a8c8), PINK_D = C(0xe07aa6), LAV = C(0xc8a8f0), WH = C(0xfaf7f2), MINT = C(0x9ae0c8), GOLD = C(0xffd56a), DARK = C(0x22202a), WOOD = C(0xc89a6a);
const RAINBOW = [0xff6a6a, 0xffa84a, 0xffe06a, 0x8ae86a, 0x6ab8ff, 0xb08aff].map(C);
export const LIGHT_MODES = [['cinema', '🎬', 'Cinematic'], ['cozy', '🕯️', 'Cozy'], ['rainbow', '🌈', 'Rainbow'], ['party', '🪩', 'Party'], ['galaxy', '🌌', 'Galaxy'], ['ocean', '🌊', 'Ocean'], ['sunset', '🌅', 'Sunset'], ['off', '🌙', 'Lights off']];
const PLUSH = [['🦄', 0xfff0fa], ['🐻', 0xc89a6a], ['🐰', 0xffffff], ['🦖', 0x7ac86a], ['🐱', 0xffb0d0], ['🐼', 0xf2f2f2], ['🦊', 0xe8742a], ['🐸', 0x6ac85a]];

export function bedroomFloor({ b, gl, WB, box, geo, wbox, solid, uses, lights, screens, W, D, H, room, g, h }) {
  const L = -W / 2, R = W / 2, BK = -D / 2, FR = D / 2, K = h.K || 1, base = lights[0];
  const plight = (x, y, z, c, i = 6, d = 9) => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); lights.push(l); return l; };
  const live = (geo2, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo2, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); lights.push(o); return o; };
  const basic = (c) => new THREE.MeshBasicMaterial({ color: c });
  const sit = (lx, lz, yaw, lift, opt) => { const p = room.dw(h, lx, lz); g.controller.sitAt(p.x, p.z, h.ry + yaw, lift * K, undefined, opt); };
  const young = () => document.body.classList.contains('young');
  const say = (t) => { if (young()) g.guide?.say(t, { now: true }); };

  // ---- walls: pink stripe, white baseboards; glow stars on the ceiling
  for (const [i, x, z, w, d] of [[0, 0, BK + 0.03, W, 0.04], [1, 0, FR - 0.03, W, 0.04], [2, L + 0.03, 0, 0.04, D], [3, R - 0.03, 0, 0.04, D]]) { wbox(i, x, 1.0, z, w, 0.12, d, PINK); wbox(i, x, 0.06, z, w, 0.12, d, WH); }
  const stars = [];
  for (let i = 0; i < 40; i++) { const x = L + 0.5 + ((i * 37) % 100) / 100 * (W - 1), z = BK + 0.5 + ((i * 61) % 100) / 100 * (D - 1); stars.push(live(new THREE.OctahedronGeometry(0.05 + (i % 3) * 0.025, 0), basic(i % 4 ? 0xfff6c0 : 0xc8f0ff), x, H - 0.02, z, 0, i, 0)); }

  // ---- LED strips: 48 segments around the ceiling edge; they change with the light mode
  const leds = [], per = 12;
  const side = (x0, z0, x1, z1) => { for (let k = 0; k < per; k++) { const f = (k + 0.5) / per, len = Math.hypot(x1 - x0, z1 - z0) / per; const m = live(new THREE.BoxGeometry(Math.abs(x1 - x0) > 0.1 ? len : 0.06, 0.06, Math.abs(z1 - z0) > 0.1 ? len : 0.06), basic(0xffffff), x0 + (x1 - x0) * f, H - 0.07, z0 + (z1 - z0) * f); leds.push(m); } };
  side(L + 0.06, BK + 0.06, R - 0.06, BK + 0.06); side(R - 0.06, BK + 0.06, R - 0.06, FR - 0.06); side(R - 0.06, FR - 0.06, L + 0.06, FR - 0.06); side(L + 0.06, FR - 0.06, L + 0.06, BK + 0.06);
  const wash = [plight(L + 1.5, H - 0.5, BK + 1.5, 0xff9ad8), plight(R - 1.5, H - 0.5, BK + 1.5, 0x9ad8ff), plight(R - 1.5, H - 0.5, FR - 1.5, 0xb08aff), plight(L + 1.5, H - 0.5, FR - 1.5, 0xffd8a0)];

  // ---- disco ball in the middle of the ceiling
  const disco = live(new THREE.IcosahedronGeometry(0.28, 1), new THREE.MeshStandardMaterial({ color: 0xdfe4ea, metalness: 0.9, roughness: 0.15, flatShading: true }), 0, H - 0.55, 0);
  live(new THREE.CylinderGeometry(0.01, 0.01, 0.3, 4), basic(0x888888), 0, H - 0.15, 0);
  const spots = []; for (let i = 0; i < 10; i++) { const s = live(new THREE.CircleGeometry(0.14, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }), 0, 0.03, 0, -Math.PI / 2); spots.push(s); }

  // ---- glowing name sign on the back wall
  { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const x = cv.getContext('2d'); x.font = 'italic 900 92px "Brush Script MT", cursive, system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#ff4ab8'; x.shadowBlur = 24; x.fillStyle = '#ffe0f4'; x.fillText('Thalia ♥', 256, 68); x.fillText('Thalia ♥', 256, 68);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    live(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }), -1.2, 2.45, BK + 0.06); }

  // ---- rainbow rug
  RAINBOW.forEach((c, k) => geo(new THREE.CylinderGeometry(2.0 - k * 0.28, 2.0 - k * 0.28, 0.02, 28), mat(0.6, 0.012 + k * 0.002, -0.3), c));

  // ---- the canopy bed: headboard on the left wall, facing the TV on the right wall
  const bx = L + 1.35, bz = -0.3;
  box(bx, 0.22, bz, 2.4, 0.3, 1.7, WH); box(bx, 0.48, bz, 2.3, 0.22, 1.6, C(0xfff0f6));
  box(bx + 0.3, 0.62, bz, 1.7, 0.08, 1.66, LAV); for (let i = 0; i < 6; i++) box(bx + (i % 3) * 0.5 - 0.2, 0.67, bz - 0.35 + Math.floor(i / 3) * 0.7, 0.16, 0.02, 0.18, PINK_D, 0.8);
  box(L + 0.12, 1.0, bz, 0.1, 1.4, 1.7, WH); geo(new THREE.CylinderGeometry(0.85, 0.85, 0.1, 20, 1, false, 0, Math.PI), mat(L + 0.12, 1.7, bz, Math.PI / 2, 1, 1, 1, Math.PI / 2), WH);
  for (const s of [-0.4, 0.4]) box(bx - 0.85, 0.72, bz + s, 0.36, 0.16, 0.6, s < 0 ? PINK : WH);
  for (const [px, pz] of [[-1.15, -0.8], [-1.15, 0.8], [1.15, -0.8], [1.15, 0.8]]) box(bx + px, 1.25, bz + pz, 0.08, 2.5, 0.08, WH);
  box(bx, 2.5, bz, 2.4, 0.06, 1.76, PINK);
  for (const s of [-1, 1]) for (const e of [-1, 1]) box(bx + s * 1.15, 1.7, bz + e * 0.82, 0.3, 1.5, 0.04, PINK);
  for (let i = 0; i < 20; i++) { const f = i / 19; for (const e of [-0.85, 0.85]) gl.add(new THREE.IcosahedronGeometry(0.035, 0), mat(bx - 1.15 + f * 2.3, 2.42 - Math.sin(f * Math.PI) * 0.14, bz + e), C([0xfff0a0, 0xffb0e0, 0xa0e0ff][i % 3])); }
  plight(bx, 2.2, bz, 0xffd8a0, 3, 4);
  // plushies she has won in the claw machine sit on the bed and the shelf over it
  const won = g.player.flags.plush || [];
  const plush = (px, py, pz, col, k) => { geo(new THREE.IcosahedronGeometry(0.13, 1), mat(px, py, pz), C(col)); geo(new THREE.IcosahedronGeometry(0.1, 1), mat(px, py + 0.18, pz), C(col)); if (k % 2) for (const s of [-1, 1]) geo(BOX, mat(px, py + 0.3, pz + s * 0.04, 0, 0.03, 0.12, 0.04), C(col)); else for (const s of [-1, 1]) geo(new THREE.IcosahedronGeometry(0.04, 0), mat(px, py + 0.27, pz + s * 0.07), C(col)); };
  [[0xffffff, 1], [0xfff0fa, 0], [0x7ac86a, 2]].forEach(([c, k], i) => plush(bx - 0.6, 0.8, bz - 0.5 + i * 0.5, c, k));
  box(L + 0.2, 2.0, bz, 0.3, 0.05, 1.6, WH);
  won.slice(0, 8).forEach((w, i) => plush(L + 0.2, 2.14, bz - 0.7 + i * 0.2, PLUSH[w % PLUSH.length][1], w));
  solid(bx, bz, 2.5, 1.8);
  for (const e of [-1.25, 1.25]) { box(L + 0.35, 0.3, bz + e, 0.5, 0.6, 0.45, WH); solid(L + 0.35, bz + e, 0.5, 0.45); }
  geo(new THREE.CylinderGeometry(0.1, 0.16, 0.22, 10), mat(L + 0.35, 0.72, bz - 1.25), C(0xffe0f0));
  // lava lamp on the other nightstand
  live(new THREE.CylinderGeometry(0.07, 0.11, 0.4, 10), new THREE.MeshBasicMaterial({ color: 0xff5aa8, transparent: true, opacity: 0.55 }), L + 0.35, 0.82, bz + 1.25);
  const blobs = [0, 1, 2].map((i) => live(new THREE.IcosahedronGeometry(0.035, 1), basic(0xffd23a), L + 0.35, 0.7 + i * 0.1, bz + 1.25));
  uses.push({ lx: bx + 1.6, lz: bz, r: 1.6, when: () => !g.controller.seat, label: '😴 Lie in bed and watch TV', run: () => {
    sit(bx - 0.2, bz, Math.PI / 2, 0.55, { kind: 'couch', recline: 1.0, legs: 'out', arms: 'lap' });
    g.controller.setFirstPerson(true); g.controller.fpFov = 30; g.controller.pitch = -0.08;   // zoomed in: the TV fills the view (scroll to zoom out)
    g.player.heal(g.player.maxHp);
    g.hud.chat(g.tv?.on ? '😴 Cozy! E for the remote (⛶ full screen). Scroll to zoom. Move to get up.' : '😴 Cozy! Press E to turn on the TV. Scroll to zoom. Move to get up.', 'good');
    say('So cozy!');
  } });

  // ---- the big smart TV on the right wall, over a media console with a game console and a soundbar
  const tz = -0.3, tw = 3.0, th = 1.7, ty = 1.75;
  box(R - 0.05, ty, tz, 0.06, th + 0.12, tw + 0.12, DARK); box(R - 0.085, ty, tz, 0.01, th, tw, C(0x1e2a36));
  screens.push({ corners: [[R - 0.095, ty + th / 2, tz - tw / 2], [R - 0.095, ty + th / 2, tz + tw / 2], [R - 0.095, ty - th / 2, tz + tw / 2], [R - 0.095, ty - th / 2, tz - tw / 2]] });
  box(R - 0.35, 0.3, tz, 0.55, 0.6, 2.6, WH); box(R - 0.6, 0.66, tz, 0.08, 0.08, 1.4, DARK); box(R - 0.35, 0.68, tz - 0.9, 0.3, 0.08, 0.4, WH); gl.add(BOX, mat(R - 0.2, 0.69, tz - 0.9, 0, 0.02, 0.02, 0.3), C(0x6ad0ff));
  solid(R - 0.35, tz, 0.6, 2.6);
  const tvUse = (lx, lz, r, when) => uses.push({ lx, lz, r, when, get label() { return g.tv?.on ? '📺 Smart TV remote' : '📺 Turn on the TV'; }, sub: 'YouTube · hetu tv', run: () => { g.tv?.remote(); if (g.tv) g.tv.tab = 'home'; } });
  tvUse(R - 1.2, tz, 1.3, () => !g.controller.seat);
  tvUse(0, 0, 12, () => !!g.controller.seat);
  uses.push({ lx: 0, lz: 0, r: 12, when: () => !!g.controller.seat && g.tv?.on, label: '⛶ Watch full screen', run: () => g.tv?.fullscreen(true) });
  uses.push({ lx: 0, lz: 0, r: 12, when: () => !!g.controller.seat, get label() { return g.controller.fp ? '🎥 Back to normal view' : '👀 First-person view'; }, sub: 'scroll to zoom', run: () => g.controller.setFirstPerson(!g.controller.fp) });
  // beanbags facing the TV
  for (const [sx, sz, c] of [[1.4, -1.3, LAV], [1.4, 0.7, MINT], [0.4, -0.3, PINK]]) {
    geo(new THREE.IcosahedronGeometry(0.55, 1), mat(sx, 0.3, sz, 0, 1.15, 0.55, 1.1), c); solid(sx, sz, 1.0, 1.0);
    uses.push({ lx: sx, lz: sz, r: 1.45, when: () => !g.controller.seat, label: '🛋️ Flop on the beanbag', run: () => { sit(sx, sz, Math.PI / 2, 0.36, { kind: 'couch', recline: 0.5, legs: 'out', arms: 'lap' }); g.hud.chat('Comfy! E for the TV. (move to get up)', 'good'); } });
  }

  // ---- gaming desk on the back wall: glowing PC, two monitors, rainbow keyboard, cat-ear headphones, pink chair
  const dx = 2.6, dz = BK + 0.45;
  box(dx, 0.74, dz, 1.9, 0.05, 0.75, WH); for (const e of [-0.88, 0.88]) box(dx + e, 0.36, dz, 0.05, 0.72, 0.7, WH);
  for (const [e, c] of [[-0.42, 0x5ad0ff], [0.42, 0xff7ad8]]) { box(dx + e, 1.0, dz - 0.15, 0.74, 0.44, 0.05, DARK); gl.add(BOX, mat(dx + e, 1.0, dz - 0.12, 0, 0.7, 0.4, 0.02), C(c)); box(dx + e, 0.82, dz - 0.2, 0.06, 0.14, 0.06, DARK); }
  RAINBOW.forEach((c, k) => gl.add(BOX, mat(dx - 0.3 + k * 0.1, 0.775, dz + 0.15, 0, 0.1, 0.012, 0.16), c));
  geo(new THREE.TorusGeometry(0.11, 0.025, 5, 12, Math.PI), mat(dx + 0.75, 0.86, dz + 0.1), PINK_D); for (const s of [-1, 1]) geo(new THREE.ConeGeometry(0.035, 0.07, 4), mat(dx + 0.75 + s * 0.06, 0.96, dz + 0.1), PINK_D);
  box(dx + 1.25, 0.42, dz + 0.05, 0.28, 0.84, 0.45, WH); const pcLeds = RAINBOW.map((c, k) => live(new THREE.BoxGeometry(0.2, 0.1, 0.012), basic(c), dx + 1.25, 0.12 + k * 0.12, dz + 0.285));
  const pcGlow = plight(dx, 1.1, dz + 0.5, 0xb08aff, 4, 3.5);
  solid(dx, dz, 1.95, 0.8); solid(dx + 1.25, dz + 0.05, 0.3, 0.5);
  const cx = dx, cz = dz + 0.85;
  box(cx, 0.48, cz, 0.55, 0.12, 0.55, PINK); box(cx, 0.95, cz + 0.27, 0.55, 0.9, 0.1, PINK, 0, -0.08); box(cx, 1.35, cz + 0.3, 0.4, 0.2, 0.12, WH, 0, -0.08);
  for (const s of [-1, 1]) box(cx + s * 0.3, 0.68, cz, 0.06, 0.05, 0.4, DARK);
  box(cx, 0.24, cz, 0.06, 0.4, 0.06, DARK); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; box(cx + Math.cos(a) * 0.2, 0.04, cz + Math.sin(a) * 0.2, 0.4, 0.04, 0.05, DARK, -a); }
  uses.push({ lx: cx, lz: cz + 0.4, r: 1.0, when: () => !g.controller.seat, label: '🎮 Play on the computer', sub: 'Star Catcher', run: () => { sit(cx, cz, Math.PI, 0.48, { kind: 'chair', arms: 'rest' }); import('../ui/minigame.js').then((m) => m.starCatcher(g)); } });
  // mini fridge next to the desk
  box(R - 0.45, 0.4, BK + 0.4, 0.55, 0.8, 0.5, C(0xffb0d0)); box(R - 0.45, 0.62, BK + 0.66, 0.04, 0.2, 0.02, WH); solid(R - 0.45, BK + 0.4, 0.55, 0.5);
  gl.add(BOX, mat(R - 0.45, 0.82, BK + 0.66, 0, 0.4, 0.04, 0.01), C(0x8ad8ff));   // the fridge's little light
  uses.push({ lx: R - 0.45, lz: BK + 1.2, r: 1.0, label: '🥤 Open the mini fridge', sub: 'Dr Pepper, snacks…', run: () => import('../ui/roomfun.js').then((m) => m.fridge(g)) });
  // snack shelf with chips and a popcorn maker (movie night!)
  box(R - 1.25, 0.45, BK + 0.3, 0.7, 0.9, 0.4, WH); for (let i = 0; i < 6; i++) box(R - 1.48 + (i % 3) * 0.23, 0.98, BK + 0.3 + Math.floor(i / 3) * 0.12 - 0.06, 0.18, 0.24, 0.1, [C(0xff3a3a), C(0xffa020), C(0x3a8ad8), C(0xffd23a), C(0x8ae86a), C(0xb08aff)][i]);
  box(R - 1.25, 1.35, BK + 0.3, 0.36, 0.5, 0.3, C(0xd8362a)); gl.add(BOX, mat(R - 1.25, 1.38, BK + 0.46, 0, 0.26, 0.32, 0.01), C(0xfff2c0)); geo(new THREE.IcosahedronGeometry(0.08, 0), mat(R - 1.25, 1.33, BK + 0.4), C(0xfff8e0));
  solid(R - 1.25, BK + 0.3, 0.7, 0.4);
  uses.push({ lx: R - 1.25, lz: BK + 1.1, r: 0.9, label: '🍿 Make popcorn', sub: 'movie night!', run: () => {
    const at = room.dw(h, R - 1.25, BK + 0.5); g.hud.sfx?.('tick'); let n = 0; const pop = setInterval(() => { g.particles?.burst(new THREE.Vector3(at.x, g.controller.pos.y + 1.6, at.z), 0xfff8e0, 4, 0.6, 0.5); g.hud.sfx?.('coin1', 1 + (n % 6)); if (++n > 10) { clearInterval(pop); g.player.add('popcorn', 1); g.hud.chat('🍿 Fresh popcorn! (in your pack, or press E on it to eat)', 'good'); say('Pop pop pop! Popcorn!'); } }, 180);
  } });
  uses.push({ lx: 0.6, lz: -0.3, r: 1.7, when: () => !g.controller.seat, label: '🎬 Movie night!', sub: 'cinema lights + a channel', run: () => {
    mode('cinema'); const t2 = g.tv; if (!t2) return; const go = () => { t2.tab = 'chan'; t2.openRemote(); }; if (!t2.on) { t2.power(true).then(go); } else go();
  } });

  // ---- piano and karaoke (back wall, left of the desk)
  const px = -0.2, pz = BK + 0.45;
  box(px, 0.7, pz, 1.4, 0.12, 0.45, DARK); for (let i = 0; i < 12; i++) box(px - 0.6 + i * 0.108, 0.77, pz + 0.12, 0.09, 0.02, 0.2, WH); for (const i of [0, 1, 3, 4, 5, 7, 8, 10]) box(px - 0.55 + i * 0.108, 0.79, pz + 0.07, 0.05, 0.03, 0.12, DARK);
  for (const e of [-0.6, 0.6]) box(px + e, 0.35, pz, 0.06, 0.7, 0.3, DARK); solid(px, pz, 1.4, 0.45);
  uses.push({ lx: px, lz: pz + 0.9, r: 0.9, label: '🎹 Play the piano', sub: 'learn Twinkle Twinkle', run: () => import('../ui/roomfun.js').then((m) => m.piano(g)) });
  const mx = 3.2, mz = 2.4; box(mx, 0.6, mz, 0.04, 1.2, 0.04, DARK); geo(new THREE.CylinderGeometry(0.2, 0.22, 0.03, 10), mat(mx, 0.02, mz), DARK); geo(new THREE.IcosahedronGeometry(0.06, 1), mat(mx, 1.28, mz), C(0xc0c0c8)); geo(new THREE.CylinderGeometry(0.025, 0.02, 0.15, 6), mat(mx, 1.18, mz), DARK);
  solid(mx, mz, 0.3, 0.3);
  uses.push({ lx: mx - 0.6, lz: mz, r: 0.9, label: '🎤 Sing karaoke!', sub: 'on the TV', run: () => {
    const t = g.tv; if (!t) return; if (!t.on) t.power(true); setTimeout(() => { t.tab = 'yt'; t.search('kids karaoke songs with lyrics'); t.openRemote(); }, 900);
    g.character.emote?.('dance'); h._party = true; mode('party', true); say('Sing along!');
  } });

  // ---- hanging egg chair and a window (back-left), a reading teepee (front-left)
  const ex = L + 1.2, ez = BK + 1.1;
  const egg = live(new THREE.SphereGeometry(0.55, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.75), new THREE.MeshLambertMaterial({ color: 0xfff6ee, side: THREE.DoubleSide }), ex, 1.1, ez, Math.PI * 0.55, 0, 0);
  live(new THREE.CylinderGeometry(0.01, 0.01, 1.4, 4), basic(0x999999), ex, H - 0.7, ez);
  geo(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 14), mat(ex, 0.75, ez), PINK);
  uses.push({ lx: ex + 0.8, lz: ez + 0.4, r: 0.9, when: () => !g.controller.seat, label: '🥚 Swing in the egg chair', run: () => { sit(ex, ez, Math.PI / 4, 0.75, { kind: 'chair', arms: 'lap' }); h._egg = { t: 0 }; } });
  wbox(0, L + 2.6, 1.6, BK + 0.04, 1.2, 1.1, 0.03, C(0xbfe4ff)); for (const e of [-0.75, 0.75]) wbox(0, L + 2.6 + e, 1.6, BK + 0.07, 0.3, 1.4, 0.04, PINK); wbox(0, L + 2.6, 2.3, BK + 0.06, 1.8, 0.08, 0.06, WH);
  const tpx = L + 1.0, tpz = FR - 1.0;
  geo(new THREE.ConeGeometry(0.85, 2.0, 6, 1, true), mat(tpx, 1.0, tpz), C(0xf2e6d8)); for (let i = 0; i < 4; i++) geo(new THREE.CylinderGeometry(0.02, 0.02, 2.4, 4), mat(tpx + Math.cos(i * 1.57) * 0.1, 1.1, tpz + Math.sin(i * 1.57) * 0.1, 0, 1, 1, 1, Math.cos(i * 1.57) * 0.25, -Math.sin(i * 1.57) * 0.25), WOOD);
  for (let i = 0; i < 12; i++) gl.add(new THREE.IcosahedronGeometry(0.03, 0), mat(tpx + Math.cos(i * 0.52) * (0.7 - (i % 3) * 0.15), 0.5 + (i % 3) * 0.45, tpz + Math.sin(i * 0.52) * (0.7 - (i % 3) * 0.15)), C([0xfff0a0, 0xffb0e0][i % 2]));
  solid(tpx, tpz, 1.4, 1.4);
  uses.push({ lx: tpx + 1.1, lz: tpz - 0.5, r: 1.0, label: '⛺ Read in the teepee', sub: 'Skye’s Secret', run: () => { const sp = g.learner?.s?.spark; g.sparkUI?.showStory?.(Math.max(0, (sp?.story?.ch ?? 1) - 1)); } });

  // ---- closet (her wardrobe) and a toy box, front wall left of the door
  const clx = -2.6;
  box(clx, 1.1, FR - 0.3, 1.6, 2.2, 0.55, WH); for (const e of [-0.4, 0.4]) { box(clx + e, 1.1, FR - 0.57, 0.76, 2.0, 0.02, LAV); geo(new THREE.CylinderGeometry(0.025, 0.025, 0.05, 6), mat(clx + e * 0.2, 1.1, FR - 0.6, 0, 1, 1, 1, Math.PI / 2), GOLD); }
  solid(clx, FR - 0.3, 1.6, 0.6);
  uses.push({ lx: clx, lz: FR - 1.2, r: 1.0, label: '👗 Open my closet', sub: 'dress up', run: () => g.wardrobeUI?.show() });
  box(bx + 1.6, 0.25, bz + 1.3, 0.9, 0.5, 0.5, PINK_D); box(bx + 1.6, 0.52, bz + 1.3, 0.94, 0.06, 0.54, PINK); solid(bx + 1.6, bz + 1.3, 0.9, 0.5);
  uses.push({ lx: bx + 1.6, lz: bz + 2.0, r: 0.8, label: '🧸 Open the toy box', run: () => g.wardrobeUI?.show('toy') });

  // ---- vanity with a lit mirror (makeover: change your hair and face) and a hamster in a cage with a wheel
  const vx = -4.6, vz = 1.6;
  box(vx, 0.38, vz, 0.5, 0.76, 1.1, WH); box(L + 0.05, 1.45, vz, 0.04, 0.9, 0.8, C(0xd8f0ff)); for (let i = 0; i < 8; i++) { const a2 = (i / 8) * Math.PI * 2; gl.add(new THREE.IcosahedronGeometry(0.04, 0), mat(L + 0.08, 1.45 + Math.sin(a2) * 0.5, vz + Math.cos(a2) * 0.45), C(0xfff6d8)); }
  geo(new THREE.CylinderGeometry(0.18, 0.18, 0.4, 10), mat(vx + 0.7, 0.2, vz), PINK); solid(vx, vz, 0.5, 1.1);
  uses.push({ lx: vx + 1.0, lz: vz, r: 0.9, label: '💄 Makeover at the mirror', sub: 'hair, face, outfit colours', run: () => import('../ui/creator.js').then(({ openCreator }) => { const p = g.profile; document.exitPointerLock?.(); openCreator({ profile: p, parent: p.role === 'parent', onCancel: () => g.relock?.(), onDone: (d) => { p.outfit = d.outfit; g.profiles?.update(p); g.style?.apply(); g.hud.chat('💄 Looking fabulous!', 'good'); say('So pretty!'); g.relock?.(); } }); }) });
  const hmx = 3.3, hmz = FR - 0.4;
  box(hmx, 0.35, hmz, 0.5, 0.7, 0.7, WH); box(hmx, 0.95, hmz, 0.5, 0.5, 0.7, C(0xe8f6ff)); for (let i = 0; i < 6; i++) box(hmx, 0.95, hmz - 0.3 + i * 0.12, 0.52, 0.5, 0.01, C(0xc0c8d0));
  const wheel = live(new THREE.TorusGeometry(0.14, 0.02, 4, 12), basic(0xff8ad0), hmx + 0.05, 0.9, hmz - 0.1, 0, Math.PI / 2, 0);
  const ham = live(new THREE.IcosahedronGeometry(0.06, 1), new THREE.MeshLambertMaterial({ color: 0xe8b070 }), hmx, 0.79, hmz + 0.15);
  solid(hmx, hmz, 0.5, 0.7);
  uses.push({ lx: hmx, lz: hmz - 0.9, r: 0.9, label: '🐹 Play with Peanut the hamster', run: () => { h._ham = 4; g.hud.chat(['🐹 Peanut runs on his wheel! Zoom zoom!', '🐹 Peanut stuffs his cheeks with seeds.', '🐹 Peanut sniffs your finger. Hi Peanut!'][Math.floor(Math.random() * 3)], 'good'); say('Hi Peanut!'); } });

  // ---- front wall, right of the door: dresser with a fish tank, the claw machine in the corner, dollhouse, easel
  const fx = 2.1;
  box(fx, 0.45, FR - 0.3, 1.4, 0.9, 0.5, WH); solid(fx, FR - 0.3, 1.4, 0.5);
  gl.add(BOX, mat(fx, 1.12, FR - 0.3, 0, 0.9, 0.42, 0.36), C(0x5ab8ff)); box(fx, 0.92, FR - 0.3, 0.92, 0.04, 0.38, C(0x8a7a6a));
  const fish = [0xff8a2a, 0xffd23a, 0xff6ad5].map((c, i) => live(new THREE.BoxGeometry(0.08, 0.05, 0.025), basic(c), fx, 1.05 + i * 0.08, FR - 0.3));
  uses.push({ lx: fx, lz: FR - 1.1, r: 0.8, label: '🐠 Feed the fish', run: () => { g.hud.chat('🐠 Blub blub! The fish zoom up for food.', 'good'); h._fishFed = 3; } });
  const cmx = R - 0.6, cmz = FR - 0.6;
  box(cmx, 0.45, cmz, 0.9, 0.9, 0.9, C(0xff6ab0)); box(cmx, 1.4, cmz, 0.9, 1.0, 0.9, C(0xbfe8ff)); box(cmx, 1.95, cmz, 0.95, 0.12, 0.95, C(0xff6ab0));
  for (let i = 0; i < 7; i++) geo(new THREE.IcosahedronGeometry(0.1, 0), mat(cmx - 0.3 + (i % 4) * 0.2, 0.98, cmz - 0.2 + Math.floor(i / 4) * 0.3), C(PLUSH[i][1]));
  geo(new THREE.CylinderGeometry(0.01, 0.01, 0.4, 4), mat(cmx, 1.7, cmz), C(0x888888)); geo(new THREE.TorusGeometry(0.08, 0.015, 4, 8, Math.PI), mat(cmx, 1.48, cmz, 0, 1, 1, 1, Math.PI), C(0xc0c0c8));
  gl.add(BOX, mat(cmx - 0.46, 0.75, cmz, 0, 0.02, 0.15, 0.4), C(0xffe06a));
  solid(cmx, cmz, 0.95, 0.95);
  uses.push({ lx: cmx - 0.9, lz: cmz - 0.5, r: 0.9, label: '🕹️ Claw machine (2 coins)', sub: 'win a plushie!', run: () => import('../ui/roomfun.js').then((m) => m.claw(g, (w) => { (g.player.flags.plush ||= []).push(w); g.save?.(); })) });
  const hx = R - 0.55, hz = 1.8;
  box(hx, 0.4, hz, 0.5, 0.8, 0.8, C(0xffe0ec)); geo(new THREE.ConeGeometry(0.6, 0.4, 4), mat(hx, 1.0, hz, Math.PI / 4, 0.65, 1, 1), PINK_D);
  for (const [wz, wy] of [[-0.2, 0.25], [0.2, 0.25], [-0.2, 0.6], [0.2, 0.6]]) gl.add(BOX, mat(hx - 0.26, wy, hz + wz, 0, 0.01, 0.16, 0.16), C(0xfff2a0));
  solid(hx, hz, 0.5, 0.8);
  uses.push({ lx: hx - 0.9, lz: hz, r: 0.8, label: '🏠 Play with the dollhouse', run: () => g.hud.chat(['🏠 The little family has a tea party.', '🏠 Bedtime in the dollhouse. Shh!', '🏠 The puppy in the dollhouse wants a walk!'][Math.floor(Math.random() * 3)], 'good') });
  const ezx = -0.9, ezz = 2.6;
  for (const s of [-1, 1]) box(ezx + s * 0.25, 0.8, ezz, 0.05, 1.6, 0.05, C(0x9a6a3a), 0, 0.15 * s); box(ezx, 1.15, ezz - 0.04, 0.7, 0.55, 0.03, WH);
  RAINBOW.forEach((c, k) => geo(new THREE.TorusGeometry(0.22 - k * 0.025, 0.012, 3, 12, Math.PI), mat(ezx, 1.02, ezz - 0.06, Math.PI), c));
  solid(ezx, ezz, 0.6, 0.4);
  uses.push({ lx: ezx, lz: ezz - 0.8, r: 0.8, label: '🎨 Paint a picture', run: () => { g.hud.chat(['🎨 You paint a rainbow. Beautiful!', '🎨 You paint your family. Everyone is smiling!', '🎨 You paint a dinosaur eating a cupcake. Masterpiece!'][Math.floor(Math.random() * 3)], 'good'); g.character?.emote?.('cheer'); } });
  // bookshelf on the back wall under the name sign
  const shx = -2.4; box(shx, 0.9, BK + 0.22, 1.2, 1.8, 0.35, WH);
  for (let r2 = 0; r2 < 4; r2++) { box(shx, 0.2 + r2 * 0.45, BK + 0.24, 1.14, 0.03, 0.33, C(0xeae4da)); for (let k = 0; k < 7; k++) box(shx - 0.48 + k * 0.155, 0.36 + r2 * 0.45, BK + 0.26, 0.11, 0.26 + (k % 3) * 0.03, 0.24, RAINBOW[(k + r2) % 6]); }
  solid(shx, BK + 0.22, 1.2, 0.4);
  uses.push({ lx: shx, lz: BK + 1.0, r: 0.8, label: '📖 Read a story', sub: 'Skye’s Secret', run: () => { const sp = g.learner?.s?.spark; g.sparkUI?.showStory?.(Math.max(0, (sp?.story?.ch ?? 1) - 1)); } });

  // ---- lighting modes (the light panel by the door)
  wbox(1, -1.2, 1.3, FR - 0.04, 0.3, 0.4, 0.03, WH); gl.add(BOX, mat(-1.2, 1.35, FR - 0.06, 0, 0.2, 0.08, 0.01), C(0xff9ad8));
  uses.push({ lx: -1.2, lz: FR - 0.7, r: 0.8, get label() { const m = LIGHT_MODES.find((x) => x[0] === (h._mode || 'rainbow')); return `💡 Lights: ${m[1]} ${m[2]}`; }, sub: 'change the mood', run: () => import('../ui/roomfun.js').then((m) => m.lightPicker(g, h._mode || 'rainbow', (id) => mode(id))) });
  const mode = (id, quiet) => { h._mode = id; g.hud.sfx?.(id === 'party' ? 'levelup' : 'blip'); if (id === 'party' && !quiet) say('Party time!'); };
  h._mode ||= 'rainbow';
  // every frame (while this room is open): LEDs, lamps, disco ball, lava lamp, fish, PC glow, the egg chair sway
  let t = 0; clearInterval(h._fx);
  h._fx = setInterval(() => {
    if (g.interiors?.cur?.h !== h) { clearInterval(h._fx); if (g.sky) g.sky.roomDim = null; return; }
    t += 0.05; const M = h._mode;
    const amb = M === 'cinema' ? g.tv?.ambient(t) : null;
    const col = (k, n) => {
      if (M === 'cinema') { const c = amb.pal[k % amb.pal.length].getHSL({}), l = 0.08 + Math.min(0.6, amb.lvl * 0.55 + amb.bass * 0.4) * (0.7 + 0.3 * Math.sin(k * 0.5 + t * 2)); return [c.h, c.s, g.tv?.on ? l : 0.06 + 0.04 * Math.sin(t + k * 0.2)]; }
      if (M === 'cozy') return [0.08, 0.9, 0.55];
      if (M === 'rainbow') return [(k / n + t * 0.08) % 1, 0.9, 0.55];
      if (M === 'party') return [(k / n * 3 + t * 0.6) % 1, 1, Math.sin(t * 9 + k) > 0 ? 0.6 : 0.25];
      if (M === 'galaxy') return [0.7 + 0.08 * Math.sin(k + t), 0.8, 0.25 + 0.15 * Math.max(0, Math.sin(t * 2 + k * 1.7))];
      if (M === 'ocean') return [0.52 + 0.06 * Math.sin(k * 0.4 - t * 1.5), 0.85, 0.45 + 0.1 * Math.sin(k * 0.3 - t * 2)];
      if (M === 'sunset') return [0.95 + 0.1 * (k / n) - (k / n > 0.5 ? 1 : 0), 0.9, 0.55];
      return [0, 0, 0.02];
    };
    leds.forEach((m, k) => { const [hh, s2, l2] = col(k, leds.length); m.material.color.setHSL(((hh % 1) + 1) % 1, s2, l2); });
    wash.forEach((l, k) => { const [hh, s2, l2] = col(k * 12, leds.length); l.color.setHSL(((hh % 1) + 1) % 1, s2, 0.6); l.intensity = M === 'off' ? 0 : M === 'cinema' ? (g.tv?.on ? 1 + 9 * Math.min(1, amb.lvl * 0.6 + amb.bass) : 0.6) : M === 'galaxy' ? 2.5 : M === 'party' ? 7 + 4 * Math.sin(t * 8 + k) : 5; });
    if (base) base.intensity = { cinema: 0.4, cozy: 11, rainbow: 8, party: 2.5, galaxy: 1, ocean: 4, sunset: 6, off: 0 }[M] ?? 8;
    if (g.sky) g.sky.roomDim = { cinema: 0.06, cozy: 0.85, rainbow: 0.7, party: 0.25, galaxy: 0.12, ocean: 0.35, sunset: 0.55, off: 0.05 }[M] ?? 0.7;
    stars.forEach((s, i) => s.material.color.setScalar(M === 'galaxy' || M === 'off' || M === 'cinema' ? 0.55 + 0.3 * Math.sin(t * 2 + i) : 0.45));
    disco.rotation.y += M === 'party' ? 0.08 : M === 'cinema' && amb?.real ? 0.01 + amb.bass * 0.1 : 0.004;
    spots.forEach((s, i) => { const a = t * 0.9 + i * 0.63, r2 = 1.2 + (i % 3) * 1.0; s.position.set(Math.cos(a) * r2, 0.03, Math.sin(a) * r2); s.material.opacity = M === 'party' ? 0.55 : 0; s.material.color.setHSL((i / 10 + t * 0.2) % 1, 1, 0.7); });
    blobs.forEach((bl, i) => { bl.position.y = 0.66 + 0.15 * (0.5 + 0.5 * Math.sin(t * 0.7 + i * 2.1)); });
    fish.forEach((f, i) => { const sp = h._fishFed > 0 ? 3 : 1; f.position.x = fx + Math.sin(t * 0.8 * sp + i * 2) * 0.35; f.rotation.y = Math.cos(t * 0.8 * sp + i * 2) > 0 ? 0 : Math.PI; f.position.y = 1.0 + i * 0.08 + (h._fishFed > 0 ? 0.08 : 0); });
    if (h._fishFed > 0) h._fishFed -= 0.05;
    pcLeds.forEach((m, k) => m.material.color.setHSL((k / 6 + t * 0.15) % 1, 1, 0.55)); pcGlow.color.setHSL((t * 0.1) % 1, 0.8, 0.6);
    egg.rotation.z = Math.sin(t * 1.2) * 0.06;
    wheel.rotation.x += h._ham > 0 ? 0.4 : 0.02; ham.position.y = 0.79 + (h._ham > 0 ? Math.abs(Math.sin(t * 14)) * 0.03 : 0); if (h._ham > 0) h._ham -= 0.05;
    const c = g.controller; if (h._egg && c.seat) { const p = room.dw(h, ex + Math.sin(t * 1.2) * 0.06, ez); c.seat.x = p.x; c.seat.z = p.z; } else h._egg = null;
  }, 50);

  // ---- the way out (the door in the middle of the front wall stays clear)
  wbox(1, 0, 1.1, FR - 0.04, 1.0, 2.2, 0.06, WH); wbox(1, 0.32, 1.05, FR - 0.08, 0.07, 0.07, 0.04, GOLD);
  uses.push({ lx: 0, lz: FR - 0.7, r: 0.9, label: 'Back to the basement', run: () => room.switchTo(h.base, { lx: -7.75 + 1.0, lz: 0.8, face: Math.PI / 2 }) });
}
