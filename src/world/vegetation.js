import * as THREE from 'three';
import { GeoBuilder, mat } from '../util/geo.js';
import { fbm, hash2, mulberry32, smooth, clamp } from '../util/noise.js';
import { CHUNK, MAP_SCALE } from './terrain.js';
import { TOWNS, PIT } from './towns.js';

const C = (h) => new THREE.Color(h);

// ---------- geometry for each species (local space, base at y=0) ----------
// `foliage` attribute: 1 where per-instance tint/wind applies, 0 for trunks/rock.
function finish(b, fol) {
  const g = b.build();
  g.setAttribute('foliage', new THREE.Float32BufferAttribute(fol, 1));
  return g;
}
function partBuilder() {
  const b = new GeoBuilder(); const fol = [];
  const add = (geo, m, c, f, jit = 0.06) => {
    const before = b.pos.length / 3; b.add(geo, m, c, jit);
    for (let i = before; i < b.pos.length / 3; i++) fol.push(f);
  };
  return { b, fol, add };
}

const TRUNK = C(0x6b4a2f), TRUNK_D = C(0x4d3422), WHITE_BARK = C(0xe9e4da);

export const SPECIES = {
  pine: { name: 'Pine tree', log: 'Pine logs', skill: 'woodcutting', time: 3.2, far: 'cone', farColor: C(0x2f6b3a) },
  fir: { name: 'Fir tree', log: 'Fir logs', skill: 'woodcutting', time: 3.6, far: 'cone', farColor: C(0x3a7a44) },
  aspen: { name: 'Aspen', log: 'Aspen logs', skill: 'woodcutting', time: 2.6, far: 'blob', farColor: C(0xe3c445) },
  maple: { name: 'Maple', log: 'Maple logs', skill: 'woodcutting', time: 3.0, far: 'blob', farColor: C(0xd5553a) },
  oak: { name: 'Oak tree', log: 'Oak logs', skill: 'woodcutting', time: 4.0, far: 'blob', farColor: C(0x5f9f45) },
  fruit: { name: 'Apple tree', log: 'Apples', skill: 'foraging', time: 2.0, far: 'blob', farColor: C(0x6aa84a) },
  dead: { name: 'Dead tree', log: 'Old logs', skill: 'woodcutting', time: 2.0, far: 'cone', farColor: C(0x7d6a58) },
  bush: { name: 'Berry bush', log: 'Berries', skill: 'foraging', time: 1.6, far: null, farColor: C(0x4c8a3c) },
};

