// How worn gear looks on a Character (game/gear.js). Two parts:
//   gearOutfit(o)  — before the body is built: outfit colours, shoes, the built-in hats (crown, flowers, explorer),
//                    the cape; returns the attachment list
//   dressUp(c, o)  — after: ears, tiaras, antennae, the dino hood, wings, the tail, the thing in your hand, outfit
//                    patterns, glowing boots. Tier shows as colour (bronze/silver/gold) and gold+ glints; rainbow
//                    pieces cycle through the colours. Animated bits register in c.gearFx (run by Character.update).
import * as THREE from 'three';
import { GEAR, TIERS } from '../game/gear.js';

const parse = (v) => { const m = /^([a-z_]+)-(\d)$/.exec(String(v || '')); return m && GEAR[m[1]] ? { id: m[1], tier: +m[2], g: GEAR[m[1]] } : null; };
export const wornGear = (o) => Object.fromEntries(['hat', 'outfit', 'back', 'feet', 'hand', 'pet', 'trail'].map((s) => [s, parse(o['g_' + s])]).filter(([, v]) => v));
const tierColor = (t) => TIERS[t]?.color ?? 0xc8823a;

// colours and built-in pieces, merged into the outfit before the body is built
export function gearOutfit(o) {
  const W = wornGear(o);
  if (!Object.keys(W).length) return W;
  if (W.outfit && typeof W.outfit.g.look === 'object') {
    const L = W.outfit.g.look;
    for (const k of ['top', 'tunic', 'accent', 'pants']) if (L[k] != null) o[k] = L[k];
    o.tunicDark = new THREE.Color(o.tunic).multiplyScalar(0.75).getHex();
    o.belt = tierColor(W.outfit.tier);
  }
  if (W.feet) o.boots = W.feet.g.look.boots;
  if (W.hat) {
    const lk = W.hat.g.look;
    if (lk === 'crown' || lk === 'flowers' || lk === 'explorer') { o.hat = lk; o.hatColor = lk === 'explorer' ? (W.hat.tier === 1 ? 0x8a6a3a : tierColor(W.hat.tier)) : tierColor(W.hat.tier); }
    else o.hat = 'none';
  }
  if (W.back) { o.pack = false; if (W.back.g.look === 'cape') { o.cape = [0, 0xc8463a, 0x3f6fd0, 0xe0a020, 0x9a4ae0][W.back.tier]; o.showCape = true; } }
  return W;
}

// ------------------------------------------------------------------ materials
const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });
const glowMat = (c, k = 0.6) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: k, flatShading: true });
function tierMat(tier, base, fx) {
  if (TIERS[tier]?.rainbow) { const m = glowMat(0xff6ad5, 0.45); fx.push((dt, t) => { m.color.setHSL((t * 0.25) % 1, 0.85, 0.6); m.emissive.copy(m.color); }); return m; }
  const c = base ?? tierColor(tier);
  return tier >= 3 ? glowMat(c, 0.35) : lam(c);
}
const M = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = null) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.rotation.set(rx, ry, rz); if (s) me.scale.set(...s); me.castShadow = true; return me; };
const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d), cyl = (a, b, h, s = 6) => new THREE.CylinderGeometry(a, b, h, s), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cone = (r, h, s = 5) => new THREE.ConeGeometry(r, h, s);
const star = (r) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? r * 0.45 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); } return new THREE.ExtrudeGeometry(s, { depth: r * 0.35, bevelEnabled: false }).translate(0, 0, -r * 0.17); };
const ellipse = (rx, ry) => { const s = new THREE.Shape(); s.absellipse(0, 0, rx, ry, 0, Math.PI * 2); return new THREE.ShapeGeometry(s, 16); };

// little glints around gold and rainbow pieces
function glints(parent, fx, tier, r = 0.35, y = 0) {
  if (tier < 3) return;
  const mats = [], grp = new THREE.Group(); grp.position.y = y; parent.add(grp);
  for (let i = 0; i < 4; i++) { const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }); mats.push(m); const s = new THREE.Mesh(ico(0.03), m); grp.add(s); }
  fx.push((dt, t) => grp.children.forEach((s, i) => { const a = t * 1.3 + i * 1.57; s.position.set(Math.cos(a) * r, Math.sin(t * 2 + i) * 0.15, Math.sin(a) * r); mats[i].opacity = 0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i * 2)); if (TIERS[tier].rainbow) mats[i].color.setHSL((t * 0.3 + i / 4) % 1, 1, 0.7); }));
}

