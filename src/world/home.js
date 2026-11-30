import * as THREE from 'three';
import { mat, chain, prismGeo, BOX } from '../util/geo.js';
import { BUILD_SCALE } from './towns.js';

// The Highland rambler: a real family home rebuilt on its real lot (no name, no number, no label, on purpose).
// A tan stucco rambler with a walk-out basement: the front sits at street level, the back yard is a storey lower,
// so the lot is levelled into two terraces before the ground is built (planHome), like the real lot falls away.
// Front faces south-west; the 2-car garage is on the south-east end. Designed in metre-ish units, scaled like every
// other building (BUILD_SCALE). Local frame: origin at the front door, +z out the front, +x toward the garage.
export const HOME = { lat: 40.42044, lon: -111.81506, ry: -0.68 };
const K = BUILD_SCALE;
const DROP = 2.45;                                     // front grade to back (walk-out) grade, design units
const LOT = { x0: -17, x1: 22, z0: -28, z1: 31 };      // the levelled lot (to the far side of the street)
const C = (h) => new THREE.Color(h);
const STUCCO = C(0xd8c6a2), STUCCO_D = C(0xc4b08c), BRICK = C(0x94604c), BRICK_D = C(0x7a4c3c), ROOF = C(0x6c635a), ROOF_D = C(0x56504a);
const TRIM = C(0xf3f1ea), DOOR = C(0x5a4032), GLASS = C(0x6f8ea6), CONCRETE = C(0xcbc7be), ASPHALT = C(0x4a4a4c), DECK = C(0x8c6446), DECK_D = C(0x6e4c34);
const VINYL = C(0xf0eee6), RAIL = C(0x9a7a56), ROCK = C(0xb8ae9e), ROCK_D = C(0x9c9284), LEAF = C(0x4f8a34), LEAF_D = C(0x3f7429), BARK = C(0x5a4632);

const toW = (x, z, lx, lz) => { const c = Math.cos(HOME.ry), s = Math.sin(HOME.ry); return { x: x + lx * c + lz * s, z: z - lx * s + lz * c }; };
const toL = (x, z, wx, wz) => { const dx = wx - x, dz = wz - z, c = Math.cos(HOME.ry), s = Math.sin(HOME.ry); return { lx: dx * c - dz * s, lz: dx * s + dz * c }; };

// the street out front: it runs past the driveway, then bends north along the west side (a corner lot)
const STREET = [[60, 27.5], [22, 27.5], [-15, 27.5], [-21, 26.3], [-26.5, 23], [-31, 17.5], [-40, 6], [-56, -14], [-76, -39]];
const ROAD_HALF = 3.5, WALK_OFF = 4.6, WALK_HALF = 1.0;      // design units
function streetWorld(step = 1.5) {   // densified world points along the street
  const P = STREET.map(([lx, lz]) => toW(HOME.x, HOME.z, lx * K, lz * K)), out = [];
  for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / step)); for (let k = 0; k < n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n }); }
  out.push(P[P.length - 1]);
  return out;
}
// sideways offset of a densified path: the side toward the house is +
function offsetPath(pts, off) {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    let nx = -dz / l, nz = dx / l;
    if ((HOME.x - p.x) * nx + (HOME.z - p.z) * nz < 0) { nx = -nx; nz = -nz; }
    return { x: p.x + nx * off, z: p.z + nz * off, nx, nz };
  });
}
// a flat strip that follows the ground (world space), from the path's offsets lo..hi
function ribbon(G, t, pts, lo, hi, color, lift, from = 0, to = pts.length - 1) {
  const A = offsetPath(pts, lo), Bp = offsetPath(pts, hi), v = [];
  const y = (p) => t.heightAt(p.x, p.z) + lift;
  for (let i = from; i < to; i++) {
    const L0 = A[i], R0 = Bp[i], L1 = A[i + 1], R1 = Bp[i + 1];
    const q = [[L0.x, y(L0), L0.z], [R0.x, y(R0), R0.z], [L1.x, y(L1), L1.z], [R1.x, y(R1), R1.z]];
    // keep the faces pointing up whichever way the path runs
    const up = (a, b, c) => ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])) > 0;
    const tri = (a, b, c) => v.push(...(up(a, b, c) ? [...a, ...b, ...c] : [...a, ...c, ...b]));
    tri(q[0], q[1], q[2]); tri(q[1], q[3], q[2]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  G.add(g, new THREE.Matrix4(), color);
}

