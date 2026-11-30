// Spatial hash of simple 2D colliders (circles + oriented boxes) and walkable
// platforms (docks). The player is a vertical capsule, so 2D is plenty.
const CELL = 16;

export class Colliders {
  constructor() { this.grid = new Map(); this.platforms = []; }
  key(i, j) { return i * 73856093 ^ j * 19349663; }
  insert(c, minX, minZ, maxX, maxZ) {
    for (let j = Math.floor(minZ / CELL); j <= Math.floor(maxZ / CELL); j++)
      for (let i = Math.floor(minX / CELL); i <= Math.floor(maxX / CELL); i++) {
        const k = this.key(i, j);
        let arr = this.grid.get(k);
        if (!arr) this.grid.set(k, (arr = []));
        arr.push(c);
      }
  }
  // Optional height: base (ground y) + top (world y). Rides above the top pass over it and can land on it.
  addCircle(x, z, r, tag = null, base, top) {
    const c = { type: 0, x, z, r, tag, off: false };
    if (top !== undefined) { c.base = base; c.top = top; }
    this.insert(c, x - r, z - r, x + r, z + r);
    return c;
  }
  // base (optional): ground y under it, so it gets a real top (base + h). roof: { eave, ridge } for a gable roof
  // whose ridge runs along the box's local x (houses), so a truck lands on the slope, not on an invisible slab.
  addBox(x, z, w, d, ry, h = 6, base, roof) {
    const c = { type: 1, x, z, hw: w / 2, hd: d / 2, cos: Math.cos(ry), sin: Math.sin(ry), h, off: false };
    if (base !== undefined) { c.base = base; c.top = base + h; if (roof) c.roof = roof; }
    const R = Math.hypot(w, d) / 2;
    this.insert(c, x - R, z - R, x + R, z + R);
    return c;
  }
  // opt.step: only counts for something already within `step` below its top (so you walk UNDER a deck, and only
  // step onto it from its stairs); opt.top1: a ramp, going from `top` at local -x to top1 at +x (alongZ: -z to +z) (stairs, slides);
  // opt.bounce: launches whatever lands on it (a trampoline)
  addPlatform(x, z, w, d, ry, top, opt = {}) {
    const p = { x, z, hw: w / 2, hd: d / 2, cos: Math.cos(ry), sin: Math.sin(ry), top, R: Math.hypot(w, d) / 2 + 0.5, ...opt };
    this.platforms.push(p);
    return p;
  }
  near(x, z) { return this.grid.get(this.key(Math.floor(x / CELL), Math.floor(z / CELL))) || []; }

  // local coords for a box: rotation ry about Y maps local (lx,lz) -> (lx cos + lz sin, -lx sin + lz cos)
  toLocal(c, x, z) {
    const dx = x - c.x, dz = z - c.z;
    return [dx * c.cos - dz * c.sin, dx * c.sin + dz * c.cos];
  }

