import * as THREE from 'three';
import { GeoBuilder, mat } from '../util/geo.js';
import { clamp } from '../util/noise.js';

// ============================================================================================
// RIDES: the transportation ladder. Every ride is unlocked by something that happened in REAL
// life, confirmed by a parent in the 👪 dashboard (behind the PIN). Nothing is bought or ground out.
// Parents start with the truck. Add a ride: give it an entry here, then a model in BUILDERS.
//   built: false = shows in the garage and can be confirmed, the model comes in a later update.
// ============================================================================================
export const RIDES = [
  { id: 'scooter', icon: '🛴', name: 'Scooter', milestone: 'Rides a scooter or balance bike all the way around the block', speed: 'faster than running', built: false },
  { id: 'bike', icon: '🚲', name: 'Bike', milestone: 'Rides a bike with no training wheels', speed: 'twice as fast as running', built: false },
  { id: 'trail', icon: '🚵', name: 'Trail bike', milestone: 'Rides a real dirt trail, or up a big hill without stopping', speed: 'fast, and climbs mountains', built: false },
  { id: 'canoe', icon: '🛶', name: 'Canoe', milestone: 'Swims the length of a pool on their own', speed: 'crosses Utah Lake', built: false },
  { id: 'tacoma', icon: '🛻', name: '2025 Tacoma', milestone: 'Has a real driver’s license (grown-ups start with it)', speed: 'the fastest thing in the Realm', built: true, color: 'Underground grey' },
];
export const ride = (id) => RIDES.find((r) => r.id === id);

// ------------------------------------------------------------------ the truck model
// Low-poly 2025 Tacoma (4th gen) crew cab, short bed, dark grey. Units: the character is ~1.9 tall,
// so the truck is built at people scale. Origin = ground under the middle of the wheelbase, +z = forward.
const PAINT = 0x767c83, PAINT_DARK = 0x5b6066, BLACK = 0x1d1e20, TRIM = 0x2b2d30, GLASS = 0x1b2630;
// K scales the whole model up: the game's people are chunky, so a true-to-life truck would be too small for them
export const TRUCK = { R: 0.46, track: 0.9, axle: 1.82, K: 1.35, seat: { x: 0.43, y: 0.72, z: 0.18 } };

// a box whose 8 corners come from fn(sx, sy, sz) with s = ±1  (for raked windshields, sloped hoods…)
function shape(fn) {
  const g = new THREE.BoxGeometry(1, 1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = fn(Math.sign(p.getX(i)), Math.sign(p.getY(i)), Math.sign(p.getZ(i)));
    p.setXYZ(i, x, y, z);
  }
  return g;
}
const box = (x0, x1, y0, y1, z0, z1) => shape((sx, sy, sz) => [sx < 0 ? x0 : x1, sy < 0 ? y0 : y1, sz < 0 ? z0 : z1]);
const I = new THREE.Matrix4();

function tailgateTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const x = c.getContext('2d');
  x.clearRect(0, 0, 512, 96);
  x.font = '800 72px Nunito, Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = 'rgba(20,21,23,0.9)'; x.fillText('TACOMA', 256, 50);
  x.fillStyle = 'rgba(150,155,160,0.55)'; x.fillText('TACOMA', 256, 47);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildTacoma() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const B = new GeoBuilder(), L = new GeoBuilder();
  const add = (geo, color, m = I) => B.add(geo, m, new THREE.Color(color));
  const W = 1.03;
  // --- cab + front end ---
  add(shape((sx, sy, sz) => [sx * (sz > 0 ? 0.97 : W), sy < 0 ? 0.62 : sz > 0 ? 1.33 : 1.41, sz < 0 ? 1.22 : sy > 0 ? 2.66 : 2.8]), PAINT);   // hood + nose
  add(box(-0.5, 0.5, 1.405, 1.47, 1.45, 2.35), PAINT_DARK);                                                                            // hood bulge
  add(box(-0.22, 0.22, 1.44, 1.5, 1.75, 2.05), BLACK);                                                                                 // hood scoop
  add(box(-W, W, 0.62, 1.41, -0.64, 1.22), PAINT);                                                                                     // cab doors
  add(box(-W - 0.01, W + 0.01, 0.62, 0.8, -0.64, 1.22), PAINT_DARK);                                                                   // lower cladding
  add(box(-W - 0.012, W + 0.012, 1.0, 1.02, -0.64, 1.22), PAINT_DARK);                                                                 // body crease
  for (const z of [0.3, -0.62]) add(box(-W - 0.015, W + 0.015, 0.66, 1.4, z, z + 0.02), TRIM);                                          // door seams
  for (const z of [0.15, -0.5]) for (const s of [-1, 1]) add(box(s * (W + 0.03) - 0.02, s * (W + 0.03) + 0.02, 1.25, 1.29, z - 0.12, z), TRIM); // handles
  // greenhouse: glass, then pillars + roof in paint on top of it
  const gh = (sx, sy, sz) => [sx * (sy < 0 ? 0.97 : 0.84), sy < 0 ? 1.41 : 2.0, sz < 0 ? (sy < 0 ? -0.64 : -0.58) : sy < 0 ? 1.22 : 0.34];
  L.add(shape(gh), I, new THREE.Color(GLASS));
  add(box(-0.86, 0.86, 1.98, 2.05, -0.6, 0.36), PAINT);                                                                                 // roof
  add(box(-0.08, 0.08, 2.05, 2.09, -0.45, -0.25), BLACK);                                                                               // shark fin
  for (const s of [-1, 1]) {
    add(shape((sx, sy, sz) => { const y = sy < 0 ? 1.41 : 2.0, x = s * (y < 1.5 ? 0.975 : 0.845) + sx * 0.03, z = (sy < 0 ? 1.22 : 0.34) + sz * 0.05; return [x, y, z]; }), PAINT_DARK);  // A pillar
    add(box(s * 0.9 - 0.06, s * 0.9 + 0.06, 1.41, 2.0, 0.24, 0.32).translate(s * 0.02, 0, 0), BLACK);                                   // B pillar (blacked out)
    add(shape((sx, sy, sz) => [s * (sy < 0 ? 0.975 : 0.845) + sx * 0.03, sy < 0 ? 1.41 : 2.0, (sy < 0 ? -0.64 : -0.58) + (sz + 1) * 0.08]), PAINT); // C pillar
    add(box(s * W - 0.04, s * W + 0.04, 1.36, 1.44, -0.64, 1.22), TRIM);                                                                // window trim
    // mirrors
    add(box(s * 1.04, s * 1.2, 1.42, 1.62, 1.02, 1.16).translate(s > 0 ? 0 : 0, 0, 0), PAINT);
    add(box(s * 1.0, s * 1.08, 1.45, 1.52, 1.08, 1.14), BLACK);
    // rock rails / step
    add(box(s * 0.9, s * 1.09, 0.5, 0.6, -0.55, 1.15), BLACK);
  }
  // --- front fascia: big black grille with bars, slim lights, bumper, skid plate ---
  add(shape((sx, sy, sz) => [sx * (sy > 0 ? 0.8 : 0.72), sy < 0 ? 0.8 : 1.27, sz < 0 ? 2.7 : 2.815]), BLACK);
  for (let i = 0; i < 5; i++) { const y = 0.86 + i * 0.09; add(box(-0.74 + (4 - i) * 0.01, 0.74 - (4 - i) * 0.01, y, y + 0.03, 2.7, 2.83), TRIM); }
  add(box(-0.14, 0.14, 1.0, 1.12, 2.82, 2.85), 0x9aa0a6);                                                                              // badge spot (plain)
  add(box(-1.0, 1.0, 0.5, 0.8, 2.62, 2.93), TRIM);                                                                                      // front bumper
  add(box(-0.62, 0.62, 0.55, 0.72, 2.92, 2.95), BLACK);                                                                                 // lower intake
  add(box(-0.5, 0.5, 0.42, 0.52, 1.9, 2.85), 0x3a3c3f);                                                                                 // skid plate
  for (const s of [-1, 1]) add(box(s * 0.92 - 0.06, s * 0.92 + 0.06, 0.52, 0.66, 2.9, 2.98), 0xd04a1e);                                  // tow hooks
  // --- bed ---
  add(box(-W, W, 0.62, 0.95, -3.02, -0.66), PAINT);
  add(box(-W - 0.01, W + 0.01, 0.62, 0.8, -3.02, -0.66), PAINT_DARK);
  add(box(-0.94, 0.94, 0.95, 0.98, -2.94, -0.72), 0x1a1a1b);                                                                            // bed liner
  for (const s of [-1, 1]) {
    add(box(s * 0.94, s * W, 0.95, 1.42, -3.02, -0.66), PAINT);                                                                         // bed sides
    add(box(s * 0.92, s * (W + 0.005), 1.42, 1.46, -3.0, -0.68), TRIM);                                                                  // bed rail caps
    add(box(s * (W + 0.012) - 0.001, s * (W + 0.012), 1.0, 1.02, -3.02, -0.66), PAINT_DARK);                                             // crease
  }
  add(box(-0.94, 0.94, 0.95, 1.42, -0.72, -0.66), PAINT);                                                                               // bed front wall
  add(box(-W, W, 0.62, 1.42, -3.1, -3.02), PAINT);                                                                                      // tailgate
  add(box(-0.18, 0.18, 1.3, 1.36, -3.11, -3.1), TRIM);                                                                                  // tailgate handle
  add(box(-1.0, 1.0, 0.5, 0.72, -3.24, -3.0), TRIM);                                                                                    // rear bumper
  add(box(-0.12, 0.12, 0.42, 0.5, -3.32, -3.1), 0x5a5d60);                                                                              // hitch
  add(box(0.55, 0.65, 0.42, 0.5, -3.06, -2.6), 0x6a6d70);                                                                               // exhaust
  // --- fender flares (black arches over each wheel) ---
  for (const s of [-1, 1]) for (const az of [TRUCK.axle, -TRUCK.axle]) {
    const g = new THREE.CylinderGeometry(TRUCK.R + 0.14, TRUCK.R + 0.14, 0.2, 9, 1, true, 0, Math.PI);   // top half-arch, axis along x
    add(g, BLACK, mat(s * (W - 0.02), TRUCK.R, az, 0, 1, 1, 1, 0, Math.PI / 2));
  }
  // --- interior that shows through the glass: seats + steering wheel ---
  for (const x of [0.43, -0.43]) { add(box(x - 0.26, x + 0.26, 0.62, 0.68, -0.05, 0.45), 0x2a2a2c); add(box(x - 0.24, x + 0.24, 0.68, 1.62, -0.12, -0.02), 0x2a2a2c); }
  add(box(-0.9, 0.9, 0.62, 0.9, -0.62, -0.1), 0x2a2a2c);                                                                                  // rear bench
  add(box(-0.95, 0.95, 1.1, 1.38, 1.0, 1.2), 0x252527);                                                                                  // dash
  const mesh = new THREE.Mesh(B.build(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.castShadow = true; mesh.receiveShadow = true;
  body.add(mesh);
  const glass = new THREE.Mesh(L.build(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: 0.55, depthWrite: false }));
  glass.renderOrder = 2;
  body.add(glass);
  const wheelGeo = new THREE.TorusGeometry(0.17, 0.05, 6, 14);
  const steering = new THREE.Mesh(wheelGeo, new THREE.MeshLambertMaterial({ color: 0x151516 }));
  steering.position.set(TRUCK.seat.x, 1.3, 0.78); steering.rotation.x = -0.45;
  body.add(steering);
  // tailgate lettering
  const tg = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.22), new THREE.MeshLambertMaterial({ map: tailgateTexture(), transparent: true, depthWrite: false }));
  tg.position.set(0, 1.12, -3.105); tg.rotation.y = Math.PI;
  body.add(tg);
  // --- lights (their own materials so they can glow) ---
  const head = new THREE.MeshLambertMaterial({ color: 0xe8eef2, emissive: 0xfff6dd, emissiveIntensity: 0.35, flatShading: true });
  const tail = new THREE.MeshLambertMaterial({ color: 0x8a1410, emissive: 0xff2010, emissiveIntensity: 0.15, flatShading: true });
  const lights = new THREE.Group(); body.add(lights);
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(shape((sx, sy, sz) => [s * (0.8 + (sx + 1) * 0.1) - (s < 0 ? 0 : 0), sy < 0 ? 1.18 : 1.29, sz < 0 ? 2.66 : 2.78 - (sx * s + 1) * 0.04]), head);
    const drl = new THREE.Mesh(box(s * 0.62 - 0.18, s * 0.62 + 0.18, 1.255, 1.275, 2.79, 2.81), head);
    const tl = new THREE.Mesh(box(s * 0.98 - 0.05, s * 0.98 + 0.05, 0.92, 1.38, -3.12, -3.0), tail);
    lights.add(hl, drl, tl);
  }
  const third = new THREE.Mesh(box(-0.2, 0.2, 1.98, 2.02, -0.63, -0.6), tail); lights.add(third);
  // boost flame out of the exhaust
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.7, 7), new THREE.MeshBasicMaterial({ color: 0xffa23a, transparent: true, opacity: 0.85 }));
  flame.rotation.x = -Math.PI / 2; flame.position.set(0.6, 0.46, -3.4); flame.visible = false;
  body.add(flame);
  // --- wheels: 33" all-terrains, matte black rims with a machined lip ---
  const wheels = [];
  const tire = new THREE.CylinderGeometry(TRUCK.R, TRUCK.R, 0.36, 14).rotateZ(Math.PI / 2);
  const WB = new GeoBuilder();
  WB.add(tire, I, new THREE.Color(0x19191a));
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; WB.add(new THREE.BoxGeometry(0.37, 0.07, 0.11), mat(0, Math.cos(a) * TRUCK.R, Math.sin(a) * TRUCK.R, 0, 1, 1, 1, -a), new THREE.Color(0x111112)); } // tread blocks
  WB.add(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 14).rotateZ(Math.PI / 2), mat(0.185), new THREE.Color(0x8c9094));                  // lip
  WB.add(new THREE.CylinderGeometry(0.27, 0.27, 0.03, 14).rotateZ(Math.PI / 2), mat(0.19), new THREE.Color(0x232426));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; WB.add(new THREE.BoxGeometry(0.03, 0.05, 0.26), mat(0.205, Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0, 1, 1, 1, -a + Math.PI / 2), new THREE.Color(0x3a3c3f)); }
  WB.add(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 8).rotateZ(Math.PI / 2), mat(0.21), new THREE.Color(0x9aa0a6));
  const wgeo = WB.build(), wmat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const steer = new THREE.Group(); steer.position.set(x * TRUCK.track, TRUCK.R, z * TRUCK.axle);
    const spin = new THREE.Mesh(wgeo, wmat); spin.castShadow = true;
    if (x < 0) spin.scale.x = -1;   // rim faces outward on both sides
    steer.add(spin); root.add(steer);
    wheels.push({ steer, spin, x: x * TRUCK.track, z: z * TRUCK.axle, front: z > 0, comp: 0 });
  }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 6.4), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.28, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, 0.06, -0.12); root.add(shadow);
  root.scale.setScalar(TRUCK.K);
  return { root, body, wheels, head, tail, flame, shadow };
}

