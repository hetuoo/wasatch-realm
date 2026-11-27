import * as THREE from 'three';

// Chimney smoke: soft low-poly puffs rising and drifting from the chimneys nearest the player.
// One instanced mesh; every second the nearest chimneys are picked, every frame the puffs move (cheap, CPU side).
const PUFFS = 7, NEAREST = 36;
export class Smoke {
  constructor(scene, chimneys) {
    this.all = chimneys;
    this.near = [];
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.55, 0),
      new THREE.MeshLambertMaterial({ color: 0xf6f3ee, emissive: 0x6a6660, flatShading: true, transparent: true, opacity: 0.38, depthWrite: false }), NEAREST * PUFFS);
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
    scene.add(this.mesh);
    this.t = 0; this.pickT = 0;
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3();
  }
  update(dt, focus, wind = 1) {
    this.t += dt;
    if ((this.pickT -= dt) <= 0) {
      this.pickT = 1;
      this.near = this.all.map((c) => [c, (c.x - focus.x) ** 2 + (c.z - focus.z) ** 2]).filter((e) => e[1] < 160 * 160)
        .sort((a, b) => a[1] - b[1]).slice(0, NEAREST).map((e) => e[0]);
    }
    let n = 0;
    for (let i = 0; i < this.near.length; i++) {
      const c = this.near[i], seed = (c.x * 12.9898 + c.z * 78.233) % 1;
      for (let k = 0; k < PUFFS; k++) {
        const life = ((this.t * 0.18 + k / PUFFS + seed) % 1);          // 0 -> 1 over ~5.5 s
        const rise = life * 8, drift = life * life * 3.2 * wind;
        this.p.set(c.x + drift + Math.sin(life * 6 + seed * 9) * 0.25, c.y + rise, c.z + drift * 0.4);
        const sc = (0.45 + life * 2.1) * Math.min(1, (1 - life) * 3.0);   // grows, then thins out
        this.q.setFromEuler(new THREE.Euler(life * 2 + k, seed * 6 + life, 0));
        this.mesh.setMatrixAt(n++, this.m.compose(this.p, this.q, this.s.setScalar(Math.max(0.01, sc))));
      }
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