  // Push a circle of radius r at (pos.x,pos.z) out of all colliders. y (optional): the bottom of whatever is
  // moving; colliders with a known top (rocks) are skipped when it is already above them (a truck in the air).
  // climb (optional): anything lower than this is rolled over instead (surfaceAt gives the bump).
  // py (optional): the mover's feet; band colliders (deck railings) only block between band[0] - 1.6 and band[1].
  resolve(pos, r, y = -Infinity, climb = 0, py) {
    const seen = new Set();
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const arr = this.grid.get(this.key(Math.floor(pos.x / CELL) + di, Math.floor(pos.z / CELL) + dj));
      if (!arr) continue;
      for (const c of arr) {
        if (seen.has(c) || c.off) continue;
        seen.add(c);
        if (c.band && py !== undefined && (py < c.band[0] - 1.6 || py > c.band[1])) continue;
        if (c.top !== undefined && (y > c.top - 0.3 || c.top - c.base < climb)) continue;
        if (c.roof && y > c.roof.eave - 0.3) {   // between eave and ridge: only solid where the roof is above you
          const [lx, lz] = this.toLocal(c, pos.x, pos.z);
          if (y > c.roof.eave + (c.roof.ridge - c.roof.eave) * (1 - Math.min(1, Math.abs(lz) / c.hd)) - 0.3) continue;
        }
        if (c.type === 0) {
          const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), m = r + c.r;
          if (d < m && d > 1e-5) { pos.x = c.x + (dx / d) * m; pos.z = c.z + (dz / d) * m; }
        } else {
          let [lx, lz] = this.toLocal(c, pos.x, pos.z);
          const cx = Math.max(-c.hw, Math.min(c.hw, lx)), cz = Math.max(-c.hd, Math.min(c.hd, lz));
          let dx = lx - cx, dz = lz - cz, d = Math.hypot(dx, dz);
          if (d >= r) continue;
          if (d < 1e-5) {
            // inside: push out along the shallowest axis
            const px = c.hw - Math.abs(lx), pz = c.hd - Math.abs(lz);
            if (px < pz) lx = Math.sign(lx || 1) * (c.hw + r); else lz = Math.sign(lz || 1) * (c.hd + r);
          } else { lx = cx + (dx / d) * r; lz = cz + (dz / d) * r; }
          // back to world
          pos.x = c.x + lx * c.cos + lz * c.sin;
          pos.z = c.z - lx * c.sin + lz * c.cos;
        }
      }
    }
  }

  // is a world point inside something solid? (used to keep the camera out of buildings)
  blocks(x, y, z, groundY) {
    for (const c of this.near(x, z)) {
      if (c.off) continue;
      if (c.type === 0) {
        if (c.r > 1 && Math.hypot(x - c.x, z - c.z) < c.r + 0.2 && y - groundY < 4) return true;
      } else {
        const [lx, lz] = this.toLocal(c, x, z);
        if (Math.abs(lx) < c.hw + 0.3 && Math.abs(lz) < c.hd + 0.3 && y - groundY < c.h + 1) return true;
      }
    }
    return false;
  }

  // the top surface of whatever is under (x,z) (rock dome, flat top, gable roof), counted only where `y` (the
  // ride) is already on or above it - so you can land on things, but never get lifted onto them from the side
  surfaceAt(x, z, y, climb = 0) {
    let best = -Infinity;
    for (const c of this.near(x, z)) {
      if (c.off || c.top === undefined) continue;
      const low = c.top - c.base < climb;   // small enough to roll up onto from the ground
      let h;
      if (c.type === 0) {
        const d = Math.hypot(x - c.x, z - c.z);
        if (d >= c.r) continue;
        h = c.base + (c.top - c.base) * Math.sqrt(1 - (d / c.r) ** 2);
      } else {
        const [lx, lz] = this.toLocal(c, x, z);
        if (Math.abs(lx) > c.hw || Math.abs(lz) > c.hd) continue;
        h = c.roof ? c.roof.eave + (c.roof.ridge - c.roof.eave) * (1 - Math.abs(lz) / c.hd) : c.top;
      }
      if ((low || y >= h - 0.3) && h > best) best = h;
    }
    return best;
  }

  // y (optional): the mover's feet, for platforms with a `step`. this.hit = the platform it found (bounce)
  platformHeight(x, z, y) {
    let best = -Infinity; this.hit = null;
    for (const p of this.platforms) {
      if (Math.abs(x - p.x) > p.R || Math.abs(z - p.z) > p.R) continue;
      const dx = x - p.x, dz = z - p.z;
      const lx = dx * p.cos - dz * p.sin, lz = dx * p.sin + dz * p.cos;
      if (Math.abs(lx) > p.hw || Math.abs(lz) > p.hd) continue;
      const h = p.top1 === undefined ? p.top : p.top + (p.top1 - p.top) * (p.alongZ ? (lz + p.hd) / (2 * p.hd) : (lx + p.hw) / (2 * p.hw));
      if (p.step && y !== undefined && y < h - p.step) continue;
      if (h > best) { best = h; this.hit = p; }
    }
    return best;
  }
}