// ------------------------------------------------------------------ skid marks (ring buffer of quads)
class Skids {
  constructor(scene, n = 900) {
    this.n = n; this.i = 0;
    this.pos = new Float32Array(n * 6 * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo = g;
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x1a1612, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  add(a, b, w) {
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz);
    if (l < 0.05 || l > 4) return;
    const nx = (-dz / l) * w, nz = (dx / l) * w, P = this.pos, o = this.i * 18;
    const v = [a.x - nx, a.y, a.z - nz, a.x + nx, a.y, a.z + nz, b.x + nx, b.y, b.z + nz, a.x - nx, a.y, a.z - nz, b.x + nx, b.y, b.z + nz, b.x - nx, b.y, b.z - nz];
    for (let k = 0; k < 18; k++) P[o + k] = v[k];
    this.i = (this.i + 1) % this.n;
    this.geo.attributes.position.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ engine / tyres / horn (WebAudio, no files)
class TruckAudio {
  constructor(hud) { this.hud = hud; this.on = false; }
  start() {
    if (this.on) return;
    try {
      const a = (this.hud.audio ||= new AudioContext());
      if (a.state === 'suspended') a.resume();
      const out = a.createGain(); out.gain.value = 0; out.connect(this.hud.master || a.destination);
      const filt = a.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 500; filt.Q.value = 3;
      const shaper = a.createWaveShaper();
      const curve = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 2.6); }
      shaper.curve = curve;
      const o1 = a.createOscillator(), o2 = a.createOscillator(), o3 = a.createOscillator();
      o1.type = 'sawtooth'; o2.type = 'square'; o3.type = 'sawtooth';
      const g1 = a.createGain(), g2 = a.createGain(), g3 = a.createGain(); g1.gain.value = 0.5; g2.gain.value = 0.25; g3.gain.value = 0.2;
      o1.connect(g1).connect(shaper); o2.connect(g2).connect(shaper); o3.connect(g3).connect(shaper);
      shaper.connect(filt).connect(out);
      // a loop of noise for tyre screech, gravel and wind
      const buf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const noise = a.createBufferSource(); noise.buffer = buf; noise.loop = true;
      const sq = a.createBiquadFilter(); sq.type = 'bandpass'; sq.frequency.value = 1900; sq.Q.value = 6;
      const sqG = a.createGain(); sqG.gain.value = 0;
      const wind = a.createBiquadFilter(); wind.type = 'lowpass'; wind.frequency.value = 380;
      const windG = a.createGain(); windG.gain.value = 0;
      const grav = a.createBiquadFilter(); grav.type = 'bandpass'; grav.frequency.value = 600; grav.Q.value = 0.8;
      const gravG = a.createGain(); gravG.gain.value = 0;
      noise.connect(sq).connect(sqG).connect(this.hud.master || a.destination);
      noise.connect(wind).connect(windG).connect(this.hud.master || a.destination);
      noise.connect(grav).connect(gravG).connect(this.hud.master || a.destination);
      for (const o of [o1, o2, o3, noise]) o.start();
      Object.assign(this, { a, out, filt, o1, o2, o3, noise, sqG, windG, gravG, on: true });
    } catch { this.on = false; }
  }
  update({ rpm, load, screech, speed, rough, boost }) {
    if (!this.on) return;
    const t = this.a.currentTime, muted = this.hud.muted;
    const f = 34 + rpm * 96;
    this.o1.frequency.setTargetAtTime(f, t, 0.03);
    this.o2.frequency.setTargetAtTime(f * 0.5, t, 0.03);
    this.o3.frequency.setTargetAtTime(f * 1.505, t, 0.03);
    this.filt.frequency.setTargetAtTime(260 + rpm * 900 + load * 700 + (boost ? 900 : 0), t, 0.05);
    this.out.gain.setTargetAtTime(muted ? 0 : 0.06 + load * 0.06 + rpm * 0.04, t, 0.05);
    this.sqG.gain.setTargetAtTime(muted ? 0 : screech * 0.07, t, 0.04);
    this.windG.gain.setTargetAtTime(muted ? 0 : Math.min(speed / 60, 1) ** 2 * 0.12, t, 0.1);
    this.gravG.gain.setTargetAtTime(muted ? 0 : rough * Math.min(speed / 25, 1) * 0.05, t, 0.08);
  }
  stop() {
    if (!this.on) return;
    const t = this.a.currentTime;
    for (const g of [this.out, this.sqG, this.windG, this.gravG]) g.gain.setTargetAtTime(0, t, 0.08);
    const nodes = [this.o1, this.o2, this.o3, this.noise];
    setTimeout(() => nodes.forEach((n) => { try { n.stop(); } catch {} }), 600);
    this.on = false;
    this.horn(false);
  }
  horn(down) {
    if (!this.a) return;
    if (down && !this.hornNodes && !this.hud.muted) {
      const a = this.a, g = a.createGain(); g.gain.value = 0.0001; g.connect(this.hud.master || a.destination);
      g.gain.setTargetAtTime(0.07, a.currentTime, 0.01);
      const os = [349, 440].map((f) => { const o = a.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(g); o.start(); return o; });
      this.hornNodes = { g, os };
    } else if (!down && this.hornNodes) {
      const { g, os } = this.hornNodes; this.hornNodes = null;
      g.gain.setTargetAtTime(0, this.a.currentTime, 0.02);
      setTimeout(() => os.forEach((o) => { try { o.stop(); } catch {} }), 200);
    }
  }
  thud(v) {
    if (!this.a || this.hud.muted) return;
    const a = this.a, now = a.currentTime, o = a.createOscillator(), g = a.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(120, now); o.frequency.exponentialRampToValueAtTime(40, now + 0.25);
    g.gain.setValueAtTime(Math.min(0.35, 0.08 + v * 0.015), now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    o.connect(g).connect(this.hud.master || a.destination); o.start(now); o.stop(now + 0.35);
  }
}

// ------------------------------------------------------------------ driving
// Arcade truck physics tuned for fun: grippy until you pull the handbrake (Space), then it slides;
// drifting and big air charge the boost (Shift). Real terrain under every wheel, so the body pitches
// and rolls over the Wasatch and the suspension soaks up landings.
const TUNE = {
  accel: 24, brake: 46, reverse: 15, topRoad: 47, topDirt: 39, topBoost: 61, boostAccel: 26,
  grip: 9, gripDirt: 6.5, gripDrift: 1.3, turn: 2.15, gravity: 30, mph: 2.0,
};
const GEARS = [0, 11, 21, 31, 43, 56, 999];

export class Garage {
  constructor(g) {
    this.g = g;
    this.truck = null;           // the parked/driven truck, when one has been called
    this.driving = false;
    this.boost = 1;
    this.skids = new Skids(g.scene);
    this.audio = new TruckAudio(g.hud);
    this.camT = 0; this.shake = 0; this.dustT = 0; this.airT = 0; this.drift = 0; this.driftCharge = 0;
    this.v = new THREE.Vector3(); this.pos = new THREE.Vector3(); this.yaw = 0; this.yawRate = 0; this.vy = 0; this.steer = 0;
    this.grounded = true; this._airPitch = 0; this._airRoll = 0;
    this.susp = { y: 0, vy: 0, p: 0, vp: 0, r: 0, vr: 0 };
    this.lastSkid = [null, null];
    this.hud = this.buildHUD();
    addEventListener('keydown', (e) => {
      if (!g.started || (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) return;
      if (e.code === 'KeyR' && !e.repeat) { if (e.shiftKey || !this.usable().length) this.openGarage(); else if (!this.driving) this.summon(); }
    });
  }

  // ---------------- who has what
  unlocks() { return this.g.profile?.unlocks || {}; }
  has(id) { return !!this.unlocks()[id]; }
  usable() { return RIDES.filter((r) => r.built && this.has(r.id)); }

  buildHUD() {
    const el = document.createElement('div');
    el.id = 'drive';
    el.innerHTML = `<div class="dr-speed"><b>0</b><span>mph</span></div><div class="dr-gear">P</div>
      <div class="dr-boost"><i></i><label>BOOST</label></div>
      <div class="dr-keys"><span><b>W</b><b>S</b> gas · brake</span><span><b>A</b><b>D</b> steer</span><span><b>Space</b> drift</span><span><b>Shift</b> boost</span><span><b>F</b> horn</span><span><b>E</b> get out</span></div>
      <div class="dr-pop"></div>`;
    document.getElementById('hud').appendChild(el);
    // touch: boost and horn buttons appear while driving; a car button calls your ride
    const t = document.getElementById('touch');
    const mk = (id, txt) => { const b = document.createElement('button'); b.className = 'tb'; b.id = id; b.textContent = txt; t.appendChild(b); return b; };
    const boost = mk('tb-boost', '🔥'), car = mk('tb-car', '🛻');
    const hold = (b, code) => {
      b.addEventListener('touchstart', (e) => { e.preventDefault(); this.g.controller.keys.add(code); dispatchEvent(new KeyboardEvent('keydown', { code })); });
      b.addEventListener('touchend', (e) => { e.preventDefault(); this.g.controller.keys.delete(code); dispatchEvent(new KeyboardEvent('keyup', { code })); });
    };
    hold(boost, 'ShiftLeft'); hold(car, 'KeyR');
    return { el, speed: el.querySelector('.dr-speed b'), gear: el.querySelector('.dr-gear'), boost: el.querySelector('.dr-boost i'), pop: el.querySelector('.dr-pop') };
  }
  pop(text) {
    const p = this.hud.pop;
    p.textContent = text; p.classList.remove('on'); void p.offsetWidth; p.classList.add('on');
  }

  // ---------------- the garage screen (Shift+R, or R when nothing is unlocked yet)
  openGarage() {
    const g = this.g, name = g.profile?.name || 'you';
    const rows = RIDES.map((r) => {
      const got = this.has(r.id), when = got ? new Date(this.unlocks()[r.id]).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : '';
      const btn = got && r.built ? `<button class="go" data-call="${r.id}">Call it here</button>` : got ? '<em>Unlocked! Being built in the workshop…</em>' : '<em>🔒 Real-life unlock</em>';
      return `<div class="gr-row ${got ? 'got' : ''}"><span class="gr-ic">${r.icon}</span><div><b>${r.name}</b> <small>${r.speed}</small><p>${got ? `Unlocked ${when}` : `Unlocks when ${name.split(' ')[0]} ${r.milestone.charAt(0).toLowerCase() + r.milestone.slice(1)}.`}</p></div>${btn}</div>`;
    }).join('');
    g.ui.openModal('garage', `<div class="mhead">🏁 Garage<button class="x">✕</button></div><div class="mbody garage">
      <p class="gr-note">Rides here are unlocked by things you do <b>in real life</b>. When you do one, show a grown-up, and they can unlock it in the 👪 parent area.</p>${rows}</div>`);
    g.ui.modalEl.querySelectorAll('[data-call]').forEach((b) => (b.onclick = () => { g.ui.closeModal(); this.summon(b.dataset.call); g.relock?.(); }));
  }

  // ---------------- park / call / get in / get out
  ensureTruck() {
    if (this.truck) return this.truck;
    this.truck = buildTacoma();
    this.g.scene.add(this.truck.root);
    this.headLight = new THREE.SpotLight(0xfff2d6, 0, 70, 0.55, 0.5, 1.2);
    this.headLight.position.set(0, 1.3, 2.6); this.headLight.target.position.set(0, 0, 18);
    this.truck.body.add(this.headLight, this.headLight.target);
    return this.truck;
  }
  groundAt(x, z) { return Math.max(this.g.terrain.heightAt(x, z), this.g.colliders.platformHeight(x, z)); }
  place(x, z, yaw) {
    this.ensureTruck();
    const p = { x, z };
    this.g.colliders.resolve(p, 1.4 * TRUCK.K);
    this.pos.set(p.x, this.groundAt(p.x, p.z), p.z);
    this.yaw = yaw; this.v.set(0, 0, 0); this.vy = 0; this.yawRate = 0;
    this.pos.y = this.smoothGround(); this._sgPrev = this.pos.y; this.grounded = true;
    Object.assign(this.susp, { y: 0.4, vy: 0, p: 0, vp: 0, r: 0, vr: 0 });   // drops in with a little bounce
    this.pose(0.016);
  }
  summon(id = this.usable()[0]?.id) {
    const g = this.g, c = g.controller;
    if (!id || !ride(id)?.built || !this.has(id)) { this.openGarage(); return; }
    if (this.driving) return;
    // park it beside you, facing the way the camera looks
    const right = { x: -Math.cos(c.yaw), z: Math.sin(c.yaw) };
    this.place(c.pos.x + right.x * 5 + Math.sin(c.yaw) * 2.5, c.pos.z + right.z * 5 + Math.cos(c.yaw) * 2.5, c.yaw);
    g.particles.burst(this.pos.clone().add(new THREE.Vector3(0, 0.6, 0)), 0xd8c8a8, 18, 1.4, 0.6);
    g.hud.sfx('blip');
    g.hud.chat('Your Tacoma pulls up. Press E to get in.', 'good');
  }
  candidates(x, z, out) {
    if (!this.truck || this.driving || !this.has('tacoma')) return;
    const d = Math.hypot(x - this.pos.x, z - this.pos.z);
    if (d < 6.5) out.push({ d: d - 2.5, label: 'Get in your Tacoma', sub: '2025 · Underground grey', run: () => this.enter() });
  }
  enter() {
    const g = this.g, c = g.controller, ch = g.character;
    if (this.driving || !this.truck) return;
    g.actions.cancel(true);
    this.driving = true;
    document.body.classList.add('driving');
    this.savedDist = c.distTarget;
    c.distTarget = Math.max(13.5, c.distTarget);
    this.truck.body.add(ch.root);
    ch.root.position.set(TRUCK.seat.x, TRUCK.seat.y - (0.98 * (ch.outfit.scale || 1)) / TRUCK.K + 0.04, TRUCK.seat.z);
    ch.root.rotation.set(0, 0, 0);
    ch.root.scale.setScalar(1 / TRUCK.K);
    ch.seated = true;
    if (ch.blob) ch.blob.visible = false;
    this.camYaw = c.yaw; this.camT = 0;
    this.audio.start();
    this.hud.el.classList.add('on');
    this.relabel(true);
    g.hud.sfx('blip');
  }
  exit() {
    const g = this.g, c = g.controller, ch = g.character;
    if (!this.driving) return;
    const sp = this.v.length();
    if (sp > 6) { this.pop('Slow down to get out!'); return; }
    this.driving = false;
    document.body.classList.remove('driving');
    this.audio.stop();
    this.hud.el.classList.remove('on');
    this.relabel(false);
    g.scene.add(ch.root);
    ch.root.scale.setScalar(1);
    ch.seated = false;
    c.distTarget = this.savedDist || 7.5;
    const p = this.doorPoint();
    c.teleport(p.x, p.z);
    c.facing = this.yaw + Math.PI / 2;
    this.v.set(0, 0, 0); this.yawRate = 0;
    this.truck.flame.visible = false;
    this.truck.tail.emissiveIntensity = 0.15;
  }

  // touch buttons say what they do in the truck: jump = drift, attack = horn
  relabel(on) {
    for (const [id, txt] of [['tb-jump', '↯'], ['tb-atk', '📯']]) {
      const b = document.getElementById(id); if (!b) continue;
      if (on) { b.dataset.walk ??= b.textContent; b.textContent = txt; } else if (b.dataset.walk) b.textContent = b.dataset.walk;
    }
  }

  // where you stand after stepping out of the driver's door (truck's local +x is the driver side)
  doorPoint() {
    const lx = Math.cos(this.yaw), lz = -Math.sin(this.yaw);
    const p = { x: this.pos.x + lx * 2.1 * TRUCK.K + Math.sin(this.yaw) * 0.3, z: this.pos.z + lz * 2.1 * TRUCK.K + Math.cos(this.yaw) * 0.3 };
    this.g.colliders.resolve(p, 0.5);
    return p;
  }

  // ---------------- input
  input() {
    const c = this.g.controller, k = c.keys;
    let thr = 0, brk = 0, st = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) thr = 1;
    if (k.has('KeyS') || k.has('ArrowDown')) brk = 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) st -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) st += 1;
    const tm = c.touchMove;
    if (tm && tm.mag > 0.12) { st = clamp(tm.x * 1.3, -1, 1); if (tm.y < -0.2) thr = clamp(-tm.y * 1.2, 0, 1); if (tm.y > 0.3) brk = clamp(tm.y, 0, 1); }
    const gp = this.g.pad?.pad();
    let padBoost = false, padHorn = false;
    if (gp) {
      const lx = Math.abs(gp.axes[0]) > 0.15 ? gp.axes[0] : 0;
      if (lx) st = lx;
      const rt = gp.buttons[7]?.value || 0, lt = gp.buttons[6]?.value || 0;
      if (rt > 0.05) thr = rt;
      if (lt > 0.05) brk = lt;
      if (!rt && !lt && c.padMove && c.padMove.y < -0.4) thr = -c.padMove.y;   // stick up also drives
      padBoost = !!gp.buttons[1]?.pressed;
      padHorn = !!gp.buttons[11]?.pressed;
    }
    const horn = k.has('KeyF') || padHorn;
    if (horn !== this._horn) { this.audio.horn(horn); this._horn = horn; }
    return { thr, brk, st, hand: k.has('Space'), boost: k.has('ShiftLeft') || k.has('ShiftRight') || padBoost };
  }

