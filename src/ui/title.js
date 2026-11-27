import * as THREE from 'three';
import { PEAKS } from '../world/towns.js';

// The title screen's backdrop: a slow, high flight around Utah Valley at golden hour, circling between
// Provo and Mount Timpanogos. Runs until a player is picked, then hands the camera back.
const TITLE_HOUR = 18.3;
export class Title {
  constructor(g) {
    this.g = g;
    this.active = true;
    this.t = 0;
    const T = g.terrain, provo = g.towns.find((t) => t.name === 'Provo');
    const pk = PEAKS.find((p) => p.name === 'Mount Timpanogos');
    const timp = pk.x != null ? pk : T.latLonToWorld(pk.lat, pk.lon);
    this.timp = new THREE.Vector3(timp.x, T.heightAt(timp.x, timp.z), timp.z);
    this.center = new THREE.Vector3(provo.x + (timp.x - provo.x) * 0.4, 0, provo.z + (timp.z - provo.z) * 0.4);
    this.center.y = T.heightAt(this.center.x, this.center.z);
    this.look = new THREE.Vector3(); this.cam = new THREE.Vector3(); this.view = new THREE.Vector3();
    this.y = null;
    g.sky.hour = TITLE_HOUR;
  }
  stop() {
    if (!this.active) return;
    this.active = false;
    // dive: fly from the flyover down to the player's camera instead of cutting to it
    const cam = this.g.camera;
    this.dive = { t: 0, dur: 2.3, p: cam.position.clone(), q: cam.quaternion.clone(), fov: cam.fov };
    this.g.hud?.sfx?.('dive');
    if (Math.abs(this.g.sky.hour - TITLE_HOUR) < 0.05) this.g.sky.hour = parseFloat(this.g.params.get('hour')) || 9.5;
  }
  // called every frame after the player camera is placed: blends from the flyover pose into it
  diveUpdate(dt) {
    const d = this.dive;
    if (!d) return;
    const cam = this.g.camera, T = this.g.terrain;
    d.t += dt;
    const k = Math.min(1, d.t / d.dur);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;     // ease in-out
    const end = cam.position.clone(), endQ = cam.quaternion.clone();
    cam.position.lerpVectors(d.p, end, e);
    cam.position.y += Math.sin(Math.PI * e) * 40 * (1 - e * 0.6);             // an arc over whatever is in between
    // never through hills: clear the ground under the camera and a little around it (terrain facets vs. sampled height)
    const P = cam.position; let gy = -1e9;
    for (const [ox, oz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) gy = Math.max(gy, T.heightAt(P.x + ox, P.z + oz));
    P.y = Math.max(P.y, gy + 14 * (1 - e) + 2.2 * e + 0.6);
    cam.quaternion.slerpQuaternions(d.q, endQ, Math.min(1, e * 1.15));
    cam.fov = d.fov + (60 - d.fov) * e + Math.sin(Math.PI * e) * 10;          // a speed-rush widen mid-dive
    cam.updateProjectionMatrix();
    if (k >= 1) { this.dive = null; cam.fov = 60; cam.updateProjectionMatrix(); }
  }
  update(dt) {
    if (!this.active) return null;
    const g = this.g, T = g.terrain;
    this.t += dt;
    g.sky.hour = TITLE_HOUR + Math.sin(this.t * 0.02) * 0.15;
    const a = 2.3 + this.t * 0.03, R = 250 + Math.sin(this.t * 0.07) * 30;
    const x = this.center.x + Math.cos(a) * R, z = this.center.z + Math.sin(a) * R;
    // stay well above whatever is under the camera, smoothly
    let need = this.center.y + 95;
    for (let i = 0; i <= 6; i++) { const f = i / 6, px = x + (this.timp.x - x) * f * 0.35, pz = z + (this.timp.z - z) * f * 0.35; need = Math.max(need, T.heightAt(px, pz) + 55); }
    this.y = this.y == null ? need : this.y + (need - this.y) * (1 - Math.exp(-dt * 0.8));
    this.cam.set(x, this.y, z);
    // look between the valley floor and the peak, drifting
    const k = 0.55 + Math.sin(this.t * 0.05) * 0.2;
    this.look.set(this.center.x + (this.timp.x - this.center.x) * k, this.center.y + (this.timp.y - this.center.y) * k * 0.75, this.center.z + (this.timp.z - this.center.z) * k);
    const cam = g.camera;
    cam.position.copy(this.cam);
    cam.lookAt(this.look);
    if (cam.fov !== 52) { cam.fov = 52; cam.updateProjectionMatrix(); }
    // trees/grass/sky follow a point a little ahead of the camera
    return this.view.set(x + (this.look.x - x) * 0.25, 0, z + (this.look.z - z) * 0.25);
  }
}