// ------------------------------------------------------------------ the pieces
const HATS = {
  ears_bunny(H, T, fx) {
    const w = lam(0xffffff), pink = lam(0xffb6cf);
    for (const s of [-1, 1]) { H.add(M(ico(0.1, 1), w, s * 0.13, 0.5, -0.02, 0, 0, s * -0.15, [0.75, 2.4, 0.5])); H.add(M(ico(0.06, 1), pink, s * 0.13, 0.5, 0.03, 0, 0, s * -0.15, [0.7, 2.2, 0.3])); }
    H.add(M(box(0.34, 0.06, 0.08), tierMat(T, null, fx), 0, 0.3, 0));
  },
  ears_kitty(H, T, fx) {
    const c = lam(0x9a8a7a), pink = lam(0xffb6cf);
    for (const s of [-1, 1]) { H.add(M(cone(0.11, 0.22, 4), c, s * 0.18, 0.34, 0, 0, Math.PI / 4, s * -0.3)); H.add(M(cone(0.06, 0.14, 4), pink, s * 0.18, 0.33, 0.04, 0, Math.PI / 4, s * -0.3)); }
    H.add(M(box(0.5, 0.05, 0.08), tierMat(T, null, fx), 0, 0.27, 0.02, -0.3));
  },
  antennae(H, T, fx) {
    const blk = lam(0x1a1a1a), tip = tierMat(T, T === 1 ? 0xd83a2e : null, fx);
    for (const s of [-1, 1]) { H.add(M(cyl(0.015, 0.015, 0.34, 5), blk, s * 0.1, 0.42, 0.06, 0.3, 0, s * -0.4)); H.add(M(ico(0.06, 1), tip, s * 0.18, 0.57, 0.12)); }
    glints(H, fx, T, 0.3, 0.5);
  },
  tiara(H, T, fx) {
    const m = tierMat(T, null, fx), gem = glowMat([0, 0xff6aa8, 0x6ad0ff, 0xff4a6a, 0xffffff][T], 0.7);
    // a band around the front of the head (the arc lies flat, through the forehead), points standing up from it
    H.add(M(new THREE.TorusGeometry(0.28, 0.022, 4, 16, Math.PI), m, 0, 0.2, 0, Math.PI / 2 - 0.2));
    for (const [a, h] of [[0.55, 0.09], [Math.PI / 2, 0.15], [Math.PI - 0.55, 0.09]]) H.add(M(cone(0.04, h, 4), m, Math.cos(a) * 0.28, 0.22 + h / 2 + Math.sin(a) * 0.05, Math.sin(a) * 0.27, -0.15));
    H.add(M(ico(0.045, 0), gem, 0, 0.27, 0.3));
    glints(H, fx, T, 0.33, 0.35);
  },
  dino_hood(H, T, fx) {
    const g = lam(0x5aa84a), sp = tierMat(T, T === 1 ? 0xf0a030 : null, fx), w = lam(0xffffff);
    H.add(M(ico(0.34, 1), g, 0, 0.08, -0.04, 0, 0, 0, [1.04, 0.86, 1.05]));
    for (let i = 0; i < 5; i++) H.add(M(cone(0.06, 0.16, 4), sp, 0, 0.36 - i * 0.07, -0.05 - i * 0.08, -0.5 - i * 0.25));
    for (let i = 0; i < 5; i++) H.add(M(cone(0.025, 0.06, 3), w, -0.16 + i * 0.08, 0.2, 0.3, Math.PI));
    for (const s of [-1, 1]) H.add(M(ico(0.06, 1), lam(0xffffff), s * 0.12, 0.3, 0.26), M(ico(0.03), lam(0x111111), s * 0.12, 0.31, 0.31));
  },
};
const BACKS = {
  wings_butterfly(B, T, fx) {
    const cols = [0, [0xf08a2a, 0x2a1a10], [0x7ac8ff, 0xffffff], [0xffd23a, 0xff8a2a], [0xff6ad5, 0x6ad0ff]][T];
    const up = lam(cols[0], { side: THREE.DoubleSide }), lo = lam(cols[1], { side: THREE.DoubleSide });
    const rain = TIERS[T]?.rainbow; if (rain) fx.push((dt, t) => { up.color.setHSL((t * 0.2) % 1, 0.9, 0.6); lo.color.setHSL((t * 0.2 + 0.5) % 1, 0.9, 0.65); });
    const sides = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.06, 0.5, -0.33); B.add(p); p.add(M(ellipse(0.34, 0.26), up, s * 0.32, 0.14, 0, 0, 0, s * 0.35)); p.add(M(ellipse(0.22, 0.2), lo, s * 0.22, -0.18, 0, 0, 0, s * -0.4)); p.add(M(ico(0.04), lam(0x1a1a1a), s * 0.5, 0.3, 0.01)); return [s, p]; });
    fx.push((dt, t, st) => { const flap = (st?.grounded === false ? 0.7 : 0.25) * Math.sin(t * (st?.grounded === false ? 14 : 3)); for (const [s, p] of sides) p.rotation.y = s * (0.5 + flap); });
    glints(B, fx, T, 0.5, 0.5);
  },
  wings_fairy(B, T, fx) {
    const c = [0, 0xbfe8ff, 0xe8f4ff, 0xfff0a0, 0xffb0f0][T];
    const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
    if (TIERS[T]?.rainbow) fx.push((dt, t) => m.color.setHSL((t * 0.25) % 1, 0.9, 0.75));
    const sides = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.05, 0.55, -0.33); B.add(p); p.add(M(ellipse(0.16, 0.42), m, s * 0.26, 0.22, 0, 0, 0, s * -0.7)); p.add(M(ellipse(0.12, 0.28), m, s * 0.2, -0.16, 0, 0, 0, s * -2.3)); return [s, p]; });
    fx.push((dt, t, st) => { const f = Math.sin(t * (st?.grounded === false ? 22 : 6)) * (st?.grounded === false ? 0.6 : 0.2); for (const [s, p] of sides) p.rotation.y = s * (0.45 + f); });
    glints(B, fx, Math.max(T, 3), 0.5, 0.55);
  },
  dino_tail(B, T, fx, c) {
    const g = lam(0x5aa84a), sp = tierMat(T, T === 1 ? 0xf0a030 : null, fx);
    const root = new THREE.Group(); root.position.set(0, -0.05, -0.28); c.hips.add(root);
    const segs = []; let par = root;
    for (let i = 0; i < 4; i++) { const s = new THREE.Group(); s.position.z = i ? -0.22 : 0; par.add(s); s.add(M(cone(0.16 - i * 0.035, 0.3, 6), g, 0, 0, -0.12, -Math.PI / 2 - 0.25)); s.add(M(cone(0.04, 0.1, 4), sp, 0, 0.12 - i * 0.02, -0.1, -0.3)); segs.push(s); par = s; }
    fx.push((dt, t, st) => segs.forEach((s, i) => { s.rotation.y = Math.sin(t * ((st?.speed || 0) > 1 ? 9 : 2.5) - i * 0.6) * 0.22; s.rotation.x = i ? 0.12 : -0.15; }));
  },
};
const HANDS = {
  wand(G, T, fx) { G.add(M(cyl(0.02, 0.025, 0.5), lam(0xffffff), 0, -0.05, 0.12, Math.PI / 2)); const s = M(star(0.11), tierMat(T, null, fx), 0, -0.05, 0.42); G.add(s); fx.push((dt, t) => (s.rotation.z = t * 2)); glints(s, fx, Math.max(T, 3), 0.16); },
  net(G, T, fx) { G.add(M(cyl(0.02, 0.02, 0.8), lam(0x9a6a3a), 0, -0.05, 0.2, Math.PI / 2)); G.add(M(new THREE.TorusGeometry(0.16, 0.02, 4, 12), tierMat(T, null, fx), 0, -0.05, 0.75, 0, Math.PI / 2)); G.add(M(cone(0.16, 0.3, 8, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, side: THREE.DoubleSide }), 0, -0.2, 0.75, 0, 0, Math.PI)); },
  shovel(G, T, fx) { G.add(M(cyl(0.025, 0.025, 0.6), lam(0x9a6a3a), 0, -0.05, 0.2, Math.PI / 2)); G.add(M(box(0.16, 0.03, 0.2), tierMat(T, null, fx), 0, -0.05, 0.55)); },
  lantern(G, T, fx) { G.add(M(cyl(0.012, 0.012, 0.2), lam(0x2a2a2a), 0, -0.15, 0.05)); G.add(M(box(0.14, 0.18, 0.14), tierMat(T, null, fx), 0, -0.32, 0.05)); G.add(M(ico(0.05, 1), glowMat(0xffc860, 1.2), 0, -0.32, 0.05)); },
  magnifier(G, T, fx) { G.add(M(cyl(0.025, 0.025, 0.22), lam(0x6a4a2a), 0, -0.05, 0.1, Math.PI / 2)); G.add(M(new THREE.TorusGeometry(0.1, 0.02, 4, 14), tierMat(T, null, fx), 0, -0.05, 0.32, 0, Math.PI / 2)); G.add(M(new THREE.CircleGeometry(0.09, 14), new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.4, side: THREE.DoubleSide }), 0, -0.05, 0.32, 0, Math.PI / 2)); },
};