  // ---------------- every frame while driving (replaces the walking controller)
  update(dt) {
    if ((this._rideT = (this._rideT || 0) - dt) <= 0) { this._rideT = 1; document.body.classList.toggle('has-ride', this.usable().length > 0); }
    if (!this.truck) return;
    if (!this.driving) { this.pose(dt); return; }
    const g = this.g, T = this.g.terrain, c = g.controller;
    const enabled = c.enabled && !g.dead;
    const inp = enabled ? this.input() : { thr: 0, brk: 0, st: 0, hand: false, boost: false };
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), rx = -fz, rz = fx;
    let vF = this.v.x * fx + this.v.z * fz, vR = this.v.x * rx + this.v.z * rz;
    const k = Math.round(T.gx(this.pos.x)), j = Math.round(T.gz(this.pos.z));
    const onRoad = !!(T.road[T.idx(k, j)] || T.plaza[T.idx(k, j)]);
    const water = T.waterLevelAt(this.pos.x, this.pos.z), ground0 = this.groundAt(this.pos.x, this.pos.z), depth = water - ground0;

    // steering: quick in, quicker back to centre; less lock at speed
    const stTarget = inp.st;
    this.steer += (stTarget - this.steer) * (1 - Math.exp(-dt * (stTarget ? 7 : 10)));
    const boosting = inp.boost && this.boost > 0.02 && inp.thr > 0 && this.grounded;
    if (this.grounded) {
      const top = boosting ? TUNE.topBoost : onRoad ? TUNE.topRoad : TUNE.topDirt;
      if (inp.thr > 0 && vF > -1) vF += (TUNE.accel * (1 - clamp(vF / top, 0, 1) ** 1.6) + (boosting ? TUNE.boostAccel : 0)) * inp.thr * dt;
      if (inp.brk > 0) { if (vF > 0.6) vF -= TUNE.brake * inp.brk * dt; else vF = Math.max(vF - TUNE.accel * 0.6 * inp.brk * dt, -TUNE.reverse); }
      if (inp.thr > 0 && vF < -0.6) vF += TUNE.brake * inp.thr * dt;
      if (!inp.thr && !inp.brk) vF -= Math.sign(vF) * Math.min(Math.abs(vF), (2.2 + Math.abs(vF) * 0.05) * dt);
      if (vF > top) vF += (top - vF) * (1 - Math.exp(-dt * 1.5));
      if (inp.hand) vF -= Math.sign(vF) * Math.min(Math.abs(vF), 7 * dt);
      // turning: speed-sensitive, bigger with the handbrake
      const sp = Math.abs(vF);
      const authority = clamp(sp / 7, 0, 1) * (1 - Math.min(sp / 95, 0.55));
      let want = -this.steer * TUNE.turn * authority * Math.sign(vF || 1);
      if (inp.hand && sp > 8) want *= 1.55;
      if (Math.abs(vR) > 3) want *= 1.15;
      this.yawRate += (want - this.yawRate) * (1 - Math.exp(-dt * 8));
      // tyres: grip pulls the slide back in line, the handbrake lets it go
      // a drift starts with the handbrake and holds while you keep steering into it; ordinary turns stay grippy
      if (inp.hand && sp > 8) this.drifting = true;
      else if (Math.abs(vR) < 2.5 || sp < 6) this.drifting = false;
      const slideGrip = inp.hand ? TUNE.gripDrift : this.drifting && Math.abs(this.steer) > 0.3 ? 2.4 : onRoad ? TUNE.grip : TUNE.gripDirt;
      vR *= Math.exp(-slideGrip * dt);
      // wading
      if (depth > 0.4) { const d = clamp(depth, 0, 2); vF *= Math.exp(-d * 1.4 * dt); vR *= Math.exp(-d * 2 * dt); }
    } else {
      this.yawRate *= Math.exp(-dt * 1.5);
      this.yawRate += -this.steer * 0.6 * dt;   // a little air control
    }
    // velocity stays in the world while the nose turns; next frame the difference shows up as slide (vR)
    this.v.set(fx * vF + rx * vR, 0, fz * vF + rz * vR);
    this.yaw += this.yawRate * dt;
    // gravity along slopes
    if (this.grounded) {
      const n = T.normalAt(this.pos.x, this.pos.z);
      this.v.x += n.x * TUNE.gravity * 0.75 * dt; this.v.z += n.z * TUNE.gravity * 0.75 * dt;
    }
    // boost: drains while used, refills by itself and much faster from drifts and air
    this.drift = Math.abs(vR) > 3.2 && this.grounded ? Math.min(1, this.drift + dt * 3) : Math.max(0, this.drift - dt * 4);
    if (boosting) this.boost = Math.max(0, this.boost - dt / 3.2);
    else this.boost = Math.min(1, this.boost + dt / 14 + this.drift * dt * 0.28);
    if (this.drift > 0.5) this.driftCharge += dt; else if (this.driftCharge > 0) { if (this.driftCharge > 1.4) this.pop(this.driftCharge > 3 ? 'MEGA DRIFT!' : 'DRIFT!'); this.driftCharge = 0; }

