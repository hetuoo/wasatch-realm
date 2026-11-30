import * as THREE from 'three';
// Winter in the Wasatch (December 1 to January 6, by the player's own calendar; ?season=winter or ?season=off to
// force it): snow down to the foothills, snowfall instead of rain, strings of holiday lights on the houses, and the
// Provo festival tree (lit by the "Light the Tree" quest). Everything else seasonal reads WINTER.
const q = (() => { try { return new URLSearchParams(location.search).get('season'); } catch { return null; } })();
const now = new Date(), m = now.getMonth(), d = now.getDate();
export const WINTER = q === 'winter' ? true : q === 'off' ? false : m === 11 || (m === 0 && d <= 6);
export const SNOW_LINE = 1720;   // metres; the valley floors (~1400-1500 m) stay brown, the benches and foothills go white

const BULBS = [0xff3b3b, 0x3bd16b, 0x3b8bff, 0xffd23b, 0xffffff, 0xff8a2a];

// lights along the front eaves of every house (and your house), plus the festival tree
export class Winter {
  constructor(g) { this.g = g; this.built = false; this.t = 0; }
  update(dt) {
    if (!WINTER) return;
    const g = this.g;
    if (!this.built && g.started && g.interiors?.houses?.length) this.build();
    if (!this.mesh) return;
    // twinkle: a few bulbs change brightness each frame
    this.t += dt;
    if (this.t > 0.12) {
      this.t = 0;
      const n = this.mesh.count, c = new THREE.Color();
      for (let k = 0; k < Math.min(60, n); k++) { const i = (Math.random() * n) | 0; c.setHex(BULBS[this.col[i]]).multiplyScalar(Math.random() < 0.25 ? 0.35 : 1); this.mesh.setColorAt(i, c); }
      this.mesh.instanceColor.needsUpdate = true;
    }
    if (this.tree) { const lit = !!g.player.flags.treeLit; if (lit !== this.treeLit) this.lightTree(lit); if (lit) this.star.rotation.y += dt * 0.8; }
  }
  build() {
    this.built = true;
    const g = this.g, pts = [], cols = [];
    for (const h of g.interiors.houses) {
      if (h.church || h.noLights || h.style === 'ruin' || ((h.seed * 7) % 10) < 3) continue;   // most houses, not every one
      const K = h.K || 1, top = h.y + 2.75 * (h.stories || 1) * K + 0.05, front = (h.doorZ ?? h.d / 2) + 0.35 * K, half = h.w / 2 + 0.2;
      const c = Math.cos(h.ry), s = Math.sin(h.ry), n = Math.max(4, Math.round(h.w / 0.75));
      for (let i = 0; i <= n; i++) {
        const lx = -half + (2 * half * i) / n, sag = Math.sin((i % 3) / 3 * Math.PI) * 0.12;
        pts.push(new THREE.Vector3(h.x + lx * c + front * s, top - sag, h.z - lx * s + front * c)); cols.push((i + (h.seed % 5)) % BULBS.length);
      }
    }
    const geo = new THREE.SphereGeometry(0.13, 6, 4), mat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true });
    const mesh = new THREE.InstancedMesh(geo, mat, pts.length), M = new THREE.Matrix4(), C = new THREE.Color();
    pts.forEach((p, i) => { M.makeTranslation(p.x, p.y, p.z); mesh.setMatrixAt(i, M); mesh.setColorAt(i, C.setHex(BULBS[cols[i]])); });
    mesh.frustumCulled = false;
    g.scene.add(mesh); this.mesh = mesh; this.col = cols;
    this.buildTree();
  }
  // the festival tree, near Marshal Ostrander in Provo
  treeSpot() {
    const g = this.g, o = g.npcs?.byId?.ostrander, tw = g.TOWNS.find((t) => t.name === 'Provo'); if (!o || !tw) return null;
    const hx = o.home?.x ?? o.pos.x, hz = o.home?.z ?? o.pos.z, dx = tw.x - hx, dz = tw.z - hz, l = Math.hypot(dx, dz) || 1;
    const p = { x: hx + (dx / l) * 9, z: hz + (dz / l) * 9 };
    g.colliders.resolve(p, 3.5);
    return p;
  }
  buildTree() {
    const g = this.g, p = this.treeSpot(); if (!p) return;
    const y = g.terrain.heightAt(p.x, p.z), grp = new THREE.Group();
    const green = new THREE.MeshLambertMaterial({ color: 0x1f5a34, flatShading: true });
    for (const [r, h, yy] of [[4.2, 5, 2.5], [3.3, 4.4, 5.2], [2.3, 3.6, 7.6], [1.3, 2.6, 9.6]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), green); c.position.y = yy; c.castShadow = true; grp.add(c); }
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 1.6, 7), new THREE.MeshLambertMaterial({ color: 0x5a4632 })); trunk.position.y = 0.4; grp.add(trunk);
    // bulbs spiralling up the tree (dark until the tree is lit)
    const bulbs = [], geo = new THREE.SphereGeometry(0.2, 6, 4);
    for (let i = 0; i < 70; i++) { const t = i / 70, yy = 0.9 + t * 9.8, r = 4.1 * (1 - t) + 0.35, a = t * Math.PI * 9; const b = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x333333 })); b.position.set(Math.cos(a) * r, yy, Math.sin(a) * r); b.userData.c = BULBS[i % BULBS.length]; grp.add(b); bulbs.push(b); }
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), new THREE.MeshBasicMaterial({ color: 0x8a7a40 })); star.position.y = 11.4; grp.add(star);
    grp.position.set(p.x, y, p.z);
    g.scene.add(grp);
    g.colliders.addCircle(p.x, p.z, 3.6, null, y, y + 12);
    this.tree = grp; this.bulbs = bulbs; this.star = star; this.treeLit = null;
    this.lightTree(!!g.player.flags.treeLit);
  }
  lightTree(on) {
    this.treeLit = on;
    for (const b of this.bulbs) b.material.color.setHex(on ? b.userData.c : 0x333333);
    this.star.material.color.setHex(on ? 0xffe066 : 0x8a7a40);
  }
}