// Three hand-tuned-but-seeded variants per main species, so no two neighbours look alike.
// Each crown is a few flat-shaded lobes: darker underneath, lighter on top (reads as light and depth from afar).
export const VARIANTS = { pine: 3, fir: 3, aspen: 3, maple: 3, oak: 3 };
function makeVariantGeo(type, v) {
  const { b, fol, add } = partBuilder();
  const r = mulberry32(101 + v * 17 + type.length * 7);
  const ico = (rad, d = 0) => new THREE.IcosahedronGeometry(rad, d);
  const shade = (c, k) => C(c).multiplyScalar(k);
  switch (type) {
    case 'pine': {
      const h = 0.85 + v * 0.18 + r() * 0.1, lean = (r() - 0.5) * 0.08;
      add(new THREE.CylinderGeometry(0.2, 0.36, 2.6 * h, 5), mat(0, 1.3 * h, 0), TRUNK, 0);
      const n = 4 + (v === 2 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1), rad = (2.4 - f * 1.8) * (0.9 + r() * 0.2), y = (2.0 + f * 4.6) * h;
        add(new THREE.ConeGeometry(rad, (2.6 - f * 0.9) * h, 6 + (i % 2)), mat(lean * y, y, 0, i * 0.9 + r()), shade(i % 2 ? 0x2f7040 : 0x2a6338, 0.9 + f * 0.25), 1);
      }
      break;
    }
    case 'fir': {
      const h = 0.9 + v * 0.15;
      add(new THREE.CylinderGeometry(0.18, 0.3, 2 * h, 5), mat(0, h, 0), TRUNK_D, 0);
      add(new THREE.ConeGeometry(1.7 + r() * 0.4, 6.6 * h, 6), mat(0, 4.7 * h, 0, r()), shade(0x37804a, 1.05), 1);
      add(new THREE.ConeGeometry(1.5 + r() * 0.3, 3.0 * h, 6), mat(0, 2.9 * h, 0, 0.5, 1.15, 1, 1.15), shade(0x2f7342, 0.85), 1);
      if (v === 1) add(new THREE.ConeGeometry(0.9, 2.2 * h, 6), mat(0, 7.6 * h, 0, 1), shade(0x3f8a52, 1.15), 1);
      break;
    }
    case 'aspen': {
      const h = 0.85 + v * 0.2 + r() * 0.1, lean = (r() - 0.5) * 0.12;
      add(new THREE.CylinderGeometry(0.12, 0.19, 5.4 * h, 5), mat(lean * 2.7 * h, 2.7 * h, 0, 0, 1, 1, 1, 0, -lean), WHITE_BARK, 0);
      for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.22, 0.08, 0.22), mat(lean * (0.8 + i * 1.1), 0.8 + i * 1.1, 0, i), C(0x3a3430), 0, 0);
      const top = 5.2 * h, lobes = 3 + v;
      for (let i = 0; i < lobes; i++) {
        const a = (i / lobes) * 6.28 + r(), d = i === 0 ? 0 : 0.5 + r() * 0.5, y = top - (i === 0 ? -0.2 : 0.4 + r() * 1.4);
        add(ico(i === 0 ? 1.25 : 0.7 + r() * 0.35), mat(lean * y + Math.cos(a) * d, y, Math.sin(a) * d, i, 1, 1.35, 1), shade(0xf0cf4a, 0.82 + (y / top) * 0.25), 1);
      }
      break;
    }
    case 'maple': {
      const h = 0.85 + r() * 0.3, wide = v === 2 ? 1.3 : 1;
      add(new THREE.CylinderGeometry(0.18, 0.3, 2.2 * h, 5), mat(0, 1.1 * h, 0), TRUNK, 0);
      add(new THREE.CylinderGeometry(0.08, 0.12, 1.4, 4), mat(0.5, 2.2 * h, 0, 0, 1, 1, 1, 0, -0.6), TRUNK, 0);
      const lobes = 4 + v;
      add(ico(1.5 * wide), mat(0, 3.3 * h, 0, 0, 1.15, 0.85, 1.15), shade(0xe05a38, 1.0), 1);
      for (let i = 1; i < lobes; i++) {
        const a = (i / lobes) * 6.28 + r(), d = (0.9 + r() * 0.5) * wide, y = (2.6 + r() * 1.3) * h;
        add(ico(0.75 + r() * 0.4), mat(Math.cos(a) * d, y, Math.sin(a) * d, i), shade([0xec7a3a, 0xd94a34, 0xe8663a][i % 3], 0.85 + (y / (4 * h)) * 0.25), 1);
      }
      break;
    }
    case 'oak': {
      const h = 0.85 + r() * 0.3, wide = 1 + v * 0.18;
      add(new THREE.CylinderGeometry(0.32, 0.5, 2.8 * h, 6), mat(0, 1.4 * h, 0), TRUNK, 0);
      add(new THREE.CylinderGeometry(0.12, 0.2, 1.8, 4), mat(-0.7, 2.8 * h, 0, 0, 1, 1, 1, 0, 0.7), TRUNK, 0);
      add(ico(2.0 * wide), mat(0, 4.2 * h, 0, 0, 1.15, 0.8, 1.15), shade(0x5fa346, 0.95), 1);
      const lobes = 4 + v;
      for (let i = 0; i < lobes; i++) {
        const a = (i / lobes) * 6.28 + r(), d = (1.3 + r() * 0.5) * wide, y = (3.4 + r() * 2.0) * h;
        add(ico(1.0 + r() * 0.45), mat(Math.cos(a) * d, y, Math.sin(a) * d, i), shade([0x6db24d, 0x58983f, 0x72b852][i % 3], 0.82 + (y / (5.5 * h)) * 0.28), 1);
      }
      break;
    }
  }
  return finish(b, fol);
}

