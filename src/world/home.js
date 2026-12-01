import * as THREE from 'three';
import { bedroomFloor } from './bedroom.js';
import { mat, chain, prismGeo, BOX } from '../util/geo.js';
import { BUILD_SCALE } from './towns.js';
import { ROOM_Y } from './interiors.js';
import { openKitchen } from '../learn/do/kitchen.js';

// The Highland rambler: a real family home rebuilt on its real lot (no name, no number, no label, on purpose).
// A tan stucco rambler with a walk-out basement: the front sits at street level, the back yard is a storey lower,
// so the lot is levelled into two terraces before the ground is built (planHome), like the real lot falls away.
// Front faces south-west; the 2-car garage is on the south-east end. Designed in metre-ish units, scaled like every
// other building (BUILD_SCALE). Local frame: origin at the front door, +z out the front, +x toward the garage.
// No street, sidewalk or fences: the yard fades into the hills, and the driveway runs out to the nearest trail.
// Walk in the front door (main floor), the slider off the deck (main floor, by the kitchen) or the walk-out door
// under it (the basement); stairs inside go between the two. The deck is walkable, with chairs to sit and relax.
export const HOME = { lat: 40.42044, lon: -111.81506, ry: -0.68 };
const K = BUILD_SCALE;
const DROP = 2.45;                                     // front grade to back (walk-out) grade, design units
const LOT = { x0: -18, x1: 23, z0: -28, z1: 24 };      // the levelled lot
const C = (h) => new THREE.Color(h);
const STUCCO = C(0xd8c6a2), STUCCO_D = C(0xc4b08c), BRICK = C(0x94604c), BRICK_D = C(0x7a4c3c), ROOF = C(0x6c635a), ROOF_D = C(0x56504a);
const TRIM = C(0xf3f1ea), DOOR = C(0x5a4032), GLASS = C(0x6f8ea6), CONCRETE = C(0xcbc7be), DECK = C(0x8c6446), DECK_D = C(0x6e4c34);
const ROCK = C(0xb8ae9e), ROCK_D = C(0x9c9284), LEAF = C(0x4f8a34), LEAF_D = C(0x3f7429), BARK = C(0x5a4632), PINE = C(0x2f5a32), PINE_D = C(0x264a2a);
const PLAY = C(0x9a7448), PLAY_D = C(0x7a5a36), CANOPY = C(0x2a8a4a);

const toW = (x, z, lx, lz) => { const c = Math.cos(HOME.ry), s = Math.sin(HOME.ry); return { x: x + lx * c + lz * s, z: z - lx * s + lz * c }; };
const toL = (x, z, wx, wz) => { const dx = wx - x, dz = wz - z, c = Math.cos(HOME.ry), s = Math.sin(HOME.ry); return { lx: dx * c - dz * s, lz: dx * s + dz * c }; };
const hw = (lx, lz) => toW(HOME.x, HOME.z, lx * K, lz * K);   // house design units -> world x/z

// the yard: an irregular mowed patch around the house (e < 1), a ring of rougher grass, then the wild hillside
function yardE(dx, dz) {
  const a = Math.atan2(dz + 1.5, dx - 2.5);
  return Math.hypot((dx - 2.5) / 20, (dz + 1.5) / 23) * (1 + 0.07 * Math.sin(a * 3 + 1.3) + 0.05 * Math.sin(a * 5 - 0.4));
}

// ---------------------------------------------------------------- level the lot (before the ground mesh is built)
export function planHome(t) {
  const { x, z } = t.latLonToWorld(HOME.lat, HOME.lon);
  HOME.x = x; HOME.z = z;
  // front grade = the average of the ground along the front yard
  let s = 0, n = 0;
  for (let lx = LOT.x0; lx <= LOT.x1; lx += 3) for (let lz = 6; lz <= 20; lz += 4) { const p = toW(x, z, lx * K, lz * K); s += t.heightAt(p.x, p.z); n++; }
  const front = s / n, back = front - DROP * K;
  HOME.y = front;
  const R = 22, rr = (Math.hypot(LOT.x1 - LOT.x0, LOT.z1 - LOT.z0) * K) / 2 + R, ci = t.gx(x), cj = t.gz(z), cr = rr / t.cx + 2;
  for (let j = Math.floor(cj - cr); j <= Math.ceil(cj + cr); j++) for (let i = Math.floor(ci - cr); i <= Math.ceil(ci + cr); i++) {
    if (i < 0 || j < 0 || i >= t.N || j >= t.N) continue;
    const { lx, lz } = toL(x, z, t.wx(i), t.wz(j)), dx = lx / K, dz = lz / K;
    // how far outside the lot (world units): 0 inside, blends back to the real ground over R
    const ox = Math.max(LOT.x0 - dx, 0, dx - LOT.x1) * K, oz = Math.max(LOT.z0 - dz, 0, dz - LOT.z1) * K, out = Math.hypot(ox, oz);
    if (out > R) continue;
    // terrace: front grade forward of the house middle, back grade behind it, a slope hidden under the house
    const f = Math.min(1, Math.max(0, (dz + 6.5) / 6));
    const target = back + (front - back) * f;
    const k = t.idx(i, j), w = 1 - out / R, ww = w * w * (3 - 2 * w);
    t.h[k] = t.h[k] + (target - t.h[k]) * ww;
    const e = yardE(dx, dz);
    if (e < 1.3) t.noTree[k] = 1;
    if (e < 1) t.lawn[k] = 2; else if (e < 1.2 && !t.lawn[k]) t.lawn[k] = 1;
  }
}

// the paved bits (driveway + RV pad, the patio under the deck) as road-map strips so no grass grows through, plus
// a dirt lane from the end of the driveway out to the nearest trail (roads: planRoads' paths)
export function homePaved(roads = []) {
  if (HOME.x === undefined) return [];
  const rects = [[4.7, 19, 7.5, 21], [13.5, 19, -0.4, 7.5], [-2.9, 6.4, -9.4, -7]];
  const out = [], HALF = 1.9 / K;   // a road strip is 1.9 world units either side of its line
  for (const [x0, x1, z0, z1] of rects) {
    const alongX = x1 - x0 >= z1 - z0, a0 = alongX ? z0 : x0, a1 = alongX ? z1 : x1;
    for (let c = a0 + Math.min(HALF, (a1 - a0) / 2); c <= a1 - Math.min(HALF, (a1 - a0) / 2) + 1e-6; c += Math.min(2.6 / K, Math.max(0.01, a1 - a0 - 2 * HALF))) {
      const [p, q] = alongX ? [[x0 + HALF, c], [x1 - HALF, c]] : [[c, z0 + HALF], [c, z1 - HALF]];
      out.push({ pts: [hw(p[0], p[1]), hw(q[0], q[1])] });
      if (a1 - a0 <= 2 * HALF) break;
    }
  }
  const s0 = hw(8.8, 20), s1 = hw(8.8, 27);
  let best = null, bd = 450;
  for (const r of roads) for (const p of r.pts) { const d = Math.hypot(p.x - s1.x, p.z - s1.z); if (d < bd) { bd = d; best = p; } }
  if (best) {
    const pts = [s0, s1], n = Math.max(1, Math.ceil(bd / 6));
    for (let i = 1; i <= n; i++) pts.push({ x: s1.x + ((best.x - s1.x) * i) / n, z: s1.z + ((best.z - s1.z) * i) / n });
    out.push({ pts });
  }
  HOME.lane = best ? Math.round(bd) : null;
  return out;
}

