import * as THREE from 'three';
import { WINTER, SNOW_LINE } from './winter.js';
import { fbm, hash2, clamp, smooth } from '../util/noise.js';

// World scale: 1 unit = 32 real meters horizontally at MAP_SCALE 1 (was 40 until 2026-11-28: the map grew 1.25x),
// heights exaggerated for drama. Saves remember the scale they were made at (save.mpu) and are moved to the same real
// place on load, so changing MAP_SCALE either way keeps everyone where they were.
// MAP_SCALE: how much bigger the whole land is (towns and buildings stay the same size). 1 = the classic map.
// 2 = twice as big each way, built from its own finer elevation data in public/data-x2 (tools/fetch_dem.py with
// DEM_OUT=data-x2 DEM_GRID=1280). To go back: set it to 1. A URL ?mapscale=1|2 overrides it for testing.
const _ms = typeof location !== 'undefined' && new URLSearchParams(location.search).get('mapscale');
export const MAP_SCALE = _ms === '1' || _ms === '2' ? +_ms : 2;
export const M_PER_UNIT = 32 / MAP_SCALE;
export const DATA_DIR = MAP_SCALE === 1 ? 'data' : `data-x${MAP_SCALE}`;
export const VEX = 2.2;
export const BASE_M = 1268; // lowest point (Great Salt Lake shore)
export const CHUNK = 32;
const _edge = new THREE.Color();    // cells per terrain chunk

const C = (hex) => new THREE.Color(hex);
export const PAL = {
  grass: C(0x86b85e), grassLight: C(0xa0c86a), grassDry: C(0xc4bf6c), meadow: C(0x8fcf5e),
  sage: C(0x9fae78), sageDark: C(0x7f9364),   // sagebrush on the dry lower slopes, very Utah
  foothill: C(0x92ad55), scrubOrange: C(0xd8913f), scrubRed: C(0xc85a3c), scrubGold: C(0xe0b648),
  forest: C(0x4e8c3f), forestDark: C(0x3c7038), alpine: C(0x86a85a),
  rock: C(0x948f88), rockDark: C(0x6f6a67), rockWarm: C(0xa58e76), snow: C(0xf3f6fb),
  sand: C(0xe7d59c), salt: C(0xf1efe6), lakebed: C(0xbfae82), saltbed: C(0xd9d3bf),
  road: C(0xc79d66), roadDark: C(0xa98152), cobble: C(0xbcae98), cobbleDark: C(0x9d907e),
  pitA: C(0xc07a48), pitB: C(0x9c7a62),
  wheat: C(0xe2c85e), crop: C(0x86c24c), plowed: C(0xa9794c), orchard: C(0x6fae4a),
};

