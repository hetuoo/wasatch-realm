import * as THREE from 'three';
import { GeoBuilder, mat } from '../util/geo.js';
import { clamp } from '../util/noise.js';
import { rider, levelOf, tuned, upCost, UP_TIME, UP_NAME, LEVELS } from './rider.js';

// ============================================================================================
// RIDES: the transportation ladder. Every ride is unlocked by something that happened in REAL
// life, confirmed by a parent in the 👪 dashboard (behind the PIN). Nothing is bought or ground out.
// Parents start with the truck. Add a ride: an entry here + a spec in SPECS (model, handling, camera).
//   built: false = shows in the garage and can be confirmed, the ride itself comes in a later update.
// ============================================================================================
// The ride ladder: earned by riding (see game/rider.js). lvl = rider level needed, coins = price once you get there.
export const RIDES = [
  { id: 'scooter', icon: '🛴', name: 'Scooter', tier: 1, lvl: 1, coins: 0, speed: 'faster than running', built: true },
  { id: 'bike', icon: '🚲', name: 'Bike', tier: 2, lvl: 2, coins: 0, speed: 'twice as fast as running', built: true },
  { id: 'trail', icon: '🚵', name: 'Trail bike', tier: 3, lvl: 4, coins: 150, speed: 'climbs mountains, big hops', built: true },
  { id: 'dirtbike', icon: '🏍️', name: 'Dirt bike', tier: 4, lvl: 6, coins: 400, speed: 'a motor! jumps and off-road', built: true },
  { id: 'atv', icon: '🛞', name: 'ATV quad', tier: 5, lvl: 8, coins: 800, speed: 'four-wheel off-road, a buddy on the back', built: true, seats: 2 },
  { id: 'utv', icon: '🏎️', name: 'Side-by-side', tier: 6, lvl: 11, coins: 1500, speed: 'fast off-road, roll cage, 2 seats', built: true, seats: 2 },
  { id: 'crawler', icon: '🚙', name: 'Rock crawler', tier: 7, lvl: 14, coins: 2500, speed: 'climbs anything, 4 seats', built: true, seats: 4 },
  { id: 'tacoma', icon: '🛻', name: '2025 Tacoma', tier: 8, lvl: 18, coins: 4000, speed: 'the fastest thing in the Realm, 5 seats', built: true, color: 'Underground grey', seats: 5 },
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
  x.font = '800 72px Figtree, Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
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

// ------------------------------------------------------------------ bikes + scooter
// Built at kid size (rider ~0.93 tall); the Ride scales the whole thing to whoever is riding it.
const _up = new THREE.Vector3(0, 1, 0);
function tube(B, a, b, r, color) {
  const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), len = d.length();
  const m = new THREE.Matrix4().compose(A.clone().add(Bv).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(_up, d.normalize()), new THREE.Vector3(1, 1, 1));
  B.add(new THREE.CylinderGeometry(r, r, len, 6), m, new THREE.Color(color));
}
function bikeWheel(R, knobby, rimColor, glow) {
  const W = new GeoBuilder();
  W.add(new THREE.TorusGeometry(R - 0.045, knobby ? 0.06 : 0.042, 5, 18).rotateY(Math.PI / 2), I, new THREE.Color(0x1b1b1d));
  if (knobby) for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; W.add(new THREE.BoxGeometry(0.1, 0.04, 0.05), mat(0, Math.cos(a) * (R - 0.0), Math.sin(a) * R, 0, 1, 1, 1, -a), new THREE.Color(0x111112)); }
  W.add(new THREE.TorusGeometry(R - 0.09, 0.016, 4, 18).rotateY(Math.PI / 2), I, new THREE.Color(rimColor));
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI; W.add(new THREE.BoxGeometry(0.008, (R - 0.09) * 2, 0.008), mat(0, 0, 0, 0, 1, 1, 1, a), new THREE.Color(0xc8ccd0)); }
  W.add(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 8).rotateZ(Math.PI / 2), I, new THREE.Color(0x9aa0a6));
  const mesh = new THREE.Mesh(W.build(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.castShadow = true;
  if (glow) {   // light-up scooter wheels
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 0.55, R * 0.18, 5, 12).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: glow }));
    mesh.add(ring);
  }
  return mesh;
}
function finishModel(B, extra = []) {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const mesh = new THREE.Mesh(B.build(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.castShadow = true; body.add(mesh);
  for (const e of extra) body.add(e);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 14), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.25, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.04; shadow.scale.set(0.7, 1.9, 1); root.add(shadow);
  return { root, body, shadow, wheels: [] };
}

function buildBike(color = 0x3f7fd0, trail = false) {
  const R = 0.36, wb = 0.54, B = new GeoBuilder();
  const frame = color, dark = new THREE.Color(color).multiplyScalar(0.6).getHex();
  const BB = [0, 0.36, -0.02], seat = [0, 0.86, -0.2], headTop = [0, 0.94, 0.36], headBot = [0, 0.74, 0.42], rear = [0, R, -wb];
  tube(B, BB, seat, 0.03, frame); tube(B, seat, headTop, trail ? 0.034 : 0.028, frame); tube(B, BB, headBot, trail ? 0.04 : 0.032, frame);
  for (const sx of [-1, 1]) { tube(B, [sx * 0.05, BB[1], BB[2]], [sx * 0.06, rear[1], rear[2]], 0.018, frame); tube(B, [sx * 0.03, seat[1] - 0.02, seat[2]], [sx * 0.06, rear[1], rear[2]], 0.016, frame); }
  tube(B, headBot, headTop, 0.04, dark);
  tube(B, seat, [0, 1.0, -0.25], 0.022, 0x9aa0a6);                                                       // seat post
  B.add(shape((sx, sy, sz) => [sx * (sz < 0 ? 0.085 : 0.04), sy < 0 ? 0.99 : 1.05, sz < 0 ? -0.38 : -0.1]), I, new THREE.Color(0x1d1d20));  // saddle
  B.add(new THREE.CylinderGeometry(0.09, 0.09, 0.015, 14).rotateZ(Math.PI / 2), mat(0.07, BB[1], BB[2]), new THREE.Color(0x8a8e94));  // chainring
  tube(B, [0.07, BB[1] + 0.07, BB[2]], [0.07, rear[1] + 0.03, rear[2]], 0.007, 0x333336);              // chain
  tube(B, [0.07, BB[1] - 0.07, BB[2]], [0.07, rear[1] - 0.03, rear[2]], 0.007, 0x333336);
  if (!trail) { B.add(new THREE.TorusGeometry(R + 0.02, 0.02, 3, 10, Math.PI * 0.6).rotateY(Math.PI / 2).rotateX(-0.2), mat(0, R, -wb), new THREE.Color(dark)); }  // rear fender
  else B.add(new THREE.BoxGeometry(0.03, 0.18, 0.14), mat(0, 0.6, -0.05), new THREE.Color(0x222226));  // rear shock
  // reflector + kickstand
  B.add(new THREE.BoxGeometry(0.06, 0.04, 0.02), mat(0, 0.98, -0.42), new THREE.Color(0xd02a1a));
  const M = finishModel(B);
  // crank (spins with the pedals)
  const crank = new THREE.Group(); crank.position.set(0, BB[1], BB[2]);
  const C = new GeoBuilder();
  for (const sx of [-1, 1]) {
    C.add(new THREE.BoxGeometry(0.02, 0.17, 0.03), mat(sx * 0.1, sx * 0.075, 0), new THREE.Color(0x3a3d40));
    C.add(new THREE.BoxGeometry(0.1, 0.025, 0.07), mat(sx * 0.15, sx * 0.15, 0), new THREE.Color(0x1d1d20));
  }
  crank.add(new THREE.Mesh(C.build(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
  M.body.add(crank); M.crank = crank;
  // front end on a steering pivot: fork, handlebar, wheel
  const steer = new THREE.Group(); steer.position.set(...headBot);
  const F = new GeoBuilder();
  for (const sx of [-1, 1]) tube(F, [sx * 0.04, 0.02, 0], [sx * 0.06, R - headBot[1], wb - headBot[2]], trail ? 0.026 : 0.018, trail ? 0x2a2a2e : frame);
  tube(F, [0, 0.2, -0.06], [0, 0.42, -0.08], 0.022, 0x9aa0a6);                                           // stem
  tube(F, [-(trail ? 0.34 : 0.28), 0.42, -0.1], [(trail ? 0.34 : 0.28), 0.42, -0.1], 0.02, trail ? 0x1d1d20 : 0x9aa0a6);  // bar
  for (const sx of [-1, 1]) tube(F, [sx * (trail ? 0.26 : 0.2), 0.42, -0.1], [sx * (trail ? 0.35 : 0.29), 0.42, -0.1], 0.03, trail ? 0xe06a2a : 0x1d1d20);  // grips
  F.add(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8), mat(0.15, 0.45, -0.1), new THREE.Color(0xf0c33c));  // bell
  if (!trail) F.add(new THREE.TorusGeometry(R + 0.02, 0.02, 3, 10, Math.PI * 0.6).rotateY(Math.PI / 2).rotateX(-1.1), mat(0, R - headBot[1], wb - headBot[2]), new THREE.Color(dark));
  else F.add(new THREE.BoxGeometry(0.18, 0.14, 0.02), mat(0, 0.3, 0.02), new THREE.Color(0xf2efe6));        // number plate
  steer.add(new THREE.Mesh(F.build(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
  M.body.add(steer);
  const fw = bikeWheel(R, trail, trail ? 0x2a2a2e : 0xb8bcc2); fw.position.set(0, R - headBot[1], wb - headBot[2]); steer.add(fw);
  const rw = bikeWheel(R, trail, trail ? 0x2a2a2e : 0xb8bcc2); rw.position.set(0, R, -wb); M.body.add(rw);
  // wheels for the physics/pose code: the bike's wheels ride with the body (no separate suspension)
  M.wheels = [{ steer, spin: fw, x: 0, z: wb, front: true, onBody: true }, { steer: null, spin: rw, x: 0, z: -wb, front: false, onBody: true }];
  M.R = R;
  return M;
}

function buildScooter(color = 0xe06aa0) {
  const R = 0.1, wb = 0.32, B = new GeoBuilder();
  B.add(new THREE.BoxGeometry(0.16, 0.04, 0.62), mat(0, 0.17, 0), new THREE.Color(color));
  B.add(new THREE.BoxGeometry(0.15, 0.01, 0.5), mat(0, 0.195, -0.02), new THREE.Color(0x202024));      // grip tape
  B.add(new THREE.TorusGeometry(R + 0.02, 0.015, 3, 8, Math.PI * 0.7).rotateY(Math.PI / 2).rotateX(-0.3), mat(0, R + 0.02, -wb), new THREE.Color(0x9aa0a6));  // rear brake
  tube(B, [0, 0.17, 0.26], [0, 0.22, 0.32], 0.03, 0x9aa0a6);
  const M = finishModel(B);
  const steer = new THREE.Group(); steer.position.set(0, 0.22, 0.32);
  const F = new GeoBuilder();
  tube(F, [0, 0, 0], [0, 0.8, 0.03], 0.025, 0xb8bcc2);
  tube(F, [-0.22, 0.8, 0.03], [0.22, 0.8, 0.03], 0.02, 0xb8bcc2);
  for (const sx of [-1, 1]) tube(F, [sx * 0.14, 0.8, 0.03], [sx * 0.23, 0.8, 0.03], 0.03, color);
  for (const sx of [-1, 1]) tube(F, [sx * 0.03, 0, 0], [sx * 0.03, R - 0.22, 0], 0.012, 0x9aa0a6);
  steer.add(new THREE.Mesh(F.build(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
  M.body.add(steer);
  const fw = bikeWheel(R + 0.03, false, color, 0x7af0ff); fw.position.set(0, R - 0.22, 0); steer.add(fw);
  const rw = bikeWheel(R + 0.03, false, color, 0xff7ad8); rw.position.set(0, R, -wb); M.body.add(rw);
  M.wheels = [{ steer, spin: fw, x: 0, z: wb, front: true, onBody: true }, { steer: null, spin: rw, x: 0, z: -wb, front: false, onBody: true }];
  M.R = R + 0.03;
  M.shadow.scale.set(0.45, 1.1, 1);
  return M;
}

// ------------------------------------------------------------------ more rides: dirt bike, ATV, side-by-side, rock crawler
// Same body units as the Tacoma (origin = ground under the middle, +z forward), so the same physics and seating work.
function knobbyWheel(R, w, rim) {
  const WB = new GeoBuilder();
  WB.add(new THREE.CylinderGeometry(R, R, w, 12).rotateZ(Math.PI / 2), I, new THREE.Color(0x19191a));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; WB.add(new THREE.BoxGeometry(w + 0.02, 0.08, 0.12), mat(0, Math.cos(a) * R, Math.sin(a) * R, 0, 1, 1, 1, -a), new THREE.Color(0x111112)); }
  WB.add(new THREE.CylinderGeometry(R * 0.6, R * 0.6, 0.03, 10).rotateZ(Math.PI / 2), mat(w / 2 + 0.005), new THREE.Color(rim));
  WB.add(new THREE.CylinderGeometry(R * 0.18, R * 0.18, 0.04, 8).rotateZ(Math.PI / 2), mat(w / 2 + 0.02), new THREE.Color(0x9aa0a6));
  return WB.build();
}
export const FOUR = {
  atv: { R: 0.36, w: 0.3, track: 0.58, axle: 0.64, K: 1.35, rim: 0x2a2a2e },
  utv: { R: 0.42, w: 0.34, track: 0.78, axle: 1.08, K: 1.35, rim: 0x2a2a2e },
  crawler: { R: 0.56, w: 0.42, track: 0.9, axle: 1.3, K: 1.35, rim: 0x8c9094 },
};
function buildFour(style, color) {
  const P = FOUR[style], root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const B = new GeoBuilder(), add = (geo, c, m = I) => B.add(geo, m, new THREE.Color(c));
  const dark = new THREE.Color(color).multiplyScalar(0.62).getHex(), BL = 0x1d1e20, CAGE = 0x2a2c30;
  const t = (a, b, r = 0.035, c = CAGE) => tube(B, a, b, r, c);
  const head = new THREE.MeshLambertMaterial({ color: 0xe8eef2, emissive: 0xfff6dd, emissiveIntensity: 0.35, flatShading: true });
  const tail = new THREE.MeshLambertMaterial({ color: 0x8a1410, emissive: 0xff2010, emissiveIntensity: 0.15, flatShading: true });
  const lights = new THREE.Group(); body.add(lights);
  const L = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); lights.add(o); };
  if (style === 'atv') {
    add(box(-0.3, 0.3, 0.36, 0.52, -0.85, 0.85), 0x3a3c3f);                                                    // frame
    add(box(-0.26, 0.26, 0.45, 0.72, -0.35, 0.3), 0x4a4c50);                                                   // engine
    add(shape((sx, sy, sz) => [sx * (sy > 0 ? 0.6 : 0.66), sy < 0 ? 0.62 : 0.8, sz < 0 ? 0.28 : sy > 0 ? 0.98 : 1.06]), color);   // front fenders
    add(shape((sx, sy, sz) => [sx * (sy > 0 ? 0.6 : 0.66), sy < 0 ? 0.62 : 0.8, sz > 0 ? -0.3 : sy > 0 ? -0.98 : -1.06]), color);  // rear fenders
    add(shape((sx, sy, sz) => [sx * (sy > 0 ? 0.17 : 0.24), sy < 0 ? 0.72 : 0.96, sz < 0 ? 0.0 : 0.45]), color);  // tank
    add(box(-0.2, 0.2, 0.8, 0.94, -0.78, 0.02), BL);                                                           // seat
    for (const z of [0.72, -0.72]) { t([-0.5, 0.86, z - 0.22], [-0.5, 0.86, z + 0.22], 0.02); t([0.5, 0.86, z - 0.22], [0.5, 0.86, z + 0.22], 0.02); t([-0.5, 0.86, z], [0.5, 0.86, z], 0.02); }  // racks
    t([0, 0.9, 0.42], [0, 1.12, 0.36], 0.03, BL); t([-0.42, 1.14, 0.34], [0.42, 1.14, 0.34], 0.025, BL);         // bars
    for (const s of [-1, 1]) { t([s * 0.36, 1.14, 0.34], [s * 0.46, 1.14, 0.34], 0.035, dark); add(box(s * 0.6 - 0.04, s * 0.6 + 0.04, 0.4, 0.46, -0.6, 0.6), 0x2a2c30); }  // grips, footrests
    add(box(-0.32, 0.32, 0.3, 0.36, 0.9, 1.12), 0x2a2c30);                                                     // bumper
    for (const s of [-1, 1]) L(new THREE.BoxGeometry(0.14, 0.08, 0.04), head, s * 0.26, 0.76, 1.03);
    L(new THREE.BoxGeometry(0.16, 0.06, 0.03), tail, 0, 0.72, -1.05);
  } else if (style === 'utv') {
    add(box(-0.76, 0.76, 0.42, 0.56, -1.4, 1.45), 0x2a2c30);                                                   // floor
    add(shape((sx, sy, sz) => [sx * (sy > 0 ? 0.66 : 0.74), sy < 0 ? 0.56 : sz > 0 ? 0.88 : 1.0, sz < 0 ? 0.75 : sy > 0 ? 1.45 : 1.62]), color);   // hood
    add(box(-0.74, 0.74, 0.56, 0.92, -1.55, -0.78), color);                                                    // bed sides
    add(box(-0.66, 0.66, 0.84, 0.88, -1.5, -0.82), BL);                                                        // bed floor
    for (const s of [-1, 1]) {
      add(box(s * 0.72, s * 0.78, 0.56, 0.86, -0.75, 0.75), dark);                                             // half doors
      add(box(s * 0.32 - 0.22, s * 0.32 + 0.22, 0.56, 0.68, -0.5, 0.15), BL);                                  // seat base
      add(box(s * 0.32 - 0.22, s * 0.32 + 0.22, 0.68, 1.32, -0.56, -0.46), BL);                                // seat back
      t([s * 0.7, 0.9, 0.72], [s * 0.62, 1.96, 0.3]); t([s * 0.62, 1.96, 0.3], [s * 0.62, 1.96, -0.68]); t([s * 0.62, 1.96, -0.68], [s * 0.72, 0.9, -0.8]);
    }
    t([-0.62, 1.96, 0.3], [0.62, 1.96, 0.3]); t([-0.62, 1.96, -0.68], [0.62, 1.96, -0.68]); t([-0.7, 1.2, -0.75], [0.7, 1.2, -0.75]);
    add(box(-0.66, 0.66, 1.98, 2.02, -0.7, 0.32), dark);                                                       // roof
    t([0.32, 0.86, 0.75], [0.32, 1.12, 0.45], 0.025, BL);
    B.add(new THREE.TorusGeometry(0.17, 0.025, 4, 12), mat(0.32, 1.14, 0.42, 0, 1, 1, 1, -0.9), new THREE.Color(BL));   // wheel
    add(box(-0.72, 0.72, 0.42, 0.62, 1.55, 1.7), 0x2a2c30);                                                    // bumper
    L(new THREE.BoxGeometry(1.0, 0.08, 0.06), head, 0, 2.06, 0.3);                                             // light bar
    for (const s of [-1, 1]) { L(new THREE.BoxGeometry(0.2, 0.08, 0.04), head, s * 0.48, 0.86, 1.6); L(new THREE.BoxGeometry(0.1, 0.12, 0.03), tail, s * 0.62, 0.82, -1.56); }
  } else {   // rock crawler: open-top 4x4, big tyres, roll bars, 4 seats
    add(box(-0.86, 0.86, 0.8, 1.46, -1.6, 0.98), color);                                                       // tub
    add(box(-0.87, 0.87, 0.8, 0.95, -1.6, 0.98), dark);
    add(box(-0.82, 0.82, 0.8, 1.42, 0.98, 2.05), color);                                                       // hood
    add(box(-0.66, 0.66, 0.86, 1.36, 2.05, 2.09), BL);                                                         // grille
    for (let i = 0; i < 7; i++) add(box(-0.5 + i * 0.165 - 0.04, -0.5 + i * 0.165 + 0.04, 0.92, 1.3, 2.09, 2.11), 0x3a3c3f);   // slots
    add(box(-0.95, 0.95, 0.6, 0.82, 2.0, 2.25), BL); add(box(-0.3, 0.3, 0.7, 0.88, 2.25, 2.4), 0x3a3c3f);   // bumper + winch
    add(box(-0.95, 0.95, 0.6, 0.82, -1.75, -1.55), BL);
    for (const s of [-1, 1]) for (const az of [P.axle, -P.axle]) add(box(s * 0.86 - (s > 0 ? 0 : 0.2), s * 0.86 + (s > 0 ? 0.2 : 0), 1.3, 1.38, az - 0.6, az + 0.6), BL);   // flat flares
    for (const s of [-1, 1]) {
      t([s * 0.82, 1.42, 0.95], [s * 0.8, 2.15, 0.9], 0.04, BL);                                               // windshield frame
      t([s * 0.8, 1.46, -0.25], [s * 0.8, 2.2, -0.25], 0.045); t([s * 0.8, 2.2, -0.25], [s * 0.8, 2.15, 0.9], 0.045); t([s * 0.8, 2.2, -0.25], [s * 0.8, 1.46, -1.5], 0.045);
      for (const z of [0.05, -0.85]) { add(box(s * 0.4 - 0.25, s * 0.4 + 0.25, 0.9, 1.02, z - 0.32, z + 0.26), BL); add(box(s * 0.4 - 0.25, s * 0.4 + 0.25, 1.02, 1.6, z - 0.36, z - 0.28), BL); }
    }
    t([-0.8, 2.15, 0.9], [0.8, 2.15, 0.9], 0.04, BL); t([-0.8, 2.2, -0.25], [0.8, 2.2, -0.25], 0.045);
    B.add(new THREE.BoxGeometry(1.56, 0.68, 0.02), mat(0, 1.8, 0.93), new THREE.Color(0x1b2630));               // windshield
    B.add(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 12).rotateX(Math.PI / 2), mat(0, 1.3, -1.78), new THREE.Color(0x19191a));   // spare
    t([0.4, 1.3, 0.75], [0.4, 1.5, 0.5], 0.025, BL);
    B.add(new THREE.TorusGeometry(0.18, 0.025, 4, 12), mat(0.4, 1.52, 0.47, 0, 1, 1, 1, -0.9), new THREE.Color(BL));
    for (const s of [-1, 1]) { L(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 10).rotateX(Math.PI / 2), head, s * 0.62, 1.16, 2.1); L(new THREE.BoxGeometry(0.1, 0.18, 0.03), tail, s * 0.8, 1.2, -1.62); }
    L(new THREE.BoxGeometry(1.2, 0.08, 0.06), head, 0, 2.27, -0.2);
  }
  const mesh = new THREE.Mesh(B.build(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })); mesh.castShadow = true; body.add(mesh);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.5, 7), new THREE.MeshBasicMaterial({ color: 0xffa23a, transparent: true, opacity: 0.85 }));
  flame.rotation.x = -Math.PI / 2; flame.position.set(0.3, 0.55, style === 'atv' ? -1.15 : style === 'utv' ? -1.7 : -1.95); flame.visible = false; body.add(flame);
  const wgeo = knobbyWheel(P.R, P.w, P.rim), wmat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), wheels = [];
  for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const steer = new THREE.Group(); steer.position.set(x * P.track, P.R, z * P.axle);
    const spin = new THREE.Mesh(wgeo, wmat); spin.castShadow = true; if (x < 0) spin.scale.x = -1;
    steer.add(spin); root.add(steer);
    wheels.push({ steer, spin, x: x * P.track, z: z * P.axle, front: z > 0, comp: 0 });
  }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(P.track * 2 + 0.5, P.axle * 2 + P.R * 2 + 0.4), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.28, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, 0.06, 0); root.add(shadow);
  return { root, body, wheels, head, tail, flame, shadow, R: P.R };
}
function buildDirtBike(color = 0xe04a2a) {
  const R = 0.4, wb = 0.7, B = new GeoBuilder(), dark = 0x2a2a2e;
  const add = (geo, c, m = I) => B.add(geo, m, new THREE.Color(c));
  tube(B, [0, 0.5, -0.05], [0, 0.98, 0.42], 0.04, 0x3a3c3f); tube(B, [0, 0.5, -0.05], [0, 0.9, -0.3], 0.035, 0x3a3c3f);   // frame
  for (const sx of [-1, 1]) tube(B, [sx * 0.06, 0.5, -0.1], [sx * 0.07, R, -wb], 0.03, 0x9aa0a6);                          // swingarm
  add(box(-0.13, 0.13, 0.34, 0.64, -0.2, 0.22), 0x4a4c50);                                                                // engine
  add(shape((sx, sy, sz) => [sx * (sy > 0 ? 0.12 : 0.16), sy < 0 ? 0.82 : 1.02, sz < 0 ? -0.05 : 0.42]), color);          // tank
  add(box(-0.1, 0.1, 0.96, 1.04, -0.62, 0.02), 0x1d1d20);                                                                 // seat
  add(shape((sx, sy, sz) => [sx * 0.12, sy < 0 ? 0.88 : 0.98, sz < 0 ? -0.92 : -0.55]), color);                           // rear fender
  for (const sx of [-1, 1]) add(box(sx * 0.12, sx * 0.17, 0.6, 0.92, -0.2, 0.28), color);                                  // side plastics
  tube(B, [0.14, 0.4, 0.15], [0.16, 0.62, -0.55], 0.04, 0x8a8e94); tube(B, [0.16, 0.62, -0.55], [0.16, 0.72, -0.8], 0.05, 0x6a6d70);   // pipe
  add(box(-0.05, 0.05, 0.62, 0.78, -0.25, -0.12), 0xf0c33c);                                                              // shock spring
  const M = finishModel(B);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.35, 7), new THREE.MeshBasicMaterial({ color: 0xffa23a, transparent: true, opacity: 0.85 }));
  flame.rotation.x = -Math.PI / 2; flame.position.set(0.16, 0.72, -0.98); flame.visible = false; M.body.add(flame); M.flame = flame;
  const steer = new THREE.Group(); steer.position.set(0, 0.98, 0.46);
  const F = new GeoBuilder();
  for (const sx of [-1, 1]) tube(F, [sx * 0.07, 0.05, 0], [sx * 0.07, R - 0.98, wb - 0.46], 0.035, 0xd8d8dc);               // forks
  tube(F, [-0.38, 0.2, -0.04], [0.38, 0.2, -0.04], 0.022, 0x1d1d20); for (const sx of [-1, 1]) tube(F, [sx * 0.28, 0.2, -0.04], [sx * 0.4, 0.2, -0.04], 0.032, color);
  F.add(new THREE.BoxGeometry(0.26, 0.2, 0.03), mat(0, 0.0, 0.06), new THREE.Color(0xf2efe6));                            // number plate
  F.add(shape((sx, sy, sz) => [sx * 0.1, sy < 0 ? R - 0.98 + R + 0.04 : R - 0.98 + R + 0.1, wb - 0.46 + (sz < 0 ? -0.15 : 0.3)]), I, new THREE.Color(color));   // front fender
  steer.add(new THREE.Mesh(F.build(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
  M.body.add(steer);
  const fw = bikeWheel(R, true, dark); fw.position.set(0, R - 0.98, wb - 0.46); steer.add(fw);
  const rw = bikeWheel(R, true, dark); rw.position.set(0, R, -wb); M.body.add(rw);
  M.wheels = [{ steer, spin: fw, x: 0, z: wb, front: true, onBody: true }, { steer: null, spin: rw, x: 0, z: -wb, front: false, onBody: true }];
  M.R = R; M.shadow.scale.set(0.8, 2.4, 1);
  return M;
}

// ------------------------------------------------------------------ bike sounds: tyre hum, freewheel clicks, bell
class BikeAudio {
  constructor(hud) { this.hud = hud; this.on = false; this.clickT = 0; }
  start() {
    if (this.on) return;
    try {
      const a = (this.hud.audio ||= new AudioContext());
      if (a.state === 'suspended') a.resume();
      const buf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const noise = a.createBufferSource(); noise.buffer = buf; noise.loop = true;
      const hum = a.createBiquadFilter(); hum.type = 'bandpass'; hum.frequency.value = 300; hum.Q.value = 1.2;
      const humG = a.createGain(); humG.gain.value = 0;
      const wind = a.createBiquadFilter(); wind.type = 'lowpass'; wind.frequency.value = 300;
      const windG = a.createGain(); windG.gain.value = 0;
      noise.connect(hum).connect(humG).connect(this.hud.master || a.destination);
      noise.connect(wind).connect(windG).connect(this.hud.master || a.destination);
      noise.start();
      Object.assign(this, { a, noise, humG, windG, hum, on: true });
    } catch { this.on = false; }
  }
  click() {
    const a = this.a, now = a.currentTime, o = a.createOscillator(), g = a.createGain();
    o.type = 'square'; o.frequency.value = 2600 + Math.random() * 400;
    g.gain.setValueAtTime(0.012, now); g.gain.exponentialRampToValueAtTime(0.0005, now + 0.02);
    o.connect(g).connect(this.hud.master || a.destination); o.start(now); o.stop(now + 0.03);
  }
  update({ speed, coasting, rough, dt }) {
    if (!this.on) return;
    const t = this.a.currentTime, muted = this.hud.muted;
    this.humG.gain.setTargetAtTime(muted ? 0 : Math.min(speed / 20, 1) * (0.03 + rough * 0.03), t, 0.08);
    this.hum.frequency.setTargetAtTime(200 + speed * 18, t, 0.1);
    this.windG.gain.setTargetAtTime(muted ? 0 : Math.min(speed / 26, 1) ** 2 * 0.08, t, 0.1);
    if (coasting && speed > 1.5 && !muted) { this.clickT -= dt; if (this.clickT <= 0) { this.clickT = 1 / (speed * 1.8); this.click(); } }
  }
  stop() {
    if (!this.on) return;
    const t = this.a.currentTime;
    this.humG.gain.setTargetAtTime(0, t, 0.05); this.windG.gain.setTargetAtTime(0, t, 0.05);
    const n = this.noise; setTimeout(() => { try { n.stop(); } catch {} }, 400);
    this.on = false;
  }
  horn(down) {   // the bell: ding-ding on press
    if (!down || !this.a || this.hud.muted) return;
    const a = this.a, now = a.currentTime;
    for (const [t0, f] of [[0, 2100], [0.16, 2100]]) {
      const o = a.createOscillator(), o2 = a.createOscillator(), g = a.createGain();
      o.type = 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2.76;
      g.gain.setValueAtTime(0.0001, now + t0); g.gain.linearRampToValueAtTime(0.09, now + t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0005, now + t0 + 0.6);
      o.connect(g); o2.connect(g); g.connect(this.hud.master || a.destination);
      o.start(now + t0); o2.start(now + t0); o.stop(now + t0 + 0.65); o2.stop(now + t0 + 0.65);
    }
  }
  thud(v) {
    if (!this.a || this.hud.muted) return;
    const a = this.a, now = a.currentTime, o = a.createOscillator(), g = a.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(180, now); o.frequency.exponentialRampToValueAtTime(60, now + 0.15);
    g.gain.setValueAtTime(Math.min(0.2, 0.05 + v * 0.012), now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    o.connect(g).connect(this.hud.master || a.destination); o.start(now); o.stop(now + 0.2);
  }
}

// ------------------------------------------------------------------ the rides: model + handling + camera
// tune: accel/brake/reverse (u/s²), top speeds (u/s; road / dirt / boost or sprint), grip (how fast slides die),
// turn (rad/s at full lock), climb (how much hills pull on you), mph (speedo factor), hop (bike jump speed).
// The world is 40 m per unit across but the characters are people-sized, so speeds are "game fast", not real.
export const SPECS = {
  tacoma: {
    kind: 'truck', name: 'Tacoma', K: () => TRUCK.K, build: () => buildTacoma(), wheelbase: TRUCK.axle, track: TRUCK.track, R: TRUCK.R,
    tune: { accel: 32, brake: 52, reverse: 16, top: 61, topDirt: 53, topBoost: 84, boostAccel: 36, grip: 9, gripDirt: 6.5, gripDrift: 1.3, turn: 2.2, climb: 0.75, mph: 2.0 },
    seat: TRUCK.seat, cam: { dist: 13.5, focus: 2.3 }, collide: { offs: [1.75, -1.8, 0], r: [1.1, 1.1, 1.05] }, door: 2.1, getOut: 6, fells: true,
    prompt: 'Get in your Tacoma', sub: '2025 · Underground grey', arrive: 'Your Tacoma pulls up.',
    keys: [['W', 'S', 'gas · brake'], ['A', 'D', 'steer'], ['Space', 'drift'], ['Shift', 'boost'], ['F', 'horn'], ['4-9 0 1 2', 'radio'], ['E', 'get out']], touch: { jump: '↯', atk: '📯', boost: '🔥' }, meter: 'BOOST',
  },
  bike: {
    kind: 'bike', name: 'bike', K: (size) => clamp(size / 0.93, 0.85, 1.35) * 1.3, build: (o) => buildBike(o.color), wheelbase: 0.54, track: 0, R: 0.36,
    tune: { accel: 13, brake: 28, reverse: 2.5, top: 17, topDirt: 14, topBoost: 23, boostAccel: 9, grip: 14, gripDirt: 11, turn: 2.8, climb: 1.0, mph: 1.0, hop: 8.6 },
    seat: { x: 0, y: 1.03, z: -0.24 }, cam: { dist: 8.4, focus: 1.35 }, collide: { offs: [0.5, -0.5], r: [0.32, 0.32] }, door: 0.75, getOut: 99,
    prompt: 'Hop on your bike', sub: 'Space hops · A/D in the air spins', arrive: 'Your bike rolls up. Ding ding!',
    keys: [['W', 'S', 'pedal · brake'], ['A', 'D', 'steer'], ['Space', 'hop'], ['Shift', 'pedal hard'], ['F', 'bell'], ['E', 'hop off']], touch: { jump: '⤒', atk: '🔔', boost: '⚡' }, meter: 'PEDAL',
  },
  trail: {
    kind: 'bike', name: 'trail bike', K: (size) => clamp(size / 0.93, 0.85, 1.35) * 1.3, build: (o) => buildBike(o.color ?? 0xe06a2a, true), wheelbase: 0.54, track: 0, R: 0.36,
    tune: { accel: 15, brake: 30, reverse: 2.5, top: 20, topDirt: 19.5, topBoost: 27, boostAccel: 10, grip: 13, gripDirt: 13, turn: 2.8, climb: 0.55, mph: 1.0, hop: 9.8 },
    seat: { x: 0, y: 1.03, z: -0.24 }, cam: { dist: 8.6, focus: 1.35 }, collide: { offs: [0.5, -0.5], r: [0.32, 0.32] }, door: 0.75, getOut: 99,
    prompt: 'Hop on your trail bike', sub: 'climbs mountains · big hops', arrive: 'Your trail bike skids up!',
    keys: [['W', 'S', 'pedal · brake'], ['A', 'D', 'steer'], ['Space', 'hop'], ['Shift', 'pedal hard'], ['F', 'bell'], ['E', 'hop off']], touch: { jump: '⤒', atk: '🔔', boost: '⚡' }, meter: 'PEDAL',
  },
  scooter: {
    kind: 'scooter', name: 'scooter', K: (size) => clamp(size / 0.93, 0.85, 1.35) * 1.15, build: (o) => buildScooter(o.color), wheelbase: 0.32, track: 0, R: 0.13,
    tune: { accel: 9, brake: 22, reverse: 2, top: 12.5, topDirt: 9, topBoost: 15.5, boostAccel: 6, grip: 15, gripDirt: 11, turn: 3.0, climb: 1.1, mph: 1.0, hop: 7.2 },
    seat: { x: 0, y: 0.2, z: -0.05 }, stand: true, cam: { dist: 7, focus: 1.5 }, collide: { offs: [0.3, -0.3], r: [0.32, 0.32] }, door: 0.8, getOut: 99,
    prompt: 'Hop on your scooter', sub: 'Space hops · A/D in the air spins', arrive: 'Your scooter zooms up, wheels glowing!',
    keys: [['W', 'S', 'kick · brake'], ['A', 'D', 'steer'], ['Space', 'hop'], ['Shift', 'kick hard'], ['F', 'bell'], ['E', 'hop off']], touch: { jump: '⤒', atk: '🔔', boost: '⚡' }, meter: 'KICK',
  },
};
const motorKeys = [['W', 'S', 'gas · brake'], ['A', 'D', 'steer'], ['Space', 'drift'], ['Shift', 'boost'], ['F', 'horn'], ['4-9 0 1 2', 'radio'], ['E', 'get out']];
Object.assign(SPECS, {
  dirtbike: {
    kind: 'bike', motor: true, climbH: 0.95, name: 'dirt bike', K: (size) => clamp(size / 0.93, 0.85, 1.35) * 1.25, build: (o) => buildDirtBike(o.color), wheelbase: 0.7, track: 0, R: 0.4,
    tune: { accel: 22, brake: 34, reverse: 3, top: 30, topDirt: 30, topBoost: 40, boostAccel: 16, grip: 12, gripDirt: 12.5, turn: 2.7, climb: 0.45, mph: 1.6, hop: 11 },
    seat: { x: 0, y: 1.0, z: -0.25 }, cam: { dist: 9.5, focus: 1.4 }, collide: { offs: [0.6, -0.6], r: [0.34, 0.34] }, door: 0.8, getOut: 99,
    prompt: 'Hop on your dirt bike', sub: 'Space jumps · A/D in the air spins', arrive: 'Your dirt bike roars up! BRAAAP!',
    keys: [['W', 'S', 'gas · brake'], ['A', 'D', 'steer'], ['Space', 'jump'], ['Shift', 'boost'], ['F', 'horn'], ['E', 'hop off']], touch: { jump: '⤒', atk: '📯', boost: '🔥' }, meter: 'BOOST',
  },
  atv: {
    kind: 'truck', name: 'ATV', K: () => FOUR.atv.K, build: (o) => buildFour('atv', o.color ?? 0x3f8f5a), wheelbase: FOUR.atv.axle, track: FOUR.atv.track, R: FOUR.atv.R, climbH: 1.7,
    tune: { accel: 26, brake: 40, reverse: 8, top: 36, topDirt: 35, topBoost: 46, boostAccel: 22, grip: 10, gripDirt: 9, gripDrift: 1.6, turn: 2.6, climb: 0.5, mph: 1.6 },
    seat: { x: 0, y: 0.94, z: -0.28 }, seats: [[0, -0.72]], light: [0, 0.8, 1.05], cam: { dist: 9.5, focus: 1.7 }, collide: { offs: [0.7, -0.7], r: [0.62, 0.62] }, door: 0.95, getOut: 8,
    prompt: 'Hop on your ATV', sub: 'four-wheel off-road', arrive: 'Your ATV rumbles up.', keys: motorKeys, touch: { jump: '↯', atk: '📯', boost: '🔥' }, meter: 'BOOST',
  },
  utv: {
    kind: 'truck', name: 'side-by-side', K: () => FOUR.utv.K, build: (o) => buildFour('utv', o.color ?? 0xe0a020), wheelbase: FOUR.utv.axle, track: FOUR.utv.track, R: FOUR.utv.R, climbH: 1.8,
    tune: { accel: 30, brake: 46, reverse: 12, top: 46, topDirt: 46, topBoost: 60, boostAccel: 28, grip: 9.5, gripDirt: 9.5, gripDrift: 1.4, turn: 2.4, climb: 0.42, mph: 1.7 },
    seat: { x: 0.32, y: 0.7, z: -0.18 }, seats: [[-0.32, -0.18]], light: [0, 2.0, 0.4], cam: { dist: 11, focus: 2.0 }, collide: { offs: [1.0, -1.0, 0], r: [0.82, 0.82, 0.8] }, door: 1.3, getOut: 6, fells: true,
    prompt: 'Get in your side-by-side', sub: 'roll cage · 2 seats', arrive: 'Your side-by-side slides up.', keys: motorKeys, touch: { jump: '↯', atk: '📯', boost: '🔥' }, meter: 'BOOST',
  },
  crawler: {
    kind: 'truck', name: 'rock crawler', K: () => FOUR.crawler.K, build: (o) => buildFour('crawler', o.color ?? 0x3aa8a8), wheelbase: FOUR.crawler.axle, track: FOUR.crawler.track, R: FOUR.crawler.R, climbH: 2.4,
    tune: { accel: 28, brake: 50, reverse: 14, top: 44, topDirt: 44, topBoost: 56, boostAccel: 24, grip: 10, gripDirt: 11, gripDrift: 1.5, turn: 2.2, climb: 0.25, mph: 1.6 },
    seat: { x: 0.4, y: 1.02, z: 0.0 }, seats: [[-0.4, 0.0], [0.4, -0.88], [-0.4, -0.88]], light: [0, 1.4, 2.1], cam: { dist: 12.5, focus: 2.3 }, collide: { offs: [1.3, -1.3, 0], r: [1.0, 1.0, 0.98] }, door: 1.45, getOut: 6, fells: true,
    prompt: 'Get in your rock crawler', sub: 'climbs anything · 4 seats', arrive: 'Your rock crawler crunches up.', keys: motorKeys, touch: { jump: '↯', atk: '📯', boost: '🔥' }, meter: 'BOOST',
  },
});
SPECS.tacoma.seats = [[-0.43, 0.18], [-0.45, -0.42], [0.45, -0.42], [0, -0.42]];
SPECS.tacoma.light = [0, 1.3, 2.6];

const GEARS = [0, 13, 25, 37, 50, 64, 999];
const FESTIVE = [0xd81e2c, 0x1e7a3a, 0xe8c24a, 0xf4f8ff];   // Winter Festival reward (quest win3)
const PAINTS = [0x3f7fd0, 0xc8463a, 0x3f8f5a, 0xe0a020, 0x8a5ad8, 0xe06aa0, 0x3aa8a8, 0xe06a2a, 0x2a2e3a, 0xf2efe6];
const GRAVITY = 30;

// one vehicle. Other players' rides online are Rides too (net/mp.js, opts.remote): same model, springs and tilt.
export class Ride {
  constructor(g, id, opts = {}) {
    this.g = g; this.id = id; this.up = opts.up || 0; this.spec = tuned(SPECS[id], this.up);
    this.K = this.spec.K(opts.size || 1);
    this.m = this.spec.build(opts);
    this.m.root.scale.setScalar(this.K);
    g.scene.add(this.m.root);
    this.pos = new THREE.Vector3(); this.v = new THREE.Vector3();
    this.yaw = 0; this.yawRate = 0; this.vy = 0; this.steer = 0; this.grounded = true; this.airT = 0; this._sgPrev = 0;
    this.susp = { y: 0, vy: 0, p: 0, vp: 0, r: 0, vr: 0 }; this._airPitch = 0; this._airRoll = 0;
    this.boost = 1; this.drift = 0; this.drifting = false; this.driftCharge = 0; this.lastSkid = [null, null]; this.dustT = 0;
    this.crank = 0; this.kick = 0; this.spin = 0;
    if (this.spec.kind === 'truck' && !opts.remote) {   // (a new light recompiles every shader, so remote cars go without)
      this.headLight = new THREE.SpotLight(0xfff2d6, 0, 70, 0.55, 0.5, 1.2);
      const [lx, ly, lz] = this.spec.light || [0, 1.3, 2.6];
      this.headLight.position.set(lx, ly, lz); this.headLight.target.position.set(0, 0, lz + 16);
      this.m.body.add(this.headLight, this.headLight.target);
    }
  }
  get two() { return this.spec.kind !== 'truck'; }
  get pedal() { return this.two && !this.spec.motor; }   // legs, not a motor: sprints use your stamina
  // ground under a wheel: terrain, docks, and the tops of things you're above (roofs, rocks) or small enough to
  // roll over (a Tacoma climbs knee-high rocks; bikes only hop little ones)
  get climb() { return this.spec.climbH ?? (this.spec.kind === 'truck' ? 1.6 : this.spec.motor ? 0.6 : 0.35); }
  groundAt(x, z, land = false) { const col = this.g.colliders, h = Math.max(this.g.terrain.heightAt(x, z), col.platformHeight(x, z, this.pos.y)); return land ? h : Math.max(h, col.surfaceAt(x, z, this.pos.y, this.climb)); }
  wheelPts() {
    const S = this.spec, K = this.K;
    return S.kind === 'truck' ? [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sz]) => [sx * S.track * K, sz * S.wheelbase * K]) : [[0, S.wheelbase * K], [0, -S.wheelbase * K]];
  }
  smoothGround(land = false) {
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), lx = fz, lz = -fx;
    let h = this.groundAt(this.pos.x, this.pos.z, land), n = 1;
    for (const [x, z] of this.wheelPts()) { h += this.groundAt(this.pos.x + lx * x + fx * z, this.pos.z + lz * x + fz * z, land); n++; }
    return h / n;
  }
  place(x, z, yaw) {
    const p = { x, z };
    this.g.colliders.resolve(p, (this.two ? 0.5 : 1.4) * this.K);
    this.pos.set(p.x, 0, p.z);
    this.yaw = yaw; this.v.set(0, 0, 0); this.vy = 0; this.yawRate = 0; this.steer = 0;
    this.pos.y = this.smoothGround(); this._sgPrev = this.smoothGround(true); this.grounded = true;
    Object.assign(this.susp, { y: this.two ? 0.15 : 0.4, vy: 0, p: 0, vp: 0, r: 0, vr: 0 });
    this.pose(0.016, null, true, true);
  }
  doorPoint() {
    const lx = Math.cos(this.yaw), lz = -Math.sin(this.yaw), d = this.spec.door * this.K;
    const p = { x: this.pos.x + lx * d + Math.sin(this.yaw) * 0.3, z: this.pos.z + lz * d + Math.cos(this.yaw) * 0.3 };
    this.g.colliders.resolve(p, 0.5);
    return p;
  }
  remove() { this.g.scene.remove(this.m.root); }

  // ---------- one physics step while someone rides it
  step(dt, inp, G) {
    const g = this.g, T = g.terrain, S = this.spec, U = S.tune, two = this.two;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), rx = -fz, rz = fx;
    let vF = this.v.x * fx + this.v.z * fz, vR = this.v.x * rx + this.v.z * rz;
    const k = Math.round(T.gx(this.pos.x)), j = Math.round(T.gz(this.pos.z));
    const onRoad = T.roadAt ? T.roadAt(this.pos.x, this.pos.z) : !!(T.road[T.idx(k, j)] || T.plaza[T.idx(k, j)]);
    const ground0 = this.groundAt(this.pos.x, this.pos.z), depth = T.waterLevelAt(this.pos.x, this.pos.z) - ground0;
    const st = inp.st;
    this.steer += (st - this.steer) * (1 - Math.exp(-dt * (st ? (this.grounded ? 7 : 16) : 10)));
    // boost (truck) / sprint (bikes, uses the walking stamina so it shows on the same bar)
    const c = g.controller;
    let boosting = false;
    if (this.pedal) {
      if (c.exhausted && c.stamina > 0.3) c.exhausted = false;
      boosting = inp.boost && inp.thr > 0 && !c.exhausted && c.stamina > 0 && this.grounded;
      if (boosting) c.stamina = Math.max(0, c.stamina - dt / 6); else c.stamina = Math.min(1, c.stamina + dt / 5);
      if (c.stamina <= 0) c.exhausted = true;
      this.boost = c.stamina;
    } else boosting = inp.boost && this.boost > 0.02 && inp.thr > 0 && this.grounded;
    const sp = Math.abs(vF);
    if (this.grounded) {
      const top = boosting ? U.topBoost : onRoad ? U.top : U.topDirt;
      if (inp.thr > 0 && vF > -1) vF += (U.accel * (1 - clamp(vF / top, 0, 1) ** 1.6) + (boosting ? U.boostAccel : 0)) * inp.thr * dt;
      if (inp.brk > 0) { if (vF > 0.6) vF -= U.brake * inp.brk * dt; else vF = Math.max(vF - U.accel * 0.6 * inp.brk * dt, -U.reverse); }
      if (inp.thr > 0 && vF < -0.6) vF += U.brake * inp.thr * dt;
      if (!inp.thr && !inp.brk) vF -= Math.sign(vF) * Math.min(Math.abs(vF), ((two ? 0.8 : 2.2) + Math.abs(vF) * 0.05) * dt);
      if (vF > top) vF += (top - vF) * (1 - Math.exp(-dt * 1.5));
      const hand = inp.hand && !two;
      if (hand) vF -= Math.sign(vF) * Math.min(Math.abs(vF), 7 * dt);
      const authority = clamp(sp / (two ? 3 : 7), 0, 1) * (1 - Math.min(sp / (two ? 60 : 95), 0.55));
      let want = -this.steer * U.turn * authority * Math.sign(vF || 1);
      if (hand && sp > 8) want *= 1.55;
      if (!two && Math.abs(vR) > 3) want *= 1.15;
      this.yawRate += (want - this.yawRate) * (1 - Math.exp(-dt * 8));
      if (hand && sp > 8) this.drifting = true;
      else if (Math.abs(vR) < 2.5 || sp < 6) this.drifting = false;
      const slideGrip = hand ? U.gripDrift : this.drifting && Math.abs(this.steer) > 0.3 ? 2.4 : onRoad ? U.grip : U.gripDirt;
      vR *= Math.exp(-slideGrip * dt);
      if (depth > 0.3) { const d = clamp(depth, 0, 2); vF *= Math.exp(-d * (two ? 2.5 : 1.4) * dt); vR *= Math.exp(-d * 2 * dt); }
      // hop (bikes + scooter)
      if (two && inp.hopPressed && sp > 0.5) { this.vy = U.hop; this.grounded = false; this.pos.y += 0.05; this._hop = true; G.sfx('hop'); }
    } else {
      if (two) {
        // in the air: A/D spins the whole bike (tricks!)
        this.yawRate += (-this.steer * 11.5 - this.yawRate) * (1 - Math.exp(-dt * 18));
        this.spin += this.yawRate * dt;
      } else { this.yawRate *= Math.exp(-dt * 1.5); this.yawRate += -this.steer * 0.6 * dt; }
    }
    // velocity stays in the world while the nose turns; next frame the difference shows up as slide (vR)
    this.v.set(fx * vF + rx * vR, 0, fz * vF + rz * vR);
    this.yaw += this.yawRate * dt;
    if (this.grounded) {
      const n = T.normalAt(this.pos.x, this.pos.z);
      this.v.x += n.x * GRAVITY * U.climb * dt; this.v.z += n.z * GRAVITY * U.climb * dt;
    }
    // truck boost meter / drift scoring
    this.drift = !two && Math.abs(vR) > 3.2 && this.grounded ? Math.min(1, this.drift + dt * 3) : Math.max(0, this.drift - dt * 4);
    if (!this.pedal) {
      if (boosting) this.boost = Math.max(0, this.boost - dt / 3.2);
      else this.boost = Math.min(1, this.boost + dt / 14 + this.drift * dt * 0.28);
      if (this.drift > 0.5) this.driftCharge += dt; else if (this.driftCharge > 0) { if (this.driftCharge > 1.4) G.pop(this.driftCharge > 3 ? 'MEGA DRIFT!' : 'DRIFT!'); this.driftCharge = 0; }
    }

    // move, collide
    const prev = this.pos.clone();
    this.pos.x += this.v.x * dt; this.pos.z += this.v.z * dt;
    this.pos.x = clamp(this.pos.x, -T.W / 2 + 6, T.W / 2 - 6); this.pos.z = clamp(this.pos.z, -T.D / 2 + 6, T.D / 2 - 6);
    this.collide(G);
    const wl = T.waterLevelAt(this.pos.x, this.pos.z);
    if (wl - this.groundAt(this.pos.x, this.pos.z) > (two ? 0.9 : 2.3)) {
      this.pos.x = prev.x; this.pos.z = prev.z;
      this.v.multiplyScalar(-0.2);
      if (!this._deepT || performance.now() - this._deepT > 4000) { this._deepT = performance.now(); G.pop(two ? 'Too deep! (A canoe could do it…)' : 'Too deep for the truck!'); }
    }
    // vertical: ballistic over the ground averaged under the wheels, with extra "downforce" while the tyres touch
    const gy = this.groundAt(this.pos.x, this.pos.z), sg = this.smoothGround(), lsg = this.smoothGround(true), speed = Math.hypot(this.v.x, this.v.z);
    const wasAir = !this.grounded;
    this.vy -= (GRAVITY + (this.grounded ? 34 : 0)) * dt;
    this.pos.y += this.vy * dt;
    let impact = Math.max(0, -this.vy);
    if (this.pos.y <= sg) {
      // launch speed comes from the LAND only (ramps, hill crests): a rock or a kerb under the wheels lifts the
      // body smoothly instead of flinging it into the air
      const groundRate = (lsg - this._sgPrev) / Math.max(dt, 1e-3), bump = sg - lsg > 0.05;
      impact = Math.max(0, groundRate - this.vy);
      if (bump && wasAir === false && sg - this.pos.y > 0.05) this.pos.y = Math.min(sg, this.pos.y + Math.max(6, speed * 0.55) * dt + 0.02);
      else this.pos.y = sg;
      this.vy = bump ? clamp(groundRate, -40, 40) * 0.5 : clamp(groundRate, -40, 40);
    } else if (this._bump && !wasAir && this.pos.y - sg < (two ? 0.7 : 1.8)) {
      // rolling down off the back of a rock: the suspension carries you down, you don't get "air"
      this.pos.y = Math.max(sg, this.pos.y - Math.max(7, speed * 0.6) * dt); this.vy = Math.min(this.vy, 0) * 0.3;
    }
    this._bump = sg - lsg > 0.05 || (this._bump && this.pos.y - sg > 0.05 && !wasAir);
    this._sgPrev = lsg;
    if (this._hop && this.vy <= 0) this._hop = false;    // past the top of the hop (rolling uphill must not count as still hopping)
    this.grounded = (this.pos.y - sg < (two ? 0.12 : 0.3) || (this._bump && this.pos.y - sg < (two ? 0.7 : 1.8))) && !(this._hop && this.pos.y > sg + 0.01);
    // touching down (even if we only settled within a hair of the ground) always counts as a landing
    if (wasAir && this.grounded) this.land(impact, G);
    if (this.grounded) { this._hop = false; this.airT = 0; } else this.airT += dt;
    if (this.pos.y < gy - 0.2) this.pos.y = gy - 0.2;

    // pedals / kicks follow the wheels
    if (this.pedal && this.spec.kind === 'bike' && inp.thr > 0) this.crank += Math.max((vF / (0.36 * this.K)) * 0.55, 3) * dt;   // pedals turn while you pedal; still while coasting
    if (this.spec.kind === 'scooter') this.kick = inp.thr > 0 && this.grounded ? this.kick + dt * (boosting ? 7 : 5) : 0;
    this.pose(dt, inp, onRoad);
    G.fx(this, dt, inp, speed, onRoad, depth, boosting);
    return { vF, vR, speed, onRoad, boosting };
  }

  land(impact, G) {
    this.susp.vy -= impact * (this.two ? 0.05 : 0.11);
    if (impact > 7) { G.shake = Math.min(1, impact / 30); G.audio().thud(impact); this.g.particles.burst(this.pos.clone().add(new THREE.Vector3(0, 0.3, 0)), 0xc9b58e, Math.min(26, 4 + impact), this.two ? 1 : 1.6, 0.6); }
    if (this.two) {
      // tricks: how far did we spin? land facing the way you're going or you skid out
      const turns = Math.abs(this.spin) / (Math.PI * 2);
      const sp = Math.hypot(this.v.x, this.v.z), fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      const along = sp > 0.5 ? (this.v.x * fx + this.v.z * fz) / sp : 1;
      if (turns > 0.82 && along > 0.5) { G.pop(turns > 1.8 ? '720!!' : '360!'); G.trick(turns > 1.8 ? 2 : 1); }
      else if (turns > 0.38 && along < -0.3) { G.pop('FAKIE 180!'); G.trick(0.5); }
      else if (this.airT > 0.9) G.addXP(Math.round(this.airT * 8)), G.pop(this.airT > 1.6 ? `HUGE AIR! ${this.airT.toFixed(1)}s` : `AIR ${this.airT.toFixed(1)}s`);
      if (along < 0.2 && sp > 4 && turns < 0.38) G.pop('Whoa!');
      // a bike rolls where it points
      const keep = Math.max(0, this.v.x * fx + this.v.z * fz) * (along > 0.5 ? 0.95 : 0.5);
      this.v.set(fx * keep, 0, fz * keep);
      this.spin = 0; this.yawRate = 0;
    } else if (this.airT > 0.7) { G.addXP(Math.round(this.airT * 8)); G.pop(this.airT > 1.6 ? `HUGE AIR! ${this.airT.toFixed(1)}s` : `AIR ${this.airT.toFixed(1)}s`); this.boost = Math.min(1, this.boost + this.airT * 0.25); }
  }

  // nose and tail circles pushed out of buildings/rocks/trees; plants: bushes brush past, the truck knocks trees down
  collide(G) {
    const col = this.g.colliders, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), S = this.spec, K = this.K;
    const speed = Math.hypot(this.v.x, this.v.z), skip = [];
    for (const off of [S.collide.offs[0] * K, 0]) {
      const px = this.pos.x + fx * off, pz = this.pos.z + fz * off;
      for (const c of col.near(px, pz)) {
        const n = c.node;
        if (!n || c.off || Math.hypot(c.x - px, c.z - pz) > c.r + (S.fells ? 1.2 : 0.4) * K) continue;
        if (c.top !== undefined && this.pos.y > c.top - 0.3) continue;   // flying over the treetops
        if (n.type === 'bush' || n.type === 'fruit' || !n.alive) { c.off = true; skip.push(c); if (n.alive && speed > 4 && Math.random() < 0.3) this.g.particles.burst(new THREE.Vector3(c.x, n.y + 0.8, c.z), 0x5e9a3a, 3, 0.8, 0.5); continue; }
        if (S.fells && speed > 16) G.fell(this, n, speed);
      }
    }
    let hit = null;
    S.collide.offs.forEach((o, i) => {
      const off = o * K, p = { x: this.pos.x + fx * off, z: this.pos.z + fz * off }, ox = p.x, oz = p.z;
      col.resolve(p, S.collide.r[i] * K, this.pos.y, this.climb);
      const dx = p.x - ox, dz = p.z - oz;
      if (dx || dz) { this.pos.x += dx; this.pos.z += dz; hit = { x: (hit?.x || 0) + dx, z: (hit?.z || 0) + dz }; }
    });
    for (const c of skip) c.off = false;
    if (!hit) return;
    const l = Math.hypot(hit.x, hit.z) || 1, nx = hit.x / l, nz = hit.z / l;
    const vn = this.v.x * nx + this.v.z * nz;
    if (vn < 0) {
      const e = 1 + 0.25 * clamp(-vn / 30, 0, 1);   // glance off and slide along it; only a hard hit bounces
      this.v.x -= e * vn * nx; this.v.z -= e * vn * nz;
      const big = this.two ? 6 : 9;
      if (-vn > big) {
        G.shake = Math.min(1, -vn / (this.two ? 18 : 35));
        G.audio().thud(-vn);
        this.g.particles.burst(new THREE.Vector3(this.pos.x - nx, this.pos.y + 0.8, this.pos.z - nz), 0x9a9a9a, 8, 1, 0.5);
        if (-vn > (this.two ? 10 : 22)) G.pop(this.two ? 'Oof!' : 'BONK!');
      }
      this.yawRate += (Math.random() - 0.5) * Math.min(-vn, 20) * 0.015;
    }
  }

  // body pitch/roll over the wheels + springy suspension; bikes lean into turns instead of rolling with the ground
  pose(dt, inp = null, onRoad = true, parked = false) {
    const t = this.m, K = this.K, two = this.two;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), lx = fz, lz = -fx;
    const pts = this.wheelPts();
    const hs = pts.map(([x, z]) => this.groundAt(this.pos.x + lx * x + fx * z, this.pos.z + lz * x + fz * z) - this.pos.y);
    const S = this.susp;
    const wb = this.spec.wheelbase * K;
    let pitchT, rollT, yT;
    if (two) {
      pitchT = Math.atan2(hs[0] - hs[1], wb * 2); yT = (hs[0] + hs[1]) / 2;
      const vF = this.v.x * fx + this.v.z * fz;
      rollT = this.ridden ? clamp(-this.yawRate * Math.abs(vF) * 0.045, -0.55, 0.55) : -0.14;   // leans into turns; on its kickstand when parked
      if (!this.grounded) { pitchT = clamp(this.vy * 0.02, -0.3, 0.3); rollT *= 0.5; yT = Math.max(yT, 0); }
    } else {
      const front = (hs[0] + hs[1]) / 2, rear = (hs[2] + hs[3]) / 2, left = (hs[0] + hs[2]) / 2, right = (hs[1] + hs[3]) / 2;
      pitchT = Math.atan2(front - rear, wb * 2); rollT = Math.atan2(left - right, this.spec.track * 2 * K); yT = (front + rear) / 2;
      if (!this.grounded) {
        // in the air: start from the takeoff attitude, fade it out over the jump, and as the ground comes up
        // blend toward the slope you're about to land on, so touchdown is already lined up
        const above = Math.max(0, -yT), near = clamp(1 - above / 5, 0, 1), fade = Math.exp(-this.airT * 1.6);
        const airP = clamp(this.vy * 0.008, -0.2, 0.15) + this._airPitch * fade, airR = this._airRoll * fade;
        pitchT = airP + (pitchT - airP) * near; rollT = airR + (rollT - airR) * near; yT = Math.max(yT, 0);
      } else { this._airPitch = pitchT; this._airRoll = rollT; }
      if (inp && this.grounded) {
        const vF = this.v.x * fx + this.v.z * fz;
        pitchT += inp.thr * 0.035 - (inp.brk && vF > 2 ? 0.05 : 0);
        rollT += this.yawRate * Math.abs(vF) * 0.0028;
        if (!onRoad) yT += Math.sin(performance.now() * 0.031) * 0.012 * Math.min(Math.abs(vF) / 20, 1);
      }
    }
    const spring = (x, v, target, kS, kD) => { const a = (target - x) * kS - v * kD; v += a * dt; x += v * dt; return [x, v]; };
    if (parked) { S.y = yT; S.p = pitchT; S.r = rollT; }
    [S.y, S.vy] = spring(S.y, S.vy, yT, 160, 13);
    [S.p, S.vp] = spring(S.p, S.vp, pitchT, 120, 12);
    [S.r, S.vr] = spring(S.r, S.vr, clamp(rollT, -0.6, 0.6), two ? 60 : 140, two ? 11 : 12);
    t.root.position.copy(this.pos);
    t.root.rotation.y = this.yaw;
    t.body.position.y = S.y / K;
    t.body.rotation.set(-S.p, 0, S.r, 'YXZ');
    const vF = this.v.x * fx + this.v.z * fz;
    t.wheels.forEach((w, i) => {
      if (!w.onBody) {
        const bodyY = S.y + Math.sin(S.p) * w.z * K + Math.sin(S.r) * w.x * K;
        const gyw = this.grounded ? hs[i] : -9;
        w.steer.position.y = (clamp(gyw, bodyY - 0.36, bodyY + 0.25) + this.spec.R * K) / K;
      }
      w.spin.rotation.x += (vF / ((t.R || this.spec.R) * K)) * dt;
      if (w.front && w.steer) w.steer.rotation.y = -this.steer * (two ? 0.4 : 0.55) * (1 - Math.min(Math.abs(vF) / 120, 0.5));
    });
    if (t.crank) t.crank.rotation.x = this.crank;
    t.shadow.visible = this.pos.y - this.groundAt(this.pos.x, this.pos.z) < 3;
  }
}