// hip roof: ridge along x, rising h over a w x d base (base at y = 0)
function hipGeo(w, h, d) {
  const x = w / 2, z = d / 2, r = Math.max(0.01, x - z);
  const A = [-x, 0, z], B = [x, 0, z], Cc = [x, 0, -z], D = [-x, 0, -z], R1 = [-r, h, 0], R2 = [r, h, 0];
  const v = [...A, ...B, ...R2, ...A, ...R2, ...R1, ...Cc, ...D, ...R1, ...Cc, ...R1, ...R2, ...A, ...R1, ...D, ...Cc, ...R2, ...B];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g;
}
function flagTexture() {
  const c = document.createElement('canvas'); c.width = 190; c.height = 100; const x = c.getContext('2d');
  for (let i = 0; i < 13; i++) { x.fillStyle = i % 2 ? '#ffffff' : '#b22234'; x.fillRect(0, (i * 100) / 13, 190, 100 / 13 + 0.5); }
  x.fillStyle = '#3c3b6e'; x.fillRect(0, 0, 76, 54);
  x.fillStyle = '#fff'; for (let r = 0; r < 9; r++) for (let k = 0; k < (r % 2 ? 5 : 6); k++) { x.beginPath(); x.arc(6 + k * 12.6 + (r % 2 ? 6.3 : 0), 4 + r * 5.6, 1.6, 0, 6.3); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------------------------------------------------------------- build it (into the town builder's merged meshes)
export function buildHome(B, scene) {
  if (HOME.x === undefined) return null;
  const b = B.solid, gl = B.glow, { x, z, y } = HOME, ry = HOME.ry;
  const base = chain(mat(x, y, z, ry), new THREE.Matrix4().makeScale(K, K, K)), at = (m) => chain(base, m);
  const box = (bx, by, bz, w, h, d, c, r = 0, G = b) => G.add(BOX, at(mat(bx, by, bz, r, w, h, d)), c);
  const lo = -DROP;                                                // back grade
  const F = 0.4, H = 2.75, top = F + H;                           // main floor, wall height
  const W0 = -11, W1 = 5, Z0 = -7, Z1 = 6;                        // main body
  const G0 = 5, G1 = 12.5, GZ1 = 7.5;                             // garage
  const gy = (lx, lz) => { const p = hw(lx, lz); return (B.t.heightAt(p.x, p.z) - y) / K; };   // the ground there, design units
  const T = B.t;

  // ---- walls (down into the ground; the back shows the full walk-out storey)
  box((W0 + W1) / 2, (lo - 0.3 + top) / 2, (Z0 + Z1) / 2, W1 - W0, top - lo + 0.3, Z1 - Z0, STUCCO);
  box((G0 + G1) / 2, (lo - 0.3 + top) / 2, (Z0 + GZ1) / 2, G1 - G0, top - lo + 0.3, GZ1 - Z0, STUCCO);
  box((W0 + W1) / 2, lo + 0.15, Z0 - 0.02, W1 - W0 + 0.05, 0.3, 0.06, STUCCO_D);                         // foundation band
  box((W0 + W1) / 2, F - 0.02, Z0 - 0.03, W1 - W0 + 0.05, 0.12, 0.06, STUCCO_D);                         // floor line on the back
  // brick wainscot across the front
  const brick = (x0, x1, zf) => { box((x0 + x1) / 2, 0.45, zf + 0.06, x1 - x0, 1.3, 0.14, BRICK); box((x0 + x1) / 2, 1.12, zf + 0.1, x1 - x0, 0.1, 0.2, BRICK_D); };
  brick(W0, -0.7, Z1); brick(0.7, G0, Z1); brick(G0, G0 + 0.8, GZ1); brick(G1 - 0.8, G1, GZ1);
  for (const [sx, z0, z1] of [[W0, Z1 - 4, Z1], [G1, GZ1 - 4, GZ1]]) box(sx + Math.sign(sx) * 0.06, 0.45, (z0 + z1) / 2, 0.14, 1.3, z1 - z0, BRICK);   // wraps the corners

  // ---- windows: white trim, a little sill; lit at night
  const win = (face, u, wy, ww, wh, shutters = false, lit = true) => {
    // face: 0 front(z1) 1 back(z0) 2 left(x0) 3 right(x1 of main) ; u along the face
    const [px, pz, rot] = face === 0 ? [u, Z1, 0] : face === 1 ? [u, Z0, Math.PI] : face === 2 ? [W0, u, -Math.PI / 2] : [G1, u, Math.PI / 2];
    const m = at(mat(px, wy, pz, rot)), f = (q) => chain(m, q);
    (lit ? gl : b).add(BOX, f(mat(0, 0, 0.04, 0, ww, wh, 0.1)), GLASS);
    for (const k of [-1, 1]) { b.add(BOX, f(mat(k * (ww / 2 + 0.06), 0, 0.08, 0, 0.12, wh + 0.24, 0.1)), TRIM); b.add(BOX, f(mat(0, k * (wh / 2 + 0.06), 0.08, 0, ww + 0.24, 0.12, 0.1)), TRIM); }
    b.add(BOX, f(mat(0, 0, 0.1, 0, 0.06, wh, 0.05)), TRIM);
    b.add(BOX, f(mat(0, -wh / 2 - 0.14, 0.14, 0, ww + 0.4, 0.08, 0.22)), TRIM);
    if (shutters) for (const k of [-1, 1]) b.add(BOX, f(mat(k * (ww / 2 + 0.38), 0, 0.09, 0, 0.5, wh + 0.1, 0.06)), C(0x4a4038));
  };
  win(0, -4.2, F + 1.45, 2.4, 1.5, true); win(0, -8.6, F + 1.45, 1.4, 1.4, true); win(0, 2.6, F + 1.45, 2.0, 1.4);
  win(1, -8.5, F + 1.5, 1.6, 1.2); win(1, -4.5, F + 1.5, 1.6, 1.2); win(1, 0.4, F + 1.5, 1.4, 1.2);                       // back, main floor
  win(1, -8.5, lo + 1.4, 1.6, 1.1); win(1, -4.5, lo + 1.4, 1.6, 1.1); win(1, 4, lo + 1.4, 1.4, 1.1);                      // back, walk-out
  win(2, -1, F + 1.5, 1.3, 1.2); win(2, -1, lo + 1.4, 1.3, 1.0, false, false); win(2, 3.5, F + 1.5, 1.0, 1.0, false, false);
  win(3, -3, F + 1.5, 1.0, 1.0, false, false);
  // back slider onto the deck, walk-out door below (with a porch light and a mat)
  const slider = at(mat(3.2, F + 1.1, Z0, Math.PI));
  gl.add(BOX, chain(slider, mat(0, 0, 0.04, 0, 2.2, 2.1, 0.1)), GLASS);
  for (const k of [-1, 0, 1]) b.add(BOX, chain(slider, mat(k * 1.1, 0, 0.09, 0, 0.1, 2.2, 0.08)), TRIM);
  b.add(BOX, chain(slider, mat(0, 1.1, 0.09, 0, 2.3, 0.1, 0.08)), TRIM);
  box(-1.2, lo + 1.05, Z0 - 0.05, 1.0, 2.1, 0.1, DOOR); box(-1.2, lo + 2.16, Z0 - 0.08, 1.3, 0.12, 0.12, TRIM);
  for (const k of [-1, 1]) box(-1.2 + k * 0.58, lo + 1.08, Z0 - 0.08, 0.12, 2.2, 0.12, TRIM);
  box(-0.88, lo + 1.0, Z0 - 0.12, 0.07, 0.07, 0.06, C(0xc9a24a));
  box(-0.2, lo + 2.0, Z0 - 0.1, 0.18, 0.3, 0.14, C(0x2e2a28)); gl.add(BOX, at(mat(-0.2, lo + 1.95, Z0 - 0.17, 0, 0.12, 0.18, 0.04)), C(0xffd27a));
  box(-1.2, lo + 0.13, Z0 - 0.6, 1.1, 0.02, 0.6, C(0x6a5040));
  box(1.75, lo + 0.06, Z0 - 1.2, 9.3, 0.12, 2.4, CONCRETE);                                                                 // patio under the deck

  // ---- front door, porch and railing
  box(0, F + 1.05, Z1 + 0.03, 1.0, 2.1, 0.1, DOOR); box(0.32, F + 1.0, Z1 + 0.1, 0.07, 0.07, 0.05, C(0xc9a24a));
  for (const k of [-1, 1]) box(k * 0.58, F + 1.08, Z1 + 0.08, 0.14, 2.25, 0.12, TRIM);
  box(0, F + 2.24, Z1 + 0.08, 1.3, 0.14, 0.14, TRIM);
  box(1.9, F / 2, Z1 + 1.1, 6.2, F, 2.2, CONCRETE);                                                                         // porch slab
  box(0, F / 4, Z1 + 2.45, 1.6, F / 2, 0.5, CONCRETE);                                                              // step
  box(2.85, F + 0.95, Z1 + 2.15, 4.2, 0.08, 0.08, TRIM); box(2.85, F + 0.15, Z1 + 2.15, 4.2, 0.08, 0.08, TRIM);              // white railing
  for (let px = 0.85; px <= 4.9; px += 0.22) box(px, F + 0.55, Z1 + 2.15, 0.05, 0.8, 0.05, TRIM);
  for (const px of [0.8, 4.9]) box(px, F + 1.35, Z1 + 2.15, 0.16, 2.7, 0.16, TRIM);                                         // porch posts
  // porch roof: an extension of the main roof out over the porch
  b.add(BOX, at(mat(2.85, top + 0.1, Z1 + 1.15, 0, 4.6, 0.16, 2.6, 0.22)), ROOF);                                          // slopes down, away from the house
  b.add(BOX, at(mat(2.85, top + 0.1 - 1.3 * Math.sin(0.22) - 0.1, Z1 + 1.15 + 1.3 * Math.cos(0.22), 0, 4.62, 0.2, 0.08)), TRIM);   // fascia along the low edge
  // flower beds either side of the porch, and the round bed out in the front lawn
  const FLOWERS = [0xe85a6a, 0xf2c94c, 0xf4f0e8, 0xb06ad0].map(C);
  for (const px of [-2.2, -6.5]) {
    box(px, 0.12, Z1 + 0.7, 2.4, 0.24, 1.2, C(0x6a4a32)); b.add(new THREE.IcosahedronGeometry(0.55, 0), at(mat(px, 0.55, Z1 + 0.7)), LEAF_D);
    for (let i = 0; i < 4; i++) b.add(new THREE.IcosahedronGeometry(0.14, 0), at(mat(px - 0.9 + i * 0.6, 0.36, Z1 + 1.05)), FLOWERS[i]);
  }
  b.add(new THREE.CylinderGeometry(1.3, 1.4, 0.2, 14), at(mat(-6.2, 0.06, 14.5)), C(0x6a4a32));
  for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.35 + (i % 3) * 0.3; b.add(new THREE.IcosahedronGeometry(0.17, 0), at(mat(-6.2 + Math.cos(a) * r, 0.3, 14.5 + Math.sin(a) * r)), FLOWERS[i % 4]); }
  b.add(new THREE.IcosahedronGeometry(0.4, 0), at(mat(-6.2, 0.45, 14.5)), LEAF_D);

  // ---- garage door: white, panelled
  box((G0 + G1) / 2, 1.2, GZ1 + 0.04, 4.9, 2.35, 0.1, C(0xf6f5f1));
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) box(G0 + 1.3 + c * 1.22, 0.4 + r * 0.56, GZ1 + 0.1, 1.05, 0.42, 0.04, C(0xe6e4de));
  box((G0 + G1) / 2, 2.45, GZ1 + 0.08, 5.2, 0.16, 0.16, TRIM);
  for (const k of [-1, 1]) box((G0 + G1) / 2 + k * 2.6, 1.2, GZ1 + 0.08, 0.16, 2.5, 0.16, TRIM);
  for (const k of [-1, 1]) { box((G0 + G1) / 2 + k * 3.25, 2.0, GZ1 + 0.15, 0.2, 0.3, 0.2, C(0x2e2a28)); gl.add(BOX, at(mat((G0 + G1) / 2 + k * 3.25, 1.86, GZ1 + 0.2, 0, 0.16, 0.2, 0.1)), C(0xffd27a)); }

  // ---- roofs: hip over the house, front gables over the garage and the entry (round vent windows), soffits
  const ov = 0.55, rh = 2.5;
  b.add(hipGeo(W1 - W0 + ov * 2, rh, Z1 - Z0 + ov * 2), at(mat((W0 + W1) / 2, top + 0.12, (Z0 + Z1) / 2)), ROOF, 0.03);
  box((W0 + W1) / 2, top + 0.06, (Z0 + Z1) / 2, W1 - W0 + ov * 2, 0.14, Z1 - Z0 + ov * 2, ROOF_D);
  const gable = (cx, z0, z1, span, rise, y0) => {   // ridge along z, gable end facing +z
    const len = z1 - z0, cz = (z0 + z1) / 2;
    b.add(prismGeo(len, rise * 0.97, span), at(mat(cx, y0, cz, Math.PI / 2)), STUCCO);
    const half = span / 2 + ov, a = Math.atan2(rise, span / 2), L = half / Math.cos(a), T2 = 0.18;
    for (const s of [-1, 1]) {
      const mx = (s * half) / 2, my = y0 + rise - (rise * half) / (span / 2) / 2;
      b.add(BOX, at(chain(mat(cx + mx, my, cz + ov / 2), mat(0, 0, 0, 0, L, T2, len + ov, 0, -s * a))), ROOF, 0.03);
    }
    box(cx, y0 + rise + 0.05, cz + ov / 2, 0.34, 0.18, len + ov + 0.1, ROOF_D);
    for (const s of [-1, 1]) b.add(BOX, at(chain(mat(cx + (s * half) / 2, y0 + rise - (rise * half) / (span / 2) / 2, z1 + ov + 0.02), mat(0, 0, 0, 0, L + 0.05, T2 + 0.1, 0.1, 0, -s * a))), TRIM);   // fascia
    // round vent window in the gable
    const vy = y0 + rise * 0.42;
    b.add(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 14).rotateX(Math.PI / 2), at(mat(cx, vy, z1 + 0.06)), TRIM);
    gl.add(new THREE.CylinderGeometry(0.3, 0.3, 0.13, 14).rotateX(Math.PI / 2), at(mat(cx, vy, z1 + 0.07)), C(0xb8b0a0));
  };
  gable((G0 + G1) / 2, Z0, GZ1, G1 - G0, 2.2, top);
  gable(2.2, 1.0, Z1 + 0.05, 4.2, 1.7, top + 0.35);
  for (const [vx, vz] of [[-6, -3.5], [-2, -2], [8, -3]]) box(vx, top + 1.6, vz, 0.14, 0.5, 0.14, C(0x3a3836));               // roof vents

  // ---- the deck out back (main-floor level): walkable, railed, stairs down to the lawn, chairs to sit and relax
  const dz0 = Z0, dz1 = Z0 - 4.2, dx0 = 0.6, dx1 = 6.4, deckTop = y + F * K;
  for (let px = dx0; px < dx1 - 0.01; px += 0.3) box(px + 0.15, F - 0.05, (dz0 + dz1) / 2, 0.27, 0.1, dz0 - dz1, (Math.round(px * 3.3) % 2) ? DECK : DECK_D);
  box((dx0 + dx1) / 2, F - 0.22, dz1 + 0.05, dx1 - dx0, 0.24, 0.1, DECK_D); box(dx0 + 0.05, F - 0.22, (dz0 + dz1) / 2, 0.1, 0.24, dz0 - dz1, DECK_D); box(dx1 - 0.05, F - 0.22, (dz0 + dz1) / 2, 0.1, 0.24, dz0 - dz1, DECK_D);   // rim joists
  for (let i = 0; i < 4; i++) box(dx0 + 0.6 + i * 1.6, F - 0.25, (dz0 + dz1) / 2, 0.08, 0.24, dz0 - dz1 - 0.2, DECK_D);   // joists you see from under it
  box((dx0 + dx1) / 2, F - 0.42, dz1 + 0.2, dx1 - dx0, 0.18, 0.2, DECK_D);                                                // beam on the posts
  const posts = [[dx0 + 0.15, dz1 + 0.15], [(dx0 + dx1) / 2, dz1 + 0.15], [dx1 - 0.15, dz1 + 0.15]];
  for (const [px, pz] of posts) box(px, (lo + F) / 2, pz, 0.24, F - lo, 0.24, DECK_D);
  // railings: west and south all the way, east up to the stairs
  const sz0 = dz1 + 0.75, gap0 = sz0 - 0.6, gap1 = sz0 + 0.6;
  const railRun = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), r = Math.atan2(x1 - x0, z1 - z0);
    b.add(BOX, at(mat((x0 + x1) / 2, F + 0.98, (z0 + z1) / 2, r, 0.14, 0.07, len + 0.07)), DECK);
    b.add(BOX, at(mat((x0 + x1) / 2, F + 0.12, (z0 + z1) / 2, r, 0.07, 0.07, len)), DECK_D);
    for (let k = 0; k <= len; k += 0.22) b.add(BOX, at(mat(x0 + ((x1 - x0) * k) / len, F + 0.55, z0 + ((z1 - z0) * k) / len, r, 0.05, 0.85, 0.05)), DECK_D);
    for (const [qx, qz] of [[x0, z0], [x1, z1]]) box(qx, F + 0.55, qz, 0.14, 1.1, 0.14, DECK_D);
    const p = hw((x0 + x1) / 2, (z0 + z1) / 2), c = B.colliders.addBox(p.x, p.z, 0.25 * K, (len + 0.1) * K, ry + r, 0.1);
    c.band = [deckTop, deckTop + 1.4];
  };
  railRun(dx0, dz0, dx0, dz1); railRun(dx0, dz1, dx1, dz1); railRun(dx1, dz0, dx1, gap1);
  if (gap0 - dz1 > 0.3) railRun(dx1, dz1, dx1, gap0);
  // stairs: off the east end, down to the lawn
  const NS = 9, rise = (F - lo) / NS, run = 0.34;
  for (let i = 0; i < NS; i++) box(dx1 + 0.17 + i * run, F - (i + 1) * rise + 0.04, sz0, run + 0.02, 0.08, 1.1, DECK);
  const sl = Math.hypot(NS * run, F - lo), sa = Math.atan2(F - lo, NS * run);
  for (const e of [-0.58, 0.58]) b.add(BOX, at(mat(dx1 + (NS * run) / 2, (F + lo) / 2 - 0.1, sz0 + e, 0, sl, 0.22, 0.08, 0, -sa)), DECK_D);
  for (const e of [-0.6, 0.6]) b.add(BOX, at(mat(dx1 + (NS * run) / 2, (F + lo) / 2 + 0.85, sz0 + e, 0, sl, 0.07, 0.07, 0, -sa)), DECK);
  // umbrella table with two chairs, two lounge chairs looking out at the yard and the mountains, a grill
  box(4.6, F + 1.1, dz1 + 1.5, 0.06, 2.2, 0.06, C(0xdddddd));
  b.add(new THREE.ConeGeometry(1.5, 0.6, 8), at(mat(4.6, F + 2.3, dz1 + 1.5)), C(0xd8362a));
  b.add(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 12), at(mat(4.6, F + 0.72, dz1 + 1.5)), C(0xf0eee6));
  box(4.6, F + 0.36, dz1 + 1.5, 0.08, 0.7, 0.08, C(0x3a3a3a));
  const chair = (cx, cz, r, c) => {   // a little dining chair, facing local -z turned by r
    const m = at(mat(cx, F, cz, r)), f = (q) => chain(m, q);
    b.add(BOX, f(mat(0, 0.45, 0, 0, 0.45, 0.05, 0.45)), c); b.add(BOX, f(mat(0, 0.75, 0.21, 0, 0.45, 0.55, 0.05)), c);
    for (const sx of [-0.2, 0.2]) for (const sz of [-0.2, 0.2]) b.add(BOX, f(mat(sx, 0.22, sz, 0, 0.04, 0.45, 0.04)), C(0x3a3a3a));
  };
  chair(4.6, dz1 + 2.35, Math.PI, C(0xf0eee6)); chair(5.45, dz1 + 1.5, -Math.PI / 2, C(0xf0eee6));
  const LOUNGE = [[1.55, dz1 + 1.0], [2.85, dz1 + 1.0]];
  const lounge = (cx, cz) => {   // an Adirondack chair facing the yard (local -z)
    const m = at(mat(cx, F, cz, 0.12 * Math.sign(cx - 2.2))), f = (q) => chain(m, q), W = C(0xb08a5a), Wd = C(0x8a6a44);
    b.add(BOX, f(mat(0, 0.32, -0.02, 0, 0.62, 0.05, 0.66, 0.12)), W);
    b.add(BOX, f(mat(0, 0.72, 0.38, 0, 0.62, 0.85, 0.05, 0.38)), W);
    for (const s of [-1, 1]) { b.add(BOX, f(mat(s * 0.38, 0.56, -0.02, 0, 0.12, 0.04, 0.8)), W); b.add(BOX, f(mat(s * 0.36, 0.28, -0.3, 0, 0.05, 0.56, 0.05)), Wd); b.add(BOX, f(mat(s * 0.33, 0.2, 0.3, 0, 0.05, 0.4, 0.05)), Wd); }
  };
  for (const [cx, cz] of LOUNGE) lounge(cx, cz);
  box(2.2, F + 0.25, dz1 + 1.05, 0.4, 0.5, 0.4, C(0x8a6a44));                                                              // side table
  b.add(new THREE.CylinderGeometry(0.06, 0.05, 0.16, 7), at(mat(2.12, F + 0.58, dz1 + 1.0)), C(0xf2e27a));                // lemonade
  box(5.7, F + 0.5, dz0 - 0.5, 0.9, 0.55, 0.55, C(0x2a2a2e)); box(5.7, F + 0.86, dz0 - 0.5, 0.9, 0.18, 0.55, C(0x3a3a3e));  // grill
  for (const s of [-1, 1]) box(5.7 + s * 0.35, F + 0.12, dz0 - 0.5, 0.06, 0.25, 0.5, C(0x2a2a2e));
  b.add(new THREE.CylinderGeometry(0.22, 0.17, 0.4, 8), at(mat(dx0 + 0.4, F + 0.2, dz0 - 0.4)), C(0xb4613f));
  b.add(new THREE.IcosahedronGeometry(0.35, 0), at(mat(dx0 + 0.4, F + 0.6, dz0 - 0.4)), LEAF);
  // walkable: the deck itself (only from above: you can still walk under it), and the stairs as a ramp
  { const p = hw((dx0 + dx1) / 2, (dz0 + dz1) / 2); B.colliders.addPlatform(p.x, p.z, (dx1 - dx0) * K, (dz0 - dz1) * K, ry, deckTop, { step: 0.7 }); }
  { const L0 = dx1 - 0.02, L1 = dx1 + NS * run + 0.35, p = hw((L0 + L1) / 2, sz0), sl0 = (F - lo) / (NS * run);
    B.colliders.addPlatform(p.x, p.z, (L1 - L0) * K, 1.15 * K, ry, y + (F + 0.02 * sl0) * K, { step: 0.7, top1: y + (F - (L1 - dx1) * sl0) * K }); }
  for (const [px, pz] of posts) { const p = hw(px, pz); B.colliders.addCircle(p.x, p.z, 0.18 * K); }

  // ---- driveway (with the RV pad) straight out from the garage; it runs on as a dirt lane (homePaved)
  const slab = (x0, x1, z0, z1, c, yy = 0.04) => box((x0 + x1) / 2, yy, (z0 + z1) / 2, x1 - x0, 0.1, z1 - z0, c);
  slab(G0 - 0.3, 19, GZ1, 20.2, CONCRETE); slab(13.5, 19, -0.4, GZ1, CONCRETE);
  for (let i = 0; i < 6; i++) box(G0 - 0.3 + 0.1 + i * 2.85, 0.1, 14, 0.04, 0.02, 12.6, C(0xb8b4ab));                   // control joints
  for (let i = 0; i < 9; i++) b.add(new THREE.IcosahedronGeometry(0.3 + (i % 3) * 0.12, 0), at(mat(G0 - 1.0 - (i % 2) * 0.3, 0.12, 9 + i * 1.3, i, 1, 0.6, 1)), (i % 2) ? ROCK : ROCK_D);   // rock edging

  // ---- the back yard (walk-out grade): trampoline you can bounce on, a play set you can climb and slide down,
  //      rock terraces along the east side, a fire pit
  const ty = lo, tx = -6, tz = -18, TR = 2.3, tH = 0.9;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; if (i !== 2) box(tx + Math.cos(a) * TR, ty + 1.4, tz + Math.sin(a) * TR, 0.08, 2.8, 0.08, C(0x2a2a2e)); }
  b.add(new THREE.CylinderGeometry(TR, TR, 0.08, 20), at(mat(tx, ty + tH - 0.05, tz)), C(0x1d1d20));
  b.add(new THREE.TorusGeometry(TR + 0.05, 0.14, 4, 20).rotateX(Math.PI / 2), at(mat(tx, ty + tH - 0.02, tz)), C(0x2a5ab0));
  b.add(new THREE.TorusGeometry(TR, 0.04, 3, 20).rotateX(Math.PI / 2), at(mat(tx, ty + 2.8, tz)), C(0x2a2a2e));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; box(tx + Math.cos(a) * 1.9, ty + tH / 2 - 0.05, tz + Math.sin(a) * 1.9, 0.08, tH - 0.1, 0.08, C(0x6a6a70)); }
  { const p = hw(tx, tz), tb = (y + (ty + tH) * K);
    B.colliders.addPlatform(p.x, p.z, TR * 1.4 * K, TR * 1.4 * K, ry, tb, { step: 0.7, bounce: 13 });
    const c = B.colliders.addCircle(p.x, p.z, TR * K, null); c.band = [y + ty * K, y + (ty + 0.55) * K]; }
  // play set (from the photos): a fort with a green canopy, a climbing wall up one side, a slide down the other,
  // and a swing beam off the end with two swings
  const fx = 1.2, fz = -19.5, fp = 1.5, fs = 1.6;                 // fort centre, platform height, size
  for (const ax of [-1, 1]) for (const az of [-1, 1]) box(fx + ax * fs / 2, ty + 1.45, fz + az * fs / 2, 0.16, 2.9, 0.16, PLAY);
  for (let i = 0; i < 6; i++) box(fx - fs / 2 + 0.14 + i * 0.27, ty + fp - 0.04, fz, 0.25, 0.08, fs, (i % 2) ? PLAY : PLAY_D);
  for (const az of [-1, 1]) box(fx, ty + fp + 0.5, fz + az * fs / 2, fs, 0.08, 0.08, PLAY_D);
  b.add(prismGeo(fs + 0.4, 0.85, fs + 0.4), at(mat(fx, ty + 2.9, fz)), CANOPY);
  box(fx, ty + 2.9, fz, fs + 0.4, 0.06, fs + 0.4, C(0x23703c));
  // slide: off the -x side, from the platform down to the grass
  const sLen = 2.7, sDrop = fp - 0.35, sA = Math.atan2(sDrop, sLen), sL = Math.hypot(sLen, sDrop), sx0 = fx - fs / 2;
  b.add(BOX, at(mat(sx0 - sLen / 2, ty + 0.35 + sDrop / 2 + 0.03, fz, 0, sL, 0.06, 0.62, 0, sA)), CANOPY);
  for (const e of [-0.33, 0.33]) b.add(BOX, at(mat(sx0 - sLen / 2, ty + 0.35 + sDrop / 2 + 0.14, fz + e, 0, sL, 0.2, 0.05, 0, sA)), C(0x23703c));
  box(sx0 - sLen - 0.3, ty + 0.36, fz, 0.6, 0.05, 0.62, CANOPY);
  for (const e of [-0.28, 0.28]) box(sx0 - sLen - 0.2, ty + 0.17, fz + e, 0.06, 0.34, 0.06, PLAY_D);
  // climbing wall: up the +z side, with coloured holds
  const cLen = 1.2, cA = Math.atan2(fp, cLen), cL = Math.hypot(cLen, fp);
  b.add(BOX, at(mat(fx, ty + fp / 2, fz + fs / 2 + cLen / 2, 0, 1.2, 0.08, cL, cA)), PLAY);
  for (let i = 0; i < 7; i++) { const t = (i + 0.5) / 7; b.add(new THREE.IcosahedronGeometry(0.07, 0), at(mat(fx - 0.4 + (i % 3) * 0.4, ty + fp * (1 - t) + 0.06, fz + fs / 2 + cLen * t + 0.03)), C([0xe85a3a, 0xf2c94c, 0x3a8ad8][i % 3])); }
  // swing beam off the +x side, A-frame at the far end
  const sbx = fx + fs / 2, sbL = 4.2, sbH = 2.5;
  box(sbx + sbL / 2, ty + sbH, fz, sbL, 0.18, 0.18, PLAY_D);
  for (const s of [-1, 1]) b.add(BOX, at(mat(sbx + sbL, ty + sbH / 2, fz + s * 0.55, 0, 0.14, sbH + 0.15, 0.14, -s * 0.42)), PLAY);
  for (const [ex, c] of [[1.4, C(0x2a7a3a)], [2.9, C(0xd8362a)]]) {
    box(sbx + ex, ty + 0.5, fz, 0.55, 0.06, 0.26, c);
    for (const k of [-0.24, 0.24]) box(sbx + ex + k, ty + 0.5 + (sbH - 0.5) / 2, fz, 0.02, sbH - 0.5, 0.02, C(0x555555));
  }
  { // the fort floor, the slide and the climbing wall are walkable (from the ground up, only by the wall or the slide)
    const pf = hw(fx, fz); B.colliders.addPlatform(pf.x, pf.z, fs * K, fs * K, ry, y + (ty + fp) * K, { step: 0.7 });
    const ps = hw(sx0 - (sLen + 0.6) / 2 + 0.1, fz); B.colliders.addPlatform(ps.x, ps.z, (sLen + 0.6) * K, 0.62 * K, ry, y + (ty + 0.38) * K, { step: 0.7, top1: y + (ty + fp) * K });
    const pc = hw(fx, fz + fs / 2 + cLen / 2 - 0.05); B.colliders.addPlatform(pc.x, pc.z, 1.2 * K, (cLen + 0.1) * K, ry, y + (ty + fp) * K, { step: 0.7, top1: y + (ty + 0.05) * K, alongZ: true });
    for (const ax of [-1, 1]) for (const az of [-1, 1]) { const p = hw(fx + ax * fs / 2, fz + az * fs / 2); B.colliders.addCircle(p.x, p.z, 0.12 * K); }
    for (const s of [-1, 1]) { const p = hw(sbx + sbL, fz + s * 0.9); B.colliders.addCircle(p.x, p.z, 0.15 * K); }
  }
  for (let row = 0; row < 2; row++) for (let i = 0; i < 18; i++) {   // two curving rows of landscape rock along the east side
    const t = i / 17, rx = 19.5 - row * 2.4 - Math.sin(t * Math.PI) * 2.2, rz = -9.5 - t * 16;
    b.add(new THREE.IcosahedronGeometry(0.34 + ((i * 37 + row * 11) % 5) * 0.07, 0), at(mat(rx, gy(rx, rz) + 0.18 + row * 0.12, rz, i * 1.7, 1, 0.7, 1)), (i + row) % 3 ? ROCK : ROCK_D);
  }
  for (let i = 0; i < 7; i++) { const px = 17.6 - Math.sin((i / 6) * Math.PI) * 2, pz = -10.5 - i * 2.4; b.add(new THREE.IcosahedronGeometry(0.45, 0), at(mat(px, gy(px, pz) + 0.5, pz)), LEAF_D); }   // plantings between the rows
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; b.add(new THREE.IcosahedronGeometry(0.3, 0), at(mat(10 + Math.cos(a) * 0.9, ty + 0.2, -17 + Math.sin(a) * 0.9, i)), ROCK_D); }
  for (let i = 0; i < 3; i++) b.add(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 6).rotateZ(Math.PI / 2), at(mat(10, ty + 0.15 + i * 0.05, -17, i * 1.1)), BARK);   // logs in the pit

  // ---- shed and the travel trailer on the RV pad, a white SUV in the drive
  box(16.5, lo + 1.3, -8.5, 3.6, 2.6, 3.0, STUCCO); b.add(prismGeo(3.6, 0.9, 3.0), at(mat(16.5, lo + 2.6, -8.5)), ROOF);
  box(16.5, lo + 1.0, -6.98, 1.2, 2.0, 0.06, C(0xcab894));
  box(16.3, 1.9, 5.6, 2.5, 2.9, 10.5, C(0xf2f0ea)); box(16.3, 1.6, 5.6, 2.52, 0.3, 10.52, C(0x5a6a7a)); box(16.3, 1.15, 5.6, 2.52, 0.12, 10.52, C(0xb04a3a));
  box(16.3, 3.4, 5.6, 2.3, 0.12, 10.3, C(0xdedcd6));
  for (const k of [-1, 1]) b.add(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 10).rotateZ(Math.PI / 2), at(mat(16.3 + k * 1.2, 0.4, 4.6)), C(0x1d1d20));
  const car = at(mat(8.8, 0, 13.5, 0.02));
  const cb = (q, c) => b.add(BOX, chain(car, q), c);
  cb(mat(0, 0.85, 0, 0, 1.9, 0.9, 4.6), C(0xf4f4f2)); cb(mat(0, 1.65, -0.35, 0, 1.75, 0.75, 3.0), C(0xf4f4f2)); cb(mat(0, 1.65, -0.35, 0, 1.78, 0.55, 2.9), C(0x2a323a));
  for (const a of [-1.45, 1.45]) for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 10).rotateZ(Math.PI / 2), chain(car, mat(s * 0.9, 0.4, a)), C(0x1d1d20));

  // ---- trees: the big one out front, pines down the east side, shade trees behind (like the photos)
  const tree = (lx, lz, s = 1) => {
    const g0 = gy(lx, lz);
    b.add(new THREE.CylinderGeometry(0.28 * s, 0.4 * s, 3.6 * s, 7), at(mat(lx, g0 + 1.8 * s, lz)), BARK);
    for (const [ox, oy, oz, r] of [[0, 5.2, 0, 2.6], [1.3, 4.4, 0.6, 1.9], [-1.4, 4.6, -0.4, 2.0], [0.3, 6.6, 0.2, 1.8], [-0.4, 4.2, 1.4, 1.6]]) b.add(new THREE.IcosahedronGeometry(r * s, 0), at(mat(lx + ox * s, g0 + oy * s, lz + oz * s, ox + lx)), (ox > 0 ? LEAF : LEAF_D));
    const p = hw(lx, lz); B.colliders.addCircle(p.x, p.z, 0.45 * s * K, null, y + g0 * K, y + (g0 + 8 * s) * K);
  };
  const pine = (lx, lz, s = 1) => {
    const g0 = gy(lx, lz);
    b.add(new THREE.CylinderGeometry(0.2 * s, 0.3 * s, 1.6 * s, 6), at(mat(lx, g0 + 0.8 * s, lz)), BARK);
    for (let i = 0; i < 4; i++) b.add(new THREE.ConeGeometry((2.4 - i * 0.5) * s, 2.6 * s, 8), at(mat(lx, g0 + (2.2 + i * 1.5) * s, lz, i * 0.7 + lx)), i % 2 ? PINE : PINE_D);
    const p = hw(lx, lz); B.colliders.addCircle(p.x, p.z, 0.4 * s * K, null, y + g0 * K, y + (g0 + 8 * s) * K);
  };
  tree(-12.5, 13);
  for (const [lx, lz, s] of [[24, -4, 1.0], [25, -13, 1.15], [24, -22, 0.95], [21, 14, 0.9]]) pine(lx, lz, s);
  for (const [lx, lz, s] of [[-19.5, -22, 1.0], [-21, -9, 0.85], [-17, -29, 0.9], [8, -30, 0.8]]) tree(lx, lz, s);
  // the flag
  b.add(new THREE.CylinderGeometry(0.06, 0.08, 7.2, 6), at(mat(-4.6, 3.6, 10.2)), C(0xd8d8d8));
  b.add(new THREE.SphereGeometry(0.12, 6, 4), at(mat(-4.6, 7.25, 10.2)), C(0xd8b840));
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.0, 8, 1), new THREE.MeshLambertMaterial({ map: flagTexture(), side: THREE.DoubleSide }));
  flag.position.set(-4.6 + 0.98, 6.5, 10.2); flag.userData.wave = flag.geometry.attributes.position.array.slice();
  const fg = new THREE.Group(); fg.add(flag); fg.matrixAutoUpdate = false; fg.matrix.copy(base); scene.add(fg);

  // ---- colliders (world space, with real heights so rides can roll over / land on the low ones)
  const col = (lx, lz, w, d, h, r = 0, base0 = y) => { const p = hw(lx, lz); B.colliders.addBox(p.x, p.z, w * K, d * K, ry + r, h * K, base0, null); };
  const backY = y + lo * K;
  col((W0 + W1) / 2, (Z0 + Z1) / 2, W1 - W0 + 0.3, Z1 - Z0 + 0.3, top + rh - lo, 0, backY);
  col((G0 + G1) / 2, (Z0 + GZ1) / 2, G1 - G0 + 0.3, GZ1 - Z0 + 0.3, top + 2.2 - lo, 0, backY);
  col(16.5, -8.5, 3.6, 3.0, 3.5, 0, backY); col(16.3, 5.6, 2.6, 10.6, 3.5); col(8.8, 13.5, 2, 4.7, 2.0);
  { const p = hw(-4.6, 10.2); B.colliders.addCircle(p.x, p.z, 0.12 * K); }
  { // the front porch is a floor you step up onto (not something you walk through); posts and railing are solid
    const pp = hw(1.9, Z1 + 1.1); B.colliders.addPlatform(pp.x, pp.z, 6.2 * K, 2.2 * K, ry, y + F * K, { step: 0.7 });
    const ps = hw(0, Z1 + 2.45); B.colliders.addPlatform(ps.x, ps.z, 1.6 * K, 0.5 * K, ry, y + (F / 2) * K, { step: 0.7 });
    for (const px of [0.8, 4.9]) { const q = hw(px, Z1 + 2.15); B.colliders.addCircle(q.x, q.z, 0.14 * K); }
    col(2.85, Z1 + 2.15, 4.2, 0.12, F + 1.0, 0, y);
    for (const px of [-2.2, -6.5]) col(px, Z1 + 0.7, 2.4, 1.2, 0.9);                                 // flower beds by the porch
    { const q = hw(-6.2, 14.5); B.colliders.addCircle(q.x, q.z, 1.35 * K, null, y, y + 0.6 * K); }   // the round bed in the lawn
    for (let row = 0; row < 2; row++) for (let i = 0; i < 18; i += 2) { const t = i / 17, rx = 19.5 - row * 2.4 - Math.sin(t * Math.PI) * 2.2, rz = -9.5 - t * 16; const q = hw(rx, rz); B.colliders.addCircle(q.x, q.z, 0.5 * K, null, y + lo * K - 2, y + 2 * K); }
  }

  // ---- inside: the main floor (front door, or the slider off the deck) and the basement (the walk-out door)
  const out = (lx, lz) => hw(lx, lz);
  const main = { x, z, ry, w: (W1 - W0) * K, d: (Z1 - Z0) * K, doorZ: Z1 * K, y: y + F * K, K, stories: 1, style: 'plaster', wallC: STUCCO, trim: TRIM, seed: 1847, custom: mainFloor };
  const bc = out(-1.2, 0);
  const basement = { x: bc.x, z: bc.z, ry: ry + Math.PI, w: (W1 - W0) * K, d: (Z1 - Z0) * K, doorZ: -Z0 * K, y: y + lo * K, K, stories: 1, style: 'plaster', wallC: C(0xe6dccb), trim: TRIM, seed: 1848,
    custom: basementFloor, floorC: C(0xb5aa98), roomY: ROOM_Y - 80, label: 'Go into the basement', noLights: true, doorMaxY: y + (lo + 1.2) * K };
  main.down = basement; basement.up = main;
  const bedroom = { x: bc.x, z: bc.z, ry: ry + Math.PI, w: 11.5 * K, d: 9.5 * K, doorZ: 4.5 * K, y: y + lo * K, K, stories: 1, style: 'plaster', wallC: C(0xeedcf6), trim: TRIM, seed: 1849,
    custom: bedroomFloor, floorC: C(0xf4dce6), roomY: ROOM_Y - 160, label: 'Thalia’s room', noDoor: true, noLights: true };
  basement.bed = bedroom; bedroom.base = basement;
  main.deckOut = { ...out(3.2, Z0 - 1.3), yaw: ry + Math.PI };
  main.spots = [
    { lx: 3.2 * K, lz: (Z0 - 0.9) * K, r: 1.7, minY: deckTop - 0.6, label: 'Go inside', sub: 'the kitchen', run: (I) => I.enter(main, { lx: 3.2, lz: -(Z1 - Z0 - 0.5) / 2 + 1.1, face: 0 }) },
    { lx: 2.2 * K, lz: (dz1 + 1.4) * K, r: 2.0, minY: deckTop - 0.6, when: (g) => !g.controller.seat, label: 'Sit and relax', sub: 'on the deck', run: (I, g) => relax(I, g, LOUNGE) },
  ];
  B.houses.push(main, basement, bedroom);
  HOME.flag = flag; HOME.main = main; HOME.basement = basement; HOME.bed = basement.bed; HOME.deckTop = deckTop;
  return HOME;
}