export function dressUp(c, o) {
  const W = o._gear || wornGear(o), fx = (c.gearFx = []);
  if (!Object.keys(W).length) return;
  if (W.hat && HATS[W.hat.g.look]) HATS[W.hat.g.look](c.head, W.hat.tier, fx);
  if (W.hat && ['crown', 'flowers'].includes(W.hat.g.look)) glints(c.head, fx, W.hat.tier, 0.33, 0.3);
  if (W.back && BACKS[W.back.g.look]) BACKS[W.back.g.look](c.torso, W.back.tier, fx, c);
  if (W.hand && HANDS[W.hand.g.look]) { const G = (c.gearHand = new THREE.Group()); c.armR.hand.add(G); HANDS[W.hand.g.look](G, W.hand.tier, fx); }
  // outfit patterns and a tier gem on the chest
  if (W.outfit) {
    const L = W.outfit.g.look, T = c.torso, bw = c.bw || 1;
    if (L.spikes) { const sp = tierMat(W.outfit.tier, W.outfit.tier === 1 ? 0xf0a030 : null, fx); for (let i = 0; i < 4; i++) T.add(M(cone(0.07, 0.18, 4), sp, 0, 0.72 - i * 0.2, -0.32 * bw, -1.2)); }
    if (L.dots) { const b = lam(0x1a1a1a); for (const [x, y, z] of [[-0.15, 0.5, 0.29], [0.12, 0.25, 0.3], [0.18, 0.55, 0.26], [-0.1, 0.15, 0.31], [0.15, 0.45, -0.28], [-0.15, 0.25, -0.3]]) T.add(M(ico(0.06), b, x * bw, y, z * bw, 0, 0, 0, [1, 1, 0.4])); }
    if (L.stripes) { const b = lam(0x1a1a1a); for (const y of [0.18, 0.42, 0.62]) T.add(M(cyl(0.335 * bw, 0.335 * bw, 0.09, 8), b, 0, y, 0)); }
    if (L.spots) { const b = lam(0x7a5a3a); for (const [x, y, z] of [[-0.18, 0.45, 0.27], [0.15, 0.2, 0.29], [0.1, 0.55, -0.29]]) T.add(M(ico(0.08), b, x * bw, y, z * bw, 0, 0, 0, [1, 0.8, 0.35])); }
    const gem = M(ico(0.05), tierMat(W.outfit.tier, null, fx), 0, 0.6, 0.33 * bw); T.add(gem);
    glints(T, fx, W.outfit.tier, 0.45, 0.4);
  }
  // shoes: glowing soles, claws, pompoms
  if (W.feet) {
    const L = W.feet.g.look;
    for (const leg of [c.legL, c.legR]) {
      if (L.glow) { const m = tierMat(W.feet.tier, 0xff9ad0, fx); leg.knee.add(M(box(0.22, 0.04, 0.34), m, 0, -0.51, 0.06)); }
      if (L.claws) for (const x of [-0.06, 0, 0.06]) leg.knee.add(M(cone(0.03, 0.08, 3), lam(0xffffff), x, -0.48, 0.25, Math.PI / 2));
      if (L.fluffy) leg.knee.add(M(ico(0.08, 1), lam(0xffffff), 0, -0.4, 0.2), M(ico(0.03), lam(0xffb6cf), 0, -0.38, 0.28));
    }
    if (W.feet.tier >= 3) for (const leg of [c.legL, c.legR]) glints(leg.knee, fx, W.feet.tier, 0.18, -0.45);
  }
}