// ------------------------------------------------------------------ the garage: who has what, which ride you're on, HUD, sound, camera
export class Garage {
  constructor(g) {
    this.g = g;
    this.rides = new Map();      // id -> Ride, once called
    this.cur = null;             // the ride you're on
    this.last = null;
    this.skids = new Skids(g.scene);
    this.engine = new TruckAudio(g.hud);
    this.bikeAudio = new BikeAudio(g.hud);
    this.camT = 0; this.shake = 0; this.tricks = 0;
    this.hud = this.buildHUD();
    addEventListener('keydown', (e) => {
      if (!g.started || (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) return;
      if (e.code === 'KeyR' && !e.repeat && !g.ui.modalOpen && g.room) { this.pop('Step outside first!'); return; }
      if (e.code === 'KeyR' && g.passenger) return;   // riding along in someone else's truck
      if (e.code === 'KeyR' && !e.repeat && !g.ui.modalOpen) { if (e.shiftKey || !this.usable().length) this.openGarage(); else if (!this.cur) this.summon(this.last && this.has(this.last) ? this.last : undefined, true); }
      if (e.code === 'Space' && this.cur) this._hopQ = true;
    });
  }
  get driving() { return !!this.cur; }
  audio() { return this.cur?.pedal ? this.bikeAudio : this.engine; }

  // ---------------- who has what: bought (or gifted by a grown-up), or free once your rider level gets there
  unlocks() { return this.g.profile?.unlocks || {}; }
  rider() { return rider(this.g.profile); }
  level() { return levelOf(this.rider().xp); }
  has(id) { const r = ride(id); return !!this.unlocks()[id] || (!!r && !r.coins && this.level() >= r.lvl); }
  stage(id) { return this.rider().up[id] || 0; }
  // rider XP: riding (off-road double), tricks, air, friends nearby x1.5
  addXP(n, quiet = true) {
    const p = this.g.profile; if (!p || !(n > 0)) return;
    const R = this.rider(), before = levelOf(R.xp);
    R.xp += n * (this._group ? 1.5 : 1);
    const after = levelOf(R.xp);
    if (after > before) {
      const opens = RIDES.filter((r) => r.lvl > before && r.lvl <= after);
      this.g.hud.showBanner(`🏁 Rider level ${after}!`, opens.length ? opens.map((r) => `${r.icon} ${r.name} ${r.coins ? `ready to buy (${r.coins} coins)` : 'unlocked!'}`).join(' · ') : 'Keep riding: the next ride is closer');
      this.g.hud.sfx('fanfare');
      this.saveRider(true);
    } else if (!quiet) this.saveRider();
  }
  saveRider(now) { if (now || (this._saveT = (this._saveT || 0) + 1) % 10 === 0) this.g.profiles?.update(this.g.profile); }
  usable() { return RIDES.filter((r) => r.built && this.has(r.id)); }
  ride(id) { return this.rides.get(id); }

  buildHUD() {
    const el = document.createElement('div');
    el.id = 'drive';
    el.innerHTML = `<div class="dr-speed"><b>0</b><span>mph</span></div><div class="dr-gear">P</div>
      <div class="dr-boost"><i></i><label>BOOST</label></div><div class="dr-xp"><b>Lv 1</b><span><i></i></span></div><div class="dr-radio"></div><div class="dr-keys"></div><div class="dr-pop"></div>`;
    document.getElementById('hud').appendChild(el);
    const lines = document.createElement('div'); lines.id = 'speedlines'; document.getElementById('hud').appendChild(lines);
    const t = document.getElementById('touch');
    const mk = (id, txt) => { const b = document.createElement('button'); b.className = 'tb'; b.id = id; b.textContent = txt; t.appendChild(b); return b; };
    const boost = mk('tb-boost', '🔥'), car = mk('tb-car', '🛻'), radio = mk('tb-radio', '📻');
    radio.addEventListener('touchstart', (e) => { e.preventDefault(); this.g.radio?.next(); });
    const hold = (b, code) => {
      b.addEventListener('touchstart', (e) => { e.preventDefault(); this.g.controller.keys.add(code); dispatchEvent(new KeyboardEvent('keydown', { code })); });
      b.addEventListener('touchend', (e) => { e.preventDefault(); this.g.controller.keys.delete(code); dispatchEvent(new KeyboardEvent('keyup', { code })); });
    };
    hold(boost, 'ShiftLeft');
    car.addEventListener('touchstart', (e) => { e.preventDefault(); if (this.usable().length > 1) this.openGarage(); else dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' })); });
    return { el, lines, car, speed: el.querySelector('.dr-speed b'), gear: el.querySelector('.dr-gear'), boost: el.querySelector('.dr-boost i'), meter: el.querySelector('.dr-boost label'), keys: el.querySelector('.dr-keys'), pop: el.querySelector('.dr-pop'), radio: el.querySelector('.dr-radio'), xp: el.querySelector('.dr-xp i'), lvl: el.querySelector('.dr-xp b') };
  }
  pop(text) {
    const p = this.hud.pop;
    p.textContent = text; p.classList.remove('on'); void p.offsetWidth; p.classList.add('on');
  }
  sfx(kind) { if (kind === 'hop') this.g.hud.sfx('blip'); }
  trick(n) { this.tricks += n; this.addXP(n * 12); this.g.hud.sfx('coins'); this.g.particles.burst(this.cur.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0xffd84a, 14, 1.2, 1); }

  // ---------------- the garage screen (Shift+R, or R when nothing is unlocked yet)
  openGarage() {
    const g = this.g, R = this.rider(), lv = this.level(), coins = g.player.coins || 0;
    const lo = LEVELS[lv - 1] || 0, hi = LEVELS[lv] ?? lo, pctTo = hi > lo ? Math.round(((R.xp - lo) / (hi - lo)) * 100) : 100;
    const mins = (id) => Math.floor((R.t[id] || 0) / 60);
    const rows = RIDES.map((r) => {
      const got = this.has(r.id), st = this.stage(r.id), ready = lv >= r.lvl;
      let act;
      if (got) act = `<button class="go" data-call="${r.id}">${this.cur?.id === r.id ? 'Riding' : 'Ride it'}</button>`;
      else if (ready) act = `<button class="go buy" data-buy="${r.id}" ${coins < r.coins ? 'disabled' : ''}>🔓 ${r.coins} 🪙</button>`;
      else act = `<em class="lock">🔒 Rider level ${r.lvl}</em>`;
      let up = '';
      if (got && st < 3) {
        const need = UP_TIME[st + 1], have = R.t[r.id] || 0, cost = upCost(r, st + 1);
        up = have >= need ? `<button class="gr-up" data-up="${r.id}" ${coins < cost ? 'disabled' : ''}>⬆ ${UP_NAME[st + 1]} upgrade · ${cost} 🪙</button>` : `<small class="gr-uplock">⬆ ${UP_NAME[st + 1]} upgrade after ${Math.ceil((need - have) / 60)} more min on it</small>`;
      } else if (got) up = '<small class="gr-uplock">⭐ Fully upgraded</small>';
      const paint = got && r.id !== 'tacoma' ? `<div class="gr-paint" data-ride="${r.id}">${[...PAINTS, ...(g.player.flags.festivePaint ? FESTIVE : [])].map((c) => `<button data-c="${c}" style="--c:#${c.toString(16).padStart(6, '0')}" class="${this.colorOf(r.id) === c ? 'on' : ''}" title="Paint it"></button>`).join('')}</div>` : '';
      return `<div class="gr-row ${got ? 'got' : ready ? 'ready' : ''}"><span class="gr-ic">${r.icon}</span><div><b>${r.name}</b> <span class="gr-tier">Tier ${r.tier}${got ? ` · ${UP_NAME[st]}` : ''}</span> <small>${r.speed}</small>
        <p>${got ? `${mins(r.id)} min ridden${r.seats ? ` · ${r.seats} seats: friends online can ride with you` : ''}` : ready ? (r.coins ? `Ready! ${r.coins} coins to unlock.` : 'Unlocked!') : `Reach rider level ${r.lvl}${r.coins ? `, then ${r.coins} coins` : ''}.`}</p>${up}${paint}</div>${act}</div>`;
    }).join('');
    g.ui.openModal('garage', `<div class="mhead">🏁 Garage<button class="x">✕</button></div><div class="mbody garage">
      <div class="gr-lv"><b>Rider level ${lv}</b><div class="gr-bar"><i style="width:${pctTo}%"></i></div><small>${hi > lo ? `${Math.floor(R.xp - lo)} / ${hi - lo} XP to level ${lv + 1}` : 'Max level!'} · 🪙 ${coins}</small></div>
      ${g.trails?.html() || ''}
      <p class="gr-note">Earn rider XP by riding: <b>off-road counts double</b>, tricks and big air count extra, and riding near friends (or with them in your seats) is <b>×1.5</b>. Every level gets you closer to the next ride.</p>${rows}
      ${this.tricks ? `<p class="gr-note">⭐ Tricks landed this trip: <b>${Math.round(this.tricks * 2) / 2}</b></p>` : ''}</div>`);
    const M = g.ui.modalEl;
    M.querySelectorAll('.gr-paint button').forEach((b) => (b.onclick = () => this.paint(b.parentElement.dataset.ride, +b.dataset.c)));
    M.querySelectorAll('[data-buy]').forEach((b) => (b.onclick = () => this.buy(b.dataset.buy)));
    M.querySelectorAll('[data-up]').forEach((b) => (b.onclick = () => this.upgrade(b.dataset.up)));
    M.querySelectorAll('[data-trail]').forEach((b) => (b.onclick = () => { g.ui.closeModal(); g.trails.showMe(b.dataset.trail); g.relock?.(); }));
    M.querySelectorAll('[data-call]').forEach((b) => (b.onclick = () => {
      g.ui.closeModal();
      if (this.cur?.id === b.dataset.call) return g.relock?.();
      if (this.cur && !this.exit(true)) return;
      this.summon(b.dataset.call, true); g.relock?.();
    }));
  }
  buy(id) {
    const g = this.g, r = ride(id), p = g.profile;
    if (!r || !p || this.has(id) || this.level() < r.lvl || !(r.coins ? g.player.remove('coins', r.coins) : true)) { g.hud.sfx('miss'); return; }
    (p.unlocks ||= {})[id] = Date.now();
    g.profiles?.update(p); g.save?.();
    g.hud.showBanner(`${r.icon} ${r.name} unlocked!`, 'Press R to ride it');
    g.hud.sfx('fanfare');
    this.openGarage();
  }
  upgrade(id) {
    const g = this.g, r = ride(id), R = this.rider(), st = this.stage(id);
    if (!r || st >= 3 || (R.t[id] || 0) < UP_TIME[st + 1] || !g.player.remove('coins', upCost(r, st + 1))) { g.hud.sfx('miss'); return; }
    R.up[id] = st + 1;
    this.saveRider(true); g.save?.();
    const old = this.rides.get(id);
    if (old && old !== this.cur) { const { x, z } = old.pos, yaw = old.yaw; old.remove(); this.rides.delete(id); this.place(id, x, z, yaw); }
    else if (old === this.cur) this._repaint = id;
    g.hud.showBanner(`⬆ ${r.name}: ${UP_NAME[st + 1]}!`, 'Faster, grippier in the dirt, climbs better');
    g.hud.sfx('fanfare');
    this.openGarage();
  }

  // ---------------- paint (kids pick their bike's colour in the garage)
  colorOf(id) {
    const o = this.g.profile?.outfit || {}, saved = (this.g.profile?.rideColors || {})[id];
    return saved ?? (id === 'bike' ? o.tunic ?? 0x3f7fd0 : id === 'scooter' ? o.accent ?? o.tunic ?? 0xe06aa0 : id === 'trail' ? 0xe06a2a : undefined);
  }
  paint(id, c) {
    const p = this.g.profile; if (!p) return;
    (p.rideColors ||= {})[id] = c;
    this.g.profiles?.update(p);
    const r = this.rides.get(id);
    if (r && r !== this.cur) { const { x, z } = r.pos, yaw = r.yaw; r.remove(); this.rides.delete(id); this.place(id, x, z, yaw); }
    else if (r === this.cur) this._repaint = id;
    this.g.hud.sfx('blip');
    this.openGarage();
  }

  // ---------------- park / call / get on / get off
  ensure(id) {
    let r = this.rides.get(id);
    const size = this.g.character?.size || 1;
    if (r && (Math.abs(r.K - SPECS[id].K(size)) > 0.01 || r.up !== this.stage(id))) { r.remove(); r = null; this.rides.delete(id); }   // a different rider, or upgraded: rebuild
    if (!r) {
      r = new Ride(this.g, id, { size, color: this.colorOf(id), up: this.stage(id) });
      this.rides.set(id, r);
    }
    return r;
  }
  place(id, x, z, yaw) { const r = this.ensure(id); r.place(x, z, yaw); return r; }
  summon(id = this.usable()[0]?.id, mount = false) {
    const g = this.g, c = g.controller;
    if (!id || !ride(id)?.built || !this.has(id)) { this.openGarage(); return; }
    if (this.cur || g.guide?.blocks('ride')) return;     // school first: rides wait until today's lessons are done
    const right = { x: -Math.cos(c.yaw), z: Math.sin(c.yaw) }, two = SPECS[id].kind !== 'truck';
    const r = this.place(id, c.pos.x + right.x * (two ? 1.2 : 5) + Math.sin(c.yaw) * (two ? 0.6 : 2.5), c.pos.z + right.z * (two ? 1.2 : 5) + Math.cos(c.yaw) * (two ? 0.6 : 2.5), c.yaw);
    g.particles.burst(r.pos.clone().add(new THREE.Vector3(0, 0.6, 0)), 0xd8c8a8, two ? 10 : 18, 1.4, 0.6);
    g.hud.sfx('blip');
    if (mount) this.enter(r); else g.hud.chat(`${SPECS[id].arrive} Press E to get on.`, 'good');
  }
  candidates(x, z, out) {
    if (this.cur) return;
    for (const r of this.rides.values()) {
      if (!this.has(r.id)) continue;
      const d = Math.hypot(x - r.pos.x, z - r.pos.z), reach = r.two ? 2.2 : 6.5;
      if (d < reach) out.push({ d: d - (r.two ? 0.5 : 2.5), label: r.spec.prompt, sub: r.spec.sub, run: () => this.enter(r) });
    }
  }
  enter(r) {
    const g = this.g, c = g.controller, ch = g.character, S = r.spec;
    if (this.cur || g.guide?.blocks('ride')) return;
    if (Math.abs(r.K - S.K(ch.size || 1)) > 0.01) { const { x, z } = r.pos, yaw = r.yaw; r = this.place(r.id, x, z, yaw); }
    g.actions.cancel(true);
    this.cur = r; this.last = r.id; r.ridden = true;
    document.body.classList.add('driving'); document.body.dataset.ride = S.kind;
    this.savedDist = c.distTarget;
    c.distTarget = Math.max(S.cam.dist, Math.min(c.distTarget, S.cam.dist + 4));
    r.m.body.add(ch.root);
    ch.root.position.set(S.seat.x, S.stand ? S.seat.y : S.seat.y - (0.98 * (ch.size || 1)) / r.K + 0.04, S.seat.z);
    ch.root.rotation.set(0, 0, 0);
    ch.root.scale.setScalar(1 / r.K);
    ch.seated = S.kind === 'truck'; ch.ride = S.kind;
    if (ch.blob) ch.blob.visible = false;
    this.camYaw = c.yaw; this.camT = 0;
    this.audio().start();
    this.hud.el.classList.add('on');
    this.hud.meter.textContent = S.meter;
    this.hud.keys.innerHTML = S.keys.map((k) => `<span>${k.slice(0, -1).map((x) => `<b>${x}</b>`).join('')} ${k[k.length - 1]}</span>`).join('');
    this.relabel(S.touch);
    if (r.pedal) r.boost = c.stamina;
    g.hud.sfx('blip');
  }
  exit(quiet = false) {
    const g = this.g, c = g.controller, ch = g.character, r = this.cur;
    if (!r) return true;
    if (r.v.length() > r.spec.getOut) { if (!quiet) this.pop('Slow down to get out!'); return false; }
    this.audio().stop(); this.engine.horn(false);
    this.cur = null; r.ridden = false;
    document.body.classList.remove('driving'); delete document.body.dataset.ride;
    this.hud.el.classList.remove('on'); this.hud.lines.style.opacity = 0;
    this.relabel(null);
    g.scene.add(ch.root);
    ch.root.scale.setScalar(1);
    ch.seated = false; ch.ride = null;
    c.distTarget = this.savedDist || 7.5;
    c.fovAdd = undefined; c.focusH = undefined;
    const p = r.doorPoint();
    c.teleport(p.x, p.z);
    c.facing = r.yaw + Math.PI / 2;
    if (r.two) { const sp = r.v.length(); c.vel.set(r.v.x, 0, r.v.z); if (sp > 3) r.v.multiplyScalar(0.3); }   // jump off at speed and the bike rolls on a little
    r.v.set(0, 0, 0); r.yawRate = 0; r.spin = 0; r.vy = 0;
    if (r.m.flame) r.m.flame.visible = false;
    if (r.m.tail) r.m.tail.emissiveIntensity = 0.15;
    r.place(r.pos.x, r.pos.z, r.yaw);
    if (this._repaint === r.id) { this._repaint = null; const { x, z } = r.pos, yaw = r.yaw; r.remove(); this.rides.delete(r.id); this.place(r.id, x, z, yaw); }
    return true;
  }
  // touch buttons say what they do on this ride
  relabel(t) {
    for (const [id, key] of [['tb-jump', 'jump'], ['tb-atk', 'atk'], ['tb-boost', 'boost']]) {
      const b = document.getElementById(id); if (!b) continue;
      if (t) { b.dataset.walk ??= b.textContent; b.textContent = t[key]; } else if (b.dataset.walk) b.textContent = b.dataset.walk;
    }
  }
  doorPoint() { return this.cur ? this.cur.doorPoint() : null; }

  // ---------------- input (keyboard, touch stick, controller)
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
      if (!rt && !lt && c.padMove && c.padMove.y < -0.4) thr = -c.padMove.y;
      padBoost = !!gp.buttons[1]?.pressed;
      padHorn = !!gp.buttons[11]?.pressed;
    }
    const horn = k.has('KeyF') || padHorn;
    if (horn !== this._horn) { this.audio().horn(horn); this._horn = horn; }
    const hopPressed = !!this._hopQ; this._hopQ = false;
    return { thr, brk, st, hand: k.has('Space'), hopPressed, boost: k.has('ShiftLeft') || k.has('ShiftRight') || padBoost };
  }

  // ---------------- every frame
  update(dt) {
    if ((this._rideT = (this._rideT || 0) - dt) <= 0) {
      this._rideT = 1;
      const u = this.usable();
      document.body.classList.toggle('has-ride', u.length > 0);
      if (u.length) this.hud.car.textContent = (RIDES.find((r) => r.id === this.last) || u[u.length - 1]).icon;
    }
    for (const r of this.rides.values()) if (r !== this.cur) r.pose(dt, null, true);
    const r = this.cur;
    if (!r) return;
    const g = this.g, c = g.controller;
    const enabled = c.enabled && !g.dead;
    const inp = enabled ? this.input() : { thr: 0, brk: 0, st: 0, hand: false, boost: false, hopPressed: false };
    const { vF, vR, speed, onRoad, boosting } = r.step(dt, inp, this);

    c.pos.copy(r.pos); c.vel.copy(r.v); c.facing = r.yaw;
    c.swimming = false; c.grounded = true; c.sprint = false;
    const air = !r.grounded;
    g.character.update(dt, { speed: 0, wind: r.two ? speed : 0, grounded: true, swimming: false, vy: 0, seated: r.spec.kind === 'truck', steer: r.steer, ride: r.spec.kind, crank: r.crank, kick: r.kick, air, coast: !inp.thr });
    this.chase(dt, speed, boosting, r);

    // HUD + sound
    const mph = Math.round(Math.abs(vF) * r.spec.tune.mph);
    this.hud.speed.textContent = mph;
    if (r.pedal) this.hud.gear.textContent = vF < -0.5 ? 'R' : r.spec.kind === 'scooter' ? '🛴' : '🚲';
    else this.hud.gear.textContent = vF < -0.5 ? 'R' : speed < 0.5 && !inp.thr ? 'N' : String(GEARS.findIndex((s, i) => Math.abs(vF) < GEARS[i + 1]) + 1);
    this.hud.boost.style.width = Math.round(r.boost * 100) + '%';
    const st = r.spec.kind === 'truck' ? g.radio?.station : null, rt = st ? `📻 ${st.era} · ${st.name}` : '';
    if (this.hud.radio.textContent !== rt) { this.hud.radio.textContent = rt; this.hud.radio.title = st?.sub || ''; }
    this.hud.el.classList.toggle('boosting', boosting);
    this.hud.el.classList.toggle('tired', r.two && c.exhausted);
    // speed lines: the truck going flat out, or boosting
    const rush = r.two ? 0 : clamp((speed - 42) / 30, 0, 1) * 0.6 + (boosting ? 0.4 : 0);
    this.hud.lines.style.opacity = rush.toFixed(2);
    // rider XP: a point a second while moving (off-road double); friends riding nearby x1.5
    if (speed > 2) {
      const R = this.rider(); R.t[r.id] = (R.t[r.id] || 0) + dt;
      if ((this._grpT = (this._grpT || 0) - dt) <= 0) { this._grpT = 2; this._group = [...(g.net?.remotes?.values() || [])].some((o) => (o.rideId || o.seat != null) && Math.hypot(o.pos.x - r.pos.x, o.pos.z - r.pos.z) < 60); }
      this._xpAcc = (this._xpAcc || 0) + dt * (onRoad ? 1 : 2);
      if (this._xpAcc >= 1) { const n = Math.floor(this._xpAcc); this._xpAcc -= n; this.addXP(n, false); }
    }
    this.hud.xp.style.width = ((() => { const R = this.rider(), lv = levelOf(R.xp), lo = LEVELS[lv - 1] || 0, hi = LEVELS[lv] ?? lo + 1; return Math.round(((R.xp - lo) / (hi - lo)) * 100); })()) + '%';
    this.hud.lvl.textContent = 'Lv ' + this.level();
    if (r.pedal) this.bikeAudio.update({ speed, coasting: !inp.thr, rough: onRoad ? 0.2 : 1, dt });
    else {
      const gi = Math.max(0, GEARS.findIndex((s, i) => Math.abs(vF) < GEARS[i + 1]));
      const lo = GEARS[gi], hi = Math.min(GEARS[gi + 1], 85);
      let rpm = this.hud.gear.textContent === 'N' ? (inp.thr ? 0.7 : 0.08) : 0.18 + 0.82 * clamp((Math.abs(vF) - lo) / (hi - lo), 0, 1);
      if (air) rpm = Math.min(1, (this._rpm || 0.5) + dt * (inp.thr ? 2 : -1));
      this._rpm = rpm;
      this.engine.update({ rpm, load: inp.thr, screech: clamp((Math.abs(vR) - 2.5) / 8, 0, 1) * (air ? 0 : 1), speed, rough: onRoad ? 0.15 : 1, boost: boosting });
    }
  }

  fell(r, n, speed) {
    const g = this.g, c = n.collider;
    g.veg.deplete(n);
    c.off = true;
    r.v.multiplyScalar(0.78);
    this.shake = Math.max(this.shake, 0.45);
    this.engine.thud(speed * 0.6);
    g.particles.burst(new THREE.Vector3(n.x, n.y + 1.6, n.z), 0x4f8a34, 16, 1.6, 0.9);
    g.particles.burst(new THREE.Vector3(n.x, n.y + 0.6, n.z), 0x8a6a42, 6, 1.0, 0.6);
    this.felled = (this.felled || 0) + 1;
    if (this.felled % 5 === 1) this.pop('TIMBER!');
    const regrow = () => {
      const p = g.controller.pos;
      if (Math.hypot(p.x - n.x, p.z - n.z) < 12) { setTimeout(regrow, 5000); return; }
      g.veg.respawn(n); c.off = false;
    };
    setTimeout(regrow, 60000 + Math.random() * 30000);
  }

  fx(r, dt, inp, speed, onRoad, depth, boosting) {
    const t = r.m, g = this.g, fx = Math.sin(r.yaw), fz = Math.cos(r.yaw), lx = fz, lz = -fx, K = r.K;
    const night = g.shared.uNight.value;
    if (t.head) { t.head.emissiveIntensity = 0.35 + night * 2.2; t.tail.emissiveIntensity = inp.brk ? 1.6 : 0.15 + night * 0.7; r.headLight.intensity = night * 140; }
    if (t.flame) { t.flame.visible = boosting; if (boosting) t.flame.scale.set(1, 0.8 + Math.random() * 0.6, 1); }
    // skid marks while sliding / skidding to a stop
    const sliding = r.drift > 0.3 || (inp.hand && !r.two && speed > 8) || (inp.brk && speed > (r.two ? 6 : 20));
    const rear = r.two ? [[0, -r.spec.wheelbase * K]] : [[r.spec.track * K, -r.spec.wheelbase * K], [-r.spec.track * K, -r.spec.wheelbase * K]];
    rear.forEach(([x, z], n) => {
      const p = new THREE.Vector3(r.pos.x + lx * x + fx * z, 0, r.pos.z + lz * x + fz * z);
      p.y = r.groundAt(p.x, p.z) + 0.04;
      if (sliding && r.grounded) { if (r.lastSkid[n]) this.skids.add(r.lastSkid[n], p, r.two ? 0.05 : 0.15); r.lastSkid[n] = p; }
      else r.lastSkid[n] = null;
    });
    r.dustT -= dt;
    if (r.dustT <= 0 && r.grounded && speed > 6) {
      r.dustT = r.two ? 0.09 : 0.045;
      const back = new THREE.Vector3(r.pos.x - fx * (r.two ? 0.6 : r.spec.wheelbase * 1.3) * K + lx * (Math.random() - 0.5) * (r.two ? 0.3 : 1.8), r.pos.y + 0.2, r.pos.z - fz * (r.two ? 0.6 : r.spec.wheelbase * 1.3) * K + lz * (Math.random() - 0.5) * (r.two ? 0.3 : 1.8));
      if (depth > 0.2) g.particles.burst(back, 0xbfe3ff, r.two ? 2 : 3, 0.9, 0.7);
      else if (r.drift > 0.3) g.particles.burst(back, 0xe6e2da, 2, 0.6, 0.35);
      else if (!onRoad && speed > (r.two ? 8 : 14)) g.particles.burst(back, 0xc8b08a, 1, 0.5, 0.3);
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.5);
  }

  // chase camera: swings in behind the ride unless you're looking around
  chase(dt, speed, boosting, r) {
    const c = this.g.controller, S = r.spec;
    if (this.camYaw != null && Math.abs(c.yaw - this.camYaw) > 1e-4) this.camT = 1.6;
    this.camT -= dt;
    if (this.camT <= 0 && speed > 1.5 && (r.grounded || !r.two)) {
      const vF = r.v.x * Math.sin(r.yaw) + r.v.z * Math.cos(r.yaw);
      const target = vF < -2 ? r.yaw : r.yaw + r.yawRate * 0.12;
      let d = target - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      c.yaw += d * (1 - Math.exp(-dt * (r.two ? 2.6 : 3.2)));
      c.pitch += ((r.two ? 0.3 : 0.26) - c.pitch) * (1 - Math.exp(-dt * 2));
    }
    c.focusH = S.cam.focus * (r.two ? r.K : 1);
    const topish = r.two ? S.tune.topBoost : 82;
    c.fovAdd = Math.min(speed / topish, 1) * (r.two ? 10 : 16) + (boosting ? (r.two ? 4 : 9) : 0);
    c.updateCamera(dt, speed);
    if (this.shake > 0) {
      const s = this.shake * 0.35;
      this.g.camera.position.x += (Math.random() - 0.5) * s; this.g.camera.position.y += (Math.random() - 0.5) * s; this.g.camera.position.z += (Math.random() - 0.5) * s;
    }
    this.camYaw = c.yaw;
  }

  // ---------------- save / load (every ride stays where you left it)
  toJSON() {
    const rides = {};
    for (const [id, r] of this.rides) rides[id] = { x: r.pos.x, z: r.pos.z, yaw: r.yaw };
    return { rides, last: this.last };
  }
  load(data) {
    if (!data?.rides) return;
    this.last = data.last || null;
    for (const [id, p] of Object.entries(data.rides)) if (SPECS[id] && this.has(id)) this.place(id, p.x, p.z, p.yaw || 0);
  }
}