// kick back in a lounge chair on the deck: sit down facing the yard, rest up, enjoy the view
function relax(I, g, chairs) {
  const C0 = g.controller, P = g.player;
  let best = null, bd = Infinity;
  for (const c of chairs) { const p = hw(c[0], c[1] + 0.2), d = Math.hypot(p.x - C0.pos.x, p.z - C0.pos.z); if (d < bd && !taken(g, p.x, p.z, HOME.deckTop)) { bd = d; best = c; } }
  if (!best) { g.hud.chat('Both chairs are taken! Grab the next one when someone gets up.', 'dim'); return; }
  const p = hw(best[0], best[1] + 0.2);
  C0.sitAt(p.x, p.z, HOME.ry + Math.PI, 0.32 * K, HOME.deckTop, { kind: 'chair', recline: 0.35, arms: 'rest' });
  C0.yaw = HOME.ry + Math.PI;
  P.heal(P.maxHp);
  const night = g.shared?.uNight?.value > 0.5;
  const lines = night
    ? ['The stars are out over the mountains. The crickets are going. You feel all rested up.', 'A warm porch light, a cool night breeze. Ahh. All rested up.']
    : ['You lean back in the chair. The mountains look amazing from up here. All rested up!', 'You kick your feet up and sip some lemonade. Ahh. All rested up!', 'Birds in the trees, sun on the deck. You feel all rested up.'];
  setTimeout(() => g.hud.chat('(Move or jump to get up.)', 'dim'), 400);
  g.hud.chat(lines[Math.floor(Math.random() * lines.length)], 'good');
}

