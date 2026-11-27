// Walkable paths for Skye to lead along: A* on a 2 m grid in a window around the player, so she guides the
// child around buildings, town walls, water and cliffs instead of flying straight through them.
//   - blocked: anything solid (colliders), open water. Steep ground and shallow water cost more; roads cost less.
//   - far targets: the window ends ~110 m out toward the goal; the path is extended as the child walks.
//   - the raw grid path is smoothed (string-pulling with line-of-sight checks) into a few waypoints.
const C = 2;            // cell size (m)
const REACH = 110;      // how far ahead one search plans
const PAD = 36;         // extra room around start/goal so detours fit

class Heap {
  constructor() { this.a = []; }
  push(n, f) { const a = this.a; a.push([f, n]); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) { a[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } }
    return top[1];
  }
  get size() { return this.a.length; }
}

export class Nav {
  constructor(g) { this.g = g; this.cache = new Map(); }
  get T() { return this.g.terrain; }

  // 0 free, 1 blocked; cells are on a global grid so results can be cached (the world doesn't move)
  cell(i, j) {
    const k = i * 100003 + j;
    let v = this.cache.get(k);
    if (v !== undefined) return v;
    const T = this.T, C0 = this.g.colliders;
    const x = (i + 0.5) * C, z = (j + 0.5) * C;
    v = 0;
    const idx = T.idx?.(Math.round(T.gx(x)), Math.round(T.gz(z)));
    const y = T.heightAt(x, z);
    if (idx != null && T.water?.[idx] && T.waterLevelAt(x, z) - y > 1.1) v = 1;           // deep water
    else for (const [ox, oz] of [[0, 0], [0.75, 0.75], [-0.75, 0.75], [0.75, -0.75], [-0.75, -0.75]]) {
      if (C0.blocks(x + ox, y + 0.6, z + oz, y)) { v = 1; break; }
    }
    if (this.cache.size > 400000) this.cache.clear();
    this.cache.set(k, v);
    return v;
  }
  free(x, z) { return !this.cell(Math.floor(x / C), Math.floor(z / C)); }
  roadAt(x, z) { const T = this.T, k = T.idx?.(Math.round(T.gx(x)), Math.round(T.gz(z))); return !!(k != null && T.road?.[k]); }

  // a free cell near (x,z), searching outward
  nearestFree(i, j, r = 6) {
    if (!this.cell(i, j)) return [i, j];
    for (let d = 1; d <= r; d++) for (let a = -d; a <= d; a++) for (const [di, dj] of [[a, -d], [a, d], [-d, a], [d, a]]) if (!this.cell(i + di, j + dj)) return [i + di, j + dj];
    return null;
  }

