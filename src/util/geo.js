import * as THREE from 'three';

// Accumulates flat-shaded, vertex-coloured triangles so a whole town (or a
// whole character) becomes a single draw call.
export class GeoBuilder {
  constructor() { this.pos = []; this.col = []; }
  add(geom, matrix, color, jitter = 0) {
    const g = geom.index ? geom.toNonIndexed() : geom;
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    const c = color instanceof THREE.Color ? color : new THREE.Color(color);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(matrix);
      this.pos.push(v.x, v.y, v.z);
      let k = 1;
      if (jitter && i % 3 === 0) this._j = 1 - jitter + Math.random() * jitter * 2;
      if (jitter) k = this._j;
      this.col.push(c.r * k, c.g * k, c.b * k);
    }
    if (g !== geom) g.dispose();
    return this;
  }
  get empty() { return this.pos.length === 0; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
export function mat(x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
  _e.set(rx, ry, rz, 'YXZ');
  _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
}
export function chain(parent, child) { return new THREE.Matrix4().multiplyMatrices(parent, child); }

// Triangular prism: ridge along X at height h, base spans z -d/2..d/2, x -w/2..w/2
export function prismGeo(w, h, d) {
  const x = w / 2, z = d / 2;
  const v = [
    // left gable
    -x, 0, z, -x, h, 0, -x, 0, -z,
    // right gable
    x, 0, -z, x, h, 0, x, 0, z,
    // front slope
    -x, 0, z, x, 0, z, x, h, 0, -x, 0, z, x, h, 0, -x, h, 0,
    // back slope
    x, 0, -z, -x, 0, -z, -x, h, 0, x, 0, -z, -x, h, 0, x, h, 0,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  return g;
}

export const BOX = new THREE.BoxGeometry(1, 1, 1);
export const boxAt = (b, x, y, z, w, h, d, color, ry = 0, parent = null) => {
  const m = mat(x, y, z, ry, w, h, d);
  b.add(BOX, parent ? chain(parent, m) : m, color);
};
