import * as THREE from 'three';
import { GeoBuilder, mat, chain, prismGeo, BOX, boxAt } from '../util/geo.js';
import { mulberry32, hash2, clamp } from '../util/noise.js';
import { SHOP_KINDS, TOWN_SHOPS } from '../game/shops.js';

// Real places, real coordinates. type: city | town | village | mining | ghost | lodge | dock
export const TOWNS = [
  // ---- Salt Lake County ----
  { name: 'Salt Lake City', sub: 'The Citadel of the Valley', lat: 40.7608, lon: -111.8910, type: 'city', r: 52 },
  { name: 'Magna', sub: 'Smelter Town', lat: 40.7091, lon: -112.1016, type: 'town', r: 26 },
  { name: 'West Valley', lat: 40.6916, lon: -112.0011, type: 'town', r: 28 },
  { name: 'Taylorsville', lat: 40.6677, lon: -111.9388, type: 'village', r: 18 },
  { name: 'Murray', sub: 'Old Smokestack Town', lat: 40.6669, lon: -111.8879, type: 'town', r: 26 },
  { name: 'Holladay', lat: 40.6688, lon: -111.8247, type: 'village', r: 18 },
  { name: 'Cottonwood Heights', lat: 40.6197, lon: -111.8102, type: 'village', r: 18 },
  { name: 'Midvale', lat: 40.6111, lon: -111.8999, type: 'village', r: 17 },
  { name: 'West Jordan', lat: 40.6097, lon: -111.9391, type: 'town', r: 26 },
  { name: 'South Jordan', lat: 40.5622, lon: -111.9297, type: 'village', r: 18 },
  { name: 'Sandy', lat: 40.5649, lon: -111.8389, type: 'town', r: 26 },
  { name: 'Draper', lat: 40.5247, lon: -111.8638, type: 'town', r: 24 },
  { name: 'Riverton', lat: 40.5219, lon: -111.9391, type: 'village', r: 17 },
  { name: 'Herriman', lat: 40.5141, lon: -112.0330, type: 'village', r: 18 },
  { name: 'Copperton', sub: 'Gateway to the Great Pit', lat: 40.5640, lon: -112.0940, type: 'mining', r: 18 },
  { name: 'Alta', sub: 'Silver Camp', lat: 40.5884, lon: -111.6386, type: 'mining', r: 16 },
  { name: 'Brighton', sub: 'Lodge of the High Lakes', lat: 40.6021, lon: -111.5832, type: 'lodge', r: 15 },
  // ---- Utah County ----
  { name: 'Provo', sub: 'Keep of the South Valley', lat: 40.2338, lon: -111.6585, type: 'city', r: 46 },
  { name: 'Orem', lat: 40.2969, lon: -111.6946, type: 'town', r: 28 },
  { name: 'Lehi', sub: 'Old Pony Express Stop', lat: 40.3916, lon: -111.8508, type: 'town', r: 26 },
  { name: 'American Fork', lat: 40.3769, lon: -111.7958, type: 'town', r: 25 },
  { name: 'Pleasant Grove', lat: 40.3641, lon: -111.7385, type: 'village', r: 19 },
  { name: 'Alpine', lat: 40.4533, lon: -111.7780, type: 'village', r: 17 },
  { name: 'Saratoga Springs', sub: 'Lakeshore Docks', lat: 40.3491, lon: -111.9047, type: 'dock', r: 18 },
  { name: 'Vineyard', sub: 'Fisher’s Landing', lat: 40.2970, lon: -111.7466, type: 'dock', r: 18 },
  { name: 'Eagle Mountain', lat: 40.3141, lon: -112.0069, type: 'village', r: 17 },
  { name: 'Cedar Fort', lat: 40.3313, lon: -112.1024, type: 'village', r: 15 },
  { name: 'Fairfield', sub: 'Ruins of Camp Floyd', lat: 40.2627, lon: -112.0905, type: 'ghost', r: 16 },
  { name: 'Mercur', sub: 'Ghost Mine', lat: 40.3097, lon: -112.2085, type: 'ghost', r: 15 },
  { name: 'Springville', lat: 40.1652, lon: -111.6107, type: 'town', r: 24 },
  { name: 'Mapleton', sub: 'Orchard Village', lat: 40.1302, lon: -111.5785, type: 'village', r: 16 },
  { name: 'Spanish Fork', lat: 40.1149, lon: -111.6549, type: 'town', r: 25 },
  { name: 'Salem', lat: 40.0530, lon: -111.6735, type: 'village', r: 16 },
  { name: 'Payson', lat: 40.0444, lon: -111.7321, type: 'town', r: 22 },
  { name: 'Santaquin', sub: 'Orchard Village', lat: 39.9755, lon: -111.7852, type: 'village', r: 16 },
  { name: 'Goshen', lat: 39.9522, lon: -111.9002, type: 'village', r: 15 },
  { name: 'Sundance', sub: 'Mountain Lodge', lat: 40.3925, lon: -111.5880, type: 'lodge', r: 15 },
  { name: 'Forest City', sub: 'Old Silver Diggings', lat: 40.4870, lon: -111.6733, type: 'mining', r: 14 },
  { name: 'Thistle', sub: 'Buried Ghost Town', lat: 39.9922, lon: -111.4966, type: 'ghost', r: 14 },
  { name: 'Soldier Summit', sub: 'Windswept Ruins', lat: 39.9290, lon: -111.0810, type: 'ghost', r: 14 },
  // ---- neighbours inside the map box ----
  { name: 'Park City', sub: 'Silver Mining Town', lat: 40.6461, lon: -111.4980, type: 'mining', r: 22 },
  { name: 'Heber', lat: 40.5070, lon: -111.4132, type: 'town', r: 22 },
  { name: 'Midway', lat: 40.5122, lon: -111.4743, type: 'village', r: 15 },
  { name: 'Kamas', lat: 40.6430, lon: -111.2805, type: 'village', r: 15 },
];

export const PEAKS = [
  { name: 'Mount Timpanogos', lat: 40.3908, lon: -111.6458 },
  { name: 'Mount Nebo', lat: 39.8217, lon: -111.7600 },
  { name: 'Lone Peak', lat: 40.5267, lon: -111.7547 },
  { name: 'Twin Peaks', lat: 40.5904, lon: -111.7203 },
  { name: 'Provo Peak', lat: 40.2501, lon: -111.5582 },
  { name: 'Cascade Mountain', lat: 40.2814, lon: -111.6106 },
  { name: 'Mount Olympus', lat: 40.6553, lon: -111.7703 },
  { name: 'Kesler Peak', lat: 40.6331, lon: -111.6597 },
  { name: 'Spanish Fork Peak', lat: 40.0806, lon: -111.5531 },
  { name: 'Kelsey Peak', lat: 40.4469, lon: -112.2006 },
  { name: 'Lowe Peak', lat: 40.4930, lon: -112.2310 },
];

export const SALTAIR = { name: 'Saltair Ruins', sub: 'Pavilion on the Briny Shore', lat: 40.7700, lon: -112.1700 };
export const PIT = { name: 'Bingham Canyon Mine', sub: 'The Great Copper Pit', lat: 40.5230, lon: -112.1500, r: 62, depth: 46 };

const C = (h) => new THREE.Color(h);
// Buildings are designed in "door = 2.15" units, then scaled up so a grown-up character (about 2.6 tall with a hat)
// fits through doors and under eaves. Towns are spread out to match (planTowns grows town.r).
export const BUILD_SCALE = 1.4, TOWN_GROW = 1.3;
const S_ = (k = BUILD_SCALE) => mat(0, 0, 0, 0, k, k, k);
const WALLS = [0xf1e6cf, 0xeedcb8, 0xf4efe4, 0xe8d3b0, 0xf0d6c4, 0xdfe6d8, 0xf2e4b8].map(C);
const ROOFS = [0xb5523b, 0x9e3f2e, 0x56677a, 0x7a5238, 0x5d7448, 0xc66a3e, 0x4a4a52].map(C);
const TRIMS = [0x553620, 0x3f5f4f, 0x3a4a62, 0x6a3a2a, 0x4a3a2e].map(C);
const WOOD = C(0x7a5232), WOOD_D = C(0x553620), STONE = C(0xa8a092), STONE_D = C(0x857d72), THATCH = C(0xc9a15a);
const BRASS_C = C(0xc9a24a), IRON = C(0x3a3a40);
const DOOR = C(0x6b4226), GLASS = C(0x2f4766), CLOTH = [0xd94f4f, 0x3f7fd0, 0xf0c33c, 0x4fb06b, 0xe3e3e3].map(C);
const SHUTTERS = [0x3f6f4f, 0x3f5f8f, 0x8f3f3f, 0x5a6b3a, 0x2f4f5f].map(C);
const SOIL = C(0x5a3f28), LEAF = C(0x4f8f3c), PUMPKIN = C(0xe0782a), BLOOM = [0xe85a6a, 0xf2c94c, 0xf4f0e8, 0xb06ad8].map(C);
const LOGGEO = new THREE.CylinderGeometry(0.2, 0.2, 1.5, 6), BARREL = new THREE.CylinderGeometry(0.38, 0.42, 0.95, 8), POST = new THREE.BoxGeometry(0.14, 0.8, 0.14);

// ------------------------------------------------------------------ planning
export function planTowns(terrain) {
  const t = terrain;
  for (const town of TOWNS) {
    if (!town.r0) { town.r0 = town.r; town.r = Math.round(town.r * TOWN_GROW); }   // room for full-size houses
    let { x, z } = t.latLonToWorld(town.lat, town.lon);
    // nudge off lakes
    for (let tries = 0; tries < 40 && t.waterLevelAt(x, z) > -Infinity; tries++) x += 6;
    town.x = x; town.z = z;
    // flatten to the average height of the core
    let sum = 0, n = 0;
    for (let a = 0; a < 12; a++) for (const rr of [0, town.r * 0.4, town.r * 0.8]) {
      const px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
      if (t.waterLevelAt(px, pz) > -Infinity) continue;
      sum += t.heightAt(px, pz); n++;
    }
    town.y = n ? sum / n : t.heightAt(x, z);
    if (town.type === 'dock') town.y = Math.max(town.y, t.utahLevel + 0.8);
    t.flatten(x, z, town.r * 1.25, town.y, 0.5);
    // cobbled square
    const pr = town.type === 'city' ? town.r * 0.45 : town.type === 'ghost' ? 0 : town.r * 0.32;
    markDisc(t, x, z, pr, t.plaza);
    markDisc(t, x, z, town.r + 4, t.noTree);
    markDisc(t, x, z, town.r + 3, t.lawn);
  }
  // peaks: snap to local maximum
  for (const p of PEAKS) {
    const w = t.latLonToWorld(p.lat, p.lon);
    let bi = Math.round(t.gx(w.x)), bj = Math.round(t.gz(w.z));
    for (let k = 0; k < 3; k++) {
      let best = t.H(bi, bj), ni = bi, nj = bj;
      for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) if (t.H(bi + di, bj + dj) > best) { best = t.H(bi + di, bj + dj); ni = bi + di; nj = bj + dj; }
      bi = ni; bj = nj;
    }
    p.x = t.wx(bi); p.z = t.wz(bj); p.y = t.H(bi, bj);
  }
  carvePit(t);
  planSaltair(t);
}

function planSaltair(t) {
  const w = t.latLonToWorld(SALTAIR.lat, SALTAIR.lon);
  let best = null;
  for (let r = 0; r < 200 && !best; r += 3) for (let a = 0; a < 24; a++) {
    const px = w.x + Math.cos((a / 24) * 6.283) * r, pz = w.z + Math.sin((a / 24) * 6.283) * r;
    if (t.waterLevelAt(px, pz) === -Infinity && t.waterLevelAt(px - 10, pz - 10) > -Infinity) { best = { x: px, z: pz }; break; }
  }
  best ||= w;
  SALTAIR.x = best.x; SALTAIR.z = best.z;
  SALTAIR.y = Math.max(t.heightAt(best.x, best.z), t.gslLevel + 0.6);
  t.flatten(best.x, best.z, 22, SALTAIR.y, 0.5);
  markDisc(t, best.x, best.z, 24, t.noTree);
}

function markDisc(t, x, z, r, arr, val = 1) {
  if (r <= 0) return;
  const ci = t.gx(x), cj = t.gz(z), rr = r / t.cx + 1;
  for (let j = Math.floor(cj - rr); j <= Math.ceil(cj + rr); j++) for (let i = Math.floor(ci - rr); i <= Math.ceil(ci + rr); i++) {
    if (i < 0 || j < 0 || i >= t.N || j >= t.N) continue;
    if (Math.hypot(t.wx(i) - x, t.wz(j) - z) <= r) arr[t.idx(i, j)] = val;
  }
}