    // move + vertical
    const prev = this.pos.clone();
    this.pos.x += this.v.x * dt; this.pos.z += this.v.z * dt;
    this.pos.x = clamp(this.pos.x, -T.W / 2 + 6, T.W / 2 - 6); this.pos.z = clamp(this.pos.z, -T.D / 2 + 6, T.D / 2 - 6);
    this.collide(prev);
    // too deep: water stops you like a wall (a canoe is for that!)
    const wl = T.waterLevelAt(this.pos.x, this.pos.z);
    if (wl - this.groundAt(this.pos.x, this.pos.z) > 2.3) {
      this.pos.x = prev.x; this.pos.z = prev.z;
      this.v.multiplyScalar(-0.2);
      if (!this._deepT || performance.now() - this._deepT > 4000) { this._deepT = performance.now(); this.pop('Too deep for the truck!'); }
    }
    // vertical: always ballistic over a SMOOTHED ground (average under the four wheels), with extra
    // suspension "downforce" while the tyres touch. Small bumps get soaked up; real crests at speed launch you.
    const gy = this.groundAt(this.pos.x, this.pos.z);
    const sg = this.smoothGround();
    const speed = Math.hypot(this.v.x, this.v.z);
    const wasAir = !this.grounded;
    this.vy -= (TUNE.gravity + (this.grounded ? 34 : 0)) * dt;
    this.pos.y += this.vy * dt;
    if (this.pos.y <= sg) {
      const groundRate = (sg - this._sgPrev) / Math.max(dt, 1e-3);
      if (wasAir) {
        const impact = Math.max(0, groundRate - this.vy);
        this.susp.vy -= impact * 0.11;
        if (impact > 7) { this.shake = Math.min(1, impact / 30); this.audio.thud(impact); this.g.particles.burst(this.pos.clone().add(new THREE.Vector3(0, 0.3, 0)), 0xc9b58e, Math.min(26, 6 + impact), 1.6, 0.6); }
        if (this.airT > 0.7) { this.pop(this.airT > 1.6 ? `HUGE AIR! ${this.airT.toFixed(1)}s` : `AIR ${this.airT.toFixed(1)}s`); this.boost = Math.min(1, this.boost + this.airT * 0.25); }
      }
      this.pos.y = sg;
      this.vy = clamp(groundRate, -40, 40);     // carry the climb: over a sharp crest at speed this becomes air
    }
    this._sgPrev = sg;
    const above = this.pos.y - sg;
    this.grounded = above < 0.35;
    if (this.grounded) this.airT = 0; else this.airT += dt;
    if (this.pos.y < gy - 0.2) this.pos.y = gy - 0.2;   // never sink into a peak between the wheels
    this.pose(dt, inp, onRoad);
    this.fx(dt, inp, speed, onRoad, depth, boosting);

