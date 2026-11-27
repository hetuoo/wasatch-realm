import * as THREE from 'three';
import { Character } from '../player/character.js';
import { toCharacter } from '../player/looks.js';

// A little photo studio for characters: the creator's live, spinnable preview and the portraits on the
// title-screen cards. Separate from the game renderer so it works before the world has loaded.
function studio(renderer, w, h) {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x6a7a90, 1.15));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(2.5, 4, 3.5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xa8d8ff, 0.9); rim.position.set(-3, 2.5, -3); scene.add(rim);
  const cam = new THREE.PerspectiveCamera(30, w / h, 0.1, 50);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  return { scene, cam };
}

export class Preview {
  constructor(canvas) {
    this.canvas = canvas;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2));
    const { scene, cam } = studio(this.r, 1, 1);
    this.scene = scene; this.cam = cam;
    // a round grassy pedestal
    const ped = new THREE.Group();
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.22, 28), new THREE.MeshLambertMaterial({ color: 0x6fb84e, flatShading: true }));
    top.position.y = -0.11;
    const side = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.0, 0.35, 28), new THREE.MeshLambertMaterial({ color: 0x8a6a42, flatShading: true }));
    side.position.y = -0.38;
    ped.add(top, side);
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3, f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), new THREE.MeshLambertMaterial({ color: [0xffd84a, 0xf06aa0, 0xffffff][i % 3] })); f.position.set(Math.cos(a) * (0.75 + (i % 3) * 0.08), 0.04, Math.sin(a) * (0.75 + (i % 2) * 0.1)); ped.add(f); }
    scene.add(ped);
    this.spin = 0.35; this.vel = 0; this.zoom = 0; this.t = 0; this.wave = 0;
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => { drag = e.clientX; this.vel = 0; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (drag == null) return; const d = (e.clientX - drag) * 0.012; this.spin += d; this.vel = d / 0.016; drag = e.clientX; });
    canvas.addEventListener('pointerup', () => (drag = null));
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom = Math.max(0, Math.min(0.72, this.zoom - e.deltaY * 0.001)); }, { passive: false });
    this.dragging = () => drag != null;
    this.running = true;
    const loop = () => { if (!this.running) return; this.frame(); requestAnimationFrame(loop); };
    this.last = performance.now();
    requestAnimationFrame(loop);
  }
  set(look, parent) {
    if (this.char) this.scene.remove(this.char.root);
    this.char = new Character(toCharacter(look, parent), { showCape: false, noBlob: true });
    this.scene.add(this.char.root);
    this.wave = 1.1;   // a happy little hop when something changes
  }
  frame() {
    const now = performance.now(), dt = Math.min((now - this.last) / 1000, 0.05); this.last = now;
    this.t += dt;
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    if (this.canvas.width !== Math.round(w * this.r.getPixelRatio()) || this.canvas.height !== Math.round(h * this.r.getPixelRatio())) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    if (!this.dragging()) { this.vel *= Math.exp(-dt * 3); this.spin += this.vel * dt + dt * 0.25 * (Math.abs(this.vel) < 0.3 ? 1 : 0); }
    if (this.char) {
      const ch = this.char, size = ch.size || 1;
      ch.root.rotation.y = this.spin;
      this.wave = Math.max(0, this.wave - dt);
      ch.update(dt, { speed: 0, grounded: true, swimming: false, vy: 0 });
      ch.root.position.y = this.wave > 0 ? Math.max(0, Math.sin((1.1 - this.wave) * 5.7)) * 0.18 : 0;
      // frame the whole body, or the face when zoomed in
      const fy = (1.02 + this.zoom * 0.98) * size, dist = (7.8 - this.zoom * 4.9) * Math.max(size, 0.9);
      this.cam.position.set(0, fy + 0.55 * (1 - this.zoom) + 0.1, dist);
      this.cam.lookAt(0, fy, 0);
    }
    this.r.render(this.scene, this.cam);
  }
  dispose() { this.running = false; this.r.dispose(); this.r.forceContextLoss?.(); }
}

// Portraits for the player cards (head and shoulders, three-quarter view), cached per look
let snap = null;
const cache = new Map();
export function portrait(look = {}, parent = false) {
  const key = JSON.stringify([look, parent]);
  if (cache.has(key)) return cache.get(key);
  try {
    if (!snap) {
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
      const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
      r.setSize(256, 256, false);
      snap = { r, canvas, ...studio(r, 1, 1) };
    }
    const ch = new Character(toCharacter(look, parent), { showCape: false, noBlob: true });
    ch.update(0.016, { speed: 0, grounded: true, swimming: false, vy: 0 });
    ch.root.rotation.y = 0.45;
    snap.scene.add(ch.root);
    const s = ch.size || 1;
    snap.cam.position.set(0.2, 2.0 * s, 3.4 * s); snap.cam.lookAt(0, 1.72 * s, 0);
    snap.r.setClearColor(0x000000, 0);
    snap.r.render(snap.scene, snap.cam);
    const url = snap.canvas.toDataURL('image/png');
    snap.scene.remove(ch.root);
    cache.set(key, url);
    return url;
  } catch { return ''; }
}