  // path from (sx,sz) toward (tx,tz). Returns { pts: [{x,z}...], full: reached the real goal }
  find(sx, sz, tx, tz) {
    const dx = tx - sx, dz = tz - sz, dist = Math.hypot(dx, dz);
    let gx = tx, gz = tz, full = true;
    if (dist > REACH) { gx = sx + (dx / dist) * REACH; gz = sz + (dz / dist) * REACH; full = false; }
    const i0 = Math.floor((Math.min(sx, gx) - PAD) / C), j0 = Math.floor((Math.min(sz, gz) - PAD) / C);
    const W = Math.ceil((Math.abs(gx - sx) + PAD * 2) / C) + 1, H = Math.ceil((Math.abs(gz - sz) + PAD * 2) / C) + 1;
    const s = this.nearestFree(Math.floor(sx / C), Math.floor(sz / C));
    let e = this.nearestFree(Math.floor(gx / C), Math.floor(gz / C), full ? 8 : 14);
    if (!s) return null;
    if (!e) e = [Math.floor(gx / C), Math.floor(gz / C)];
    const N = W * H, gs = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const id = (i, j) => (i - i0) * H + (j - j0);
    const inside = (i, j) => i >= i0 && j >= j0 && i < i0 + W && j < j0 + H;
    const hgt = (i, j) => this.T.heightAt((i + 0.5) * C, (j + 0.5) * C);
    const hx = (i, j) => { const a = Math.abs(i - e[0]), b = Math.abs(j - e[1]); return (Math.max(a, b) + 0.414 * Math.min(a, b)) * C * 0.8; };
    const heap = new Heap();
    const sId = id(s[0], s[1]);
    gs[sId] = 0; heap.push(sId, hx(s[0], s[1]));
    let best = sId, bestH = hx(s[0], s[1]), n = 0;
    const eId = inside(e[0], e[1]) ? id(e[0], e[1]) : -1;
    while (heap.size && n++ < 60000) {
      const cur = heap.pop();
      if (closed[cur]) continue;
      closed[cur] = 1;
      if (cur === eId) { best = cur; bestH = 0; break; }
      const ci = Math.floor(cur / H) + i0, cj = (cur % H) + j0;
      const h = hx(ci, cj); if (h < bestH) { bestH = h; best = cur; }
      const ch = hgt(ci, cj);
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue;
        const ni = ci + di, nj = cj + dj;
        if (!inside(ni, nj) || this.cell(ni, nj)) continue;
        if (di && dj && (this.cell(ci + di, cj) || this.cell(ci, cj + dj))) continue;   // no squeezing past corners
        const nId = id(ni, nj);
        if (closed[nId]) continue;
        const step = (di && dj ? 1.414 : 1) * C;
        const rise = Math.abs(hgt(ni, nj) - ch) / step;
        let cost = step * (1 + rise * rise * 6);
        if (rise > 0.9) cost *= 6;                                     // a cliff: only if there's no other way
        const wx = (ni + 0.5) * C, wz = (nj + 0.5) * C;
        if (this.roadAt(wx, wz)) cost *= 0.75;                        // trails and roads feel natural to follow
        const k = this.T.idx?.(Math.round(this.T.gx(wx)), Math.round(this.T.gz(wz)));
        if (k != null && this.T.water?.[k]) cost *= 4;                  // wading
        const ng = gs[cur] + cost;
        if (ng < gs[nId]) { gs[nId] = ng; from[nId] = cur; heap.push(nId, ng + hx(ni, nj)); }
      }
    }
    // walk back
    const cells = [];
    for (let c = best; c !== -1; c = from[c]) cells.push([Math.floor(c / H) + i0 + 0.5, (c % H) + j0 + 0.5]);
    cells.reverse();
    const raw = cells.map(([i, j]) => ({ x: i * C, z: j * C }));
    raw[0] = { x: sx, z: sz };
    if (full && best === eId) raw.push({ x: tx, z: tz });
    return { pts: this.smooth(raw), full: full && best === eId };
  }

  clear(a, b) {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.8);
    let lastH = this.T.heightAt(a.x, a.z);
    for (let k = 1; k < n; k++) {
      const x = a.x + ((b.x - a.x) * k) / n, z = a.z + ((b.z - a.z) * k) / n;
      if (!this.free(x, z)) return false;
      const h = this.T.heightAt(x, z);
      if (Math.abs(h - lastH) > 1.2) return false;
      lastH = h;
    }
    return true;
  }
  smooth(p) {
    if (p.length < 3) return p;
    const out = [p[0]];
    let i = 0;
    while (i < p.length - 1) {
      let j = p.length - 1;
      while (j > i + 1 && !this.clear(p[i], p[j])) j--;
      out.push(p[j]); i = j;
    }
    return out;
  }
}

// helpers for following a polyline
export function project(pts, x, z) {
  let best = { d: Infinity, s: 0, seg: 0 }, acc = 0;
  for (let k = 0; k < pts.length - 1; k++) {
    const a = pts[k], b = pts[k + 1], vx = b.x - a.x, vz = b.z - a.z, L = Math.hypot(vx, vz) || 1e-6;
    const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / (L * L)));
    const px = a.x + vx * t, pz = a.z + vz * t, d = Math.hypot(x - px, z - pz);
    if (d < best.d) best = { d, s: acc + t * L, seg: k };
    acc += L;
  }
  return { ...best, len: acc };
}
export function pointAt(pts, s) {
  let acc = 0;
  for (let k = 0; k < pts.length - 1; k++) {
    const a = pts[k], b = pts[k + 1], L = Math.hypot(b.x - a.x, b.z - a.z);
    if (acc + L >= s) { const t = L ? (s - acc) / L : 0; return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; }
    acc += L;
  }
  return { ...pts[pts.length - 1] };
}