    // keep the rest of the game pointed at the truck
    c.pos.copy(this.pos);
    c.vel.copy(this.v);
    c.facing = this.yaw;
    c.swimming = false; c.grounded = true; c.sprint = false;
    this.g.character.update(dt, { speed: 0, grounded: true, swimming: false, vy: 0, seated: true, steer: this.steer });
    this.chase(dt, speed, boosting);

    // HUD + sound
    const mph = Math.round(Math.abs(vF) * TUNE.mph);
    const gear = vF < -0.5 ? 'R' : speed < 0.5 && !inp.thr ? 'N' : String(GEARS.findIndex((s, i) => Math.abs(vF) < GEARS[i + 1]) + 1);
    this.hud.speed.textContent = mph; this.hud.gear.textContent = gear;
    this.hud.boost.style.width = Math.round(this.boost * 100) + '%';
    this.hud.el.classList.toggle('boosting', boosting);
    const gi = Math.max(0, GEARS.findIndex((s, i) => Math.abs(vF) < GEARS[i + 1]));
    const lo = GEARS[gi], hi = Math.min(GEARS[gi + 1], 70);
    let rpm = gear === 'N' ? (inp.thr ? 0.7 : 0.08) : 0.18 + 0.82 * clamp((Math.abs(vF) - lo) / (hi - lo), 0, 1);
    if (!this.grounded) rpm = Math.min(1, (this._rpm || 0.5) + dt * (inp.thr ? 2 : -1));
    this._rpm = rpm;
    this.audio.update({ rpm, load: inp.thr, screech: clamp((Math.abs(vR) - 2.5) / 8, 0, 1) * (this.grounded ? 1 : 0), speed, rough: onRoad ? 0.15 : 1, boost: boosting });
  }

  smoothGround() {
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), lx = fz, lz = -fx, a = TRUCK.axle * TRUCK.K, w = TRUCK.track * TRUCK.K;
    let h = this.groundAt(this.pos.x, this.pos.z);
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) h += this.groundAt(this.pos.x + lx * w * sx + fx * a * sz, this.pos.z + lz * w * sx + fz * a * sz);
    return h / 5;
  }

  // the truck is a fat capsule: push its nose and tail out of buildings, rocks and trees
  collide(prev) {
    const col = this.g.colliders, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const speed = Math.hypot(this.v.x, this.v.z), skip = [];
    // plants: bushes brush past; trees go down if you hit them fast (a stump is left, it grows back)
    for (const off of [1.75 * TRUCK.K, 0]) {
      const px = this.pos.x + fx * off, pz = this.pos.z + fz * off;
      for (const c of col.near(px, pz)) {
        const n = c.node;
        if (!n || c.off || Math.hypot(c.x - px, c.z - pz) > c.r + 1.2 * TRUCK.K) continue;
        if (n.type === 'bush' || n.type === 'fruit' || !n.alive) { c.off = true; skip.push(c); if (n.alive && speed > 4 && Math.random() < 0.3) this.g.particles.burst(new THREE.Vector3(c.x, n.y + 0.8, c.z), 0x5e9a3a, 3, 0.8, 0.5); continue; }
        if (speed > 16) this.fell(n, speed);
      }
    }
    let hit = null;
    for (const off of [1.75 * TRUCK.K, -1.8 * TRUCK.K, 0]) {
      const p = { x: this.pos.x + fx * off, z: this.pos.z + fz * off }, ox = p.x, oz = p.z;
      col.resolve(p, (off ? 1.1 : 1.05) * TRUCK.K);
      const dx = p.x - ox, dz = p.z - oz;
      if (dx || dz) { this.pos.x += dx; this.pos.z += dz; hit = { x: (hit?.x || 0) + dx, z: (hit?.z || 0) + dz }; }
    }
    for (const c of skip) c.off = false;
    if (!hit) return;
    const l = Math.hypot(hit.x, hit.z) || 1, nx = hit.x / l, nz = hit.z / l;
    const vn = this.v.x * nx + this.v.z * nz;
    if (vn < 0) {
      this.v.x -= 1.35 * vn * nx; this.v.z -= 1.35 * vn * nz;   // bounce a little
      if (-vn > 9) {
        this.shake = Math.min(1, -vn / 35);
        this.audio.thud(-vn);
        this.g.particles.burst(new THREE.Vector3(this.pos.x - nx * 2, this.pos.y + 1, this.pos.z - nz * 2), 0x9a9a9a, 10, 1.2, 0.5);
        if (-vn > 22) this.pop('BONK!');
      }
      this.yawRate += (Math.random() - 0.5) * Math.min(-vn, 20) * 0.05;
    }
  }

  fell(n, speed) {
    const g = this.g, c = n.collider;
    g.veg.deplete(n);
    c.off = true;
    this.v.multiplyScalar(0.78);
    this.shake = Math.max(this.shake, 0.45);
    this.audio.thud(speed * 0.6);
    g.particles.burst(new THREE.Vector3(n.x, n.y + 1.6, n.z), 0x4f8a34, 16, 1.6, 0.9);
    g.particles.burst(new THREE.Vector3(n.x, n.y + 0.6, n.z), 0x8a6a42, 6, 1.0, 0.6);
    this.felled = (this.felled || 0) + 1;
    if (this.felled % 5 === 1) this.pop('TIMBER!');
    // regrow after a while (same as a chopped tree)
    const regrow = () => {
      const p = g.controller.pos;
      if (Math.hypot(p.x - n.x, p.z - n.z) < 12) { setTimeout(regrow, 5000); return; }   // not on top of you
      g.veg.respawn(n); c.off = false;
    };
    setTimeout(regrow, 60000 + Math.random() * 30000);
  }

  // body pitch/roll over the four wheels + springy suspension
  pose(dt, inp = null, onRoad = true) {
    const t = this.truck; if (!t) return;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), lx = fz, lz = -fx;     // local +x in world
    const gy = this.grounded ? this.pos.y : this.pos.y;
    const K = TRUCK.K;
    const hs = t.wheels.map((w) => this.groundAt(this.pos.x + lx * w.x * K + fx * w.z * K, this.pos.z + lz * w.x * K + fz * w.z * K) - gy);
    const front = (hs[0] + hs[1]) / 2, rear = (hs[2] + hs[3]) / 2, left = (hs[0] + hs[2]) / 2, right = (hs[1] + hs[3]) / 2;
    const S = this.susp;
    // targets from the ground + weight transfer (squat when accelerating, dive when braking, lean in turns)
    let pitchT = Math.atan2(front - rear, TRUCK.axle * 2 * K), rollT = Math.atan2(left - right, TRUCK.track * 2 * K), yT = (front + rear) / 2;
    if (!this.grounded) { pitchT = clamp(this.vy * 0.012, -0.25, 0.2) + this._airPitch; rollT = this._airRoll; yT = Math.max(yT, 0); }
    else { this._airPitch = pitchT; this._airRoll = rollT; }
    if (inp && this.grounded) {
      const vF = this.v.x * fx + this.v.z * fz;
      pitchT += inp.thr * 0.035 - (inp.brk && vF > 2 ? 0.05 : 0);
      rollT += this.yawRate * Math.abs(vF) * 0.0028;   // lean out of the turn
      if (!onRoad) yT += Math.sin(performance.now() * 0.031) * 0.012 * Math.min(Math.abs(vF) / 20, 1);
    }
    const spring = (x, v, target, kS, kD) => { const a = (target - x) * kS - v * kD; v += a * dt; x += v * dt; return [x, v]; };
    [S.y, S.vy] = spring(S.y, S.vy, yT, 160, 13);
    [S.p, S.vp] = spring(S.p, S.vp, pitchT, 120, 12);
    [S.r, S.vr] = spring(S.r, S.vr, clamp(rollT, -0.5, 0.5), 140, 12);
    t.root.position.copy(this.pos);
    t.root.rotation.y = this.yaw;
    t.body.position.y = S.y / K;
    t.body.rotation.set(-S.p, 0, S.r, 'YXZ');
    // wheels sit on the ground under each corner, within suspension travel of the body
    const vF = this.v.x * fx + this.v.z * fz;
    t.wheels.forEach((w, i) => {
      const bodyY = S.y + Math.sin(S.p) * w.z * K + Math.sin(S.r) * w.x * K;
      const gyw = this.grounded ? hs[i] : -9;
      w.steer.position.y = (clamp(gyw, bodyY - 0.36, bodyY + 0.25) + TRUCK.R * K) / K;
      w.spin.rotation.x += (vF / (TRUCK.R * K)) * dt;
      if (w.front) w.steer.rotation.y = -this.steer * 0.55 * (1 - Math.min(Math.abs(vF) / 120, 0.5));
    });
    t.shadow.visible = this.pos.y - this.groundAt(this.pos.x, this.pos.z) < 3;
  }

  fx(dt, inp, speed, onRoad, depth, boosting) {
    const t = this.truck, g = this.g, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), lx = fz, lz = -fx;
    const night = g.shared.uNight.value;
    t.head.emissiveIntensity = 0.35 + night * 2.2;
    t.tail.emissiveIntensity = inp.brk ? 1.6 : 0.15 + night * 0.7;
    this.headLight.intensity = night * 140;
    t.flame.visible = boosting;
    if (boosting) { const s = 0.8 + Math.random() * 0.6; t.flame.scale.set(1, s, 1); }
    // skid marks from the rear tyres while sliding
    const sliding = this.drift > 0.3 || (inp.hand && speed > 8) || (inp.brk && speed > 20);
    [2, 3].forEach((wi, n) => {
      const w = t.wheels[wi];
      const p = new THREE.Vector3(this.pos.x + (lx * w.x + fx * w.z) * TRUCK.K, 0, this.pos.z + (lz * w.x + fz * w.z) * TRUCK.K);
      p.y = this.groundAt(p.x, p.z) + 0.04;
      if (sliding && this.grounded) { if (this.lastSkid[n]) this.skids.add(this.lastSkid[n], p, 0.15); this.lastSkid[n] = p; }
      else this.lastSkid[n] = null;
    });
    // dust off-road, smoke when drifting, spray in water
    this.dustT -= dt;
    if (this.dustT <= 0 && this.grounded && speed > 6) {
      this.dustT = 0.045;
      const back = new THREE.Vector3(this.pos.x - fx * 2.4 * TRUCK.K + lx * (Math.random() - 0.5) * 1.8, this.pos.y + 0.3, this.pos.z - fz * 2.4 * TRUCK.K + lz * (Math.random() - 0.5) * 1.8);
      if (depth > 0.3) g.particles.burst(back, 0xbfe3ff, 3, 0.9, 0.7);
      else if (this.drift > 0.3) g.particles.burst(back, 0xe6e2da, 2, 0.6, 0.35);
      else if (!onRoad && speed > 14) g.particles.burst(back, 0xc8b08a, 1, 0.5, 0.3);
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.5);
  }

  // chase camera: swings in behind the truck unless you're looking around
  chase(dt, speed, boosting) {
    const c = this.g.controller;
    if (this.camYaw != null && Math.abs(c.yaw - this.camYaw) > 1e-4) this.camT = 1.6;   // mouse / stick moved the camera
    this.camT -= dt;
    if (this.camT <= 0 && speed > 1.5) {
      const vF = this.v.x * Math.sin(this.yaw) + this.v.z * Math.cos(this.yaw);
      const target = vF < -2 ? this.yaw : this.yaw + this.yawRate * 0.12;
      let d = target - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      c.yaw += d * (1 - Math.exp(-dt * 3.2));
      c.pitch += (0.26 - c.pitch) * (1 - Math.exp(-dt * 2));
    }
    c.focusH = 2.3;
    c.fovAdd = Math.min(speed / 66, 1) * 14 + (boosting ? 8 : 0);
    c.updateCamera(dt, speed);
    if (this.shake > 0) {
      const s = this.shake * 0.35;
      this.g.camera.position.x += (Math.random() - 0.5) * s; this.g.camera.position.y += (Math.random() - 0.5) * s; this.g.camera.position.z += (Math.random() - 0.5) * s;
    }
    this.camYaw = c.yaw;
  }

  // ---------------- save / load
  toJSON() { return this.truck ? { id: 'tacoma', x: this.pos.x, z: this.pos.z, yaw: this.yaw } : null; }
  load(data) {
    if (data && this.has(data.id)) this.place(data.x, data.z, data.yaw || 0);
  }
}