function makeSpeciesGeo(type) {
  const { b, fol, add } = partBuilder();
  const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d);
  switch (type) {
    case 'pine': {
      add(new THREE.CylinderGeometry(0.22, 0.36, 2.4, 5), mat(0, 1.2, 0), TRUNK, 0);
      const tiers = [[2.3, 2.6, 2.0], [1.8, 2.4, 3.6], [1.25, 2.2, 5.1], [0.7, 1.6, 6.4]];
      tiers.forEach(([r, h, y], i) => add(new THREE.ConeGeometry(r, h, 7), mat(0, y, 0, i * 0.7), i % 2 ? C(0x2f7040) : C(0x2a6338), 1));
      break;
    }
    case 'fir': {
      add(new THREE.CylinderGeometry(0.2, 0.3, 2, 5), mat(0, 1, 0), TRUNK_D, 0);
      add(new THREE.ConeGeometry(1.9, 6.4, 6), mat(0, 4.6, 0), C(0x37804a), 1);
      add(new THREE.ConeGeometry(1.4, 3.0, 6), mat(0, 3.0, 0, 0.5, 1.15, 1, 1.15), C(0x2f7342), 1);
      break;
    }
    case 'aspen': {
      add(new THREE.CylinderGeometry(0.13, 0.2, 5.2, 5), mat(0, 2.6, 0), WHITE_BARK, 0);
      for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.22, 0.08, 0.22), mat(0, 0.8 + i * 1.1, 0, i), C(0x3a3430), 0, 0);
      add(ico(1.3), mat(0, 5.4, 0, 0, 1, 1.5, 1), C(0xf0cf4a), 1);
      add(ico(0.9), mat(0.6, 4.4, 0.3, 1, 1, 1.2, 1), C(0xe6b83c), 1);
      add(ico(0.8), mat(-0.5, 4.6, -0.4, 2), C(0xf3d65a), 1);
      break;
    }
    case 'maple': {
      add(new THREE.CylinderGeometry(0.18, 0.3, 2.2, 5), mat(0, 1.1, 0), TRUNK, 0);
      add(new THREE.CylinderGeometry(0.08, 0.12, 1.4, 4), mat(0.5, 2.2, 0, 0, 1, 1, 1, 0, -0.6), TRUNK, 0);
      add(ico(1.5), mat(0, 3.2, 0, 0, 1.15, 0.9, 1.15), C(0xe05a38), 1);
      add(ico(1.0), mat(1.0, 2.8, 0.4, 1), C(0xec7a3a), 1);
      add(ico(0.95), mat(-0.8, 2.9, -0.5, 2), C(0xd94a34), 1);
      break;
    }
    case 'oak': {
      add(new THREE.CylinderGeometry(0.32, 0.5, 2.8, 6), mat(0, 1.4, 0), TRUNK, 0);
      add(new THREE.CylinderGeometry(0.12, 0.2, 1.8, 4), mat(-0.7, 2.8, 0, 0, 1, 1, 1, 0, 0.7), TRUNK, 0);
      add(ico(2.1), mat(0, 4.2, 0, 0, 1.15, 0.85, 1.15), C(0x5fa346), 1);
      add(ico(1.4), mat(1.5, 3.6, 0.5, 1), C(0x6db24d), 1);
      add(ico(1.3), mat(-1.4, 3.8, -0.6, 2), C(0x58983f), 1);
      add(ico(1.2), mat(0.2, 5.3, -0.3, 3), C(0x72b852), 1);
      break;
    }
    case 'fruit': {
      add(new THREE.CylinderGeometry(0.16, 0.26, 1.6, 5), mat(0, 0.8, 0), TRUNK, 0);
      add(ico(1.35), mat(0, 2.3, 0, 0, 1.2, 0.9, 1.2), C(0x63a845), 1);
      const rng = mulberry32(5);
      for (let i = 0; i < 9; i++) {
        const a = rng() * 6.28, yy = 1.8 + rng() * 1.2;
        add(new THREE.BoxGeometry(0.28, 0.28, 0.28), mat(Math.cos(a) * 1.45, yy, Math.sin(a) * 1.45, a), C(0xd8352c), 0, 0);
      }
      break;
    }
    case 'dead': {
      add(new THREE.CylinderGeometry(0.15, 0.35, 4.2, 5), mat(0, 2.1, 0), C(0x7d6a58), 0);
      add(new THREE.CylinderGeometry(0.06, 0.12, 2, 4), mat(0.6, 3.2, 0, 0, 1, 1, 1, 0, -0.8), C(0x7d6a58), 0);
      add(new THREE.CylinderGeometry(0.05, 0.1, 1.6, 4), mat(-0.5, 2.6, 0.2, 1, 1, 1, 1, 0, 0.9), C(0x6e5c4c), 0);
      break;
    }
    case 'bush': {
      add(ico(0.9), mat(0, 0.6, 0, 0, 1.3, 0.8, 1.3), C(0x4c8a3c), 1);
      add(ico(0.6), mat(0.6, 0.6, 0.3, 1), C(0x569843), 1);
      const rng = mulberry32(9);
      for (let i = 0; i < 6; i++) {
        const a = rng() * 6.28;
        add(new THREE.BoxGeometry(0.2, 0.2, 0.2), mat(Math.cos(a) * 1.05, 0.5 + rng() * 0.5, Math.sin(a) * 1.05, a), C(0x5a3fb8), 0, 0);
      }
      break;
    }
  }
  return finish(b, fol);
}

export const ORES = {
  stone: { name: 'Rock', item: 'Stone', color: C(0x9a948c), time: 2.4 },
  copper: { name: 'Copper vein', item: 'Copper ore', color: C(0xd8813c), time: 2.8 },
  tin: { name: 'Tin vein', item: 'Tin ore', color: C(0xcfd6d8), time: 2.8 },
  iron: { name: 'Iron vein', item: 'Iron ore', color: C(0x9b4a32), time: 3.6 },
  coal: { name: 'Coal seam', item: 'Coal', color: C(0x2a2a2e), time: 3.8 },
  silver: { name: 'Silver vein', item: 'Silver ore', color: C(0xf2f4ff), time: 4.4 },
  gold: { name: 'Gold vein', item: 'Gold ore', color: C(0xffcf3a), time: 5.0 },
};