// ---------------------------------------------------------------- the main floor (built by world/interiors.js)
// The room's frame is the house's: x toward the garage, -z toward the back (deck). Great room: living room with the
// fireplace and TV on the west wall, dining by the slider, kitchen in the back corner, stairs down on the east wall.
function mainFloor({ b, gl, WB, WP, box, geo, wbox, win, solid, uses, lamp, fireplace, shelf, rug, lights, screens, W, D, H, room, g, h }) {
  const L = -W / 2, R = W / 2, BK = -D / 2, FR = D / 2;
  const CAB = C(0xf2efe8), TOPC = C(0x3a3634), STEEL = C(0xb8bcc0), TILE = C(0xd8d2c6), SOFA = C(0x6f7f8c), SOFA_D = C(0x5d6c78), WOODF = C(0x8a6440), WH = C(0xf3f1ea);
  const light = (x, y, z, i = 9, d = 9, c = 0xffe2b8) => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); lights.push(l); };
  // windows: the two in front either side of the door, one over the kitchen sink, one in the living room
  win(1, -4.2, FR - 0.01, Math.PI, 1.6); win(1, 3.4, FR - 0.01, Math.PI, 1.3);
  win(0, 5.3, BK + 0.01, 0, 1.0); win(0, -5.4, BK + 0.01, 0, 1.2);
  // the slider onto the deck
  WP[0].add(BOX, mat(3.0, 1.15, BK + 0.03, 0, 2.2, 2.1, 0.04), C(0xffffff));
  for (const k of [-1.1, 0, 1.1]) WB[0].add(BOX, mat(3.0 + k, 1.15, BK + 0.06, 0, 0.1, 2.25, 0.1), WH);
  WB[0].add(BOX, mat(3.0, 2.25, BK + 0.06, 0, 2.4, 0.12, 0.1), WH); WB[0].add(BOX, mat(3.0, 0.04, BK + 0.06, 0, 2.4, 0.08, 0.14), WH);
  uses.push({ lx: 3.0, lz: BK + 0.9, r: 1.5, label: 'Step out onto the deck', run: () => room.exitTo(h.deckOut.x, h.deckOut.z, h.deckOut.yaw) });

  // ---- kitchen: tile floor, cabinets along the back and east walls, fridge, range, island with stools
  box(R - 2.1, 0.012, BK + 2.6, 4.2, 0.02, 5.2, TILE);
  for (let i = 0; i < 9; i++) box(R - 4.2 + i * 0.47, 0.024, BK + 2.6, 0.012, 0.004, 5.2, C(0xc8c2b6));
  const cab = (cx, cz, w, d, ry = 0) => {
    box(cx, 0.45, cz, w, 0.9, d, CAB, ry); box(cx, 0.93, cz, ry ? d + 0.06 : w + 0.04, 0.06, ry ? w + 0.04 : d + 0.06, TOPC);
    box(cx, 0.05, cz, ry ? d - 0.1 : w, 0.1, ry ? w : d - 0.1, C(0x2e2a28));
  };
  cab(6.2, BK + 0.33, 3.1, 0.66); solid(6.2, BK + 0.33, 3.1, 0.66);
  box(R - 0.33, 0.45, BK + 1.6, 0.66, 0.9, 1.9, CAB); box(R - 0.35, 0.93, BK + 1.6, 0.72, 0.06, 1.95, TOPC); solid(R - 0.33, BK + 1.6, 0.66, 1.9);
  for (let i = 0; i < 5; i++) box(4.85 + i * 0.6, 0.5, BK + 0.67, 0.55, 0.7, 0.01, C(0xe4e0d8));                         // cabinet doors
  box(R - 0.2, 2.05, BK + 1.6, 0.38, 0.8, 1.9, CAB);                                                                       // uppers
  box(5.3, 0.965, BK + 0.35, 0.7, 0.012, 0.42, STEEL); box(5.3, 1.12, BK + 0.15, 0.04, 0.3, 0.04, STEEL);                // sink + faucet
  box(7.0, 0.965, BK + 0.35, 0.68, 0.012, 0.52, C(0x141414)); box(7.0, 2.15, BK + 0.3, 0.78, 0.45, 0.55, STEEL);         // range + hood
  for (const [bx, bz] of [[6.82, BK + 0.24], [7.18, BK + 0.46]]) geo(new THREE.CylinderGeometry(0.11, 0.11, 0.01, 12), mat(bx, 0.975, bz), C(0x3a3a3a));
  geo(new THREE.CylinderGeometry(0.15, 0.13, 0.05, 12), mat(6.82, 1.0, BK + 0.24), C(0x2a2a2e)); box(6.82, 1.0, BK + 0.43, 0.04, 0.03, 0.26, C(0x2a2a2e));   // a frying pan
  uses.push({ lx: 6.6, lz: BK + 1.2, r: 1.4, label: 'Cook something', sub: 'eggs, pancakes, grilled cheese, cocoa', run: () => openKitchen(g) });
  box(R - 0.45, 0.97, BK + 3.15, 0.85, 1.94, 0.85, STEEL); box(R - 0.9, 1.3, BK + 2.95, 0.04, 0.8, 0.04, C(0x8a8e92)); box(R - 0.9, 0.35, BK + 2.95, 0.04, 0.4, 0.04, C(0x8a8e92));
  solid(R - 0.45, BK + 3.15, 0.9, 0.9);
  uses.push({ lx: R - 1.3, lz: BK + 3.15, r: 1.3, label: 'Grab a snack', run: () => { g.player.heal(25); g.hud.chat(['🍎 You grab an apple. Crunch!', '🧀 Cheese stick. Excellent choice.', '🥕 Baby carrots. Crunch crunch.', '🍪 One cookie. Okay, two.'][Math.floor(Math.random() * 4)], 'good'); g.hud.sfx?.('blip'); } });
  box(5.0, 0.45, -2.6, 2.2, 0.9, 0.95, C(0x5f7a8a)); box(5.0, 0.93, -2.6, 2.45, 0.06, 1.15, C(0xe8e4dc)); solid(5.0, -2.6, 2.45, 1.15);
  for (const sx of [4.3, 5.0, 5.7]) { geo(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 10), mat(sx, 0.68, -1.75), C(0x3a3634)); box(sx, 0.34, -1.75, 0.05, 0.66, 0.05, STEEL); }
  geo(new THREE.CylinderGeometry(0.24, 0.16, 0.1, 10), mat(5.0, 1.01, -2.6), C(0xe8e4dc));
  for (let i = 0; i < 4; i++) geo(new THREE.IcosahedronGeometry(0.08, 0), mat(4.94 + (i % 2) * 0.12, 1.08 + (i >> 1) * 0.06, -2.62 + (i % 3) * 0.05), C([0xd8362a, 0xf2c94c, 0x7fb04a, 0xe8a83a][i]));
  for (const px of [4.4, 5.6]) { box(px, H - 0.5, -2.6, 0.02, 1.0, 0.02, C(0x2a2a2a)); gl.add(new THREE.ConeGeometry(0.16, 0.2, 8), mat(px, H - 1.05, -2.6), C(0xffd8a0)); }
  light(5.0, H - 1.1, -2.6, 8, 8);

  // ---- dining: table and six chairs by the slider, a pendant over it
  box(0.7, 0.76, -3.3, 1.9, 0.06, 1.0, WOODF);
  for (const sx of [-0.85, 0.85]) for (const sz of [-0.42, 0.42]) box(0.7 + sx, 0.38, -3.3 + sz, 0.07, 0.74, 0.07, C(0x5a3e28));
  const dchair = (cx, cz, r) => { const m = mat(cx, 0, cz, r), f = (q) => chain(m, q); b.add(BOX, f(mat(0, 0.46, 0, 0, 0.42, 0.05, 0.42)), WOODF); b.add(BOX, f(mat(0, 0.75, 0.2, 0, 0.42, 0.55, 0.04)), WOODF); for (const sx of [-0.18, 0.18]) for (const sz of [-0.18, 0.18]) b.add(BOX, f(mat(sx, 0.22, sz, 0, 0.04, 0.44, 0.04)), C(0x5a3e28)); };
  for (const sx of [0.25, 1.15]) { dchair(sx, -3.3 - 0.72, Math.PI); dchair(sx, -3.3 + 0.72, 0); }
  dchair(0.7 - 1.25, -3.3, -Math.PI / 2); dchair(0.7 + 1.25, -3.3, Math.PI / 2);
  solid(0.7, -3.3, 2.0, 1.1);
  box(0.7, H - 0.45, -3.3, 0.02, 0.9, 0.02, C(0x2a2a2a)); gl.add(new THREE.CylinderGeometry(0.35, 0.45, 0.25, 10), mat(0.7, H - 1.0, -3.3), C(0xffd8a0));
  light(0.7, H - 1.2, -3.3, 7, 7);

  // ---- living room: fireplace with the TV above, the sofa, an armchair, a coffee table, bookshelf, family photos
  fireplace(L + 0.36, 0.2, Math.PI / 2);
  box(L + 0.62, 2.35, 0.2, 0.05, 0.75, 1.3, C(0x111214)); box(L + 0.655, 2.35, 0.2, 0.01, 0.66, 1.2, C(0x1e2a36));
  box(-3.3, 0.14, 0.2, 0.95, 0.24, 2.7, SOFA_D); box(-3.3, 0.34, 0.2, 0.9, 0.16, 2.5, SOFA);
  box(-2.88, 0.78, 0.2, 0.22, 0.7, 2.6, SOFA);
  for (const s of [-1, 1]) box(-3.3, 0.6, 0.2 + s * 1.33, 0.95, 0.42, 0.2, SOFA_D);
  for (let i = 0; i < 3; i++) box(-3.02, 0.66, -0.65 + i * 0.85, 0.15, 0.45, 0.78, C(0x7f8f9c));
  for (const [pz, c] of [[-0.7, 0xc89a3a], [1.1, 0xb8453a]]) box(-3.12, 0.6, pz, 0.12, 0.32, 0.32, C(c), 0.3);
  solid(-3.3, 0.2, 1.0, 2.9);
  couch(g, room, h, uses, { lx: -3.3, lz: 0.2, r: 2.0, lift: 0.42 * K, seats: [[-3.08, -0.55, -1, 0], [-3.08, 0.2, -1, 0], [-3.08, 0.95, -1, 0]] });
  screens.push({ corners: [[L + 0.66, 2.68, 0.8], [L + 0.66, 2.68, -0.4], [L + 0.66, 2.02, -0.4], [L + 0.66, 2.02, 0.8]] });
  tvUse(g, uses, L + 1.5, 0.2);
  box(-5.3, 0.36, 0.2, 0.75, 0.06, 1.3, WOODF); for (const sx of [-0.3, 0.3]) for (const sz of [-0.55, 0.55]) box(-5.3 + sx, 0.17, 0.2 + sz, 0.06, 0.34, 0.06, C(0x5a3e28));
  geo(new THREE.CylinderGeometry(0.1, 0.08, 0.12, 8), mat(-5.3, 0.45, 0.4), C(0xe8e4dc)); solid(-5.3, 0.2, 0.75, 1.3);
  rug(-4.6, 0.2, 3.4, 2.8);
  box(-5.3, 0.4, 2.6, 0.85, 0.4, 0.85, SOFA_D); box(-5.3, 0.75, 2.98, 0.85, 0.6, 0.16, SOFA_D); for (const s of [-1, 1]) box(-5.3 + s * 0.4, 0.58, 2.6, 0.12, 0.35, 0.85, SOFA_D);
  solid(-5.3, 2.6, 0.9, 0.9);
  box(-2.2, 0.75, 2.3, 0.04, 1.5, 0.04, C(0x2a2a2a)); gl.add(new THREE.CylinderGeometry(0.18, 0.25, 0.3, 8), mat(-2.2, 1.6, 2.3), C(0xffe8c0));
  light(-4.5, H - 1.2, 0.5, 10, 10);
  shelf(-3.0, BK + 0.3, 0, 1.6, 3, [C(0xb8453a), C(0x3f6fa8), C(0x4f8a5a), C(0xc89a3a), C(0xe0e0d0), C(0x7a4f8a)]);
  for (const [px, c, w] of [[-1.9, 0x7fa8c8, 0.5], [-1.2, 0xe0b070, 0.7], [-0.4, 0x9ac07a, 0.5]]) { wbox(0, px, 1.8, BK + 0.03, w + 0.08, 0.55, 0.04, C(0x2e2a28)); WB[0].add(BOX, mat(px, 1.8, BK + 0.05, 0, w - 0.04, 0.45, 0.03), C(c)); }
  // the hall to the bedrooms (a door on the west end of the back wall)
  wbox(0, -6.6, 1.1, BK + 0.04, 1.0, 2.2, 0.08, WH); for (const s of [-1, 1]) wbox(0, -6.6 + s * 0.56, 1.15, BK + 0.05, 0.12, 2.3, 0.1, WH);
  wbox(0, -6.25, 1.05, BK + 0.1, 0.07, 0.07, 0.06, C(0xc9a24a));
  // the entry: a bench and coat hooks by the front door, a plant
  box(-1.6, 0.25, FR - 0.35, 1.1, 0.06, 0.4, WOODF); for (const s of [-1, 1]) box(-1.6 + s * 0.5, 0.12, FR - 0.35, 0.06, 0.24, 0.36, C(0x5a3e28));
  for (let i = 0; i < 3; i++) wbox(1, -1.95 + i * 0.35, 1.6, FR - 0.05, 0.05, 0.12, 0.08, C(0x2e2a28));
  wbox(1, -1.6, 1.7, FR - 0.05, 1.1, 0.06, 0.03, WOODF);
  solid(-1.6, FR - 0.35, 1.1, 0.4);
  geo(new THREE.CylinderGeometry(0.2, 0.15, 0.4, 8), mat(1.3, 0.2, FR - 0.4), C(0xb4613f)); geo(new THREE.IcosahedronGeometry(0.35, 0), mat(1.3, 0.62, FR - 0.4), C(0x4f8a3c));

  // ---- stairs down to the basement along the east wall (railed; you step down at the front end)
  const sx = R - 0.7, sz0 = -1.0, sz1 = 2.4;
  box(sx, 0.015, (sz0 + sz1) / 2, 1.4, 0.03, sz1 - sz0, C(0x2a2420));
  for (let i = 0; i < 8; i++) box(sx, 0.03, sz1 - 0.25 - i * 0.42, 1.3, 0.01, 0.34, C(0x8a7a66).lerp(C(0x2a2420), i / 8));
  const rail = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0), r = Math.atan2(x1 - x0, z1 - z0);
    b.add(BOX, mat((x0 + x1) / 2, 0.95, (z0 + z1) / 2, r, 0.08, 0.06, len), WH);
    for (let k = 0; k <= len + 0.01; k += 0.2) b.add(BOX, mat(x0 + ((x1 - x0) * k) / len, 0.48, z0 + ((z1 - z0) * k) / len, r, 0.04, 0.95, 0.04), WH); };
  rail(R - 1.42, sz0, R - 1.42, sz1); rail(R - 1.42, sz0, R, sz0);
  for (const pz of [sz0, sz1]) box(R - 1.42, 0.55, pz, 0.12, 1.1, 0.12, WOODF);
  solid(sx, (sz0 + sz1) / 2, 1.45, sz1 - sz0);
  uses.push({ lx: sx, lz: sz1 + 0.6, r: 1.3, label: 'Go downstairs', sub: 'the basement', run: () => room.switchTo(h.down, { lx: W / 2 - 0.6, lz: -D / 2 + 4.0, face: 0 }) });
}