// Terraced open-pit copper mine, carved straight into the real terrain.
function carvePit(t) {
  const { x, z } = t.latLonToWorld(PIT.lat, PIT.lon);
  PIT.x = x; PIT.z = z;
  const rim = t.heightAt(x, z);
  PIT.rim = rim;
  t.pit = new Uint8Array(t.N * t.N);
  const rr = PIT.r / t.cx + 2, ci = t.gx(x), cj = t.gz(z);
  for (let j = Math.floor(cj - rr); j <= Math.ceil(cj + rr); j++) for (let i = Math.floor(ci - rr); i <= Math.ceil(ci + rr); i++) {
    const d = Math.hypot(t.wx(i) - x, (t.wz(j) - z) * 1.15);
    if (d > PIT.r) continue;
    const k = t.idx(i, j);
    const f = d / PIT.r;
    const steps = 7;
    const level = Math.floor(f * steps) / steps; // terraces
    const target = rim - PIT.depth * (1 - level) ** 1.2;
    const blend = clamp((1 - f) * 6, 0, 1);
    t.h[k] = Math.min(t.h[k], t.h[k] + (target - t.h[k]) * blend);
    t.pit[k] = 1 + (Math.floor(f * steps) % 2);
    t.noTree[k] = 1;
  }
  PIT.y = rim - PIT.depth;
}

// --------------------------------------------------------------------- roads
class Heap {
  constructor() { this.k = []; this.v = []; }
  push(key, val) {
    const k = this.k, v = this.v; let i = k.length; k.push(key); v.push(val);
    while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= k[i]) break; [k[p], k[i]] = [k[i], k[p]]; [v[p], v[i]] = [v[i], v[p]]; i = p; }
  }
  pop() {
    const k = this.k, v = this.v, top = v[0];
    const lk = k.pop(), lv = v.pop();
    if (k.length) {
      k[0] = lk; v[0] = lv; let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1; let m = i;
        if (l < k.length && k[l] < k[m]) m = l;
        if (r < k.length && k[r] < k[m]) m = r;
        if (m === i) break;
        [k[m], k[i]] = [k[i], k[m]]; [v[m], v[i]] = [v[i], v[m]]; i = m;
      }
    }
    return top;
  }
  get size() { return this.k.length; }
}

export function planRoads(terrain) {
  const t = terrain, N = t.N;
  const towns = TOWNS;
  // edges: MST + nearest neighbours (short ones only)
  const pairs = [];
  for (let a = 0; a < towns.length; a++) for (let b = a + 1; b < towns.length; b++) {
    pairs.push([Math.hypot(towns[a].x - towns[b].x, towns[a].z - towns[b].z), a, b]);
  }
  pairs.sort((p, q) => p[0] - q[0]);
  const parent = towns.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const edges = new Set();
  for (const [d, a, b] of pairs) if (find(a) !== find(b)) { parent[find(a)] = find(b); edges.add(a + ',' + b); }
  for (let a = 0; a < towns.length; a++) {
    const near = pairs.filter((p) => (p[1] === a || p[2] === a) && p[0] < 230).slice(0, 2);
    for (const p of near) edges.add(p[1] + ',' + p[2]);
  }
  const cost = new Float32Array(N * N);
  const came = new Int32Array(N * N);
  const roads = [];
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (const e of edges) {
    const [a, b] = e.split(',').map(Number);
    const A = towns[a], B = towns[b];
    const si = Math.round(t.gx(A.x)), sj = Math.round(t.gz(A.z));
    const gi = Math.round(t.gx(B.x)), gj = Math.round(t.gz(B.z));
    cost.fill(Infinity);
    const heap = new Heap();
    const s = si + sj * N, g = gi + gj * N;
    cost[s] = 0; came[s] = -1; heap.push(0, s);
    let found = false, iter = 0;
    while (heap.size && iter++ < 400000) {
      const cur = heap.pop();
      if (cur === g) { found = true; break; }
      const ci = cur % N, cj = (cur / N) | 0;
      const hc = t.h[cur];
      for (const [di, dj] of DIRS) {
        const ni = ci + di, nj = cj + dj;
        if (ni < 1 || nj < 1 || ni >= N - 1 || nj >= N - 1) continue;
        const nk = ni + nj * N;
        if (t.water[nk]) continue;
        const len = Math.hypot(di * t.cx, dj * t.cz);
        const grade = Math.abs(t.h[nk] - hc) / len;
        let c = len * (1 + grade * grade * 60 + (grade > 0.35 ? 30 : 0));
        if (t.road[nk]) c *= 0.45; // reuse existing roads -> natural junctions
        if (t.pit && t.pit[nk]) c *= 8;
        const nc = cost[cur] + c;
        if (nc < cost[nk]) {
          cost[nk] = nc; came[nk] = cur;
          const hx = (ni - gi) * t.cx, hz = (nj - gj) * t.cz;
          heap.push(nc + Math.hypot(hx, hz) * 1.05, nk);
        }
      }
    }
    if (!found) continue;
    const path = [];
    for (let k = g; k !== -1; k = came[k]) path.push(k);
    path.reverse();
    // smooth the road's height profile
    const hs = path.map((k) => t.h[k]);
    const sm = hs.map((_, i) => {
      let s2 = 0, n = 0;
      for (let d = -3; d <= 3; d++) { const q = hs[clamp(i + d, 0, hs.length - 1)]; s2 += q; n++; }
      return s2 / n;
    });
    const pts = [];
    path.forEach((k, i) => {
      const ii = k % N, jj = (k / N) | 0;
      for (const [di, dj] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const kk = (ii + di) + (jj + dj) * N;
        if (t.water[kk]) continue;
        t.road[kk] = 1; t.noTree[kk] = 1;
        if (!t.plaza[kk]) t.h[kk] = t.h[kk] * 0.4 + sm[i] * 0.6;
      }
      pts.push(new THREE.Vector3(t.wx(ii) + t.cx / 2, 0, t.wz(jj) + t.cz / 2));
    });
    roads.push({ a, b, pts });
  }
  // clear trees from a band around roads
  for (let k = 0; k < N * N; k++) if (t.road[k]) {
    const i = k % N, j = (k / N) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ii = i + di, jj = j + dj;
      if (ii >= 0 && jj >= 0 && ii < N && jj < N) t.noTree[ii + jj * N] = 1;
    }
  }
  return roads;
}

// Fields & orchards around farming towns (painted into the terrain before meshing)
export function planFields(terrain) {
  const t = terrain;
  for (const town of TOWNS) {
    if (!['village', 'town'].includes(town.type)) continue;
    const rng = mulberry32(Math.floor(town.x * 13 + town.z * 7));
    const orchard = (town.sub || '').includes('Orchard');
    const count = town.type === 'village' ? 7 : 5;
    for (let f = 0; f < count; f++) {
      const ang = rng() * Math.PI * 2;
      const dist = town.r + 10 + rng() * 40;
      const fx = town.x + Math.cos(ang) * dist, fz = town.z + Math.sin(ang) * dist;
      const fw = 3 + Math.floor(rng() * 4), fd = 3 + Math.floor(rng() * 4);
      const kind = orchard && rng() < 0.7 ? 4 : 1 + Math.floor(rng() * 3);
      const i0 = Math.round(t.gx(fx)), j0 = Math.round(t.gz(fz));
      let ok = true;
      for (let j = j0; j <= j0 + fd && ok; j++) for (let i = i0; i <= i0 + fw && ok; i++) {
        if (i < 1 || j < 1 || i >= t.N - 1 || j >= t.N - 1) { ok = false; break; }
        const k = t.idx(i, j);
        if (t.water[k] || t.road[k] || t.plaza[k] || t.field[k] || t.slopeAtCell(i, j) > 0.2) ok = false;
      }
      if (!ok) continue;
      for (let j = j0; j <= j0 + fd; j++) for (let i = i0; i <= i0 + fw; i++) {
        const k = t.idx(i, j);
        t.field[k] = kind;
        if (kind !== 4) t.noTree[k] = 1;
      }
    }
  }
}

// -------------------------------------------------------------------- building
export class TownBuilder {
  constructor(terrain, colliders) {
    this.chimneys = [];
    this.t = terrain;
    this.colliders = colliders;
    this.solid = new GeoBuilder();   // vertex-coloured static geometry
    this.stone = new GeoBuilder();   // stonework (own material: fieldstone pattern)
    this.glow = new GeoBuilder();    // windows / lanterns that light up at night
    this.houses = [];                // every house you can enter (world/interiors.js)
    this.signs = [];                 // shop signs: { m (matrix), kind }
    this.windmills = [];
    this.lights = [];                // positions of lamps (for night point lights near player)
  }

  // colliders in world space, with a real height above the ground (rides fly over / land on them)
  addBox(x, z, w, d, ry, h = 6, roof = null, base = this.groundY(x, z)) { return this.colliders.addBox(x, z, w, d, ry, h, base, roof); }
  circle(x, z, r, h, base = this.groundY(x, z)) { return this.colliders.addCircle(x, z, r, null, base, base + h); }

  groundY(x, z) { return this.t.heightAt(x, z); }

  isFree(x, z, rad, placed, roadPad = 1) {
    const t = this.t;
    if (t.waterLevelAt(x, z) > -Infinity) return false;
    const i = Math.round(t.gx(x)), j = Math.round(t.gz(z));
    for (let dj = -roadPad; dj <= roadPad; dj++) for (let di = -roadPad; di <= roadPad; di++) {
      const k = t.idx(clamp(i + di, 0, t.N - 1), clamp(j + dj, 0, t.N - 1));
      if (t.road[k]) return false;
    }
    if (t.slopeAtCell(i, j) > 0.5) return false;
    for (const p of placed) if (Math.hypot(p.x - x, p.z - z) < p.r + rad) return false;
    return true;
  }