export class Terrain {
  constructor(meta, heightsM, waterMask) {
    this.meta = meta;
    this.N = meta.grid;
    const N = this.N;
    const kmPerLon = 111.32 * Math.cos(((meta.latMin + meta.latMax) / 2) * Math.PI / 180);
    this.W = ((meta.lonMax - meta.lonMin) * kmPerLon * 1000) / M_PER_UNIT;
    this.D = ((meta.latMax - meta.latMin) * 111.32 * 1000) / M_PER_UNIT;
    this.cx = this.W / (N - 1);
    this.cz = this.D / (N - 1);
    this.h = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) this.h[i] = this.mToY(heightsM[i]);
    this.water = waterMask; // 0 land, 1 Utah Lake, 2 Great Salt Lake
    this.utahLevel = this.mToY(meta.utahLakeLevel);
    this.gslLevel = this.mToY(meta.gslLevel);
    // the baked lakebeds are only ~20 m deep; exaggerate so water reads as water
    for (let i = 0; i < N * N; i++) {
      const w = waterMask[i];
      if (!w) continue;
      const lvl = w === 1 ? this.utahLevel : this.gslLevel;
      this.h[i] = lvl - Math.max(lvl - this.h[i], 0.05) * (w === 1 ? 6 : 4);
    }
    // per-vertex flags written by towns/roads before meshing
    this.road = new Uint8Array(N * N);
    this.plaza = new Uint8Array(N * N);   // 1 = cobble town ground
    this.field = new Uint8Array(N * N);   // 1 wheat, 2 crop, 3 plowed, 4 orchard
    this.noTree = new Uint8Array(N * N);
    this.lawn = new Uint8Array(N * N);    // 1 = inside a town: short, mowed grass
    this.chunks = [];
  }

  mToY(m) { return ((m - BASE_M) / M_PER_UNIT) * VEX; }
  yToM(y) { return (y / VEX) * M_PER_UNIT + BASE_M; }

  latLonToWorld(lat, lon) {
    const m = this.meta;
    return {
      x: ((lon - m.lonMin) / (m.lonMax - m.lonMin)) * this.W - this.W / 2,
      z: ((m.latMax - lat) / (m.latMax - m.latMin)) * this.D - this.D / 2,
    };
  }
  worldToLatLon(x, z) {
    const m = this.meta;
    return {
      lon: m.lonMin + ((x + this.W / 2) / this.W) * (m.lonMax - m.lonMin),
      lat: m.latMax - ((z + this.D / 2) / this.D) * (m.latMax - m.latMin),
    };
  }
  // grid coordinates (fractional)
  gx(x) { return (x + this.W / 2) / this.cx; }
  gz(z) { return (z + this.D / 2) / this.cz; }
  wx(i) { return i * this.cx - this.W / 2; }
  wz(j) { return j * this.cz - this.D / 2; }
  idx(i, j) { return j * this.N + i; }
  H(i, j) {
    const N = this.N;
    i = i < 0 ? 0 : i >= N ? N - 1 : i; j = j < 0 ? 0 : j >= N ? N - 1 : j;
    return this.h[j * N + i];
  }
  inBounds(x, z) { return Math.abs(x) < this.W / 2 - 1 && Math.abs(z) < this.D / 2 - 1; }

  // Exactly matches the triangulation used for the mesh.
  heightAt(x, z) {
    const gx = clamp(this.gx(x), 0, this.N - 1.001), gz = clamp(this.gz(z), 0, this.N - 1.001);
    const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
    const h00 = this.H(i, j), h10 = this.H(i + 1, j), h01 = this.H(i, j + 1), h11 = this.H(i + 1, j + 1);
    return fx >= fz ? h00 + fx * (h10 - h00) + fz * (h11 - h10) : h00 + fz * (h01 - h00) + fx * (h11 - h01);
  }
  normalAt(x, z, out = new THREE.Vector3()) {
    const e = 1.0;
    const hl = this.heightAt(x - e, z), hr = this.heightAt(x + e, z);
    const hd = this.heightAt(x, z - e), hu = this.heightAt(x, z + e);
    return out.set(hl - hr, 2 * e, hd - hu).normalize();
  }
  waterLevelAt(x, z) {
    const i = Math.round(this.gx(x)), j = Math.round(this.gz(z));
    if (i < 0 || j < 0 || i >= this.N || j >= this.N) return -Infinity;
    // check a small neighbourhood so shallow shore cells still count
    let w = 0;
    for (let dj = -1; dj <= 1 && !w; dj++) for (let di = -1; di <= 1 && !w; di++) {
      const ii = i + di, jj = j + dj;
      if (ii >= 0 && jj >= 0 && ii < this.N && jj < this.N) w = this.water[jj * this.N + ii];
    }
    return w === 1 ? this.utahLevel : w === 2 ? this.gslLevel : -Infinity;
  }
  slopeAtCell(i, j) {
    const dx = (this.H(i + 1, j) - this.H(i - 1, j)) / (2 * this.cx);
    const dz = (this.H(i, j + 1) - this.H(i, j - 1)) / (2 * this.cz);
    return Math.sqrt(dx * dx + dz * dz); // rise over run
  }

  // Flatten terrain toward a target height inside a radius (towns, plazas)
  flatten(x, z, radius, target, falloff = 0.5) {
    const r = radius / this.cx + 2;
    const ci = this.gx(x), cj = this.gz(z);
    for (let j = Math.floor(cj - r); j <= Math.ceil(cj + r); j++) {
      for (let i = Math.floor(ci - r); i <= Math.ceil(ci + r); i++) {
        if (i < 0 || j < 0 || i >= this.N || j >= this.N) continue;
        const d = Math.hypot(this.wx(i) - x, this.wz(j) - z);
        const t = 1 - smooth(radius * (1 - falloff), radius, d);
        if (t <= 0) continue;
        const k = this.idx(i, j);
        if (this.water[k]) continue;
        this.h[k] = this.h[k] + (target - this.h[k]) * t;
      }
    }
  }

  // ---------- colouring ----------
  faceColor(x, z, y, ny, flags, out) {
    const m = this.yToM(y);
    const slope = 1 - ny; // 0 flat .. ~1 cliff
    const n1 = fbm(x * 0.004, z * 0.004, 3);
    const n2 = fbm(x * 0.011 + 40, z * 0.011 - 13, 3);       // patches big enough to read as groves, not confetti
    const n3 = fbm(x * 0.0025 - 70, z * 0.0025 + 9, 2);      // broad wet/dry regions
    const jitter = 0.975 + hash2(Math.floor(x * 7.3), Math.floor(z * 5.1)) * 0.05;   // a whisper of facet variation

    if (flags.water) {
      out.copy(flags.water === 2 ? PAL.saltbed : PAL.lakebed);
    } else if (flags.pit) {
      out.copy(flags.pit === 1 ? PAL.pitA : PAL.pitB).lerp(PAL.rockDark, smooth(0.5, 0.9, slope) * 0.5);
    } else if (flags.plaza) {
      out.copy(n2 > 0 ? PAL.cobble : PAL.cobbleDark);
    } else if (flags.road) {
      out.copy(n2 > 0.2 ? PAL.roadDark : PAL.road);
    } else if (flags.field) {
      out.copy([null, PAL.wheat, PAL.crop, PAL.plowed, PAL.orchard][flags.field]);
    } else if (flags.shore) {
      out.copy(flags.shore === 2 ? PAL.salt : PAL.sand);
    } else {
      const rockiness = smooth(0.42, 0.62, slope + n2 * 0.08);
      // vegetation band by elevation
      const e = m + n1 * 120;
      let base = out;
      if (e < 1500) {
        base.copy(PAL.grass).lerp(PAL.grassLight, smooth(-0.2, 0.6, n1 + n2 * 0.3));
        base.lerp(PAL.sage, smooth(0.05, 0.5, n3) * 0.55);             // drier benches turn to sage
      } else if (e < 1750) {
        base.copy(PAL.grassLight).lerp(PAL.foothill, smooth(1500, 1750, e));
        base.lerp(PAL.sage, smooth(-0.1, 0.45, n3 - n2 * 0.3) * 0.6);
      } else if (e < 2150) {
        // autumn scrub oak + maple on the foothills, the Wasatch signature: soft-edged groves
        base.copy(PAL.foothill).lerp(PAL.sageDark, smooth(0.1, 0.5, n3) * 0.4);
        base.lerp(PAL.scrubOrange, smooth(0.08, 0.32, n2) * 0.7);
        base.lerp(PAL.scrubRed, smooth(0.3, 0.55, n2) * 0.6);
        base.lerp(PAL.scrubGold, smooth(-0.35, -0.6, n2) * 0.55);
        base.lerp(PAL.forest, smooth(1950, 2150, e));
      } else if (e < 2900) base.copy(PAL.forest).lerp(PAL.forestDark, smooth(-0.1, 0.5, n2));
      else if (e < 3150) base.copy(PAL.alpine).lerp(PAL.forestDark, smooth(3000, 2900, e));
      else base.copy(PAL.rockWarm);
      if (e > 2200 && n2 < -0.5) base.lerp(PAL.grassDry, 0.35); // meadows
      const rock = n1 > 0.1 ? PAL.rock : n2 > 0 ? PAL.rockDark : PAL.rockWarm;
      base.lerp(rock, rockiness);
      // snow caps
      const snowLine = WINTER ? SNOW_LINE + n2 * 120 : 3080 + n2 * 90;
      if (WINTER && m < snowLine) base.lerp(PAL.grassDry, 0.4);   // winter-brown valley grass
      if (m > snowLine && slope < (WINTER ? 0.7 : 0.55)) base.lerp(PAL.snow, smooth(snowLine, snowLine + (WINTER ? 140 : 80), m));
    }
    out.multiplyScalar(jitter);
    return out;
  }

  // Baked sky visibility per grid point: how much of the sky each spot can see (8 directions, out to ~16 cells).
  // Valleys, gullies, the feet of cliffs come out darker; ridges stay bright. Used for terrain and vegetation shading.
  buildAO() {
    const N = this.N, ao = new Float32Array(N * N), steps = [1, 2, 3, 5, 8, 12, 16].map((x) => Math.round(x * MAP_SCALE));
    const dirs = []; for (let a = 0; a < 8; a++) dirs.push([Math.cos(a * Math.PI / 4), Math.sin(a * Math.PI / 4)]);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const h0 = this.h[j * N + i];
      let occ = 0;
      for (const [dx, dz] of dirs) {
        let best = 0;
        for (const s of steps) {
          const ii = Math.round(i + dx * s), jj = Math.round(j + dz * s);
          if (ii < 0 || jj < 0 || ii >= N || jj >= N) break;
          const rise = (this.h[jj * N + ii] - h0) / (s * this.cx);
          if (rise > best) best = rise;
        }
        occ += best / Math.sqrt(1 + best * best);   // sine of the horizon angle
      }
      ao[j * N + i] = 1 - occ / 8;
    }
    this.ao = ao;
  }
  aoAt(x, z) {
    if (!this.ao) return 1;
    const i = clamp(Math.round(this.gx(x)), 0, this.N - 1), j = clamp(Math.round(this.gz(z)), 0, this.N - 1);
    return this.ao[j * this.N + i];
  }

  buildMeshes(scene) {
    const N = this.N;
    // shore flag: land vertex next to water
    this.shore = new Uint8Array(N * N);
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      const k = this.idx(i, j);
      if (this.water[k]) continue;
      const w = this.water[k - 1] || this.water[k + 1] || this.water[k - N] || this.water[k + N];
      if (w) this.shore[k] = w;
    }
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.buildAO();
    this.chunkGroup = new THREE.Group();
    scene.add(this.chunkGroup);
    // Level of detail (only when the map is bigger than the classic one): every chunk exists at half resolution
    // (the same triangle count as the classic map), and the chunks around the player are swapped for full-resolution
    // ones as you move (updateLOD). The full-resolution chunks' edge vertices follow the half-resolution edge, so
    // neighbouring chunks always meet with no cracks.
    this.lod = MAP_SCALE > 1;
    // far ground is built in blocks of BS x BS chunks (fewer draw calls); a block near the player is swapped for its
    // BS x BS full-resolution chunks
    const BS = (this.BS = this.lod ? 2 : 1), span = CHUNK * BS;
    const nB = (this.nBlocks = Math.ceil((N - 1) / span));
    this.coarse = []; this.fine = new Map();
    for (let bj = 0; bj < nB; bj++) for (let bi = 0; bi < nB; bi++) {
      const i0 = bi * span, j0 = bj * span;
      const mesh = this.buildChunk(i0, j0, Math.min(i0 + span, N - 1), Math.min(j0 + span, N - 1), this.lod ? 2 : 1);
      this.chunkGroup.add(mesh);
      this.chunks.push(mesh);
      this.coarse.push(mesh);
    }
  }

  // one piece of ground (grid points i0..i1, j0..j1) at a step of 1 (full resolution) or 2 (half). With `seam`, the
  // edges of a full-resolution piece stay on the half-resolution line, so it meets half-resolution ground with no gap.
  buildChunk(i0, j0, i1, j1, step, seam = false) {
    const N = this.N, col = new THREE.Color(), flags = {};
    const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    const cells = Math.ceil((i1 - i0) / step) * Math.ceil((j1 - j0) / step);
    const pos = new Float32Array(cells * 18), colr = new Float32Array(cells * 18);
    let p = 0;
    // height at a grid point; on a chunk edge with `seam`, odd points sit on the line between their even neighbours
    const H = (i, j) => {
      if (seam) {
        const onI = i === i0 || i === i1, onJ = j === j0 || j === j1;
        if (onI && (j - j0) % 2 && j + 1 <= j1) return (this.h[this.idx(i, j - 1)] + this.h[this.idx(i, j + 1)]) / 2;
        if (onJ && (i - i0) % 2 && i + 1 <= i1) return (this.h[this.idx(i - 1, j)] + this.h[this.idx(i + 1, j)]) / 2;
      }
      return this.h[this.idx(i, j)];
    };
    const pushTri = (a, b, c, ka, kb, kc) => {
      e1.subVectors(b, a); e2.subVectors(c, a);
      const ny = e1.cross(e2).normalize().y;
      const cxp = (a.x + b.x + c.x) / 3, czp = (a.z + b.z + c.z) / 3, cyp = (a.y + b.y + c.y) / 3;
      const wa = this.water[ka], wb = this.water[kb], wc = this.water[kc];
      flags.water = wa && wb && wc ? wa : 0;
      flags.pit = this.pit && this.pit[ka] && this.pit[kb] && this.pit[kc] ? this.pit[ka] : 0;
      // roads and squares are drawn as their own smooth meshes (world/paths.js): the ground under them is plain ground
      flags.plaza = false; flags.road = false;
      const f = this.field[ka] || this.field[kb] || this.field[kc];
      flags.field = this.field[ka] && this.field[kb] && this.field[kc] ? f : 0;
      flags.shore = !flags.water && (wa || wb || wc || ((this.shore[ka] && this.shore[kb]) ? this.shore[ka] : 0));
      this.faceColor(cxp, czp, cyp, ny, flags, col);
      // baked sky visibility: creases and valley floors a touch darker
      const ao = (this.ao[ka] + this.ao[kb] + this.ao[kc]) / 3;
      col.multiplyScalar(0.58 + 0.42 * Math.pow(ao, 1.6));
      for (const v of [a, b, c]) {
        pos[p] = v.x; pos[p + 1] = v.y; pos[p + 2] = v.z;
        colr[p] = col.r; colr[p + 1] = col.g; colr[p + 2] = col.b;
        p += 3;
      }
    };
    for (let j = j0; j < j1; j += step) for (let i = i0; i < i1; i += step) {
      const ib = Math.min(i + step, i1), jb = Math.min(j + step, j1);
      const k00 = this.idx(i, j), k10 = this.idx(ib, j), k01 = this.idx(i, jb), k11 = this.idx(ib, jb);
      va.set(this.wx(i), H(i, j), this.wz(j)); vb.set(this.wx(i), H(i, jb), this.wz(jb)); vc.set(this.wx(ib), H(ib, jb), this.wz(jb)); pushTri(va, vb, vc, k00, k01, k11);
      va.set(this.wx(i), H(i, j), this.wz(j)); vb.set(this.wx(ib), H(ib, jb), this.wz(jb)); vc.set(this.wx(ib), H(ib, j), this.wz(j)); pushTri(va, vb, vc, k00, k11, k10);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, p), 3));
    g.setAttribute('color', new THREE.BufferAttribute(colr.subarray(0, p), 3));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, this.material);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false; mesh.matrixWorldAutoUpdate = false;
    return mesh;
  }

  // full-resolution ground near the player: whole blocks at a time, one block per call so moving never hitches
  updateLOD(px, pz) {
    if (!this.lod) return;
    const N = this.N, span = CHUNK * this.BS, size = span * this.cx, R = 260, DROP = 420, n = this.nBlocks;
    let built = 0;
    for (let bj = 0; bj < n; bj++) for (let bi = 0; bi < n; bi++) {
      const cx = (bi + 0.5) * size - this.W / 2, cz = (bj + 0.5) * span * this.cz - this.D / 2;
      const d = Math.max(Math.abs(cx - px), Math.abs(cz - pz)) - size / 2;
      const key = bj * n + bi, f = this.fine.get(key), coarse = this.coarse[key];
      if (d < R && !f && built < 1) {
        const parts = [];
        for (let sj = 0; sj < this.BS; sj++) for (let si = 0; si < this.BS; si++) {
          const i0 = bi * span + si * CHUNK, j0 = bj * span + sj * CHUNK;
          if (i0 >= N - 1 || j0 >= N - 1) continue;
          const m = this.buildChunk(i0, j0, Math.min(i0 + CHUNK, N - 1), Math.min(j0 + CHUNK, N - 1), 1, true);
          this.chunkGroup.add(m); parts.push(m);
        }
        this.fine.set(key, parts); coarse.visible = false; built++;
      } else if (f && d > DROP) {
        for (const m of f) { this.chunkGroup.remove(m); m.geometry.dispose(); }
        this.fine.delete(key); coarse.visible = true;
      }
    }
  }

  // Texture with height (R) and grass density (G) for GPU-placed grass + water foam.
  buildDataTexture() {
    const N = this.N;
    const data = new Float32Array(N * N * 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i;
      const m = this.yToM(this.h[k]);
      const slope = this.slopeAtCell(i, j);
      let g = 1;
      if (this.water[k] || this.shore[k] || (this.pit && this.pit[k])) g = 0;   // roads + squares: the grass shader reads the road map
      else if (this.field[k] === 3) g = 0;
      else g = (1 - smooth(0.45, 0.75, slope)) * (1 - smooth(2900, 3150, m)) * (WINTER ? 1 - smooth(SNOW_LINE - 60, SNOW_LINE + 80, m) : 1);
      data[k * 4] = this.h[k];
      data[k * 4 + 1] = g;
      data[k * 4 + 2] = this.field[k] || (this.lawn[k] === 2 ? 6 : this.lawn[k] ? 5 : 0);   // 5: mowed town lawn, 6: a home's lawn (shorter)
      if (this.lawn[k] && !this.field[k]) g *= 0.75;
      data[k * 4 + 3] = 1;
    }
    const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.FloatType);
    tex.magFilter = tex.minFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    this.dataTex = tex;
    return tex;
  }

  // Colours for the minimap / world map (one pixel per grid vertex)
  mapImage(shade = true) {
    const N = this.N;
    const img = new ImageData(N, N);
    const col = new THREE.Color();
    const flags = {};
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i;
      const x = this.wx(i), z = this.wz(j);
      if (this.water[k]) col.set(this.water[k] === 2 ? 0x6fb4d8 : 0x3f8fd0);
      else {
        // roads only on the map; the grass colour map (shade = false) is plain ground, so verge blades stay green
        flags.water = 0; flags.pit = this.pit ? this.pit[k] : 0; flags.plaza = shade && this.plaza[k]; flags.road = shade && this.road[k];
        flags.field = this.field[k]; flags.shore = this.shore ? this.shore[k] : 0;
        const ny = 1 / Math.sqrt(1 + this.slopeAtCell(i, j) ** 2);
        this.faceColor(x, z, this.h[k], ny, flags, col);
        // hillshade
        const sh = shade ? (this.H(i - 1, j - 1) - this.H(i + 1, j + 1)) * 0.06 : 0;
        col.multiplyScalar(clamp(1 + sh, 0.6, 1.35));
        if (this.ao) col.multiplyScalar(0.58 + 0.42 * Math.pow(this.ao[k], 1.6));   // grass blades + map share the terrain's shading
      }
      col.convertLinearToSRGB();
      img.data[k * 4] = col.r * 255; img.data[k * 4 + 1] = col.g * 255;
      img.data[k * 4 + 2] = col.b * 255; img.data[k * 4 + 3] = 255;
    }
    return img;
  }
}