// ---------------------------------------------------------------- the basement (walk-out; built by interiors.js)
// Frame turned around: +z is the walk-out wall (the door you came in), -z is under the front of the house.
// Family room: sectional and big TV with the game console, bean bags, a ping-pong table, the kids' corner with a
// play tent, and the stairs up along the east wall.
function basementFloor({ b, gl, WB, box, geo, wbox, solid, uses, shelf, rug, lights, screens, W, D, H, room, g, h }) {
  const L = -W / 2, R = W / 2, BK = -D / 2, FR = D / 2;
  const CARPET = C(0xb5aa98), SOFA = C(0x5a5f66), SOFA_L = C(0x6c727a), WOODF = C(0x8a6440), WH = C(0xf3f1ea);
  const light = (x, y, z, i = 9, d = 9) => { const l = new THREE.PointLight(0xfff0d8, i, d, 1.6); l.position.set(x, y, z); lights.push(l); };
  for (const [x, z] of [[-3.5, -1.5], [3.4, -1.5], [-3.5, 3], [3.4, 3]]) { gl.add(BOX, mat(x, H - 0.02, z, 0, 0.5, 0.02, 0.5), C(0xfff4e0)); light(x, H - 0.6, z, 6, 8); }

  // ---- family room: sectional facing the TV on the back (buried) wall
  box(-3.5, 1.55, BK + 0.06, 2.3, 1.3, 0.07, C(0x0e0f10)); box(-3.5, 1.55, BK + 0.1, 2.15, 1.18, 0.01, C(0x1e2a36));
  box(-3.5, 0.3, BK + 0.4, 2.6, 0.6, 0.5, WOODF); solid(-3.5, BK + 0.4, 2.6, 0.5);
  box(-3.9, 0.66, BK + 0.4, 0.4, 0.1, 0.32, C(0xf0f0f0)); box(-3.0, 0.65, BK + 0.4, 0.3, 0.06, 0.2, C(0x1a1a1a));
  for (const s of [-1, 1]) box(-3.5 + s * 1.5, 0.55, BK + 0.35, 0.3, 1.1, 0.3, C(0x2a2a2e));
  box(-3.5, 0.15, 0.9, 3.2, 0.26, 0.95, SOFA); box(-3.5, 0.35, 0.9, 3.1, 0.14, 0.9, SOFA_L); box(-3.5, 0.74, 1.32, 3.2, 0.76, 0.22, SOFA);
  box(-5.55, 0.15, 0.1, 0.95, 0.26, 2.5, SOFA); box(-5.55, 0.35, 0.1, 0.9, 0.14, 2.4, SOFA_L); box(-5.97, 0.74, 0.1, 0.22, 0.76, 2.5, SOFA);
  for (const [px, pz, c] of [[-2.6, 1.15, 0x3f6fa8], [-4.4, 1.15, 0xc89a3a], [-5.75, -0.5, 0x4f8a5a]]) box(px, 0.58, pz, 0.36, 0.34, 0.12, C(c), px < -5 ? Math.PI / 2 : 0);
  solid(-3.5, 0.9, 3.2, 1.0); solid(-5.55, 0.1, 1.0, 2.5);
  rug(-3.6, -1.0, 3.6, 2.2);
  box(-3.5, 0.32, -0.7, 1.3, 0.06, 0.7, WOODF); for (const sx of [-0.55, 0.55]) for (const sz of [-0.28, 0.28]) box(-3.5 + sx, 0.15, -0.7 + sz, 0.06, 0.3, 0.06, C(0x5a3e28));
  geo(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 10), mat(-3.7, 0.37, -0.65), C(0xd8362a));
  solid(-3.5, -0.7, 1.3, 0.7);
  for (const [bx, bz, c] of [[-1.6, -2.2, 0xd8362a], [-1.4, -0.9, 0x3a8ad8], [-5.6, -3.4, 0xf2c94c]]) geo(new THREE.IcosahedronGeometry(0.42, 1), mat(bx, 0.28, bz, bx, 1.1, 0.65, 1.1), C(c));
  couch(g, room, h, uses, { lx: -3.9, lz: 0.4, r: 2.4, lift: 0.42 * K, seats: [[-4.3, 1.0, 0, -1], [-3.5, 1.0, 0, -1], [-2.7, 1.0, 0, -1], [-5.66, -0.55, 1, 0], [-5.66, 0.15, 1, 0]] });
  screens.push({ corners: [[-4.575, 2.14, BK + 0.112], [-2.425, 2.14, BK + 0.112], [-2.425, 0.96, BK + 0.112], [-4.575, 0.96, BK + 0.112]] });
  tvUse(g, uses, -3.5, BK + 1.3);
  uses.push({ lx: -3.5, lz: -1.6, r: 1.3, label: 'Play a video game', run: () => { g.hud.chat(['🎮 New high score! You do a little victory dance.', '🎮 So close! One more try… okay, maybe two.', '🎮 You beat the boss on the first try. Legendary.'][Math.floor(Math.random() * 3)], 'good'); g.hud.sfx?.('blip'); } });

  // ---- ping-pong table
  const px = 3.3, pz = -1.6;
  box(px, 0.74, pz, 2.6, 0.05, 1.45, C(0x2f6f4f)); box(px, 0.77, pz, 2.58, 0.006, 0.03, WH);
  for (const s of [-1, 1]) box(px + s * 1.27, 0.77, pz, 0.03, 0.006, 1.43, WH);
  box(px, 0.84, pz, 0.02, 0.14, 1.55, C(0xe8e8e8));
  for (const sx of [-1.1, 1.1]) for (const sz of [-0.6, 0.6]) box(px + sx, 0.36, pz + sz, 0.06, 0.72, 0.06, C(0x2a2a2a));
  geo(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 8), mat(px - 0.8, 0.78, pz + 0.3), C(0xd8362a)); geo(new THREE.SphereGeometry(0.03, 6, 4), mat(px + 0.4, 0.8, pz - 0.2), C(0xffffff));
  solid(px, pz, 2.6, 1.45);
  uses.push({ lx: px - 1.8, lz: pz, r: 1.2, label: 'Play ping-pong', run: () => { const n = 5 + Math.floor(Math.random() * 40); g.hud.chat(`🏓 You rally ${n} shots in a row!${n > 30 ? ' Unstoppable!' : ''}`, 'good'); g.hud.sfx?.('blip'); } });
  uses.push({ lx: px + 1.8, lz: pz, r: 1.2, label: 'Play ping-pong', run: () => { const n = 5 + Math.floor(Math.random() * 40); g.hud.chat(`🏓 You rally ${n} shots in a row!${n > 30 ? ' Unstoppable!' : ''}`, 'good'); g.hud.sfx?.('blip'); } });

  // ---- the kids' corner by the walk-out door: play tent, toy shelf with bins, a little table
  const kx = 4.6, kz = 3.4;
  b.add(prismGeo(1.6, 1.3, 1.5), mat(kx, 0.02, kz), C(0xe85a6a)); box(kx - 0.81, 0.55, kz, 0.02, 0.9, 0.6, C(0x2a2420));
  for (const sx of [-0.8, 0.8]) box(kx + sx, 0.66, kz, 0.04, 1.32, 1.5, C(0xd04a5a));
  solid(kx, kz, 1.6, 1.5);
  shelf(R - 0.3, 0.9, -Math.PI / 2, 1.8, 2, [C(0xd8362a), C(0x3a8ad8), C(0xf2c94c), C(0x4aa86a), C(0xb06ad0)]);
  box(2.4, 0.3, 3.6, 0.9, 0.05, 0.7, C(0xf2c94c)); for (const sx of [-0.38, 0.38]) for (const sz of [-0.28, 0.28]) box(2.4 + sx, 0.14, 3.6 + sz, 0.05, 0.28, 0.05, C(0x3a8ad8));
  for (let i = 0; i < 4; i++) box(2.2 + i * 0.13, 0.34, 3.5, 0.03, 0.02, 0.15, C([0xd8362a, 0x3a8ad8, 0x4aa86a, 0xf2c94c][i]), i * 0.4);
  solid(2.4, 3.6, 0.9, 0.7);
  uses.push({ lx: kx - 1.2, lz: kz, r: 1.2, label: 'Crawl into the play tent', run: () => { g.character?.emote?.('sit'); g.hud.chat('⛺ Secret fort! Nobody can find you in here.', 'good'); } });

  // ---- a dartboard and two closed doors (laundry, bedroom) on the west wall
  WB[2].add(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 16), mat(L + 0.04, 1.65, 3.0, 0, 1, 1, 1, 0, Math.PI / 2), C(0x1a1a1a));
  WB[2].add(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 16), mat(L + 0.045, 1.65, 3.0, 0, 1, 1, 1, 0, Math.PI / 2), C(0x2a7a3a));
  WB[2].add(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 8), mat(L + 0.05, 1.65, 3.0, 0, 1, 1, 1, 0, Math.PI / 2), C(0xd8362a));
  WB[2].add(BOX, mat(L + 0.05, 2.35, 0.8, 0, 0.04, 0.22, 1.0), C(0xf6a8c8));   // a pink name sign over Thalia's door
  for (let k = 0; k < 5; k++) WB[2].add(new THREE.OctahedronGeometry(0.05, 0), mat(L + 0.07, 2.35, 0.45 + k * 0.17, 0, 1, 1, 0.4), C([0xffe06a, 0xffffff, 0xb08aff][k % 3]));
  uses.push({ lx: L + 0.9, lz: 0.8, r: 1.2, label: 'Go into Thalia’s room', sub: '💖', run: () => room.switchTo(h.bed, { lx: 0, lz: 3.6, face: Math.PI }) });
  for (const dz of [-3.6, 0.8]) { wbox(2, L + 0.04, 1.1, dz, 0.08, 2.2, 1.0, WH); for (const s of [-1, 1]) wbox(2, L + 0.05, 1.15, dz + s * 0.56, 0.1, 2.3, 0.12, WH); wbox(2, L + 0.1, 1.05, dz + 0.35, 0.06, 0.07, 0.07, C(0xc9a24a)); }

  // ---- stairs up, along the east wall, climbing toward the back
  const sx = R - 0.6, s1 = BK + 3.4, n = 10, rz = 0.3;
  for (let i = 0; i < n; i++) { const hh = (i + 1) * 0.28; box(sx, hh / 2, s1 - 0.15 - i * rz, 1.2, hh, rz, C(0x9a8a76).lerp(C(0xb5aa98), (i % 2) * 0.3)); }
  const rl = Math.hypot(n * rz, n * 0.28), ra = Math.atan2(n * 0.28, n * rz);
  b.add(BOX, mat(R - 1.25, 0.95 + (n * 0.28) / 2, s1 - (n * rz) / 2, 0, 0.07, 0.07, rl, ra), WH);
  for (let i = 0; i <= n; i += 2) box(R - 1.25, (i * 0.28) / 2 + 0.5, s1 - i * rz, 0.05, i * 0.28 + 0.9, 0.05, WH);
  solid(sx, s1 - (n * rz) / 2, 1.25, n * rz);
  uses.push({ lx: sx, lz: s1 + 0.6, r: 1.3, label: 'Go upstairs', sub: 'the main floor', run: () => room.switchTo(h.up, { lx: W / 2 - 0.7, lz: 3.0, face: 0 }) });
}