// ---------------------------------------------------------------- level the lot (before the ground mesh is built)
export function planHome(t) {
  const { x, z } = t.latLonToWorld(HOME.lat, HOME.lon);
  HOME.x = x; HOME.z = z;
  // front grade = the average of the ground along the front yard
  let s = 0, n = 0;
  for (let lx = LOT.x0; lx <= LOT.x1; lx += 3) for (let lz = 6; lz <= 22; lz += 4) { const p = toW(x, z, lx * K, lz * K); s += t.heightAt(p.x, p.z); n++; }
  const front = s / n, back = front - DROP * K;
  HOME.y = front;
  const R = 20, rr = (Math.hypot(LOT.x1 - LOT.x0, LOT.z1 - LOT.z0) * K) / 2 + R, ci = t.gx(x), cj = t.gz(z), cr = rr / t.cx + 2;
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
    if (out === 0) { t.noTree[k] = 1; t.lawn[k] = 2; }
  }
  for (const p of streetWorld(3)) for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
    const i = Math.round(t.gx(p.x)) + di, j = Math.round(t.gz(p.z)) + dj;
    if (i >= 0 && j >= 0 && i < t.N && j < t.N) t.noTree[t.idx(i, j)] = 1;
  }
}

// the paved bits (driveway + RV pad, front walk, sidewalk, street) as road-map strips, so no grass grows through
export function homePaved() {
  if (HOME.x === undefined) return [];
  const rects = [[4.7, 19, 7.5, 24], [13.5, 19, -0.4, 7.5], [-1.6, 1.6, 8, 8.8], [-13.6, 1.6, 8.8, 10.2], [-13.6, -12.2, 10.2, 24], [-2.7, 0.3, -9, -7]];
  const out = [], HALF = 1.9 / K;   // a road strip is 1.9 world units either side of its line
  for (const [x0, x1, z0, z1] of rects) {
    const alongX = x1 - x0 >= z1 - z0, a0 = alongX ? z0 : x0, a1 = alongX ? z1 : x1;
    for (let c = a0 + Math.min(HALF, (a1 - a0) / 2); c <= a1 - Math.min(HALF, (a1 - a0) / 2) + 1e-6; c += Math.min(2.6 / K, Math.max(0.01, a1 - a0 - 2 * HALF))) {
      const [p, q] = alongX ? [[x0 + HALF, c], [x1 - HALF, c]] : [[c, z0 + HALF], [c, z1 - HALF]];
      out.push({ pts: [toW(HOME.x, HOME.z, p[0] * K, p[1] * K), toW(HOME.x, HOME.z, q[0] * K, q[1] * K)] });
      if (a1 - a0 <= 2 * HALF) break;
    }
  }
  const S = streetWorld(4);
  for (const off of [-ROAD_HALF * K + 1.9, 0, ROAD_HALF * K - 1.9, WALK_OFF * K]) {
    const P = offsetPath(S, off);
    for (let i = 0; i < P.length - 1; i++) out.push({ pts: [P[i], P[i + 1]] });
  }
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
  const b = B.solid, gl = B.glow, st = B.stone, { x, z, y } = HOME, ry = HOME.ry;
  const base = chain(mat(x, y, z, ry), new THREE.Matrix4().makeScale(K, K, K)), at = (m) => chain(base, m);
  const box = (bx, by, bz, w, h, d, c, r = 0, G = b) => G.add(BOX, at(mat(bx, by, bz, r, w, h, d)), c);
  const lo = -DROP;                                                // back grade
  const F = 0.4, H = 2.75, top = F + H;                           // main floor, wall height
  const W0 = -11, W1 = 5, Z0 = -7, Z1 = 6;                        // main body
  const G0 = 5, G1 = 12.5, GZ1 = 7.5;                             // garage

  // ---- walls (down into the ground; the back shows the full walk-out storey)
  box((W0 + W1) / 2, (lo - 0.3 + top) / 2, (Z0 + Z1) / 2, W1 - W0, top - lo + 0.3, Z1 - Z0, STUCCO);
  box((G0 + G1) / 2, (lo - 0.3 + top) / 2, (Z0 + GZ1) / 2, G1 - G0, top - lo + 0.3, GZ1 - Z0, STUCCO);
  box((W0 + W1) / 2, lo + 0.15, Z0 - 0.02, W1 - W0 + 0.05, 0.3, 0.06, STUCCO_D);                         // foundation band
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
  // back slider onto the deck, walk-out door below
  const slider = at(mat(3.2, F + 1.1, Z0, Math.PI));
  gl.add(BOX, chain(slider, mat(0, 0, 0.04, 0, 2.2, 2.1, 0.1)), GLASS);
  for (const k of [-1, 0, 1]) b.add(BOX, chain(slider, mat(k * 1.1, 0, 0.09, 0, 0.1, 2.2, 0.08)), TRIM);
  box(-1.2, lo + 1.05, Z0 - 0.05, 1.0, 2.1, 0.1, DOOR); box(-1.2, lo + 2.16, Z0 - 0.08, 1.3, 0.12, 0.12, TRIM);
  box(-1.2, lo + 0.06, Z0 - 1.0, 3.2, 0.12, 2.0, CONCRETE);                                                                // patio under the deck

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
  b.add(BOX, at(mat(2.85, top + 0.15, Z1 + 1.15, 0, 4.6, 0.16, 2.6, -0.22)), ROOF);
  // flower bed + bush either side of the porch
  for (const px of [-2.2, -6.5]) { box(px, 0.12, Z1 + 0.7, 2.4, 0.24, 1.2, C(0x6a4a32)); b.add(new THREE.IcosahedronGeometry(0.55, 0), at(mat(px, 0.55, Z1 + 0.7)), LEAF_D); }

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
    const half = span / 2 + ov, a = Math.atan2(rise, span / 2), L = half / Math.cos(a), T = 0.18;
    for (const s of [-1, 1]) {
      const mx = (s * half) / 2, my = y0 + rise - (rise * half) / (span / 2) / 2;
      b.add(BOX, at(chain(mat(cx + mx, my, cz + ov / 2), mat(0, 0, 0, 0, L, T, len + ov, 0, -s * a))), ROOF, 0.03);
    }
    box(cx, y0 + rise + 0.05, cz + ov / 2, 0.34, 0.18, len + ov + 0.1, ROOF_D);
    for (const s of [-1, 1]) b.add(BOX, at(chain(mat(cx + (s * half) / 2, y0 + rise - (rise * half) / (span / 2) / 2, z1 + ov + 0.02), mat(0, 0, 0, 0, L + 0.05, T + 0.1, 0.1, 0, -s * a))), TRIM);   // fascia
    // round vent window in the gable
    const vy = y0 + rise * 0.42;
    b.add(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 14).rotateX(Math.PI / 2), at(mat(cx, vy, z1 + 0.06)), TRIM);
    gl.add(new THREE.CylinderGeometry(0.3, 0.3, 0.13, 14).rotateX(Math.PI / 2), at(mat(cx, vy, z1 + 0.07)), C(0xb8b0a0));
  };
  gable((G0 + G1) / 2, Z0, GZ1, G1 - G0, 2.2, top);
  gable(2.2, 1.0, Z1 + 0.05, 4.2, 1.7, top + 0.35);
  for (const [vx, vz] of [[-6, -3.5], [-2, -2], [8, -3]]) box(vx, top + 1.6, vz, 0.14, 0.5, 0.14, C(0x3a3836));               // roof vents

  // ---- the deck out back (main-floor level) with stairs down to the lawn, and a red umbrella
  const dz0 = Z0, dz1 = Z0 - 4.2, dx0 = 0.6, dx1 = 6.4;
  for (let px = dx0; px < dx1; px += 0.3) box(px + 0.14, F - 0.05, (dz0 + dz1) / 2, 0.26, 0.1, dz0 - dz1, (Math.round(px * 3.3) % 2) ? DECK : DECK_D);
  for (const px of [dx0 + 0.2, (dx0 + dx1) / 2, dx1 - 0.2]) box(px, (lo + F) / 2, dz1 + 0.2, 0.22, F - lo, 0.22, DECK_D);   // posts
  box((dx0 + dx1) / 2, F + 0.95, dz1, dx1 - dx0, 0.1, 0.1, DECK_D); box(dx0, F + 0.95, (dz0 + dz1) / 2, 0.1, 0.1, dz0 - dz1, DECK_D);
  for (let px = dx0; px <= dx1 - 1.2; px += 0.25) box(px, F + 0.5, dz1, 0.05, 0.9, 0.05, DECK_D);
  for (let pz = dz1; pz <= dz0; pz += 0.25) box(dx0, F + 0.5, pz, 0.05, 0.9, 0.05, DECK_D);
  const NS = 9, rise = (F - lo) / NS, run = 0.34, sz0 = dz1 + 0.75;                                                       // stairs: off the end, down to the lawn
  for (let i = 0; i < NS; i++) box(dx1 + 0.17 + i * run, F - (i + 1) * rise + 0.04, sz0, run + 0.02, 0.08, 1.1, DECK);
  const sl = Math.hypot(NS * run, F - lo), sa = Math.atan2(F - lo, NS * run);
  for (const e of [-0.58, 0.58]) b.add(BOX, at(mat(dx1 + (NS * run) / 2, (F + lo) / 2 - 0.1, sz0 + e, 0, sl, 0.22, 0.08, 0, -sa)), DECK_D);
  b.add(BOX, at(mat(dx1 + (NS * run) / 2, (F + lo) / 2 + 0.85, sz0 + 0.6, 0, sl, 0.08, 0.08, 0, -sa)), DECK_D);
  box(4.2, F + 1.1, dz1 + 1.6, 0.06, 2.2, 0.06, C(0xdddddd));
  b.add(new THREE.ConeGeometry(1.5, 0.6, 8), at(mat(4.2, F + 2.3, dz1 + 1.6)), C(0xd8362a));
  box(4.2, F + 0.38, dz1 + 1.6, 1.0, 0.06, 1.0, C(0xf0eee6));                                                             // table

  // ---- driveway (with the RV pad), walk, sidewalk, street
  const slab = (x0, x1, z0, z1, c, yy = 0.04) => box((x0 + x1) / 2, yy, (z0 + z1) / 2, x1 - x0, 0.1, z1 - z0, c);
  slab(G0 - 0.3, 19, GZ1, 23.6, CONCRETE); slab(13.5, 19, -0.4, GZ1, CONCRETE);
  slab(-1.6, 1.6, Z1 + 2.4, 8.8, CONCRETE); slab(-13.6, 1.6, 8.8, 10.2, CONCRETE); slab(-13.6, -12.2, 10.2, 23.6, CONCRETE);   // front walk
  { const T = B.t, S = streetWorld(1.5);
    ribbon(b, T, S, -ROAD_HALF * K, ROAD_HALF * K, ASPHALT, 0.07);
    ribbon(b, T, S, (WALK_OFF - WALK_HALF) * K, (WALK_OFF + WALK_HALF) * K, CONCRETE, 0.12);
    for (let i = 0; i + 2 < S.length; i += 5) ribbon(b, T, S, -0.12 * K, 0.12 * K, C(0xe8d860), 0.1, i, i + 2);   // dashed centre line
  }
  for (let pz = 11; pz < 22; pz += 2) box(-11.6, 0.45, pz, 0.24, 0.9, 0.24, VINYL);                                         // the white posts along the walk
  // mailbox
  box(-14.6, 0.6, 21.3, 0.12, 1.2, 0.12, VINYL); box(-14.6, 1.25, 21.3, 0.4, 0.32, 0.6, VINYL);

  // ---- fences: white vinyl down the side, split rail across the back
  const vinyl = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0), r = Math.atan2(x1 - x0, z1 - z0);
    b.add(BOX, at(mat((x0 + x1) / 2, 0.9 + (z0 < -7 || z1 < -7 ? 0 : 0), (z0 + z1) / 2, r, 0.08, 1.8, len)), VINYL);
    for (let k = 0; k <= len; k += 2.4) b.add(BOX, at(mat(x0 + ((x1 - x0) * k) / len, 0.95, z0 + ((z1 - z0) * k) / len, r, 0.16, 1.9, 0.16)), C(0xfaf8f2)); };
  vinyl(-16.5, 20.5, -16.5, -6.5);
  const rail = (x0, z0, x1, z1, yy) => { const len = Math.hypot(x1 - x0, z1 - z0), r = Math.atan2(x1 - x0, z1 - z0);
    for (const h of [0.5, 1.0]) b.add(BOX, at(mat((x0 + x1) / 2, yy + h, (z0 + z1) / 2, r, 0.1, 0.1, len)), RAIL);
    for (let k = 0; k <= len; k += 2.5) b.add(BOX, at(mat(x0 + ((x1 - x0) * k) / len, yy + 0.6, z0 + ((z1 - z0) * k) / len, r, 0.14, 1.2, 0.14)), RAIL); };
  rail(-16.5, -27, 21.5, -27, lo); rail(-16.5, -27, -16.5, -8.5, lo); rail(21.5, -27, 21.5, -6, lo);

  // ---- the back yard (walk-out grade): trampoline, swing set with a green canopy, rock terraces, fire pit
  const ty = lo, tx = -6, tz = -18;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; box(tx + Math.cos(a) * 2.3, ty + 1.4, tz + Math.sin(a) * 2.3, 0.08, 2.8, 0.08, C(0x2a2a2e)); }
  b.add(new THREE.CylinderGeometry(2.3, 2.3, 0.08, 20), at(mat(tx, ty + 0.85, tz)), C(0x1d1d20));
  b.add(new THREE.TorusGeometry(2.35, 0.14, 4, 20).rotateX(Math.PI / 2), at(mat(tx, ty + 0.88, tz)), C(0x2a5ab0));
  b.add(new THREE.TorusGeometry(2.3, 0.04, 3, 20).rotateX(Math.PI / 2), at(mat(tx, ty + 2.8, tz)), C(0x2a2a2e));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; box(tx + Math.cos(a) * 1.9, ty + 0.4, tz + Math.sin(a) * 1.9, 0.08, 0.8, 0.08, C(0x6a6a70)); }
  const sx = 3, sz = -19;
  for (const e of [-1.8, 1.8]) for (const s of [-1, 1]) b.add(BOX, at(mat(sx + e, ty + 1.2, sz + s * 0.55, 0, 0.14, 2.5, 0.14, -s * 0.22)), C(0x8a6a44));
  box(sx, ty + 2.4, sz, 3.9, 0.16, 0.16, C(0x8a6a44));
  for (const e of [-0.9, 0.4]) { box(sx + e, ty + 0.45, sz, 0.5, 0.06, 0.24, C(0x2a7a3a)); for (const k of [-0.2, 0.2]) box(sx + e + k, ty + 1.45, sz, 0.02, 1.9, 0.02, C(0x555555)); }
  b.add(prismGeo(1.6, 0.8, 1.6), at(mat(sx - 2.6, ty + 2.2, sz)), C(0x2a8a4a));                                             // canopy fort
  box(sx - 2.6, ty + 1.0, sz, 1.4, 0.1, 1.4, C(0x8a6a44)); for (const a of [-0.6, 0.6]) for (const c of [-0.6, 0.6]) box(sx - 2.6 + a, ty + 1.05, sz + c, 0.12, 2.1, 0.12, C(0x8a6a44));
  b.add(BOX, at(mat(sx - 2.6, ty + 0.55, sz + 1.6, 0, 0.6, 0.06, 2.0, -0.5)), C(0x2a8a4a));                                   // slide
  for (let row = 0; row < 2; row++) for (let i = 0; i < 18; i++) {   // two curving rows of landscape rock along the east side
    const t = i / 17, rx = 19.5 - row * 2.4 - Math.sin(t * Math.PI) * 2.2, rz = -9.5 - t * 16;
    b.add(new THREE.IcosahedronGeometry(0.34 + ((i * 37 + row * 11) % 5) * 0.07, 0), at(mat(rx, ty + 0.18 + row * 0.12, rz, i * 1.7, 1, 0.7, 1)), (i + row) % 3 ? ROCK : ROCK_D);
  }
  for (let i = 0; i < 7; i++) b.add(new THREE.IcosahedronGeometry(0.45, 0), at(mat(17.6 - Math.sin((i / 6) * Math.PI) * 2, ty + 0.5, -10.5 - i * 2.4)), LEAF_D);   // plantings between the rows
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; b.add(new THREE.IcosahedronGeometry(0.3, 0), at(mat(10 + Math.cos(a) * 0.9, ty + 0.2, -17 + Math.sin(a) * 0.9, i)), ROCK_D); }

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

  // ---- the big tree out front and the flag
  b.add(new THREE.CylinderGeometry(0.28, 0.4, 3.6, 7), at(mat(-12.5, 1.8, 13)), BARK);
  for (const [ox, oy, oz, r] of [[0, 5.2, 0, 2.6], [1.3, 4.4, 0.6, 1.9], [-1.4, 4.6, -0.4, 2.0], [0.3, 6.6, 0.2, 1.8], [-0.4, 4.2, 1.4, 1.6]]) b.add(new THREE.IcosahedronGeometry(r, 0), at(mat(-12.5 + ox, oy, 13 + oz, ox)), (ox > 0 ? LEAF : LEAF_D));
  b.add(new THREE.CylinderGeometry(0.06, 0.08, 7.2, 6), at(mat(-4.6, 3.6, 10.2)), C(0xd8d8d8));
  b.add(new THREE.SphereGeometry(0.12, 6, 4), at(mat(-4.6, 7.25, 10.2)), C(0xd8b840));
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.0, 8, 1), new THREE.MeshLambertMaterial({ map: flagTexture(), side: THREE.DoubleSide }));
  flag.position.set(-4.6 + 0.98, 6.5, 10.2); flag.userData.wave = flag.geometry.attributes.position.array.slice();
  const fg = new THREE.Group(); fg.add(flag); fg.matrixAutoUpdate = false; fg.matrix.copy(base); scene.add(fg);

  // ---- colliders (world space, with real heights so rides can roll over / land on the low ones)
  const col = (lx, lz, w, d, h, r = 0, base0 = y) => { const p = toW(x, z, lx * K, lz * K); B.colliders.addBox(p.x, p.z, w * K, d * K, ry + r, h * K, base0, null); };
  const backY = y + lo * K;
  col((W0 + W1) / 2, (Z0 + Z1) / 2, W1 - W0 + 0.3, Z1 - Z0 + 0.3, top + rh - lo, 0, backY);
  col((G0 + G1) / 2, (Z0 + GZ1) / 2, G1 - G0 + 0.3, GZ1 - Z0 + 0.3, top + 2.2 - lo, 0, backY);
  col((dx0 + dx1) / 2, (dz0 + dz1) / 2, dx1 - dx0, dz0 - dz1, F - lo + 1, 0, backY);
  col(16.5, -8.5, 3.6, 3.0, 3.5, 0, backY); col(16.3, 5.6, 2.6, 10.6, 3.5); col(8.8, 13.5, 2, 4.7, 2.0);
  col(-16.5, 7, 0.3, 27, 1.9); col(tx, tz, 4.8, 4.8, 3, 0, backY); col(sx, sz, 4.2, 1.6, 2.5, 0, backY);
  { const p = toW(x, z, -12.5 * K, 13 * K); B.colliders.addCircle(p.x, p.z, 0.5 * K, null, y, y + 8 * K); }
  // you can walk in the front door (world/interiors.js)
  B.houses.push({ x, z, ry, w: (W1 - W0) * K, d: (Z1 - Z0) * K, doorZ: Z1 * K, y: y + F * K, K, stories: 1, style: 'plaster', wallC: STUCCO, trim: TRIM, seed: 1847 });
  HOME.flag = flag;
  return HOME;
}
// the flag ripples in the wind
export function waveFlag(t) {
  const f = HOME.flag; if (!f) return;
  const p = f.geometry.attributes.position, o = f.userData.wave;
  for (let i = 0; i < p.count; i++) { const x = o[i * 3] + 0.95; p.array[i * 3 + 2] = Math.sin(x * 3.2 - t * 4.5) * 0.08 * x; }
  p.needsUpdate = true;
}
