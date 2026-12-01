import * as THREE from 'three';
import { GeoBuilder, mat } from '../util/geo.js';

const MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const C = (h) => new THREE.Color(h);
const mesh = (fn) => { const b = new GeoBuilder(); fn(b); const m = new THREE.Mesh(b.build(), MAT); m.castShadow = true; return m; };

export const PETS = {
  fox: { name: 'Fox kit', icon: '🦊' },
  duck: { name: 'Duckling', icon: '🐥' },
  bunny: { name: 'Bunny', icon: '🐰' },
  kitten: { name: 'Kitten', icon: '🐱' }, puppy: { name: 'Puppy', icon: '🐶' }, dino: { name: 'Baby dino', icon: '🦕' },
  ladybug: { name: 'Big ladybug', icon: '🐞' }, butterfly: { name: 'Butterfly', icon: '🦋' }, pony: { name: 'Sparkle pony', icon: '🦄' },
};
const TIER_COL = [0xc8823a, 0xc8823a, 0xdfe6f0, 0xffd23a, 0xff6ad5];

// a four-legged pet: body, head, ears, tail, legs (kitten, puppy, pony, baby dino)
function quad(b, o) {
  const { col, belly = col, size = 1, ears, tail, snout, legH = 0.2, spikes, horn, mane } = o, z = size;
  b.add(new THREE.BoxGeometry(0.32 * z, 0.26 * z, 0.5 * z), mat(0, legH + 0.13 * z, 0), C(col));
  b.add(new THREE.BoxGeometry(0.26 * z, 0.08 * z, 0.4 * z), mat(0, legH + 0.02 * z, 0), C(belly));
  b.add(new THREE.BoxGeometry(0.3 * z, 0.28 * z, 0.28 * z), mat(0, legH + 0.32 * z, 0.3 * z), C(col));
  if (snout) b.add(new THREE.BoxGeometry(0.16 * z, 0.12 * z, 0.14 * z), mat(0, legH + 0.26 * z, 0.48 * z), C(snout));
  for (const s of [-1, 1]) {
    b.add(new THREE.BoxGeometry(0.06 * z, 0.07 * z, 0.03), mat(s * 0.08 * z, legH + 0.37 * z, 0.45 * z), C(0x111111));
    if (ears === 'point') b.add(new THREE.ConeGeometry(0.07 * z, 0.14 * z, 4), mat(s * 0.1 * z, legH + 0.52 * z, 0.28 * z), C(col));
    if (ears === 'flop') b.add(new THREE.BoxGeometry(0.07 * z, 0.2 * z, 0.12 * z), mat(s * 0.17 * z, legH + 0.3 * z, 0.28 * z, 0, 1, 1, 1, 0, s * 0.3), C(belly === col ? 0x7a5a3a : belly));
    for (const zz of [-0.17, 0.17]) b.add(new THREE.BoxGeometry(0.08 * z, legH + 0.04, 0.08 * z), mat(s * 0.11 * z, legH / 2, zz * z), C(o.legs || col));
  }
  if (tail === 'thin') b.add(new THREE.BoxGeometry(0.05, 0.05, 0.36 * z), mat(0, legH + 0.32 * z, -0.38 * z, 0, 1, 1, 1, 0.7), C(col));
  if (tail === 'stub') b.add(new THREE.BoxGeometry(0.08, 0.08, 0.16 * z), mat(0, legH + 0.3 * z, -0.3 * z, 0, 1, 1, 1, 0.6), C(col));
  if (tail === 'big') b.add(new THREE.ConeGeometry(0.1 * z, 0.5 * z, 5), mat(0, legH + 0.14 * z, -0.45 * z, 0, 1, 1, 1, -Math.PI / 2 - 0.2), C(col));
  if (spikes) for (let i = 0; i < 4; i++) b.add(new THREE.ConeGeometry(0.04 * z, 0.1 * z, 4), mat(0, legH + 0.3 * z, (0.15 - i * 0.14) * z), C(spikes));
  if (horn) b.add(new THREE.ConeGeometry(0.035 * z, 0.2 * z, 5), mat(0, legH + 0.52 * z, 0.4 * z, 0, 1, 1, 1, 0.5), C(horn));
  if (mane) for (let i = 0; i < 4; i++) b.add(new THREE.BoxGeometry(0.06 * z, 0.1 * z, 0.08 * z), mat(0, legH + 0.46 * z - i * 0.05, 0.22 * z - i * 0.08), C(mane[i % mane.length]));
}

