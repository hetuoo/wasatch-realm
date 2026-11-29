import * as THREE from 'three';
import { TOWNS } from './towns.js';
import { MAP_SCALE } from './terrain.js';

// Roads and town squares, baked into one texture the ground shader paints from (see detail.js `roads`), instead of
// colouring whole 6-unit terrain cells (jagged) or laying a separate ribbon on top (smeared, floating).
// For every texel (about 1.5 units) it stores:
//   R  how far outside the paved surface this point is, s (negative = on the road). Encoded (s + 4) / 12.
//   G  signed distance across the road from its centre line (wheel ruts). Encoded (d + 10) / 20.
//   B  how cobbled it is: 1 on town streets, fading to 0 (dirt) a little way out of town.
//   A  1 on a town square (flagstones, no ruts).
// Because it's a distance field, edges stay smooth curves at any zoom. The CPU keeps the same s values so the
// truck knows when it's on the road (terrain.roadAt), and the grass shader leaves the road bare.
// texels across the whole map (about 1.5 units each on the classic map; ~1.9 on the 2x map, which is as far as it can
// go before the texture gets too big for phones)
export const ROAD_TEX = MAP_SCALE > 1 ? 4096 : 2560;
const HALF_DIRT = 1.9, HALF_TOWN = 2.3;

function chaikin(pts, iters = 4) {
  let p = pts;
  for (let it = 0; it < iters; it++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1];
      q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}
// the path search walks the 8-neighbour grid: keep every third point before smoothing so the zig-zag irons out
const thin = (p) => p.filter((_, i) => i % 3 === 0 || i === p.length - 1);

export const plazaR = (tw) => (tw.type === 'city' ? tw.r * 0.45 : tw.type === 'ghost' ? 0 : tw.r * 0.32);

export function buildRoadMap(terrain, roads) {
  const T = terrain, S = ROAD_TEX, W = T.W, D = T.D, px = W / S, pz = D / S;
  const s = new Float32Array(S * S).fill(8), lat = new Float32Array(S * S), cob = new Float32Array(S * S), sq = new Uint8Array(S * S);
  const cobbled = (x, z) => {
    let k = 0;
    for (const tw of TOWNS) {
      if (tw.type === 'ghost') continue;
      const d = Math.hypot(x - tw.x, z - tw.z), r0 = tw.r + 10, r1 = tw.r + 20;
      if (d < r1) k = Math.max(k, d < r0 ? 1 : 1 - (d - r0) / (r1 - r0));
    }
    return k;
  };
  const tx = (x) => (x + W / 2) / px - 0.5, tz = (z) => (z + D / 2) / pz - 0.5;
  // ---- roads: every segment of every smoothed path writes the texels around it (keeping the nearest road)
  for (const road of roads) {
    const raw = road.pts.map((v) => [v.x, v.z]);
    if (raw.length < 2) continue;
    const p = chaikin(thin(raw));
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1];
      const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-6, L = Math.sqrt(L2);
      const c = cobbled((ax + bx) / 2, (az + bz) / 2), half = HALF_DIRT + (HALF_TOWN - HALF_DIRT) * c;
      const reach = half + 6;
      const i0 = Math.max(0, Math.floor(tx(Math.min(ax, bx) - reach))), i1 = Math.min(S - 1, Math.ceil(tx(Math.max(ax, bx) + reach)));
      const j0 = Math.max(0, Math.floor(tz(Math.min(az, bz) - reach))), j1 = Math.min(S - 1, Math.ceil(tz(Math.max(az, bz) + reach)));
      for (let j = j0; j <= j1; j++) for (let ii = i0; ii <= i1; ii++) {
        const wx = (ii + 0.5) * px - W / 2, wz = (j + 0.5) * pz - D / 2;
        let t = ((wx - ax) * dx + (wz - az) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const v = Math.hypot(ax + dx * t - wx, az + dz * t - wz) - half, k = j * S + ii;
        if (v < s[k]) { s[k] = v; lat[k] = ((wx - ax) * dz - (wz - az) * dx) / L; cob[k] = c; }
      }
    }
  }
  // ---- town squares: flagstone discs over the ends of the roads that run into them
  for (const tw of TOWNS) {
    const R = plazaR(tw);
    if (R <= 0) continue;
    const reach = R + 6;
    for (let j = Math.max(0, Math.floor(tz(tw.z - reach))); j <= Math.min(S - 1, Math.ceil(tz(tw.z + reach))); j++)
      for (let ii = Math.max(0, Math.floor(tx(tw.x - reach))); ii <= Math.min(S - 1, Math.ceil(tx(tw.x + reach))); ii++) {
        const wx = (ii + 0.5) * px - W / 2, wz = (j + 0.5) * pz - D / 2, k = j * S + ii;
        const v = Math.hypot(wx - tw.x, wz - tw.z) - R;
        if (v < 0) { s[k] = Math.min(v, s[k]); lat[k] = 9; cob[k] = 1; sq[k] = 1; }       // on the square
        else if (v < s[k]) { s[k] = v; lat[k] = 9; cob[k] = 1; sq[k] = 1; }              // its rim
      }
  }
  const data = new Uint8Array(S * S * 4);
  const q = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let k = 0; k < S * S; k++) {
    data[k * 4] = q((s[k] + 4) / 12); data[k * 4 + 1] = q((Math.max(-10, Math.min(10, lat[k])) + 10) / 20);
    data[k * 4 + 2] = q(cob[k]); data[k * 4 + 3] = sq[k] ? 255 : 0;
  }
  const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  // CPU side: on the road or not (truck grip and top speed). One byte per texel, so the big float arrays can go.
  const on = new Uint8Array(S * S);
  for (let k = 0; k < S * S; k++) on[k] = s[k] < 0.2 ? 1 : 0;
  T.roadAt = (x, z) => {
    const ii = Math.round(tx(x)), j = Math.round(tz(z));
    if (ii < 0 || j < 0 || ii >= S || j >= S) return false;
    return on[j * S + ii] === 1;
  };
  T.roadTex = tex;
  return tex;
}