function makeRockGeo(withOre) {
  const { b, fol, add } = partBuilder();
  const rock = C(0x8f8a83);
  add(new THREE.DodecahedronGeometry(1.2, 0), mat(0, 0.6, 0, 0.3, 1.3, 0.85, 1.1), rock, 0, 0.12);
  add(new THREE.DodecahedronGeometry(0.75, 0), mat(0.9, 0.4, 0.5, 1.2, 1, 0.8, 1), C(0x7d7872), 0, 0.12);
  if (withOre) {
    const rng = mulberry32(21);
    for (let i = 0; i < 7; i++) {
      const a = rng() * 6.28, r = 0.9 + rng() * 0.4;
      add(new THREE.OctahedronGeometry(0.22 + rng() * 0.15, 0), mat(Math.cos(a) * r, 0.5 + rng() * 0.7, Math.sin(a) * r * 0.8, a, 1, 1.5, 1), C(0xffffff), 1, 0);
    }
  }
  return finish(b, fol);
}

function makeFarGeo(kind) {
  const { b, fol, add } = partBuilder();
  if (kind === 'cone') add(new THREE.ConeGeometry(2.0, 6.5, 5), mat(0, 3.9, 0), C(0xffffff), 1, 0);
  else add(new THREE.IcosahedronGeometry(1.9, 0), mat(0, 3.6, 0, 0, 1, 0.9, 1), C(0xffffff), 1, 0);
  return finish(b, fol);
}

// Material with wind sway on foliage and instance tint only on foliage.
export function makeVegMaterial(uniforms, wind = true) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uniforms.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float foliage;\nuniform float uTime;')
      .replace('#include <color_vertex>', `
        vColor = vec3(1.0);
        vColor *= color;
        #ifdef USE_INSTANCING_COLOR
          vColor *= mix(vec3(1.0), instanceColor, foliage);
        #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${wind ? `
        #ifdef USE_INSTANCING
          vec3 ip = instanceMatrix[3].xyz;
          float ph = ip.x * 0.11 + ip.z * 0.07;
          float sw = foliage * max(position.y - 1.0, 0.0) * 0.045;
          transformed.x += sin(uTime * 1.7 + ph) * sw;
          transformed.z += cos(uTime * 1.3 + ph * 1.3) * sw * 0.7;
        #endif` : ''}`);
  };
  return m;
}

// ------------------------------------------------------------------ placement
// a tree/rock's original placement (kept per batch in mesh.userData.orig)
const origOf = (mesh, i) => new THREE.Matrix4().fromArray(mesh.userData.orig, i * 16);

