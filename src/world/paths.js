import * as THREE from 'three';
import { TOWNS } from './towns.js';
import { hash2 } from '../util/noise.js';

// Roads and town squares as their own smooth meshes laid over the terrain, instead of colouring whole terrain
// cells (which made stair-stepped, jagged dirt). Each road is a ribbon along a smoothed version of its path:
// packed dirt with two worn wheel tracks, feathering into the real ground colour at its edges. Each square is a
// round flagstone disc (the flagstone pattern itself comes from the detail shader, see detail.js 'flags').
const DIRT = new THREE.Color(0xb48a58), DIRT_D = new THREE.Color(0x9a7348), RUT = new THREE.Color(0x87653f);
const FLAG = new THREE.Color(0xb9b0a2), FLAG_D = new THREE.Color(0xa49b8e);
// town streets are cobbled (cool grey, blue a hair above red: detail.js reads that as 'cobbles, not flagstones')
const COB = new THREE.Color(0x9b9aa0), COB_D = new THREE.Color(0x87868c), CURB = new THREE.Color(0x77757a);
const ROAD_W = 3.6, FEATHER = 0.6, STEP = 1.2;

function chaikin(pts, iters = 3) {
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
function resample(p, step) {
  const out = [p[0]];
  let carry = 0;
  for (let i = 0; i < p.length - 1; i++) {
    const [ax, az] = p[i], [bx, bz] = p[i + 1], L = Math.hypot(bx - ax, bz - az);
    let t = step - carry;
    while (t <= L) { out.push([ax + ((bx - ax) * t) / L, az + ((bz - az) * t) / L]); t += step; }
    carry = L - (t - step);
  }
  out.push(p[p.length - 1]);
  return out;
}

export function buildPaths(terrain, roads, scene, material) {
  const T = terrain, pos = [], col = [], idx = [];
  const nrm = new THREE.Vector3(), ground = new THREE.Color(), c = new THREE.Color();
  const groundCol = (x, z) => {
    T.normalAt(x, z, nrm);
    T.faceColor(x, z, T.heightAt(x, z), nrm.y, {}, ground);
    const gx = Math.round(T.gx(x)), gz = Math.round(T.gz(z)), ao = T.ao ? T.ao[T.idx(Math.max(0, Math.min(T.N - 1, gx)), Math.max(0, Math.min(T.N - 1, gz)))] : 1;
    return ground.multiplyScalar(0.58 + 0.42 * Math.pow(ao, 1.6));
  };
  const plazaR = (tw) => (tw.type === 'city' ? tw.r * 0.45 : tw.type === 'ghost' ? 0 : tw.r * 0.32);
  const inPlaza = (x, z) => TOWNS.some((tw) => Math.hypot(x - tw.x, z - tw.z) < plazaR(tw) - 1);
  // 1 on a town's streets (and a little way out of town), 0 out in the country: dirt there
  const cobbled = (x, z) => {
    let k = 0;
    for (const tw of TOWNS) {
      if (tw.type === 'ghost') continue;
      const d = Math.hypot(x - tw.x, z - tw.z), r0 = tw.r + 12, r1 = tw.r + 22;
      if (d < r1) k = Math.max(k, d < r0 ? 1 : 1 - (d - r0) / (r1 - r0));
    }
    return k;
  };
  const dirt = new THREE.Color();
  const push = (x, z, lift, color) => { pos.push(x, T.heightAt(x, z) + lift, z); col.push(color.r, color.g, color.b); return pos.length / 3 - 1; };

  // ---- road ribbons
  // across the road: edge (ground colour) | dirt | rut | dirt crown | rut | dirt | edge
  const ACROSS = [-ROAD_W / 2 - FEATHER, -ROAD_W / 2, -0.95, -0.55, 0.55, 0.95, ROAD_W / 2, ROAD_W / 2 + FEATHER];
  roads.forEach((road, ri) => {
    const raw = road.pts.map((v) => [v.x, v.z]);
    if (raw.length < 3) return;
    const p = resample(chaikin(raw), STEP);
    const lift = 0.09 + (ri % 7) * 0.006;   // roads that share a stretch sit a hair apart instead of flickering
    let prevRow = null;
    for (let i = 0; i < p.length; i++) {
      const [x, z] = p[i];
      if (inPlaza(x, z)) { prevRow = null; continue; }
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const nx = -tz, nz = tx;
      const n = hash2(Math.floor(x * 0.7), Math.floor(z * 0.7)), cob = cobbled(x, z);
      const row = ACROSS.map((o, k) => {
        const wob = k === 0 || k === ACROSS.length - 1 ? (hash2(Math.floor(x * 1.3) + k, Math.floor(z * 1.3)) - 0.5) * 0.5 : 0;   // ragged grassy edge
        const px = x + nx * (o + Math.sign(o) * wob), pz = z + nz * (o + Math.sign(o) * wob);
        if (k === 0 || k === ACROSS.length - 1) return push(px, pz, lift, groundCol(px, pz));
        dirt.copy(k === 2 || k === 5 ? RUT : n > 0.55 ? DIRT_D : DIRT).multiplyScalar(0.94 + n * 0.1);
        if (k === 1 || k === ACROSS.length - 2) dirt.multiplyScalar(1.04);
        if (cob > 0) {   // cobbles, with a darker kerb of stones along each side
          c.copy(k === 1 || k === ACROSS.length - 2 ? CURB : n > 0.5 ? COB_D : COB);
          dirt.lerp(c, cob);
        }
        return push(px, pz, lift, dirt);
      });
      if (prevRow) for (let k = 0; k < row.length - 1; k++) idx.push(prevRow[k], row[k], prevRow[k + 1], prevRow[k + 1], row[k], row[k + 1]);
      prevRow = row;
    }
  });

  // ---- town squares: flagstone discs, feathered at the rim
  for (const tw of TOWNS) {
    const R = plazaR(tw);
    if (R <= 0) continue;
    const SEG = 56, rings = [0, R * 0.35, R * 0.7, R, R + 1.2];
    const center = push(tw.x, tw.z, 0.13, FLAG);
    let prev = null;
    for (let ri = 1; ri < rings.length; ri++) {
      const row = [];
      for (let s = 0; s < SEG; s++) {
        const ang = (s / SEG) * Math.PI * 2, rr = rings[ri] + (ri === rings.length - 1 ? (hash2(s, ri + Math.floor(tw.x)) - 0.5) * 0.8 : 0);
        const px = tw.x + Math.cos(ang) * rr, pz = tw.z + Math.sin(ang) * rr;
        const n = hash2(Math.floor(px * 0.5), Math.floor(pz * 0.5));
        if (ri === rings.length - 1) row.push(push(px, pz, 0.13, groundCol(px, pz).lerp(FLAG, 0.25)));
        else row.push(push(px, pz, 0.13, c.copy(n > 0.5 ? FLAG_D : FLAG)));
      }
      for (let s = 0; s < SEG; s++) {
        const s1 = (s + 1) % SEG;
        if (!prev) idx.push(center, row[s1], row[s]);
        else idx.push(prev[s], prev[s1], row[s], prev[s1], row[s1], row[s]);
      }
      prev = row;
    }
  }

  // every triangle must face up (front side toward the sky), whichever way the road was walked
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c2 = idx[i + 2] * 3;
    const ux = pos[b] - pos[a], uz = pos[b + 2] - pos[a + 2], vx = pos[c2] - pos[a], vz = pos[c2 + 2] - pos[a + 2];
    if (uz * vx - ux * vz < 0) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const nr = new Float32Array(pos.length);   // the ground's own normals: lit exactly like the terrain under it
  for (let i = 0; i < pos.length; i += 3) { T.normalAt(pos[i], pos[i + 2], nrm); nr[i] = nrm.x; nr[i + 1] = nrm.y; nr[i + 2] = nrm.z; }
  geo.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
  geo.computeBoundingSphere();
  material.polygonOffset = true; material.polygonOffsetFactor = -2; material.polygonOffsetUnits = -4;
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  scene.add(mesh);
  return mesh;
}
