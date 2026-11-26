import * as THREE from 'three';
import { GeoBuilder, mat } from '../util/geo.js';

const MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const C = (h) => new THREE.Color(h);
const mesh = (fn) => { const b = new GeoBuilder(); fn(b); const m = new THREE.Mesh(b.build(), MAT); m.castShadow = true; return m; };

export const PETS = {
  fox: { name: 'Fox kit', icon: '🦊' },
  duck: { name: 'Duckling', icon: '🐥' },
  bunny: { name: 'Bunny', icon: '🐰' },
};

export function buildPetModel(kind) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  let animate;
  if (kind === 'duck') {
    body.add(mesh((b) => {
      b.add(new THREE.IcosahedronGeometry(0.28, 1), mat(0, 0.3, 0, 0, 1, 0.85, 1.2), C(0xffd84a));
      b.add(new THREE.IcosahedronGeometry(0.18, 1), mat(0, 0.58, 0.18), C(0xffe066));
      b.add(new THREE.BoxGeometry(0.16, 0.05, 0.14), mat(0, 0.55, 0.36), C(0xff9a2a));
      for (const s of [-1, 1]) {
        b.add(new THREE.BoxGeometry(0.04, 0.05, 0.03), mat(s * 0.09, 0.64, 0.33), C(0x111111));
        b.add(new THREE.BoxGeometry(0.06, 0.18, 0.22), mat(s * 0.26, 0.32, -0.02, 0, 1, 1, 1, 0, s * 0.3), C(0xf2c840));
        b.add(new THREE.BoxGeometry(0.1, 0.03, 0.14), mat(s * 0.1, 0.02, 0.06), C(0xff9a2a));
      }
    }));
    animate = (t, sp) => { body.rotation.z = sp > 0.5 ? Math.sin(t * 14) * 0.18 : Math.sin(t * 2) * 0.03; };
  } else {
    const fox = kind === 'fox';
    const col = fox ? 0xe8742a : 0xd8c8b0, belly = fox ? 0xfff2e0 : 0xffffff;
    body.add(mesh((b) => {
      b.add(new THREE.BoxGeometry(0.32, 0.28, 0.5), mat(0, 0.32, 0), C(col));
      b.add(new THREE.BoxGeometry(0.26, 0.1, 0.4), mat(0, 0.2, 0), C(belly));
      b.add(new THREE.BoxGeometry(0.3, 0.28, 0.3), mat(0, 0.5, 0.3), C(col));
      b.add(new THREE.BoxGeometry(fox ? 0.14 : 0.18, 0.12, 0.16), mat(0, 0.44, 0.5), C(fox ? belly : col));
      b.add(new THREE.BoxGeometry(0.06, 0.05, 0.04), mat(0, 0.48, 0.59), C(0x221a14));
      for (const s of [-1, 1]) {
        b.add(new THREE.BoxGeometry(0.05, 0.06, 0.03), mat(s * 0.09, 0.56, 0.45), C(0x111111));
        if (fox) b.add(new THREE.ConeGeometry(0.07, 0.18, 4), mat(s * 0.1, 0.72, 0.28), C(col));
        else b.add(new THREE.BoxGeometry(0.07, 0.34, 0.06), mat(s * 0.07, 0.8, 0.26, 0, 1, 1, 1, -0.15, s * 0.12), C(col));
        for (const zz of [-0.17, 0.17]) b.add(new THREE.BoxGeometry(0.08, 0.2, 0.08), mat(s * 0.11, 0.1, zz), C(fox ? 0x3a2418 : col));
      }
      if (fox) { b.add(new THREE.BoxGeometry(0.16, 0.16, 0.42), mat(0, 0.42, -0.42, 0, 1, 1, 1, 0.5), C(col)); b.add(new THREE.BoxGeometry(0.17, 0.17, 0.12), mat(0, 0.58, -0.6, 0, 1, 1, 1, 0.5), C(belly)); }
      else b.add(new THREE.IcosahedronGeometry(0.09, 0), mat(0, 0.36, -0.28), C(0xffffff));
    }));
    animate = (t, sp) => { body.rotation.x = sp > 0.5 ? Math.sin(t * 12) * 0.15 : 0; };
  }
  return { root, animate };
}