export class Vegetation {
  constructor(terrain, colliders, uniforms) {
    this.t = terrain;
    this.colliders = colliders;
    this.uniforms = uniforms;
    this.nodes = [];        // every harvestable thing in the world
    this.nodeGrid = new Map();
    this.chunks = new Map(); // key -> { cx, cz, near: [meshes], far: [meshes], rocks: [meshes] }
    this.mat = makeVegMaterial(uniforms, true);
    this.rockMat = makeVegMaterial(uniforms, false);
    this.geos = {};
    for (const k of Object.keys(SPECIES)) this.geos[k] = makeSpeciesGeo(k);
    for (const [k, n] of Object.entries(VARIANTS)) for (let v = 0; v < n; v++) this.geos[`${k}:${v}`] = makeVariantGeo(k, v);
    this.rockGeo = makeRockGeo(false);
    this.oreGeo = makeRockGeo(true);
    this.farGeo = { cone: makeFarGeo('cone'), blob: makeFarGeo('blob') };
    this.stumpGeo = (() => {
      const { b, fol, add } = partBuilder();
      add(new THREE.CylinderGeometry(0.35, 0.42, 0.55, 6), mat(0, 0.27, 0), TRUNK, 0);
      add(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 6), mat(0, 0.56, 0), C(0xd9b98a), 0);
      return finish(b, fol);
    })();
    this.rubbleGeo = (() => {
      const { b, fol, add } = partBuilder();
      add(new THREE.DodecahedronGeometry(0.7, 0), mat(0, 0.25, 0, 0.3, 1.4, 0.5, 1.1), C(0x7a756f), 0, 0.12);
      return finish(b, fol);
    })();
  }

  chunkKey(x, z) {
    const size = CHUNK * this.t.cx;
    return Math.floor((x + this.t.W / 2) / size) + ',' + Math.floor((z + this.t.D / 2) / (CHUNK * this.t.cz));
  }

  addNode(n) {
    n.id = this.nodes.length;
    n.alive = true;
    this.nodes.push(n);
    const k = Math.floor(n.x / 12) + ',' + Math.floor(n.z / 12);
    let a = this.nodeGrid.get(k); if (!a) this.nodeGrid.set(k, (a = [])); a.push(n);
    return n;
  }

  nearestNode(x, z, maxD) {
    let best = null, bd = maxD;
    const ci = Math.floor(x / 12), cj = Math.floor(z / 12);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const a = this.nodeGrid.get((ci + di) + ',' + (cj + dj));
      if (!a) continue;
      for (const n of a) {
        if (!n.alive) continue;
        const d = Math.hypot(n.x - x, n.z - z) - n.radius;
        if (d < bd) { bd = d; best = n; }
      }
    }
    return best;
  }

  place() {
    const t = this.t, rng = mulberry32(2024);
    const pending = []; // {species, x, z, s, rot, tint}
    const rocks = [];
    const S = 5.2;
    const ghostTowns = TOWNS.filter((tw) => tw.type === 'ghost');
    for (let z = -t.D / 2 + 3; z < t.D / 2 - 3; z += S) {
      for (let x = -t.W / 2 + 3; x < t.W / 2 - 3; x += S) {
        const px = x + (hash2(Math.floor(x * 3), Math.floor(z * 7)) - 0.5) * S * 0.9;
        const pz = z + (hash2(Math.floor(z * 5), Math.floor(x * 11)) - 0.5) * S * 0.9;
        const i = Math.round(t.gx(px)), j = Math.round(t.gz(pz));
        const k = t.idx(i, j);
        if (t.water[k] || t.noTree[k] || t.shore[k] || t.plaza[k] || t.field[k]) continue;
        const y = t.heightAt(px, pz);
        const m = t.yToM(y);
        const slope = t.slopeAtCell(i, j);
        const n1 = fbm(px * 0.006, pz * 0.006, 3);
        const n2 = fbm(px * 0.03 + 9, pz * 0.03 - 4, 2);
        const e = m + n1 * 120;
        const r = rng();
        // boulders everywhere it's rocky
        if (slope > 0.45 && r < 0.035 + smooth(0.6, 1.2, slope) * 0.04) {
          rocks.push({ x: px, z: pz, s: 0.6 + rng() * 1.2, ore: null });
          continue;
        }
        if (slope > 0.95) continue;
        let p = 0, species = 'oak';
        if (e < 1500) { p = 0.028; species = r < 0.008 ? 'bush' : 'oak'; }
        else if (e < 1750) { p = 0.09; species = n2 > 0.1 ? 'maple' : n2 < -0.3 ? 'bush' : 'oak'; }
        else if (e < 2150) { p = 0.32; species = n2 > 0.05 ? 'maple' : n2 < -0.35 ? 'bush' : n2 < -0.1 ? 'oak' : 'aspen'; }
        else if (e < 2900) { p = 0.5; species = n1 > 0.15 && n2 > -0.2 ? 'aspen' : n2 > 0.25 ? 'fir' : 'pine'; }
        else if (e < 3150) { p = 0.12; species = n2 > 0 ? 'fir' : 'pine'; }
        else continue;
        // groves and meadows: trees gather where this noise is high and leave open ground elsewhere
        p *= smooth(-0.15, 0.35, fbm(px * 0.01 + 77, pz * 0.01, 2)) * 1.5 + 0.06;
        p *= 1 - smooth(0.55, 0.95, slope) * 0.7;
        for (const g of ghostTowns) if (Math.hypot(px - g.x, pz - g.z) < g.r + 30) { species = 'dead'; p = Math.max(p, 0.05); }
        if (rng() > p) {
          if (rng() < 0.004 && m > 1500) rocks.push({ x: px, z: pz, s: 0.7 + rng() * 0.8, ore: null });
          continue;
        }
        const big = species === 'pine' || species === 'fir' ? 0.85 + rng() * 0.8 : 0.75 + rng() * 0.65;
        const v = Math.floor(rng() * 3);
        pending.push({ species, x: px, z: pz, s: big, rot: rng() * 6.28, tint: 0.82 + rng() * 0.32, hue: rng(), v });
        // a younger tree of the same kind often grows beside it, which makes natural clumps
        if (species !== 'dead' && species !== 'bush' && rng() < 0.38) {
          const a = rng() * 6.28, d = 1.8 + rng() * 1.6, sx = px + Math.cos(a) * d, sz = pz + Math.sin(a) * d;
          const kk = t.idx(Math.round(t.gx(sx)), Math.round(t.gz(sz)));
          if (t.inBounds(sx, sz) && !t.water[kk] && !t.noTree[kk] && !t.shore[kk] && !t.plaza[kk] && !t.field[kk] && !t.road[kk])
            pending.push({ species, x: sx, z: sz, s: big * (0.5 + rng() * 0.3), rot: rng() * 6.28, tint: 0.85 + rng() * 0.3, hue: rng(), v: (v + 1) % 3 });
        }
      }
    }
    // orchards: neat rows of fruit trees on orchard field cells
    for (let j = 0; j < t.N; j += 1) for (let i = 0; i < t.N; i += 1) {
      const k = t.idx(i, j);
      if (t.field[k] !== 4 || (i + j) % 2) continue;
      pending.push({ species: 'fruit', x: t.wx(i), z: t.wz(j), s: 0.9 + rng() * 0.2, rot: rng() * 6.28, tint: 0.9 + rng() * 0.2, hue: 0.5 });
    }
    // ore veins: clustered around mining camps, the great pit, and scattered in the high country
    const oreAt = (cx, cz, count, spread, kinds, cycle = false, minD = 4) => {
      for (let q = 0; q < count; q++) {
        const a = rng() * 6.28, d = minD + rng() * spread;
        const px = cx + Math.cos(a) * d, pz = cz + Math.sin(a) * d;
        if (!t.inBounds(px, pz) || t.waterLevelAt(px, pz) > -Infinity) continue;
        const kk = t.idx(Math.round(t.gx(px)), Math.round(t.gz(pz)));
        if (t.road[kk] || t.plaza[kk]) continue;
        rocks.push({ x: px, z: pz, s: 0.9 + rng() * 0.4, ore: cycle ? kinds[q % kinds.length] : kinds[Math.floor(rng() * kinds.length)] });
      }
    };
    for (const tw of TOWNS) {
      if (tw.type === 'mining') oreAt(tw.mine ? tw.mine.x : tw.x, tw.mine ? tw.mine.z : tw.z, 14, 26, tw.name === 'Copperton' ? ['copper', 'copper', 'tin'] : ['silver', 'iron', 'coal', 'tin', 'stone']);
      else if (tw.type === 'ghost') oreAt(tw.x, tw.z, 6, 40, tw.name === 'Mercur' ? ['gold', 'gold', 'silver'] : ['stone', 'coal', 'iron']);
      // every town gets copper + tin close by so new players can make bronze anywhere
      else oreAt(tw.x, tw.z, 6, 22, ['copper', 'tin', 'copper', 'tin', 'stone', 'copper'], true, tw.r + 8);
    }
    oreAt(PIT.x, PIT.z, 40, PIT.r * 0.8, ['copper', 'copper', 'copper', 'iron', 'gold', 'silver']);
    for (let q = 0; q < 500 * MAP_SCALE * MAP_SCALE; q++) {   // same number per square unit on any map size
      const px = (rng() - 0.5) * t.W * 0.98, pz = (rng() - 0.5) * t.D * 0.98;
      const m = t.yToM(t.heightAt(px, pz));
      if (m < 1700 || t.waterLevelAt(px, pz) > -Infinity) continue;
      const kinds = m > 2800 ? ['silver', 'gold', 'iron', 'coal'] : m > 2200 ? ['iron', 'coal', 'tin', 'copper'] : ['copper', 'tin', 'stone'];
      rocks.push({ x: px, z: pz, s: 1 + rng() * 0.3, ore: kinds[Math.floor(rng() * kinds.length)] });
    }
    // berry bushes are a bit rare, make them harvestable; everything gets a node
    // nothing grows out of a building: drop trees and boulders whose trunk or canopy would poke through a house,
    // shop, church, wall, well or post (towns are planned on a grid of terrain cells, but houses sit on exact footprints)
    const C0 = this.colliders, clear = (o, m) => {
      for (const c of C0.near(o.x, o.z)) {
        if (c.off) continue;
        if (c.type === 0) { if (Math.hypot(o.x - c.x, o.z - c.z) < c.r + m * 0.8) return false; continue; }   // wells, posts, statues
        if (c.h < 2) continue;
        const [lx, lz] = C0.toLocal(c, o.x, o.z);
        if (Math.abs(lx) < c.hw + m && Math.abs(lz) < c.hd + m) return false;
      }
      return true;
    };
    const nT = pending.length, nR = rocks.length;
    const trees = pending.filter((tr) => clear(tr, (tr.species === 'bush' ? 0.9 : tr.species === 'pine' || tr.species === 'fir' ? 1.3 : 1.8) * tr.s));
    const stones = rocks.filter((r) => clear(r, 1.2 * r.s));
    this.cleared = { trees: nT - trees.length, rocks: nR - stones.length };
    this.buildChunks(trees, stones);
  }

  buildChunks(trees, rocks) {
    const t = this.t, mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const pos = new THREE.Vector3(), scl = new THREE.Vector3(), col = new THREE.Color();
    const byChunk = new Map();
    const bucket = (k) => { let b = byChunk.get(k); if (!b) byChunk.set(k, (b = { trees: [], rocks: [] })); return b; };
    for (const tr of trees) bucket(this.chunkKey(tr.x, tr.z)).trees.push(tr);
    for (const r of rocks) bucket(this.chunkKey(r.x, r.z)).rocks.push(r);
    this.total = { trees: trees.length, rocks: rocks.length };

    for (const [key, data] of byChunk) {
      const [ci, cj] = key.split(',').map(Number);
      const chunk = {
        key, near: [], far: [], rocks: [],
        cx: (ci + 0.5) * CHUNK * t.cx - t.W / 2, cz: (cj + 0.5) * CHUNK * t.cz - t.D / 2, state: -1,
      };
      // trees by species
      const groups = {};
      for (const tr of data.trees) (groups[VARIANTS[tr.species] ? `${tr.species}:${this.low ? 0 : tr.v ?? 0}` : tr.species] ||= []).push(tr);
      const farGroups = { cone: [], blob: [] };
      for (const [gk, list] of Object.entries(groups)) {
        const sp = gk.split(':')[0];
        const im = new THREE.InstancedMesh(this.geos[gk], this.mat, list.length);
        if (!this.geos[gk].boundingBox) this.geos[gk].computeBoundingBox();
        const treeH = this.geos[gk].boundingBox.max.y;
        list.forEach((tr, idx) => {
          const y = t.heightAt(tr.x, tr.z) - 0.25;
          q.setFromAxisAngle(up, tr.rot);
          const sy = tr.s * (0.9 + (tr.hue - 0.5) * 0.2);
          im.setMatrixAt(idx, mtx.compose(pos.set(tr.x, y, tr.z), q, scl.set(tr.s, sy, tr.s)));
          // tint: brightness + a touch of hue drift
          tr.tint *= 0.6 + 0.4 * Math.pow(t.aoAt(tr.x, tr.z), 1.6);   // trees in gullies sit in shade
          col.setRGB(tr.tint, tr.tint, tr.tint);
          if (sp === 'maple') col.setRGB(tr.tint * 1.05, tr.tint * (0.75 + tr.hue * 0.5), tr.tint * 0.8);
          if (sp === 'aspen') col.setRGB(tr.tint, tr.tint * (0.85 + tr.hue * 0.25), tr.tint * (0.6 + tr.hue * 0.5));
          if (sp === 'oak') col.setRGB(tr.tint * (0.9 + tr.hue * 0.2), tr.tint, tr.tint * 0.9);
          im.setColorAt(idx, col);
          const info = SPECIES[sp];
          const node = this.addNode({ kind: 'tree', type: sp, x: tr.x, y, z: tr.z, radius: 0.5 * tr.s, mesh: im, inst: idx, farMesh: null, farInst: -1, chunk });
          node.collider = this.colliders.addCircle(tr.x, tr.z, sp === 'bush' ? 0.7 * tr.s : 0.42 * tr.s);
          node.collider.node = node;   // lets the truck knock trees over (game/vehicles.js)
          node.collider.base = y + 0.25; node.collider.top = y + treeH * sy * 0.95;   // fly over the treetops
          if (info.far) farGroups[info.far].push({ tr, node, color: info.farColor.clone().multiplyScalar(tr.tint) });
        });
        im.instanceMatrix.needsUpdate = true;
        im.userData.orig = im.instanceMatrix.array.slice();
        im.computeBoundingSphere();
        im.castShadow = true; im.receiveShadow = true;
        im.visible = false;
        chunk.near.push(im);
      }
      for (const [kind, list] of Object.entries(farGroups)) {
        if (!list.length) continue;
        const fm = new THREE.InstancedMesh(this.farGeo[kind], this.rockMat, list.length);
        list.forEach(({ tr, node, color }, idx) => {
          q.setFromAxisAngle(up, tr.rot);
          fm.setMatrixAt(idx, mtx.compose(pos.set(tr.x, node.y, tr.z), q, scl.set(tr.s, tr.s, tr.s)));
          if (tr.species === 'maple') color.lerp(new THREE.Color(0xf0a040), tr.hue * 0.6);
          fm.setColorAt(idx, color);
          node.farMesh = fm; node.farInst = idx;
        });
        fm.userData.orig = fm.instanceMatrix.array.slice();
        fm.computeBoundingSphere();
        fm.visible = false;
        chunk.far.push(fm);
      }
      // rocks
      const plain = data.rocks.filter((r) => !r.ore), ore = data.rocks.filter((r) => r.ore);
      for (const [list, geo] of [[plain, this.rockGeo], [ore, this.oreGeo]]) {
        if (!list.length) continue;
        const im = new THREE.InstancedMesh(geo, this.rockMat, list.length);
        list.forEach((r, idx) => {
          const n = t.normalAt(r.x, r.z, new THREE.Vector3());
          q.setFromUnitVectors(up, n).multiply(new THREE.Quaternion().setFromAxisAngle(up, hash2(idx, r.x | 0) * 6.28));
          const y = t.heightAt(r.x, r.z) - 0.2 * r.s;
          im.setMatrixAt(idx, mtx.compose(pos.set(r.x, y, r.z), q, scl.set(r.s, r.s, r.s)));
          im.setColorAt(idx, r.ore ? ORES[r.ore].color : col.setRGB(1, 1, 1));
          const type = r.ore || 'stone';
          const node = this.addNode({ kind: 'rock', type, x: r.x, y, z: r.z, radius: 1.1 * r.s, mesh: im, inst: idx, chunk, size: r.s });
          node.collider = this.colliders.addCircle(r.x, r.z, 1.1 * r.s);
          node.collider.base = t.heightAt(r.x, r.z); node.collider.top = y + 1.45 * r.s;   // rocks have a top: rides can jump over / land on them
        });
        im.instanceMatrix.needsUpdate = true;
        im.userData.orig = im.instanceMatrix.array.slice();
        im.computeBoundingSphere();
        im.castShadow = im.receiveShadow = true;
        im.visible = false;
        chunk.rocks.push(im);
      }
      this.chunks.set(key, chunk);
    }
    // stumps / rubble pools for depleted nodes
    this.stumps = new THREE.InstancedMesh(this.stumpGeo, this.rockMat, 400);
    this.rubble = new THREE.InstancedMesh(this.rubbleGeo, this.rockMat, 400);
    for (const p of [this.stumps, this.rubble]) { p.count = 0; p.frustumCulled = false; p.castShadow = p.receiveShadow = true; }
  }

  addTo(scene) {
    // one group per chunk: a chunk that's entirely out of range is a single hidden object, so the renderer doesn't
    // walk its meshes every frame (that walk was most of the frame on the 2x map). Nothing here ever moves.
    for (const c of this.chunks.values()) {
      c.group = new THREE.Group();
      c.group.matrixAutoUpdate = false; c.group.matrixWorldAutoUpdate = false; c.group.visible = false;
      for (const m of [...c.near, ...c.far, ...c.rocks]) { m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; c.group.add(m); }
      scene.add(c.group);
    }
    scene.add(this.stumps, this.rubble);
  }

  // distance based LOD: near = full trees with shadows, far = simple shapes
  update(px, pz) {
    const NEAR = 230, FAR = 1150, ROCK = 520;
    for (const c of this.chunks.values()) {
      const d = Math.max(0, Math.hypot(c.cx - px, c.cz - pz) - 135);
      const s = d < NEAR ? 0 : d < FAR ? 1 : 2;
      for (const m of c.rocks) m.visible = d < ROCK;
      if (c.group) c.group.visible = s < 2 || d < ROCK;
      if (s === c.state) continue;
      c.state = s;
      for (const m of c.near) m.visible = s === 0;
      for (const m of c.far) m.visible = s === 1;
    }
  }

  // ---- harvesting hooks ----
  deplete(node) {
    node.alive = false;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    node.mesh.setMatrixAt(node.inst, zero);
    node.mesh.instanceMatrix.needsUpdate = true;
    if (node.farMesh) { node.farMesh.setMatrixAt(node.farInst, zero); node.farMesh.instanceMatrix.needsUpdate = true; }
    if (node.collider && node.kind === 'tree') node.collider.r *= 0.9;
    const bushy = node.kind === 'tree' && (node.type === 'bush' || node.type === 'fruit');
    if (node.collider?.top !== undefined && !bushy) { node.collider.fullTop ??= node.collider.top; node.collider.top = node.collider.base + (node.kind === 'rock' ? 0.25 : 0.6); }   // rubble / stump: low
    const pool = node.kind === 'tree' ? this.stumps : this.rubble;
    if (node.kind === 'tree' && (node.type === 'bush' || node.type === 'fruit')) {
      // bushes/fruit trees stay, they just lose their fruit
      node.mesh.setMatrixAt(node.inst, origOf(node.mesh, node.inst).scale(new THREE.Vector3(0.85, 0.8, 0.85)));
      node.mesh.instanceMatrix.needsUpdate = true;
      if (node.farMesh) { node.farMesh.setMatrixAt(node.farInst, origOf(node.farMesh, node.farInst)); }
      return;
    }
    const slot = pool.count < 400 ? pool.count++ : Math.floor(Math.random() * 400);
    const s = node.kind === 'tree' ? node.radius * 2 : node.size;
    pool.setMatrixAt(slot, new THREE.Matrix4().compose(new THREE.Vector3(node.x, node.y + 0.1, node.z), new THREE.Quaternion(), new THREE.Vector3(s, s, s)));
    pool.instanceMatrix.needsUpdate = true;
    node.poolSlot = slot; node.pool = pool;
  }

  respawn(node) {
    node.alive = true;
    if (node.collider?.fullTop !== undefined) node.collider.top = node.collider.fullTop;
    node.mesh.setMatrixAt(node.inst, origOf(node.mesh, node.inst));
    node.mesh.instanceMatrix.needsUpdate = true;
    if (node.farMesh) { node.farMesh.setMatrixAt(node.farInst, origOf(node.farMesh, node.farInst)); node.farMesh.instanceMatrix.needsUpdate = true; }
    if (node.pool) {
      node.pool.setMatrixAt(node.poolSlot, new THREE.Matrix4().makeScale(0, 0, 0));
      node.pool.instanceMatrix.needsUpdate = true;
      node.pool = null;
    }
  }
}