// a couch you can sit on (until you move): seat point lx/lz in the room, facing local (dx, dz); then the remote
// someone else (online) already sitting there?
function taken(g, x, z, y) {
  for (const r of g.net?.remotes?.values?.() || []) if (Math.hypot(r.pos.x - x, r.pos.z - z) < 0.5 && Math.abs(r.pos.y - y) < 2) return true;
  return false;
}
// a couch with several seats side by side: `seats` [lx, lz, dx, dz] (room design units, facing local dx/dz); the
// prompt is at lx/lz. You take the nearest seat nobody's in, so the family can all sit together.
function couch(g, room, h, uses, { lx, lz, seats, lift, r }) {
  uses.push({ lx, lz, r, when: () => !g.controller.seat, label: 'Sit on the couch', run: () => {
    const C0 = g.controller, floor = room.cur?.h === h ? g.room.floorY : C0.pos.y;
    let best = null, bd = Infinity;
    for (const [sx, sz, dx, dz] of seats) {
      const p = room.dw(h, sx, sz), d = Math.hypot(p.x - C0.pos.x, p.z - C0.pos.z);
      if (d < bd && !taken(g, p.x, p.z, floor)) { bd = d; best = { p, yaw: h.ry + Math.atan2(dx, dz) }; }
    }
    if (!best) { g.hud.chat('The couch is full! Squeeze in when someone gets up.', 'dim'); return; }
    const { p, yaw } = best;
    g.controller.sitAt(p.x, p.z, yaw, lift, undefined, { kind: 'couch', arms: 'lap', legs: 'out' });
    g.controller.yaw = yaw; g.controller.pitch = 0.32;
    g.player.heal(g.player.maxHp);
    g.hud.chat(g.tv?.on ? 'You get comfy on the couch. (Move or jump to get up.)' : 'You get comfy on the couch. Press E for the TV remote. (Move or jump to get up.)', 'good');
  } });
  uses.push({ lx, lz, r, when: () => !!g.controller.seat, get label() { return g.tv?.on ? 'Use the remote' : 'Turn on the TV'; }, sub: 'hetu tv', run: () => g.tv?.remote() });
  fpUse(g, uses, lx, lz, r);
}
// sitting down: look out of your own eyes (the TV fills the screen; scroll to zoom)
export function fpUse(g, uses, lx, lz, r) {
  uses.push({ lx, lz, r, when: () => !!g.controller.seat, get label() { return g.controller.fp ? '🎥 Back to normal view' : '👀 First-person view'; }, sub: 'scroll to zoom', run: () => { g.controller.setFirstPerson(!g.controller.fp); if (g.controller.fp) g.hud.chat('👀 First person! Scroll to zoom in and out. Move to get up.', 'dim'); } });
}
// standing at the TV: turn it on / open the remote
function tvUse(g, uses, lx, lz) {
  uses.push({ lx, lz, r: 1.3, when: () => !g.controller.seat, get label() { return g.tv?.on ? 'Use the remote' : 'Turn on the TV'; }, sub: 'hetu tv', run: () => g.tv?.remote() });
}

// the flag ripples in the wind
export function waveFlag(t) {
  const f = HOME.flag; if (!f) return;
  const p = f.geometry.attributes.position, o = f.userData.wave;
  for (let i = 0; i < p.count; i++) { const x = o[i * 3] + 0.95; p.array[i * 3 + 2] = Math.sin(x * 3.2 - t * 4.5) * 0.08 * x; }
  p.needsUpdate = true;
}