export function buildPetModel(kind, tier = 1) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  let animate;
  const collar = (y, z, r = 0.15) => body.add(mesh((b) => b.add(new THREE.TorusGeometry(r, 0.025, 4, 10), mat(0, y, z, 0, 1, 1, 1, Math.PI / 2), C(TIER_COL[tier] || TIER_COL[1]))));
  const walk = (t, sp) => { body.rotation.x = sp > 0.5 ? Math.sin(t * 12) * 0.12 : 0; body.position.y = sp > 0.5 ? 0 : Math.abs(Math.sin(t * 1.5)) * 0.01; };
  if (kind === 'kitten') { body.add(mesh((b) => quad(b, { col: 0x9a8a7a, belly: 0xf2efe6, ears: 'point', tail: 'thin', snout: 0xf2efe6 }))); collar(0.47, 0.3); animate = walk; }
  else if (kind === 'puppy') { body.add(mesh((b) => quad(b, { col: 0xc89a6a, belly: 0xf2e2c8, ears: 'flop', tail: 'stub', snout: 0xf2e2c8 }))); collar(0.47, 0.3); animate = (t, sp) => { walk(t, sp); body.rotation.z = sp > 0.5 ? 0 : Math.sin(t * 8) * 0.04; }; }
  else if (kind === 'dino') { body.add(mesh((b) => quad(b, { col: 0x5aa84a, belly: 0xc8e86a, tail: 'big', snout: 0x5aa84a, spikes: 0xf0a030, size: 1.1 }))); collar(0.5, 0.33, 0.17); animate = walk; }
  else if (kind === 'pony') { body.add(mesh((b) => quad(b, { col: 0xfff0fa, belly: 0xffffff, ears: 'point', tail: 'big', snout: 0xffe0f0, legH: 0.42, size: 1.25, horn: 0xffd23a, mane: [0xff6ad5, 0x6ad0ff, 0xffd23a, 0x8ae86a] }))); collar(0.8, 0.38, 0.19); animate = walk; }
  else if (kind === 'ladybug') {
    body.add(mesh((b) => {
      b.add(new THREE.IcosahedronGeometry(0.3, 1), mat(0, 0.22, 0, 0, 1, 0.6, 1.2), C(0xd83a2e));
      b.add(new THREE.IcosahedronGeometry(0.15, 1), mat(0, 0.2, 0.34), C(0x1a1a1a));
      for (const [x, z] of [[-0.14, 0.1], [0.14, 0.1], [-0.12, -0.15], [0.12, -0.15], [0, -0.02]]) b.add(new THREE.IcosahedronGeometry(0.06, 0), mat(x, 0.38, z, 0, 1, 0.3, 1), C(0x1a1a1a));
      for (const s of [-1, 1]) { b.add(new THREE.BoxGeometry(0.04, 0.05, 0.02), mat(s * 0.06, 0.26, 0.48), C(0xffffff)); b.add(new THREE.CylinderGeometry(0.01, 0.01, 0.18, 4), mat(s * 0.06, 0.34, 0.44, 0, 1, 1, 1, 0.6), C(0x1a1a1a)); }
    }));
    collar(0.2, 0.3, 0.12); animate = (t, sp) => { body.rotation.z = sp > 0.5 ? Math.sin(t * 20) * 0.05 : 0; };
  } else if (kind === 'butterfly') {
    const wm = new THREE.MeshLambertMaterial({ color: [0, 0xf08a2a, 0x7ac8ff, 0xffd23a, 0xff6ad5][tier] || 0xf08a2a, side: THREE.DoubleSide, flatShading: true });
    body.add(mesh((b) => b.add(new THREE.CylinderGeometry(0.04, 0.03, 0.34, 5), mat(0, 0, 0, 0, 1, 1, 1, Math.PI / 2), C(0x2a1a10))));
    const wings = [-1, 1].map((s) => { const w = new THREE.Mesh(new THREE.CircleGeometry(0.2, 10), wm); w.position.set(s * 0.18, 0, 0); w.rotation.x = -Math.PI / 2; const p = new THREE.Group(); p.add(w); body.add(p); return [s, p]; });
    body.position.y = 1.2;
    animate = (t) => { for (const [s, p] of wings) p.rotation.z = s * Math.sin(t * 16) * 0.7; body.position.y = 1.2 + Math.sin(t * 2.5) * 0.25; if (tier >= 4) wm.color.setHSL((t * 0.25) % 1, 0.9, 0.6); };
    return { root, animate, flies: true };
  }
  if (animate) return { root, animate };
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
  if (kind === 'duck') collar(0.46, 0.16, 0.13); else collar(0.47, 0.3);
  return { root, animate };
}