  // One house (or shop). Its door faces local +z. Every one you can walk into (world/interiors.js reads this.houses).
  house(x, z, ry, rng, style = 'plaster', scale = 1, shop = null, town = null) {
    const b = this.solid, gl = this.glow, K = BUILD_SCALE * scale;   // K: design units -> world
    let w = 4.6 + rng() * 2.4, d = 4.2 + rng() * 1.6;
    if (shop) { w = Math.max(w, 6.6); d = Math.max(d, 5.4); }
    const one = style === 'cabin' || style === 'shack' || style === 'ruin';
    const stories = one ? 1 : rng() < (shop ? 0.6 : 0.4) ? 2 : 1;
    const SH = 2.75, wh = SH * stories, F = 0.45;
    const hw = (w * K) / 2, hd = (d * K) / 2, cr = Math.cos(ry), sr = Math.sin(ry);
    const y = Math.min(this.groundY(x, z), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, c]) => this.groundY(x + a * hw * cr + c * hd * sr, z - a * hw * sr + c * hd * cr)));
    const base = chain(mat(x, y, z, ry), S_(K)), at = (m) => chain(base, m);
    const wood = style === 'cabin' || style === 'shack';
    const wallC = wood ? (rng() < 0.5 ? C(0x8a5e3a) : C(0x7a5232)) : style === 'stone' ? STONE : style === 'ruin' ? C(0xa79c8a) : WALLS[Math.floor(rng() * WALLS.length)];
    const roofC = style === 'cabin' ? C(0x4d6b3c) : style === 'shack' ? C(0x7c7a76) : rng() < 0.12 ? THATCH : ROOFS[Math.floor(rng() * ROOFS.length)];
    const trim = style === 'stone' ? WOOD_D : wood ? C(0x4a2f1c) : TRIMS[Math.floor(rng() * TRIMS.length)];
    const walls = style === 'stone' ? this.stone : b;
    // stone plinth the house stands on (runs into the ground on slopes)
    this.stone.add(BOX, at(mat(0, F / 2 - 1, 0, 0, w + 0.3, F + 2, d + 0.3)), STONE_D);
    if (style === 'ruin') {
      const parts = [[0, d / 2, w, 0.4], [0, -d / 2, w * 0.6, 0.4], [w / 2, 0, 0.4, d], [-w / 2, 0, 0.4, d * 0.7]];
      for (const [px, pz, pw, pd] of parts) { const hh = wh * (0.3 + rng() * 0.7); this.stone.add(BOX, at(mat(px, F + hh / 2, pz, 0, pw, hh, pd)), wallC, 0.08); }
      b.add(BOX, at(mat(0, 1.2, 0, 0.1, w * 0.8, 0.2, d * 0.5, 0.5, 0.2)), WOOD_D);
      this.addBox(x, z, w * K, d * K, ry, wh * K, null, y);
      return { w: w * K, d: d * K, h: wh * K };
    }
    walls.add(BOX, at(mat(0, F + wh / 2, 0, 0, w, wh, d)), wallC);
    const top = F + wh;
    // ---- frame: timber on plaster, log ends on cabins, battens on shacks
    if (style === 'plaster' || style === 'stone') {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(BOX, at(mat(sx * w / 2, F + wh / 2, sz * d / 2, 0, 0.3, wh, 0.3)), WOOD_D);
      for (let s = 0; s <= stories; s++) {
        const yy = F + s * SH + (s === 0 ? 0.1 : s === stories ? -0.1 : 0);
        for (const sz of [-1, 1]) b.add(BOX, at(mat(0, yy, sz * (d / 2 + 0.03), 0, w + 0.06, 0.22, 0.12)), WOOD_D);
        for (const sx of [-1, 1]) b.add(BOX, at(mat(sx * (w / 2 + 0.03), yy, 0, 0, 0.12, 0.22, d + 0.06)), WOOD_D);
      }
      if (stories === 2 && style === 'plaster' && !shop) for (const sx of [-1, 1]) {   // braces on the upper floor
        b.add(BOX, at(mat(sx * w * 0.36, F + SH * 1.5, d / 2 + 0.05, 0, 0.16, SH * 0.95, 0.08, 0, sx * 0.5)), WOOD_D);
      }
    } else if (style === 'cabin') {
      for (let yy = F + 0.25; yy < top; yy += 0.42) {
        for (const sz of [-1, 1]) b.add(new THREE.CylinderGeometry(0.2, 0.2, w + 0.7, 6), at(mat(0, yy, sz * (d / 2 + 0.04), 0, 1, 1, 1, 0, Math.PI / 2)), yy % 0.84 < 0.42 ? WOOD : WOOD_D);
        for (const sx of [-1, 1]) b.add(new THREE.CylinderGeometry(0.2, 0.2, d + 0.7, 6), at(mat(sx * (w / 2 + 0.04), yy + 0.21, 0, 0, 1, 1, 1, Math.PI / 2)), WOOD);
      }
    } else if (style === 'shack') {
      for (let bx = -w / 2 + 0.4; bx < w / 2; bx += 0.7) b.add(BOX, at(mat(bx, F + wh / 2, d / 2 + 0.03, 0, 0.1, wh, 0.06)), WOOD_D);
    }
    // jettied upper floor on some old town houses (sticks out 0.4 in front, 0.175 at the sides, 0.04 at the back)
    const jetty = stories === 2 && style === 'plaster' && !shop && rng() < 0.5;
    if (jetty) {
      walls.add(BOX, at(mat(0, F + SH * 1.5, 0.18, 0, w + 0.35, SH, d + 0.44)), wallC);
      b.add(BOX, at(mat(0, F + SH + 0.05, 0.18, 0, w + 0.45, 0.24, d + 0.54)), WOOD_D);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(BOX, at(mat(sx * (w / 2 + 0.175), F + SH * 1.5, 0.18 + sz * (d / 2 + 0.22), 0, 0.28, SH, 0.28)), WOOD_D);
    }
    // ---- roof: gable ends in the wall colour, two thick roof slabs with overhang, ridge cap and barge boards
    const rh = d * (shop ? 0.4 : 0.42 + rng() * 0.2), ov = 0.6, ovg = 0.4, T = 0.2;
    const half = d / 2 + ov, a = Math.atan2(rh, d / 2), L = half / Math.cos(a);
    (style === 'stone' ? this.stone : b).add(prismGeo(w + (wood ? 0.6 : 0), rh * 0.97, d + (wood ? 0.5 : 0)), at(mat(0, top, 0)), wood ? WOOD : wallC);
    const roofD = roofC.clone().multiplyScalar(0.72);
    for (const s of [-1, 1]) {
      const mz = (s * half) / 2, my = top + rh - (rh * half / (d / 2)) / 2;
      const nz = s * Math.sin(a) * T / 2, ny = Math.cos(a) * T / 2;
      b.add(BOX, at(mat(0, my - ny, mz - nz, 0, w + ovg * 2, T, L, s * a)), roofC, 0.04);
      for (const ex of [-1, 1]) b.add(BOX, at(mat(ex * (w / 2 + ovg), my - ny * 0.6, mz - nz * 0.6, 0, 0.1, T + 0.14, L + 0.05, s * a)), roofD);   // barge boards
    }
    b.add(BOX, at(mat(0, top + rh + 0.06, 0, 0, w + ovg * 2 + 0.1, 0.2, 0.36)), roofD);
    if (style === 'plaster' && rng() < 0.5) for (const ex of [-1, 1]) b.add(BOX, at(mat(ex * (w / 2 + 0.05), top + rh * 0.4, 0, 0, 0.1, rh * 0.75, 0.16)), WOOD_D);   // king post in the gable
    // chimney: stone, with a cap; most have a fire going
    if (rng() < 0.75 || shop === 'smith' || shop === 'bakery' || shop === 'inn') {
      const cx = (rng() < 0.5 ? -1 : 1) * w * (0.22 + rng() * 0.12), cz = -d * 0.2, ch = rh * 0.75 + 1.1;
      this.stone.add(BOX, at(mat(cx, top + rh * 0.35 + ch / 2, cz, 0, 0.75, ch, 0.75)), STONE);
      this.stone.add(BOX, at(mat(cx, top + rh * 0.35 + ch + 0.08, cz, 0, 0.95, 0.16, 0.95)), STONE_D);
      if (shop || rng() < 0.7) this.chimneys.push(new THREE.Vector3(cx, top + rh * 0.35 + ch + 0.3, cz).applyMatrix4(base));
    }
    // ---- front door: frame, plank door, step; a little hood over it on many houses, a lantern beside it
    const dw = shop ? 1.3 : 1.1, dh = 2.15, FO = style === 'cabin' ? 0.24 : 0;   // FO: out past the log wall
    b.add(BOX, at(mat(0, F + dh / 2, d / 2 + FO + 0.03, 0, dw, dh, 0.1)), DOOR);
    for (const k of [-1, 0, 1]) b.add(BOX, at(mat(k * dw * 0.27, F + dh / 2, d / 2 + FO + 0.085, 0, 0.04, dh - 0.1, 0.02)), C(0x4a2c18));
    for (const sx of [-1, 1]) b.add(BOX, at(mat(sx * (dw / 2 + 0.09), F + dh / 2 + 0.05, d / 2 + FO + 0.07, 0, 0.18, dh + 0.1, 0.14)), trim);
    b.add(BOX, at(mat(0, F + dh + 0.12, d / 2 + FO + 0.08, 0, dw + 0.5, 0.2, 0.18)), trim);
    b.add(BOX, at(mat(dw * 0.32, F + 1.05, d / 2 + FO + 0.11, 0, 0.08, 0.08, 0.06)), C(0xc9a24a));
    this.stone.add(BOX, at(mat(0, F / 2, d / 2 + 0.55, 0, dw + 0.7, F, 0.9)), STONE);
    if (!wood && !shop && rng() < 0.55) {
      b.add(prismGeo(dw + 0.9, 0.5, 0.9), at(mat(0, F + dh + 0.32, d / 2 + FO + 0.45)), roofC);
      for (const sx of [-1, 1]) b.add(BOX, at(mat(sx * (dw / 2 + 0.3), F + dh + 0.12, d / 2 + FO + 0.45, 0, 0.1, 0.32, 0.8, 0.6)), WOOD_D);
    }
    if (rng() < 0.6 || shop) {
      const lx = dw / 2 + 0.45;
      b.add(BOX, at(mat(lx, F + 2.05, d / 2 + FO + 0.16, 0, 0.08, 0.08, 0.3)), C(0x2e2a28));
      b.add(BOX, at(mat(lx, F + 1.85, d / 2 + FO + 0.3, 0, 0.26, 0.06, 0.26)), C(0x2e2a28));
      gl.add(BOX, at(mat(lx, F + 1.68, d / 2 + FO + 0.3, 0, 0.2, 0.3, 0.2)), C(0xffd27a));
      this.lights.push(new THREE.Vector3(lx, F + 1.7, d / 2 + FO + 0.5).applyMatrix4(base));
    }
    // ---- windows on all four sides (each lit at night or not; lit ones carry a tiny colour offset for the glow shader)
    const shut = (style === 'plaster' || wood) && rng() < 0.55 ? SHUTTERS[Math.floor(rng() * SHUTTERS.length)] : null;
    const glass = () => GLASS.clone().offsetHSL(0, 0, (rng() - 0.5) * 0.03);
    // out: how far each face's wall stands out from the house box on this floor (jetty walls, log walls), so the
    // window sits ON the wall instead of buried in it (missing) or level with it (flickering)
    let out = [0, 0, 0, 0];
    const logs = style === 'cabin' ? 0.24 : 0;
    const win = (face, u, wy, ww = 0.9, wht = 1.0, lit = rng() < 0.68, shutters = shut) => {
      const o = out[face] + logs;
      const [px, pz, rot] = face === 0 ? [u, d / 2 + o, 0] : face === 1 ? [-u, -d / 2 - o, Math.PI] : face === 2 ? [w / 2 + o, -u, Math.PI / 2] : [-w / 2 - o, u, -Math.PI / 2];
      const m = at(mat(px, wy, pz, rot)), f = (q) => chain(m, q);
      (lit ? gl : b).add(BOX, f(mat(0, 0, 0.04, 0, ww, wht, 0.1)), glass());
      b.add(BOX, f(mat(0, 0, 0.1, 0, 0.07, wht, 0.05)), trim);
      b.add(BOX, f(mat(0, wht * 0.1, 0.1, 0, ww, 0.07, 0.05)), trim);
      for (const k of [-1, 1]) { b.add(BOX, f(mat(k * (ww / 2 + 0.05), 0, 0.08, 0, 0.1, wht + 0.2, 0.1)), trim); b.add(BOX, f(mat(0, k * (wht / 2 + 0.05), 0.08, 0, ww + 0.2, 0.1, 0.1)), trim); }
      b.add(BOX, f(mat(0, -wht / 2 - 0.12, 0.14, 0, ww + 0.35, 0.1, 0.24)), trim);
      if (shutters) for (const k of [-1, 1]) b.add(BOX, f(mat(k * (ww / 2 + 0.34), 0, 0.09, 0, ww / 2 + 0.05, wht + 0.1, 0.06)), shutters);
    };
    const nf = w > 5.6 ? 2 : 1;
    for (let s = 0; s < stories; s++) {
      const wy = F + s * SH + SH * 0.55;
      out = s === 1 && jetty ? [0.4, 0.04, 0.175, 0.175] : [0, 0, 0, 0];
      const jz = s === 1 && jetty ? 0.18 : 0;   // the jetty is shifted forward: side windows stay centred on it
      if (s === 0 && shop) for (const k of [-1, 1]) win(0, k * (w / 4 + dw / 4 + 0.15), F + 1.25, w / 2 - dw / 2 - 0.9, 1.35, true, null);   // shop display windows, always lit
      else if (s === 0) { if (w > 5.2) for (const k of [-1, 1]) win(0, k * w * 0.3, wy); }
      else for (const k of nf === 2 ? [-1, 0, 1] : [-1, 1]) win(0, k * w * 0.3, wy);
      for (const k of nf === 2 ? [-1, 1] : [0]) win(1, k * w * 0.28, wy);
      for (const face of [2, 3]) if (d > 4.4 || s === 0) win(face, face === 2 ? -jz : jz, wy, 0.8);
    }
    // flower boxes under the ground-floor windows of town houses
    if (style === 'plaster' && !shop && rng() < 0.6 && w > 5.2) {
      for (const k of [-1, 1]) {
        b.add(BOX, at(mat(k * w * 0.3, F + SH * 0.55 - 0.72, d / 2 + 0.3, 0, 1.0, 0.26, 0.28)), WOOD);
        for (let i = 0; i < 4; i++) b.add(BOX, at(mat(k * w * 0.3 - 0.36 + i * 0.24, F + SH * 0.55 - 0.52, d / 2 + 0.3, rng(), 0.16, 0.16, 0.16)), BLOOM[Math.floor(rng() * BLOOM.length)]);
      }
    }
    // cabins get a porch
    if (style === 'cabin') {
      b.add(BOX, at(mat(0, F - 0.05, d / 2 + 1.0, 0, w * 0.85, 0.16, 1.9)), WOOD);
      for (const sx of [-1, 1]) b.add(BOX, at(mat(sx * w * 0.4, F + 1.1, d / 2 + 1.85, 0, 0.18, 2.3, 0.18)), WOOD_D);
      b.add(BOX, at(mat(0, F + 2.42, d / 2 + 1.0, 0, w * 0.9, 0.14, 2.2, 0.16)), roofC);   // slopes down away from the wall
      // a porch you step up onto, and posts you can't walk through
      const pw = (lx, lz) => [x + (lx * cr + lz * sr) * K, z + (-lx * sr + lz * cr) * K];
      const [px, pz] = pw(0, d / 2 + 1.0); this.colliders.addPlatform(px, pz, w * 0.85 * K, 1.9 * K, ry, y + (F + 0.03) * K, { step: 0.8 });
      for (const sx of [-1, 1]) { const [qx, qz] = pw(sx * w * 0.4, d / 2 + 1.85); this.circle(qx, qz, 0.14 * K, 2.4 * K, y); }
    }
    // ---- shopfront: striped awning, hanging sign on an iron bracket, a crate of goods out front
    if (shop) {
      const K = SHOP_KINDS[shop], c1 = C(K.sign), c2 = C(0xf2ead8);
      const aw = w - 0.6, n = 8;
      for (let i = 0; i < n; i++) b.add(BOX, at(mat(-aw / 2 + (i + 0.5) * aw / n, F + 2.6, d / 2 + 0.55, 0, aw / n, 0.06, 1.15, 0.38)), i % 2 ? c2 : c1);
      for (let i = 0; i < n; i++) b.add(BOX, at(mat(-aw / 2 + (i + 0.5) * aw / n, F + 2.27, d / 2 + 1.1, 0, aw / n, 0.3, 0.04)), i % 2 ? c1 : c2);
      const sx = w / 2 - 0.2, sy = F + SH * (stories === 2 ? 1.25 : 0.95);
      b.add(BOX, at(mat(sx, sy + 0.55, d / 2 + 0.75, 0, 0.06, 0.06, 1.5)), C(0x2e2a28));
      b.add(BOX, at(mat(sx, sy + 0.4, d / 2 + 0.2, 0, 0.06, 0.4, 0.06, 0.7)), C(0x2e2a28));
      b.add(BOX, at(mat(sx, sy - 0.05, d / 2 + 0.85, 0, 0.12, 1.0, 1.25)), WOOD_D);
      this.signs.push({ m: at(mat(sx, sy - 0.05, d / 2 + 0.85, Math.PI / 2)), kind: shop });
      const gx = -w * 0.32, gz = d / 2 + 1.1;
      b.add(BOX, at(mat(gx, F + 0.05, gz, 0.1, 0.9, 0.55, 0.6)), C(0xa77a4a));
      for (let i = 0; i < 3; i++) b.add(new THREE.IcosahedronGeometry(0.16, 0), at(mat(gx - 0.25 + i * 0.25, F + 0.42, gz)), shop === 'bakery' ? C(0xd9a05a) : shop === 'tackle' ? C(0x8aa6b8) : C([0xd94f4f, 0xe8a83a, 0x7fb04a][i]));
    }
    this.addBox(x, z, (w + 0.3) * K, (d + 0.3) * K, ry, (top + rh) * K, { eave: y + top * K, ridge: y + (top + rh) * K }, y);
    this.houses.push({ x, z, ry, w: w * K, d: d * K, y: y + F * K, K, stories, style, shop, town, wallC, trim, seed: Math.floor(Math.abs(x * 91.7 + z * 37.3)) });
    if (!shop) this.yard(base, x, z, ry, w, d, rng, style, K, y);
    return { w: w * K, d: d * K, h: (top + rh) * K };
  }

  // Life around a house: woodpile, barrels and crates, a fenced vegetable garden (it's autumn: pumpkins), flowers.
  yard(base, x, z, ry, w, d, _rng, style, K = 1, y0w = 0) {
    if (this.low) return;
    // own seed per house: the town's layout must not depend on these props (Low graphics skips them, and
    // online players on different settings must see the same houses in the same places)
    const rng = mulberry32(Math.floor(Math.abs(x * 73.1 + z * 19.7)) + 3);
    const b = this.solid;
    const gy = (lx, lz) => {   // ground height at a local (design-unit) point, relative to the house base, in design units
      const c = Math.cos(ry), s = Math.sin(ry), wx = x + (lx * c + lz * s) * K, wz = z + (-lx * s + lz * c) * K;
      return (this.groundY(wx, wz) - y0w) / K;
    };
    const side = rng() < 0.5 ? -1 : 1;
    if (rng() < 0.5) {             // woodpile against a side wall
      const lx = side * (w / 2 + 0.45), y0 = gy(lx, 0);
      for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++)
        b.add(LOGGEO, chain(base, mat(lx, y0 + 0.2 + row * 0.36, -0.9 + i * 0.42 + row * 0.21, 0, 1, 1, 1, 0, Math.PI / 2)), row % 2 ? WOOD : C(0x8a5f3a), 0.04);
    }
    if (rng() < 0.5) {             // barrels and a crate by the door
      const lx = -side * (0.95 + rng() * 0.4), lz = d / 2 + 0.6, y0 = gy(lx, lz);
      b.add(BARREL, chain(base, mat(lx, y0 + 0.47, lz, rng())), C(0x7a5232), 0.04);
      if (rng() < 0.6) b.add(BARREL, chain(base, mat(lx - side * 0.75, y0 + 0.47, lz + 0.15, rng())), C(0x6b4728), 0.04);
      b.add(BOX, chain(base, mat(lx + side * 0.2, y0 + 0.3, lz + 0.85, rng(), 0.6, 0.6, 0.6)), C(0xa77a4a), 0.05);
    }
    if ((style === 'plaster' || style === 'cabin') && rng() < 0.45) {   // vegetable garden behind the house
      const gw = 3.2, gd = 2.4, lz = -d / 2 - 2.0, y0 = gy(0, lz);
      b.add(BOX, chain(base, mat(0, y0 + 0.05, lz, 0, gw, 0.2, gd)), SOIL);
      for (let row = 0; row < 3; row++) for (let i = 0; i < 5; i++) {
        const pk = rng() < 0.25;
        b.add(pk ? new THREE.IcosahedronGeometry(0.22, 0) : BOX, chain(base, mat(-gw / 2 + 0.4 + i * 0.6, y0 + 0.3, lz - gd / 2 + 0.45 + row * 0.75, rng(), pk ? 1.2 : 0.3, pk ? 0.85 : 0.35, pk ? 1.2 : 0.3)), pk ? PUMPKIN : LEAF, 0.1);
      }
      // little fence: posts + one rail on three sides
      for (const [fx0, fz0, fx1, fz1] of [[-gw / 2 - 0.2, lz - gd / 2 - 0.2, gw / 2 + 0.2, lz - gd / 2 - 0.2], [-gw / 2 - 0.2, lz - gd / 2 - 0.2, -gw / 2 - 0.2, lz + gd / 2], [gw / 2 + 0.2, lz - gd / 2 - 0.2, gw / 2 + 0.2, lz + gd / 2]]) {
        const len = Math.hypot(fx1 - fx0, fz1 - fz0), n = Math.max(2, Math.round(len / 0.9));
        for (let i = 0; i <= n; i++) { const f = i / n; b.add(POST, chain(base, mat(fx0 + (fx1 - fx0) * f, y0 + 0.4, fz0 + (fz1 - fz0) * f)), WOOD); }
        b.add(BOX, chain(base, mat((fx0 + fx1) / 2, y0 + 0.6, (fz0 + fz1) / 2, Math.atan2(fx1 - fx0, fz1 - fz0), 0.08, 0.1, len)), WOOD);
      }
    }
    if (style === 'plaster' && rng() < 0.5) {   // flowers along the front
      for (let i = 0; i < 4; i++) {
        const lx = (i < 2 ? -1 : 1) * (w * 0.3 + (i % 2) * 0.5), lz = d / 2 + 0.45, y0 = gy(lx, lz);
        b.add(new THREE.IcosahedronGeometry(0.28, 0), chain(base, mat(lx, y0 + 0.25, lz)), LEAF, 0.1);
        { const wp = new THREE.Vector3(lx, 0, lz).applyMatrix4(base); this.circle(wp.x, wp.z, 0.4, 1.0); }   // the bush is solid
        b.add(BOX, chain(base, mat(lx, y0 + 0.5, lz, rng(), 0.16, 0.16, 0.16)), BLOOM[Math.floor(rng() * BLOOM.length)], 0.1);
      }
    }
  }

  // design-unit base matrix for a prop at (x, z): ground height, turned by ry, scaled to full size
  P(x, z, ry = 0, k = BUILD_SCALE, y = this.groundY(x, z)) { return chain(mat(x, y, z, ry), S_(k)); }
  // world point of a local (design-unit) offset from a prop base
  W(base, lx, ly, lz) { return new THREE.Vector3(lx, ly, lz).applyMatrix4(base); }

  // gable roof made of two thick slabs with overhang, barge boards and a ridge cap (ridge along local x)
  roof(B, at, w, d, top, rh, roofC, ov = 0.6, ovg = 0.4, T = 0.2) {
    const half = d / 2 + ov, a = Math.atan2(rh, d / 2), L = half / Math.cos(a), roofD = roofC.clone().multiplyScalar(0.72);
    for (const s of [-1, 1]) {
      const mz = (s * half) / 2, my = top + rh - (rh * half / (d / 2)) / 2, nz = s * Math.sin(a) * T / 2, ny = Math.cos(a) * T / 2;
      B.add(BOX, at(mat(0, my - ny, mz - nz, 0, w + ovg * 2, T, L, s * a)), roofC, 0.04);
      for (const ex of [-1, 1]) B.add(BOX, at(mat(ex * (w / 2 + ovg), my - ny * 0.6, mz - nz * 0.6, 0, 0.1, T + 0.14, L + 0.05, s * a)), roofD);
    }
    B.add(BOX, at(mat(0, top + rh + 0.06, 0, 0, w + ovg * 2 + 0.1, 0.2, 0.36)), roofD);
  }

  well(x, z) {
    const st = this.stone, b = this.solid, base = this.P(x, z), at = (m) => chain(base, m);
    st.add(new THREE.CylinderGeometry(1.25, 1.35, 1.0, 12), at(mat(0, 0.5, 0)), STONE);
    st.add(new THREE.CylinderGeometry(1.38, 1.38, 0.16, 12), at(mat(0, 1.05, 0)), STONE_D);
    b.add(new THREE.CylinderGeometry(0.98, 0.98, 0.06, 12), at(mat(0, 0.86, 0)), C(0x2a5a7a));
    for (const s of [-1, 1]) { b.add(BOX, at(mat(s * 1.15, 1.9, 0, 0, 0.2, 2.2, 0.2)), WOOD_D); b.add(BOX, at(mat(s * 1.15, 2.95, 0, 0, 0.26, 0.12, 1.6)), WOOD); }
    b.add(new THREE.CylinderGeometry(0.1, 0.1, 2.5, 6), at(mat(0, 2.25, 0, 0, 1, 1, 1, 0, Math.PI / 2)), WOOD);       // windlass
    b.add(BOX, at(mat(1.45, 2.25, 0.18, 0, 0.08, 0.08, 0.4)), IRON); b.add(BOX, at(mat(1.45, 2.05, 0.36, 0, 0.08, 0.4, 0.08)), IRON);
    b.add(BOX, at(mat(0, 1.75, 0, 0, 0.03, 1.0, 0.03)), C(0xc8b890));                                             // rope
    b.add(new THREE.CylinderGeometry(0.2, 0.16, 0.3, 8), at(mat(0, 1.15, 0)), WOOD);                              // bucket
    this.roof(b, at, 2.6, 1.8, 3.0, 0.9, C(0x9e3f2e), 0.25, 0.15, 0.12);
    this.circle(x, z, 1.4 * BUILD_SCALE, 4.1 * BUILD_SCALE);
  }

  lamp(x, z) {
    const b = this.solid, base = this.P(x, z), at = (m) => chain(base, m), IRN = C(0x2e2a28);
    b.add(new THREE.CylinderGeometry(0.16, 0.22, 0.5, 8), at(mat(0, 0.25, 0)), IRN);
    b.add(new THREE.CylinderGeometry(0.06, 0.08, 2.6, 6), at(mat(0, 1.8, 0)), IRN);
    b.add(new THREE.CylinderGeometry(0.12, 0.08, 0.14, 8), at(mat(0, 3.15, 0)), IRN);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.add(BOX, at(mat(sx * 0.17, 3.45, sz * 0.17, 0, 0.04, 0.55, 0.04)), IRN);
    this.glow.add(BOX, at(mat(0, 3.45, 0, 0, 0.3, 0.48, 0.3)), C(0xffd27a));
    b.add(new THREE.ConeGeometry(0.32, 0.3, 4), at(mat(0, 3.86, 0, Math.PI / 4)), IRN);
    b.add(new THREE.SphereGeometry(0.06, 6, 4), at(mat(0, 4.05, 0)), IRN);
    this.lights.push(this.W(base, 0, 3.45, 0));
    this.circle(x, z, 0.25 * BUILD_SCALE, 4.1 * BUILD_SCALE);
  }

  // market stall: counter with a front panel, striped canvas awning on four posts, produce in crates and baskets
  stall(x, z, ry, rng) {
    const b = this.solid, base = this.P(x, z, ry), at = (m) => chain(base, m);
    const c1 = CLOTH[Math.floor(rng() * CLOTH.length)], c2 = C(0xf2ead8);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(BOX, at(mat(sx * 1.35, sz < 0 ? 1.45 : 1.25, sz * 0.85, 0, 0.14, sz < 0 ? 2.9 : 2.5, 0.14)), WOOD_D);
    b.add(BOX, at(mat(0, 0.95, 0.55, 0, 2.6, 0.12, 0.9)), WOOD);
    b.add(BOX, at(mat(0, 0.48, 0.98, 0, 2.6, 0.9, 0.06)), c1.clone().multiplyScalar(0.85));
    for (let i = 0; i < 5; i++) b.add(BOX, at(mat(-1.05 + i * 0.52, 0.48, 1.02, 0, 0.06, 0.88, 0.04)), WOOD_D);
    // striped awning sloping toward the front, with a scalloped valance
    const n = 9, aw = 3.1;
    for (let i = 0; i < n; i++) {
      const sx = -aw / 2 + (i + 0.5) * aw / n;
      b.add(BOX, at(mat(sx, 2.72, 0.1, 0, aw / n, 0.05, 2.2, 0.18)), i % 2 ? c2 : c1);
      b.add(BOX, at(mat(sx, 2.42, 1.18, 0, aw / n, 0.28, 0.03)), i % 2 ? c1 : c2);
    }
    // goods: crates of produce and a couple of baskets
    const fruit = [0xd94f4f, 0xe8a83a, 0x7fb04a, 0xb86ad8, 0xf2d24a].map(C);
    for (let i = 0; i < 3; i++) {
      const cx = -0.85 + i * 0.85, f = fruit[Math.floor(rng() * fruit.length)];
      b.add(BOX, at(mat(cx, 1.12, 0.55, 0, 0.7, 0.22, 0.55)), C(0xa77a4a));
      for (let k = 0; k < 6; k++) b.add(new THREE.IcosahedronGeometry(0.1, 0), at(mat(cx - 0.2 + (k % 3) * 0.2, 1.3, 0.42 + Math.floor(k / 3) * 0.22)), f);
    }
    for (const sx of [-1.7, 1.7]) { b.add(new THREE.CylinderGeometry(0.3, 0.24, 0.4, 8), at(mat(sx, 0.2, 0.9)), C(0xb8905a)); b.add(new THREE.IcosahedronGeometry(0.22, 0), at(mat(sx, 0.42, 0.9, 0, 1, 0.5, 1)), fruit[Math.floor(rng() * fruit.length)]); }
    this.addBox(x, z, 2.8 * BUILD_SCALE, 2 * BUILD_SCALE, ry, 3.1 * BUILD_SCALE);
  }

  // The town church: nave with buttresses and tall stained-glass windows, a steep slate roof, a stone bell tower out
  // front with a clock, open belfry and spire, an arched double door up a flight of steps. You can go inside.
  church(x, z, ry, town) {
    const K = BUILD_SCALE, b = this.solid, st = this.stone, gl = this.glow;
    const Wn = 8, L = 13, WH = 6.4, TW = 4.4, TH = 13.5, F = 0.4, rh = 4.6;
    const cr = Math.cos(ry), sr = Math.sin(ry), lw = (lx, lz) => [x + (lx * cr + lz * sr) * K, z + (-lx * sr + lz * cr) * K];
    const y = Math.min(...[[0, 0], [-Wn / 2, -L / 2], [Wn / 2, -L / 2], [-Wn / 2, L / 2 + TW], [Wn / 2, L / 2 + TW]].map(([a, c]) => this.groundY(...lw(a, c))));
    const base = chain(mat(x, y, z, ry), S_(K)), at = (m) => chain(base, m), atR = (m) => at(chain(mat(0, 0, 0, Math.PI / 2), m));
    const WALL = C(0xeee6d6), SLATE = C(0x4d5a6a), GLASSES = [0x3f6fd0, 0xd04a4a, 0xe8b83a, 0x4aa86a, 0x8a5ad8].map(C);
    // plinth, steps
    st.add(BOX, at(mat(0, F / 2 - 1, TW / 2, 0, Wn + 1.0, F + 2, L + TW + 1.2)), STONE_D);
    for (let i = 0; i < 3; i++) st.add(BOX, at(mat(0, F - 0.13 - i * 0.14, L / 2 + TW + 0.75 + i * 0.4, 0, 3.4 + i * 0.4, 0.14 + (2 - i) * 0.001 + 0.13 * (3 - i), 0.42)), STONE);
    // nave
    b.add(BOX, at(mat(0, F + WH / 2, 0, 0, Wn, WH, L)), WALL);
    st.add(BOX, at(mat(0, F + 0.35, 0, 0, Wn + 0.12, 0.7, L + 0.12)), STONE);                  // stone base course
    for (let i = 0; i < 4; i++) {
      const zz = -L / 2 + 1.6 + i * ((L - 3.2) / 3);
      for (const s of [-1, 1]) {
        st.add(BOX, at(mat(s * (Wn / 2 + 0.3), F + WH * 0.36, zz, 0, 0.6, WH * 0.72, 0.75)), STONE);       // buttress
        st.add(BOX, at(mat(s * (Wn / 2 + 0.22), F + WH * 0.75, zz, 0, 0.45, 0.9, 0.75, 0, s * 0.5)), STONE_D);
      }
      if (i < 3) {   // tall pointed stained-glass windows between the buttresses
        const wz = zz + (L - 3.2) / 6;
        for (const s of [-1, 1]) {
          const gm = (q) => at(chain(mat(s * (Wn / 2 + 0.03), F + WH * 0.52, wz, s * Math.PI / 2), q));
          for (let k = 0; k < 3; k++) gl.add(BOX, gm(mat(0, -0.9 + k * 0.9, 0, 0, 0.9, 0.88, 0.06)), GLASSES[(i + k + (s > 0 ? 2 : 0)) % GLASSES.length]);
          gl.add(BOX, gm(mat(0, 1.45, 0, 0, 0.64, 0.64, 0.06, 0, Math.PI / 4)), GLASSES[(i + 3) % GLASSES.length]);
          for (const k of [-1, 1]) st.add(BOX, gm(mat(k * 0.55, 0.1, 0.05, 0, 0.18, 3.0, 0.14)), STONE);
          st.add(BOX, gm(mat(0, 0, 0.06, 0, 0.06, 2.7, 0.06)), C(0x3a3632));
          st.add(BOX, gm(mat(0, -1.45, 0.12, 0, 1.2, 0.14, 0.26)), STONE);
        }
      }
    }
    // steep slate roof along the nave, gable ends in the wall colour, a rose window in the back gable
    b.add(prismGeo(L, rh * 0.97, Wn), atR(mat(0, F + WH, 0)), WALL);
    this.roof(b, atR, L, Wn, F + WH, rh, SLATE, 0.5, 0.3, 0.24);
    gl.add(new THREE.CylinderGeometry(1.15, 1.15, 0.08, 16), at(mat(0, F + WH + 1.4, -L / 2 - 0.04, 0, 1, 1, 1, Math.PI / 2)), GLASSES[0]);
    gl.add(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 8), at(mat(0, F + WH + 1.4, -L / 2 - 0.06, 0, 1, 1, 1, Math.PI / 2)), GLASSES[2]);
    st.add(new THREE.TorusGeometry(1.2, 0.14, 5, 18), at(mat(0, F + WH + 1.4, -L / 2 - 0.08)), STONE);
    // ---- bell tower
    const tz = L / 2 + TW / 2, front = L / 2 + TW;
    st.add(BOX, at(mat(0, F + TH / 2, tz, 0, TW, TH, TW)), STONE);
    for (const yy of [F + WH, F + TH - 3.6, F + TH]) st.add(BOX, at(mat(0, yy, tz, 0, TW + 0.3, 0.3, TW + 0.3)), STONE_D);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      st.add(BOX, at(mat(sx * (TW / 2 + 0.05), F + TH / 2, tz + sz * (TW / 2 + 0.05), 0, 0.5, TH, 0.5)), STONE_D);   // corner quoins
      st.add(new THREE.ConeGeometry(0.32, 1.3, 4), at(mat(sx * (TW / 2), F + TH + 0.8, tz + sz * (TW / 2), Math.PI / 4)), STONE);
    }
    // open belfry on all four sides, with a bronze bell inside
    for (let f = 0; f < 4; f++) {
      const m = (q) => at(chain(mat(0, F + TH - 1.8, tz, (f * Math.PI) / 2), chain(mat(0, 0, TW / 2 + 0.02), q)));
      b.add(BOX, m(mat(0, -0.1, 0, 0, 1.5, 2.2, 0.06)), C(0x1c1612));
      b.add(new THREE.CylinderGeometry(0.75, 0.75, 0.07, 10, 1, false, -Math.PI / 2, Math.PI), m(mat(0, 1.0, 0, 0, 1, 1, 1, Math.PI / 2)), C(0x1c1612));
      for (let k = 0; k < 4; k++) b.add(BOX, m(mat(0, -0.8 + k * 0.45, 0.05, 0, 1.45, 0.08, 0.1, -0.5)), WOOD_D);   // louvres
    }
    b.add(new THREE.CylinderGeometry(0.35, 0.75, 1.1, 10), at(mat(0, F + TH - 1.6, tz)), C(0xb8862e));
    // clock on the front
    const cy = F + TH - 4.9;
    gl.add(new THREE.CylinderGeometry(0.95, 0.95, 0.08, 16), at(mat(0, cy, front + 0.04, 0, 1, 1, 1, Math.PI / 2)), C(0xf6ecc8));
    st.add(new THREE.TorusGeometry(1.0, 0.12, 5, 20), at(mat(0, cy, front + 0.06)), STONE_D);
    b.add(BOX, at(mat(0.2, cy + 0.12, front + 0.1, 0, 0.5, 0.08, 0.03, 0, -0.6)), C(0x1a1a1a));
    b.add(BOX, at(mat(0, cy + 0.33, front + 0.11, 0, 0.06, 0.7, 0.03)), C(0x1a1a1a));
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; b.add(BOX, at(mat(Math.cos(a) * 0.78, cy + Math.sin(a) * 0.78, front + 0.09, 0, 0.06, 0.06, 0.02)), C(0x2a2a2a)); }
    // spire, gold ball and weathervane
    b.add(new THREE.ConeGeometry(TW * 0.6, 8.5, 8), at(mat(0, F + TH + 4.45, tz, Math.PI / 8)), SLATE, 0.03);
    b.add(new THREE.SphereGeometry(0.28, 8, 6), at(mat(0, F + TH + 8.85, tz)), C(0xe0b040));
    b.add(BOX, at(mat(0, F + TH + 9.4, tz, 0, 0.06, 1.0, 0.06)), C(0x2e2a28));
    b.add(BOX, at(mat(0.1, F + TH + 9.7, tz, 0, 0.9, 0.06, 0.06)), C(0x2e2a28));
    b.add(new THREE.ConeGeometry(0.14, 0.3, 4), at(mat(0.6, F + TH + 9.7, tz, 0, 1, 1, 1, 0, -Math.PI / 2)), C(0x2e2a28));
    // arched double door in the tower, iron straps, stone arch; a lantern each side
    const dh = 3.0, dwid = 1.9;
    for (const s of [-1, 1]) {
      b.add(BOX, at(mat(s * dwid / 4, F + dh / 2, front + 0.03, 0, dwid / 2 - 0.03, dh, 0.1)), DOOR);
      for (const yy of [0.6, 2.2]) b.add(BOX, at(mat(s * dwid / 4, F + yy, front + 0.09, 0, dwid / 2 - 0.15, 0.07, 0.03)), C(0x2e2a28));
      b.add(BOX, at(mat(s * 0.12, F + 1.45, front + 0.1, 0, 0.06, 0.06, 0.05)), BRASS_C);
    }
    b.add(new THREE.CylinderGeometry(dwid / 2, dwid / 2, 0.1, 14, 1, false, -Math.PI / 2, Math.PI), at(mat(0, F + dh, front + 0.03, 0, 1, 1, 1, Math.PI / 2)), DOOR);
    st.add(new THREE.TorusGeometry(dwid / 2 + 0.14, 0.16, 5, 14, Math.PI), at(mat(0, F + dh, front + 0.06)), STONE_D);
    for (const s of [-1, 1]) {
      st.add(BOX, at(mat(s * (dwid / 2 + 0.14), F + dh / 2, front + 0.06, 0, 0.32, dh, 0.2)), STONE_D);
      b.add(BOX, at(mat(s * 1.55, F + 2.3, front + 0.2, 0, 0.26, 0.06, 0.26)), C(0x2e2a28));
      gl.add(BOX, at(mat(s * 1.55, F + 2.05, front + 0.2, 0, 0.2, 0.36, 0.2)), C(0xffd27a));
      this.lights.push(this.W(base, s * 1.55, F + 2.05, front + 0.5));
    }
    // a little churchyard: flower beds by the steps and two benches
    for (const s of [-1, 1]) {
      st.add(BOX, at(mat(s * 3.3, F - 0.05, front + 1.3, 0, 2.2, 0.4, 1.4)), STONE_D);
      b.add(BOX, at(mat(s * 3.3, F + 0.18, front + 1.3, 0, 2.0, 0.1, 1.2)), SOIL);
      for (let k = 0; k < 6; k++) b.add(BOX, at(mat(s * 3.3 - 0.75 + (k % 3) * 0.75, F + 0.38, front + 1.0 + Math.floor(k / 3) * 0.6, k, 0.22, 0.22, 0.22)), BLOOM[k % BLOOM.length]);
      const bx = s * (Wn / 2 + 2.2);
      b.add(BOX, at(mat(bx, 0.55, L / 2 - 1, 0, 0.5, 0.08, 1.8)), WOOD); b.add(BOX, at(mat(bx + s * 0.22, 0.85, L / 2 - 1, 0, 0.08, 0.5, 1.8)), WOOD);
      for (const k of [-0.7, 0.7]) b.add(BOX, at(mat(bx, 0.27, L / 2 - 1 + k, 0, 0.4, 0.54, 0.08)), C(0x2e2a28));
      { const [fx, fz] = lw(s * 3.3, front + 1.3); this.addBox(fx, fz, 2.2 * K, 1.4 * K, ry, (F + 0.5) * K, null, y); }   // the flower beds and benches are solid
      { const [qx, qz] = lw(bx, L / 2 - 1); this.addBox(qx, qz, 0.6 * K, 1.8 * K, ry, 1.1 * K, null, y); }
    }
    // colliders (nave with its roof profile, tower + spire) and the way in
    this.addBox(x, z, (L + 0.6) * K, (Wn + 0.6) * K, ry + Math.PI / 2, (F + WH + rh) * K, { eave: y + (F + WH) * K, ridge: y + (F + WH + rh) * K }, y);
    const [tx, tzw] = lw(0, tz);
    this.addBox(tx, tzw, TW * K, TW * K, ry, (F + TH + 9) * K, null, y);
    this.houses.push({ x, z, ry, w: Wn * K, d: L * K, doorZ: front * K + 0.2, y: y + F * K, K, stories: 1, style: 'plaster', church: true, town, wallC: WALL, seed: Math.floor(Math.abs(x * 91.7 + z * 37.3)) });
    return { front: front + 2 };
  }

  // The city keep: a great stone hall with a slate roof inside a crenellated wall walk, four round corner towers,
  // a gatehouse with an arched gate and portcullis, banners and lit windows.
  keep(x, z) {
    const K = 1.15, st = this.stone, b = this.solid, gl = this.glow, y = this.groundY(x, z) - 1.5;
    const base = chain(mat(x, y, z, 0), S_(K)), at = (m) => chain(base, m);
    const W = 16, D = 14, H = 16, SLATE = C(0x4d5a6a), BANNER = C(0x3f5fb0);
    st.add(BOX, at(mat(0, H / 2, 0, 0, W, H, D)), STONE, 0.03);
    st.add(BOX, at(mat(0, 1.5, 0, 0, W + 0.8, 3, D + 0.8)), STONE_D);                         // battered base
    st.add(BOX, at(mat(0, H + 0.1, 0, 0, W + 0.5, 0.4, D + 0.5)), STONE_D);                  // wall-walk floor
    // merlons all the way round
    for (let i = 0; i <= 9; i++) for (const s of [-1, 1]) st.add(BOX, at(mat(-W / 2 + i * (W / 9), H + 0.85, s * (D / 2 + 0.05), 0, 0.85, 1.1, 0.55)), STONE);
    for (let i = 1; i < 8; i++) for (const s of [-1, 1]) st.add(BOX, at(mat(s * (W / 2 + 0.05), H + 0.85, -D / 2 + i * (D / 8), 0, 0.55, 1.1, 0.85)), STONE);
    // the great hall roof rising above the walls, with a flag on a pole
    // the gable sits just inside the roof (same plane = flickering stripes, z-fighting)
    b.add(prismGeo(W - 3, 4.2 * 0.93, D - 3.4), at(mat(0, H + 0.3, 0)), STONE);
    this.roof(b, at, W - 3, D - 3, H + 0.3, 4.2, SLATE, 0.3, 0.2, 0.25);
    b.add(BOX, at(mat(0, H + 7.5, 0, 0, 0.12, 6, 0.12)), C(0x2e2a28));
    b.add(BOX, at(mat(1.0, H + 9.6, 0, 0, 2.0, 1.2, 0.05)), C(0xc8463a));
    // corner towers (taller, conical slate roofs)
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const tx = sx * W / 2, tz = sz * D / 2, r = 2.6, th = H + 5;
      st.add(new THREE.CylinderGeometry(r, r * 1.1, th, 12), at(mat(tx, th / 2, tz)), STONE, 0.03);
      st.add(new THREE.CylinderGeometry(r + 0.35, r + 0.35, 0.5, 12), at(mat(tx, th + 0.25, tz)), STONE_D);
      for (let a = 0; a < 10; a++) { const ang = (a / 10) * Math.PI * 2; st.add(BOX, at(mat(tx + Math.cos(ang) * (r + 0.2), th + 0.95, tz + Math.sin(ang) * (r + 0.2), -ang, 0.55, 0.9, 0.6)), STONE); }
      b.add(new THREE.ConeGeometry(r + 0.6, 5.2, 12), at(mat(tx, th + 3.3, tz)), SLATE);
      b.add(new THREE.SphereGeometry(0.22, 6, 4), at(mat(tx, th + 6.0, tz)), C(0xe0b040));
      for (const yy of [th * 0.45, th * 0.72]) { const ang = Math.atan2(sz, sx); gl.add(BOX, at(mat(tx + Math.cos(ang) * (r + 0.02), yy, tz + Math.sin(ang) * (r + 0.02), -ang + Math.PI / 2, 0.5, 1.1, 0.08)), GLASS); }
    }
    // gatehouse: projecting block with an arched gate, portcullis, machicolations
    const gz = D / 2 + 1.3;
    st.add(BOX, at(mat(0, 6, gz, 0, 6.5, 12, 2.6)), STONE);
    for (let i = 0; i < 7; i++) st.add(BOX, at(mat(-3 + i, 12.4, gz + 1.1, 0, 0.6, 0.9, 0.5)), STONE);
    b.add(BOX, at(mat(0, 2.2, gz + 1.32, 0, 3.4, 4.4, 0.1)), C(0x1c1612));
    b.add(new THREE.CylinderGeometry(1.7, 1.7, 0.1, 14, 1, false, -Math.PI / 2, Math.PI), at(mat(0, 4.4, gz + 1.32, 0, 1, 1, 1, Math.PI / 2)), C(0x1c1612));
    for (let i = -3; i <= 3; i++) b.add(BOX, at(mat(i * 0.48, 3.0, gz + 1.38, 0, 0.09, 4.6, 0.08)), C(0x3a3a40));   // portcullis
    for (let j = 0; j < 6; j++) b.add(BOX, at(mat(0, 1.0 + j * 0.75, gz + 1.39, 0, 3.3, 0.09, 0.08)), C(0x3a3a40));
    st.add(new THREE.TorusGeometry(1.95, 0.28, 5, 16, Math.PI), at(mat(0, 4.4, gz + 1.36)), STONE_D);
    // banners, lit windows
    for (const s of [-1, 1]) {
      b.add(BOX, at(mat(s * 5, 10.5, D / 2 + 0.08, 0, 1.5, 5.2, 0.08)), BANNER);
      b.add(new THREE.ConeGeometry(0.75, 0.8, 3), at(mat(s * 5, 7.6, D / 2 + 0.08, 0, 1, 1, 0.1, Math.PI)), BANNER);
      b.add(BOX, at(mat(s * 5, 10.9, D / 2 + 0.12, 0, 0.6, 0.6, 0.04, 0, Math.PI / 4)), C(0xe0b040));
      b.add(BOX, at(mat(s * 5, 13.15, D / 2 + 0.1, 0, 1.8, 0.12, 0.2)), WOOD_D);
    }
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      const wx = -5.4 + i * 3.6;
      gl.add(BOX, at(mat(wx, 12.5, s * (D / 2 + 0.03), 0, 0.9, 1.7, 0.1)), GLASS);
      st.add(new THREE.TorusGeometry(0.55, 0.12, 4, 10, Math.PI), at(mat(wx, 13.35, s * (D / 2 + 0.06))), STONE_D);
      st.add(BOX, at(mat(wx, 11.55, s * (D / 2 + 0.12), 0, 1.2, 0.14, 0.24)), STONE_D);
    }
    this.addBox(x, z, (W + 0.6) * K, (D + 3) * K, 0, (H + 1.5) * K + 1.5, null, y);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.circle(x + sx * W / 2 * K, z + sz * D / 2 * K, 2.9 * K, (H + 11) * K, y);
  }

  tower(x, z, r, h, roofC = C(0x4f6f9c), stone = STONE) {
    const b = this.solid, y = this.groundY(x, z) - 1.5;
    this.stone.add(new THREE.CylinderGeometry(r, r * 1.08, h, 8), mat(x, y + h / 2, z), stone, 0.04);
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      this.stone.add(BOX, mat(x + Math.cos(ang) * r * 0.95, y + h + 0.5, z + Math.sin(ang) * r * 0.95, -ang, 0.8, 1, 0.9), stone);
    }
    b.add(new THREE.ConeGeometry(r * 1.2, r * 2.2, 8), mat(x, y + h + 1 + r * 1.1, z), roofC);
    this.glow.add(BOX, mat(x + r, y + h * 0.7, z, 0, 0.2, 1.2, 0.6), GLASS);
    this.circle(x, z, r + 0.3, h + r * 2.2 - 0.5);
  }

  wallSeg(x0, z0, x1, z1, h) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const ry = Math.atan2(-(z1 - z0), x1 - x0);
    const steps = Math.max(1, Math.ceil(len / 4));
    for (let s = 0; s < steps; s++) {
      const f0 = s / steps, f1 = (s + 1) / steps;
      const ax = x0 + (x1 - x0) * f0, az = z0 + (z1 - z0) * f0, bx = x0 + (x1 - x0) * f1, bz = z0 + (z1 - z0) * f1;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      const y = Math.min(this.groundY(ax, az), this.groundY(bx, bz)) - 2;
      const sl = len / steps + 0.3;
      this.stone.add(BOX, mat(mx, y + (h + 2) / 2, mz, ry, sl, h + 2, 1.6), STONE, 0.04);
      this.stone.add(BOX, mat(mx, y + h + 2.4, mz, ry, sl * 0.45, 0.9, 1.7), STONE_D);
    }
    this.addBox((x0 + x1) / 2, (z0 + z1) / 2, len, 1.8, ry, h + 0.9);
  }

  windmill(x, z, rng) {
    const b = this.solid, y = this.groundY(x, z) - 1;
    b.add(new THREE.CylinderGeometry(1.6, 2.4, 9, 8), mat(x, y + 4.5, z), C(0xeae0cc), 0.03);
    b.add(new THREE.ConeGeometry(2.1, 2.8, 8), mat(x, y + 10.4, z), C(0x8a4b32));
    b.add(BOX, mat(x, y + 1.2, z + 2.05, 0, 1.1, 2.2, 0.3), DOOR);
    const blades = new GeoBuilder();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      blades.add(BOX, mat(Math.cos(a) * 3.2, Math.sin(a) * 3.2, 0, 0, 6.4, 0.25, 0.15, 0, a), WOOD_D);
      blades.add(BOX, mat(Math.cos(a) * 3.6 - Math.sin(a) * 0.5, Math.sin(a) * 3.6 + Math.cos(a) * 0.5, 0.05, 0, 4.8, 0.9, 0.05, 0, a), C(0xf2ecdf));
    }
    const mesh = new THREE.Mesh(blades.build(), null);
    mesh.position.set(x, y + 8.6, z + 2.4);
    mesh.castShadow = true;
    this.windmills.push(mesh);
    this.circle(x, z, 2.4, 11);
  }

  dock(town, rng) {
    // find direction toward the lake and build a pier out over the water
    const t = this.t;
    let best = null;
    for (let a = 0; a < 32; a++) {
      const ang = (a / 32) * Math.PI * 2;
      for (let d = 6; d < 120; d += 3) {
        const px = town.x + Math.cos(ang) * d, pz = town.z + Math.sin(ang) * d;
        if (t.waterLevelAt(px, pz) > -Infinity && t.heightAt(px, pz) < t.utahLevel - 0.3) {
          if (!best || d < best.d) best = { d, ang, px, pz };
          break;
        }
      }
    }
    if (!best) return;
    const level = t.utahLevel;
    const len = 26;
    const sx = town.x + Math.cos(best.ang) * (best.d - 6), sz = town.z + Math.sin(best.ang) * (best.d - 6);
    const ry = Math.atan2(-Math.sin(best.ang), Math.cos(best.ang));
    for (let s = 0; s < len; s += 2) {
      const px = sx + Math.cos(best.ang) * s, pz = sz + Math.sin(best.ang) * s;
      this.solid.add(BOX, mat(px, level + 0.6, pz, ry, 2.1, 0.25, 3.2), C(0x9a6b42), 0.08);
      if (s % 4 === 0) for (const side of [-1, 1]) {
        const ox = -Math.sin(best.ang) * side * 1.5, oz = Math.cos(best.ang) * side * 1.5;
        this.solid.add(BOX, mat(px + ox, level - 1, pz + oz, 0, 0.3, 3.6, 0.3), WOOD_D);
      }
      this.colliders.addPlatform(px, pz, 2.2, 3.4, ry, level + 0.73);
    }
    // rowboats
    for (let i = 0; i < 3; i++) {
      const s = 8 + i * 6, side = i % 2 ? 1 : -1;
      const px = sx + Math.cos(best.ang) * s - Math.sin(best.ang) * side * 3.6;
      const pz = sz + Math.sin(best.ang) * s + Math.cos(best.ang) * side * 3.6;
      const base = mat(px, level + 0.1, pz, ry + Math.PI / 2 + (rng() - 0.5) * 0.4);
      const hull = ROOFS[i % ROOFS.length];
      this.solid.add(BOX, chain(base, mat(0, 0, 0, 0, 1.6, 0.6, 3.4)), hull);
      this.solid.add(new THREE.ConeGeometry(0.8, 1.4, 4), chain(base, mat(0, 0, 2.3, Math.PI / 4, 1.1, 1, 0.45, Math.PI / 2)), hull);
      this.solid.add(BOX, chain(base, mat(0, 0.3, 0, 0, 1.3, 0.1, 0.5)), WOOD);
    }
    town.dock = { x: sx + Math.cos(best.ang) * len, z: sz + Math.sin(best.ang) * len };
  }

  mineEntrance(x, z, ry) {
    const b = this.solid, y = this.groundY(x, z);
    const base = mat(x, y, z, ry);
    b.add(BOX, chain(base, mat(0, 1.6, -0.3, 0, 3.2, 3.6, 0.6)), C(0x1b1512));
    for (const s of [-1, 1]) b.add(BOX, chain(base, mat(s * 1.8, 1.8, 0, 0, 0.5, 4, 0.5)), WOOD);
    b.add(BOX, chain(base, mat(0, 3.9, 0, 0, 4.5, 0.6, 0.6)), WOOD);
    this.stone.add(BOX, chain(base, mat(0, 2, -1.6, 0, 6, 5, 3)), STONE_D, 0.1);
    // rails
    for (let s = 0; s < 6; s++) b.add(BOX, chain(base, mat(0, 0.1, 0.6 + s * 1.2, 0, 2, 0.12, 0.3)), WOOD_D);
    for (const s of [-1, 1]) b.add(BOX, chain(base, mat(s * 0.6, 0.2, 3.6, 0, 0.12, 0.12, 7)), C(0x5b5b60));
    // cart
    const cart = chain(base, mat(0, 0.8, 4.5));
    b.add(BOX, chain(cart, mat(0, 0.3, 0, 0, 1.5, 0.9, 2)), C(0x6b5a4a));
    b.add(BOX, chain(cart, mat(0, 0.8, 0, 0, 1.3, 0.3, 1.8)), C(0xc9773d));
    for (const sx of [-1, 1]) for (const sz of [-0.6, 0.6]) b.add(new THREE.CylinderGeometry(0.32, 0.32, 0.15, 8), chain(cart, mat(sx * 0.8, -0.15, sz, 0, 1, 1, 1, 0, Math.PI / 2)), C(0x333333));
    this.addBox(x, z, 5, 3, ry, 4.5);
  }

  fence(x0, z0, x1, z1) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const ry = Math.atan2(-(z1 - z0), x1 - x0);
    const n = Math.max(1, Math.round(len / 2.5));
    for (let i = 0; i <= n; i++) {
      const f = i / n, px = x0 + (x1 - x0) * f, pz = z0 + (z1 - z0) * f;
      const y = this.groundY(px, pz);
      this.solid.add(BOX, mat(px, y + 0.6, pz, ry, 0.2, 1.3, 0.2), WOOD);
      if (i < n) {
        const qx = x0 + (x1 - x0) * (f + 0.5 / n), qz = z0 + (z1 - z0) * (f + 0.5 / n);
        const qy = this.groundY(qx, qz);
        for (const hh of [0.5, 1.0]) this.solid.add(BOX, mat(qx, qy + hh, qz, ry, len / n + 0.1, 0.12, 0.08), C(0x9a6b42));
      }
    }
  }

  haybale(x, z, rng) {
    const y = this.groundY(x, z);
    this.solid.add(new THREE.CylinderGeometry(0.8, 0.8, 1.3, 8), mat(x, y + 0.75, z, rng() * 3, 1, 1, 1, 0, Math.PI / 2), THATCH);
    this.circle(x, z, 0.9, 1.55);
  }

  signpost(x, z, label) {
    const y = this.groundY(x, z);
    this.solid.add(BOX, mat(x, y + 1.2, z, 0, 0.2, 2.4, 0.2), WOOD_D);
    this.solid.add(BOX, mat(x + 0.6, y + 2.1, z, 0.1, 1.6, 0.4, 0.1), WOOD);
  }

  // -------- assemble one settlement --------
  buildTown(town) {
    const rng = mulberry32(Math.floor(Math.abs(town.x * 31 + town.z * 17)) + 7);
    const placed = [];
    const { x, z, r } = town;
    const plazaR = town.type === 'city' ? r * 0.45 : town.r * 0.32;
    const face = (px, pz) => Math.atan2(x - px, z - pz); // door faces centre
    const style = { mining: 'shack', lodge: 'cabin', ghost: 'ruin' }[town.type] || 'plaster';

    if (town.type === 'city') {
      this.keep(x, z - 2);
      placed.push({ x, z: z - 2, r: 15 });
      // market ring
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3, d = plazaR * 0.75;
        const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        this.stall(px, pz, face(px, pz), rng); placed.push({ x: px, z: pz, r: 2.6 });
      }
      this.well(x + plazaR * 0.4, z + plazaR * 0.55); placed.push({ x: x + plazaR * 0.4, z: z + plazaR * 0.55, r: 2.6 });
    } else if (town.type !== 'ghost') {
      if (town.type === 'town') {
        // the church stands just off the square, its tower and door facing it
        const cx = x - plazaR * 0.1, cz = z - plazaR - 12 * BUILD_SCALE;
        this.church(cx, cz, 0, town);
        placed.push({ x: cx, z: cz, r: 7 * BUILD_SCALE }, { x: cx, z: cz + 7 * BUILD_SCALE, r: 5 * BUILD_SCALE });
      }
      this.well(x, z); placed.push({ x, z, r: 3 });
      if (town.type === 'town') for (let i = 0; i < 3; i++) {
        const a = Math.PI * 0.2 + i * 0.7, d = plazaR * 0.7;
        const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        this.stall(px, pz, face(px, pz), rng); placed.push({ x: px, z: pz, r: 2.6 });
      }
    }
    // lamps around the square
    if (town.type !== 'ghost') {
      const nl = town.type === 'city' ? 8 : 4;
      for (let i = 0; i < nl; i++) {
        const a = (i / nl) * Math.PI * 2 + 0.4;
        this.lamp(x + Math.cos(a) * (plazaR + 1), z + Math.sin(a) * (plazaR + 1));
      }
    }
    // crafting stations + waystone around the square
    town.stations = [];
    const kinds = {
      city: ['waystone', 'board', 'bank', 'furnace', 'anvil', 'range', 'bench'],
      town: ['waystone', 'board', 'bank', 'furnace', 'anvil', 'range', 'bench'],
      village: ['waystone', 'board', 'range', 'bench'],
      mining: ['waystone', 'board', 'bank', 'furnace', 'anvil'],
      lodge: ['waystone', 'board', 'bank', 'range', 'bench'],
      dock: ['waystone', 'board', 'bank', 'range'],
      ghost: ['waystone'],
    }[town.type];
    // every town gets every one of its stations: first try around the square, then further out, and as a last resort
    // the least crowded spot found (quests and the tutorial depend on them being there)
    for (const kind of kinds) {
      let spot = null, fallback = null, fbScore = -1;
      for (let tries = 0; tries < 200 && !spot; tries++) {
        const a = rng() * Math.PI * 2;
        const grow = tries * 0.12;
        const d = town.type === 'city' ? plazaR * (0.45 + rng() * 0.4) + grow : Math.max(4, plazaR * (0.55 + rng() * 0.5) + grow);
        const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        if (this.isFree(px, pz, 2.2 * BUILD_SCALE, placed, tries < 100 ? 1 : 0)) { spot = { px, pz }; break; }
        if (this.t.waterLevelAt(px, pz) > -Infinity) continue;
        let near = 1e9; for (const p of placed) near = Math.min(near, Math.hypot(p.x - px, p.z - pz) - p.r);
        if (near > fbScore) { fbScore = near; fallback = { px, pz }; }
      }
      spot ||= fallback;
      if (!spot) continue;
      const { px, pz } = spot, ry = face(px, pz);
      this.station(kind, px, pz, ry);
      town.stations.push({ type: kind, x: px, z: pz, ry });
      placed.push({ x: px, z: pz, r: 2.4 * BUILD_SCALE });
    }
    // houses in rings
    const target = { city: 70, town: 26, village: 12, mining: 9, ghost: 8, lodge: 7, dock: 10 }[town.type];
    let built = 0;
    const HS = BUILD_SCALE;   // houses are this much bigger than they were designed: space them to match
    // rings outward from the square; mountain camps (few flat spots) get extra rings and a second, offset pass
    const outer = r + (town.type === 'city' ? -3 : ['mining', 'lodge', 'ghost'].includes(town.type) ? 26 : 12);
    for (let pass = 0; pass < 2 && built < target; pass++)
    for (let ring = plazaR + 6 * HS + pass * 4 * HS; ring < outer && built < target; ring += 8 * HS) {
      const n = Math.floor((2 * Math.PI * ring) / (9 * HS));
      for (let i = 0; i < n && built < target; i++) {
        const a = ((i + pass * 0.5) / n) * Math.PI * 2 + rng() * 0.3 + ring;
        const d = ring + (rng() - 0.5) * 3;
        const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        if (!this.isFree(px, pz, 4 * HS, placed)) continue;
        const s = town.type === 'city' && rng() < 0.3 ? 'stone' : style;
        const shop = (TOWN_SHOPS[town.type] || [])[built] || null;   // the first ring (nearest the square) are the shops
        if (shop && !this.isFree(px, pz, 5 * HS, placed)) continue;
        this.house(px, pz, face(px, pz) + (shop ? 0 : (rng() - 0.5) * 0.3), rng, s, town.type === 'city' ? 1.05 : 1, shop, town);
        placed.push({ x: px, z: pz, r: (shop ? 5.2 : 4.2) * HS });
        built++;
      }
    }
    if (town.type === 'city') this.cityWalls(town, r + 3);
    if (town.type === 'village' || (town.type === 'town' && rng() < 0.6)) {
      for (let k = 0; k < 10; k++) {
        const a = rng() * Math.PI * 2, d = r + 4 + rng() * 6;
        const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        if (this.isFree(px, pz, 3, placed)) { this.windmill(px, pz, rng); placed.push({ x: px, z: pz, r: 3 }); break; }
      }
      for (let k = 0; k < 6; k++) {
        const a = rng() * Math.PI * 2, d = r + rng() * 10;
        const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        if (this.isFree(px, pz, 1, placed)) { this.haybale(px, pz, rng); placed.push({ x: px, z: pz, r: 1 }); }
      }
    }
    if (town.type === 'dock') this.dock(town, rng);
    if (town.type === 'mining') {
      // entrance facing downhill, toward the town
      let best = null;
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        const px = x + Math.cos(ang) * (r + 2), pz = z + Math.sin(ang) * (r + 2);
        const h = this.t.heightAt(px, pz);
        if (!best || h > best.h) best = { h, px, pz };
      }
      this.mineEntrance(best.px, best.pz, face(best.px, best.pz));
      town.mine = { x: best.px, z: best.pz };
    }
  }

  cityWalls(town, R) {
    const n = 16;
    const gates = [];
    // gates wherever a road leaves the city
    const t = this.t;
    for (let a = 0; a < 64; a++) {
      const ang = (a / 64) * Math.PI * 2;
      const px = town.x + Math.cos(ang) * R, pz = town.z + Math.sin(ang) * R;
      const k = t.idx(Math.round(t.gx(px)), Math.round(t.gz(pz)));
      if (t.road[k]) gates.push(ang);
    }
    const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      const p0 = [town.x + Math.cos(a0) * R, town.z + Math.sin(a0) * R];
      const p1 = [town.x + Math.cos(a1) * R, town.z + Math.sin(a1) * R];
      const gateHere = gates.some((g) => angDiff(g, (a0 + a1) / 2) < (a1 - a0) / 2 + 0.06);
      if (!gateHere) this.wallSeg(p0[0], p0[1], p1[0], p1[1], 6);
      if (!gates.some((g) => angDiff(g, a0) < 0.12)) this.tower(p0[0], p0[1], 2.4, 9, C(0xb8452f));
    }
  }

  station(kind, x, z, ry) {
    const b = this.solid, K = BUILD_SCALE;
    const base = this.P(x, z, ry);
    const at = (m) => chain(base, m);
    switch (kind) {
      case 'furnace':
        this.stone.add(BOX, at(mat(0, 0.6, 0, 0, 2.4, 2.4, 2.2)), STONE_D, 0.06);
        this.stone.add(BOX, at(mat(0, 2.1, 0, 0, 1.8, 0.8, 1.7)), STONE, 0.06);
        this.stone.add(new THREE.CylinderGeometry(0.35, 0.45, 2.2, 6), at(mat(0.4, 3.4, -0.3)), STONE_D);
        b.add(BOX, at(mat(0, 0.9, 1.1, 0, 1.0, 0.8, 0.1)), C(0xffa040));
        b.add(BOX, at(mat(0, 0.9, 1.06, 0, 1.3, 1.1, 0.06)), C(0x3a2a20));
        this.addBox(x, z, 2.4 * K, 2.2 * K, ry, 4.5 * K);
        break;
      case 'anvil':
        b.add(new THREE.CylinderGeometry(0.45, 0.5, 0.8, 7), at(mat(0, 0.4, 0)), WOOD);
        b.add(BOX, at(mat(0, 0.95, 0, 0, 0.5, 0.3, 0.35)), C(0x3c3c42));
        b.add(BOX, at(mat(0, 1.2, 0, 0, 1.1, 0.22, 0.42)), C(0x4a4a52));
        b.add(new THREE.ConeGeometry(0.2, 0.5, 4), at(mat(0.75, 1.2, 0, 0, 1, 1, 0.8, 0, -Math.PI / 2)), C(0x4a4a52));
        b.add(BOX, at(mat(-0.9, 0.3, 0.5, 0.4, 0.5, 0.6, 0.5)), C(0x6b4226));
        this.circle(x, z, 0.8 * K, 1.35 * K);
        break;
      case 'range':
        b.add(BOX, at(mat(0, 0.6, 0, 0, 2.0, 1.2, 1.6)), C(0xa0523a), 0.06);
        b.add(new THREE.IcosahedronGeometry(0.95, 0), at(mat(0, 1.2, 0, 0, 1, 0.7, 0.85)), C(0xb4613f), 0.06);
        b.add(BOX, at(mat(0, 0.75, 0.81, 0, 0.8, 0.6, 0.05)), C(0xff8a2a));
        this.stone.add(BOX, at(mat(0.6, 2.0, -0.4, 0, 0.35, 1.0, 0.35)), STONE_D);
        b.add(new THREE.CylinderGeometry(0.4, 0.3, 0.25, 8), at(mat(-0.5, 1.35, 0.1)), C(0x333338));
        this.addBox(x, z, 2.0 * K, 1.6 * K, ry, 2.5 * K);
        break;
      case 'bench':
        b.add(BOX, at(mat(0, 1.0, 0, 0, 2.2, 0.15, 1.1)), WOOD);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(BOX, at(mat(sx * 0.95, 0.5, sz * 0.45, 0, 0.15, 1.0, 0.15)), WOOD_D);
        b.add(BOX, at(mat(-0.5, 1.15, 0, 0.3, 0.6, 0.12, 0.4)), C(0x9a6b42));
        b.add(BOX, at(mat(0.5, 1.12, 0.1, 0, 0.5, 0.06, 0.5)), C(0xc8a070));
        b.add(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 7), at(mat(0.7, 1.22, -0.25)), C(0xd94f4f));
        this.addBox(x, z, 2.2 * K, 1.1 * K, ry, 1.25 * K);
        break;
      case 'bank':
        b.add(BOX, at(mat(0, 0.45, 0, 0, 1.6, 0.9, 1.0)), C(0x7a4a28));
        b.add(prismGeo(1.62, 0.35, 1.02), at(mat(0, 0.9, 0)), C(0x8a5530));
        for (const sx of [-0.6, 0, 0.6]) b.add(BOX, at(mat(sx, 0.6, 0, 0, 0.12, 1.25, 1.04)), C(0xe8c050));
        b.add(BOX, at(mat(0, 0.75, 0.52, 0, 0.25, 0.3, 0.05)), C(0xe8c050));
        this.addBox(x, z, 1.6 * K, 1.0 * K, ry, 1.25 * K);
        break;
      case 'board': {
        for (const sx of [-1, 1]) b.add(BOX, at(mat(sx * 1.1, 1.3, 0, 0, 0.22, 2.6, 0.22)), WOOD_D);
        b.add(BOX, at(mat(0, 1.75, 0, 0, 2.5, 1.4, 0.12)), C(0x9a6b42));
        b.add(prismGeo(2.9, 0.5, 0.6), at(mat(0, 2.6, 0)), C(0x8a4b32));
        const papers = [[-0.7, 1.95, 0xfff3d0], [0.1, 2.05, 0xf8e8c0], [0.75, 1.8, 0xfff8e0], [-0.35, 1.45, 0xf0e0b8], [0.55, 1.4, 0xfff3d0]];
        for (const [px, py, c] of papers) b.add(BOX, at(mat(px, py, 0.08, 0, 0.5, 0.55, 0.02, 0, (px * 7) % 0.3)), C(c));
        b.add(BOX, at(mat(0, 2.38, 0.09, 0, 0.9, 0.18, 0.02)), C(0xc8463a));
        this.addBox(x, z, 2.6 * K, 0.5 * K, ry, 2.9 * K);
        break;
      }
      case 'waystone': {
        this.stone.add(new THREE.CylinderGeometry(1.4, 1.6, 0.4, 8), at(mat(0, 0.1, 0)), STONE);
        b.add(new THREE.CylinderGeometry(0.45, 0.7, 4.2, 4), at(mat(0, 2.3, 0, Math.PI / 4)), C(0x8a8f99), 0.05);
        b.add(new THREE.OctahedronGeometry(0.42, 0), at(mat(0, 4.8, 0, 0, 1, 1.5, 1)), C(0x7fe8ff));
        for (let i = 0; i < 4; i++) b.add(BOX, at(mat(0, 1.2 + i * 0.75, 0, Math.PI / 4, 0.9 - i * 0.08, 0.12, 0.9 - i * 0.08)), C(0x7fe8ff));
        this.circle(x, z, 0.9 * K, 5.2 * K);
        break;
      }
    }
  }

  saltair() {
    // Historic Saltair pavilion on the Great Salt Lake (ruined, fantasy-styled)
    const t = this.t;
    const best = { x: SALTAIR.x, z: SALTAIR.z }, y = SALTAIR.y;
    const b = this.solid, CREAM = C(0xf0e2c0), OCHRE = C(0xd09a4a), RUST = C(0xb4613f);
    const base = mat(best.x, y, best.z);
    const at = (m) => chain(base, m);
    this.stone.add(BOX, at(mat(0, -0.6, 0, 0, 30, 1.6, 22)), STONE_D, 0.05);
    for (let i = -3; i <= 3; i++) for (const sz of [-1, 1]) b.add(new THREE.CylinderGeometry(0.4, 0.5, 6, 6), at(mat(i * 4.2, 2.8, sz * 9.5)), CREAM);
    b.add(BOX, at(mat(0, 5.9, 0, 0, 29, 0.8, 21)), OCHRE);
    // central dome (cracked open)
    const dome = new THREE.SphereGeometry(7, 10, 6, 0, Math.PI * 1.65, 0, Math.PI / 2);
    b.add(dome, at(mat(0, 6.3, 0, 0.6)), CREAM, 0.05);
    b.add(new THREE.ConeGeometry(1, 3, 8), at(mat(0, 14, 0)), RUST);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      b.add(new THREE.CylinderGeometry(1.3, 1.5, 10, 8), at(mat(sx * 13, 4.4, sz * 9)), CREAM, 0.04);
      b.add(new THREE.SphereGeometry(1.8, 8, 6), at(mat(sx * 13, 10.4, sz * 9, 0, 1, 1.25, 1)), OCHRE);
      b.add(new THREE.ConeGeometry(0.5, 2.2, 6), at(mat(sx * 13, 13, sz * 9)), RUST);
    }
    // broken pier out into the brine
    for (let s = 0; s < 40; s += 2.2) {
      if (s > 26 && s < 31) continue;
      b.add(BOX, at(mat(-15 - s, t.gslLevel - y + 0.6, 0, 0, 2.1, 0.25, 3.2)), C(0x9a6b42), 0.08);
    }
    // the altar where the shards are placed
    this.stone.add(new THREE.CylinderGeometry(1.6, 2, 1.2, 8), at(mat(0, 0.5, 0)), STONE);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      this.stone.add(new THREE.CylinderGeometry(0.25, 0.3, 1.6, 5), at(mat(Math.cos(a) * 3.4, 0.8, Math.sin(a) * 3.4)), STONE_D);
    }
    this.circle(best.x, best.z, 2, 1.2, y);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.circle(best.x + sx * 13, best.z + sz * 9, 1.6, 14, y);
  }

  flush(scene, materials) {
    // one mesh per settlement (and material) so frustum + shadow culling stay cheap
    const T = this.t;
    for (const [builder, material] of [[this.solid, materials.solid], [this.stone, materials.stone || materials.solid]]) {
      if (builder.empty) continue;
      const geo = builder.build();
      // contact shading: walls, posts and stalls darken toward the ground, and buildings in hollows sit in shade
      const P = geo.attributes.position, Cc = geo.attributes.color;
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
        const above = y - T.heightAt(x, z);
        const k = (0.7 + 0.3 * Math.min(1, Math.max(0, above) / 1.6)) * (0.75 + 0.25 * Math.pow(T.aoAt(x, z), 1.5));
        Cc.setXYZ(i, Cc.getX(i) * k, Cc.getY(i) * k, Cc.getZ(i) * k);
      }
      Cc.needsUpdate = true;
      const m = new THREE.Mesh(geo, material);
      m.castShadow = m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      scene.add(m);
    }
    if (!this.glow.empty) {
      const g = new THREE.Mesh(this.glow.build(), materials.glow);
      g.matrixAutoUpdate = false;
      scene.add(g);
    }
    this.solid = new GeoBuilder();
    this.stone = new GeoBuilder();
    this.glow = new GeoBuilder();
  }

  // shop signs: one texture with every sign painted on it, one mesh with a quad on both faces of each sign board
  buildSigns(scene) {
    if (!this.signs.length) return;
    const kinds = Object.keys(SHOP_KINDS), TW = 256, TH = 192;
    const cv = document.createElement('canvas'); cv.width = TW * 2; cv.height = TH * Math.ceil(kinds.length / 2);
    const x = cv.getContext('2d');
    kinds.forEach((k, i) => {
      const K = SHOP_KINDS[k], ox = (i % 2) * TW, oy = Math.floor(i / 2) * TH;
      x.fillStyle = '#' + K.sign.toString(16).padStart(6, '0'); x.fillRect(ox, oy, TW, TH);
      x.strokeStyle = '#e8d6a8'; x.lineWidth = 8; x.strokeRect(ox + 10, oy + 10, TW - 20, TH - 20);
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = '84px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif'; x.fillText(K.icon, ox + TW / 2, oy + 76);
      x.fillStyle = '#f6ecd2'; x.font = `bold ${K.name.length > 11 ? 30 : 36}px Figtree, Georgia, serif`; x.fillText(K.name.toUpperCase(), ox + TW / 2, oy + 150);
    });
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const pos = [], uv = [], v = new THREE.Vector3();
    const rows = Math.ceil(kinds.length / 2);
    for (const sgn of this.signs) {
      const i = kinds.indexOf(sgn.kind), u0 = (i % 2) / 2, u1 = u0 + 0.5, v1 = 1 - Math.floor(i / 2) / rows, v0 = v1 - 1 / rows;
      for (const side of [1, -1]) {
        // quad in the board's plane (local x across, y up), just off its face
        const q = [[-0.58, -0.46], [0.58, -0.46], [0.58, 0.46], [-0.58, -0.46], [0.58, 0.46], [-0.58, 0.46]];
        const us = [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]];
        q.forEach(([qx, qy], k) => {
          v.set(qx * side, qy, 0.07 * side).applyMatrix4(sgn.m); pos.push(v.x, v.y, v.z);
          uv.push(us[k][0], us[k][1]);
        });
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex }));
    m.matrixAutoUpdate = false;
    scene.add(m);
  }

  buildAll(scene, materials) {
    for (const town of TOWNS) { this.buildTown(town); this.flush(scene, materials); }
    // summit cairns + flags
    for (const p of PEAKS) {
      const y = p.y;
      for (let i = 0; i < 5; i++) this.solid.add(new THREE.DodecahedronGeometry(1.2 - i * 0.18, 0), mat(p.x + (i % 2) * 0.3, y + 0.5 + i * 0.75, p.z, i), i % 2 ? STONE : STONE_D);
      this.solid.add(BOX, mat(p.x, y + 5, p.z, 0, 0.15, 7, 0.15), WOOD_D);
      this.solid.add(BOX, mat(p.x + 1.1, y + 7.6, p.z, 0, 2, 1.2, 0.08), C(0xd94f4f));
      this.circle(p.x, p.z, 1.2, 4, y);
      this.flush(scene, materials);
    }
    this.saltair();
    this.flush(scene, materials);
    // pit: mining camp props on the rim
    this.mineEntrance(PIT.x + PIT.r * 0.75, PIT.z + PIT.r * 0.55, 0.9);
    this.flush(scene, materials);
    for (const w of this.windmills) { w.material = materials.solid; scene.add(w); }
    this.buildSigns(scene);
  }
}
