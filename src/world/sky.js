import * as THREE from 'three';
import { WINTER } from './winter.js';
import { clamp, smooth } from '../util/noise.js';
import { MAP_SCALE } from './terrain.js';
// on the bigger map the mountains are further away in game units: let the haze reach a bit further so they still read
const FOGK = MAP_SCALE > 1 ? 1.25 : 1;

// Day/night keyframes (hour -> look). Colours are sRGB hex.
const KEYS = [
  { h: 0, top: 0x0c1220, hor: 0x283244, fog: 0x1f2733, sun: 0xb9c6dc, sunI: 0.6, hemiS: 0x55637a, hemiG: 0x2b2a28, hemiI: 0.62 },
  { h: 5, top: 0x1a2138, hor: 0x5a4c66, fog: 0x463f52, sun: 0xb9c2dc, sunI: 0.4, hemiS: 0x5a6280, hemiG: 0x2e2a2c, hemiI: 0.65 },
  { h: 6.5, top: 0x4f7fd0, hor: 0xffb07a, fog: 0xf0b48c, sun: 0xffb070, sunI: 1.4, hemiS: 0xa0b4e0, hemiG: 0x6a5a40, hemiI: 0.9 },
  { h: 9, top: 0x3d8ef0, hor: 0xbfe3ff, fog: 0xc6e2f5, sun: 0xfff1d6, sunI: 2.3, hemiS: 0xc8e4ff, hemiG: 0x8a9a5a, hemiI: 1.7 },
  { h: 15, top: 0x3a8cf0, hor: 0xc4e6ff, fog: 0xcbe5f6, sun: 0xfff4e0, sunI: 2.4, hemiS: 0xc8e4ff, hemiG: 0x8a9a5a, hemiI: 1.7 },
  { h: 18.6, top: 0x4a6fc0, hor: 0xffa060, fog: 0xf2a77a, sun: 0xff9a50, sunI: 1.7, hemiS: 0xb09ad0, hemiG: 0x6a4a3a, hemiI: 0.9 },
  { h: 19.7, top: 0x232a52, hor: 0x8a5068, fog: 0x56435e, sun: 0xff8a6a, sunI: 0.5, hemiS: 0x625a88, hemiG: 0x2e2630, hemiI: 0.68 },
  { h: 21.2, top: 0x0c1220, hor: 0x283244, fog: 0x1f2733, sun: 0xb9c6dc, sunI: 0.6, hemiS: 0x55637a, hemiG: 0x2b2a28, hemiI: 0.62 },
  { h: 24, top: 0x0c1220, hor: 0x283244, fog: 0x1f2733, sun: 0xb9c6dc, sunI: 0.6, hemiS: 0x55637a, hemiG: 0x2b2a28, hemiI: 0.62 },
];
const ca = new THREE.Color(), cb = new THREE.Color();
function lerpKey(hour, prop, out) {
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].h <= hour) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t = clamp((hour - a.h) / (b.h - a.h), 0, 1);
  if (typeof a[prop] === 'number' && prop.endsWith('I')) return a[prop] + (b[prop] - a[prop]) * t;
  return out.copy(ca.set(a[prop])).lerp(cb.set(b[prop]), t);
}

const shared_t = (sky) => sky.shared.uTime.value;

export class Sky {
  constructor(scene, renderer, shared) {
    this.scene = scene;
    this.shared = shared;
    this.hour = 9.5;
    this.dayLength = 24 * 60; // real seconds per in-game day (24 min)
    this.sunDir = new THREE.Vector3();

    this.uniforms = {
      uTop: (shared.uSkyTop ||= { value: new THREE.Color() }), uHor: (shared.uSkyHor ||= { value: new THREE.Color() }),
      uSunDir: { value: this.sunDir }, uSunCol: { value: new THREE.Color() }, uNight: { value: 0 },
      uTime: shared.uTime,
    };
    // low-poly clouds share these
    this.cloudU = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]);
    Object.assign(this.cloudU, { uTime: shared.uTime, uCover: (shared.uCloud ||= { value: 0.45 }), uSunDir: { value: this.sunDir },
      uLit: { value: new THREE.Color() }, uDark: { value: new THREE.Color() }, uRim: { value: new THREE.Color() } });
    // water and anything else that reflects the sky reads these
    this.rain = 0;
    this.weather = 0.45;           // 0 clear .. 1 overcast; drifts day to day
    this.weatherSeed = Math.random() * 100;
    const wq = new URLSearchParams(location.search).get('weather');   // test hook: ?weather=0..1 locks it
    this.lockWeather = wq != null ? clamp(+wq, 0, 1) : null;
    if (this.lockWeather != null) this.weather = this.lockWeather;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(4000, 32, 16),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
        fragmentShader: `
          uniform vec3 uTop, uHor, uSunDir, uSunCol; uniform float uNight, uTime;
          varying vec3 vDir;
          float hash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
          void main(){
            vec3 d = normalize(vDir);
            float h = clamp(d.y, -0.2, 1.0);
            vec3 col = mix(uHor, uTop, pow(smoothstep(-0.02, 0.6, h), 0.7));
            col = mix(col, uHor * 0.85, (1.0 - smoothstep(-0.2, 0.0, d.y)));
            float sd = max(dot(d, uSunDir), 0.0);
            // low sun: warm glow along the horizon on the sun's side of the sky
            float low = (1.0 - smoothstep(0.05, 0.45, uSunDir.y)) * smoothstep(-0.25, 0.0, uSunDir.y);
            vec2 hz = normalize(d.xz + 1e-4), sz = normalize(uSunDir.xz + 1e-4);
            float az = max(dot(hz, sz), 0.0);
            col += uSunCol * low * (pow(az, 3.0) * 0.55 + 0.12) * (1.0 - smoothstep(0.0, 0.4, h));
            col += uSunCol * (pow(sd, 12.0) * 0.25 + pow(sd, 3.0) * 0.08);
            float disc = pow(sd, 900.0) * 3.0;
            // moon opposite the sun
            float md = max(dot(d, -uSunDir), 0.0);
            float moon = pow(md, 1600.0) * 2.5 * uNight;
            // stars (twinkle a little)
            vec3 g = floor(d * 260.0);
            float r = hash(g);
            float s = step(0.9965, r) * smoothstep(0.0, 0.25, d.y) * smoothstep(0.55, 1.0, uNight) * (0.7 + 0.3 * sin(uTime * 2.0 + r * 600.0));
            float cov = 0.0;
            col += vec3(0.85,0.9,1.0) * moon * (1.0 - cov * 0.8) + uSunCol * disc * (1.0 - cov) + vec3(s) * (1.0 - cov);
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      })
    );
    dome.frustumCulled = false;
    dome.renderOrder = -1;
    scene.add(dome);
    this.dome = dome;

    this.sun = new THREE.DirectionalLight(0xffffff, 2.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -80; sc.right = 80; sc.top = 80; sc.bottom = -80; sc.near = 1; sc.far = 600;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.6;
    scene.add(this.sun, this.sun.target);

    this.hemi = new THREE.HemisphereLight(0xbfe0ff, 0x7a8a50, 1.1);
    scene.add(this.hemi);
    scene.fog = new THREE.Fog(0xc6e2f5, 250 * FOGK, 1700 * FOGK);
    this.buildRain();
    this.buildClouds();

  }


  get isNight() { return this.hour < 6 || this.hour > 19.6; }

  update(dt, focus) {
    // real time (world/weather.js): the Utah clock, today's sunrise and sunset; otherwise the fast 24-minute day
    if (this.real?.on) { this.realHour = this.real.utahHour(); this.hour = this.real.skyHour(this.realHour); }
    else this.hour = (this.hour + (dt / this.dayLength) * 24) % 24;
    const h = this.hour;
    const u = this.uniforms;
    // weather drifts slowly: some days clear, some overcast, now and then rain (one in-game day = 24 real minutes)
    const wt = shared_t(this) / 1440 + this.weatherSeed;
    const target = clamp(0.42 + 0.3 * Math.sin(wt * 1.7) + 0.18 * Math.sin(wt * 4.3 + 1.3), 0.12, 0.95);
    const R = this.lockWeather == null ? this.realWx : null;   // the real weather outside, when we have it
    this.weather += ((this.lockWeather ?? R?.cover ?? target) - this.weather) * Math.min(1, dt * 0.2);
    this.cloudU.uCover.value = this.weather;
    const over = smooth(0.5, 0.95, this.weather);      // how overcast (dims the sun)
    if (R) {
      this.rain += (Math.max(R.rain, R.snow) - this.rain) * Math.min(1, dt * 0.3);
      this.snowfall = R.snow > 0 ? this.rain : 0;
      this.rainU.uSnow.value = R.snow > 0 ? 1 : 0;
      this.fogMul = R.fog ? 0.35 : this.fogMul === 0.35 ? 1 : this.fogMul;
    } else {
      this.rain = smooth(0.8, 0.93, this.weather);         // 0 dry .. 1 steady rain
      this.snowfall = WINTER ? Math.max(this.rain, smooth(0.45, 0.75, this.weather) * 0.55) : 0;   // winter: snow instead, and flurries when it clouds over
    }

    // sun path: rises east (+x), sets west, tilted south (+z is south)
    // day 6:00-19:15 (Utah summer-ish), night is the other half of the circle
    const ang = h >= 6 && h <= 19.25 ? ((h - 6) / 13.25) * Math.PI : Math.PI + (((h - 19.25 + 24) % 24) / 10.75) * Math.PI;
    this.sunDir.set(Math.cos(ang), Math.sin(ang), 0.35).normalize();
    lerpKey(h, 'top', u.uTop.value);
    lerpKey(h, 'hor', u.uHor.value);
    lerpKey(h, 'sun', u.uSunCol.value);
    // grey the sky under heavy cloud
    const grey = over * 0.45;
    u.uTop.value.lerp(ca.setScalar(u.uTop.value.getHSL({}).l * 0.9), grey);
    u.uHor.value.lerp(ca.setScalar(u.uHor.value.getHSL({}).l * 0.95), grey);
    const night = 1 - smooth(-0.15, 0.1, this.sunDir.y);
    u.uNight.value = night;
    const fog = this.scene.fog;
    lerpKey(h, 'fog', fog.color);
    fog.color.lerp(ca.setScalar(fog.color.getHSL({}).l), grey);
    fog.near = 250 * FOGK * (1 - this.rain * 0.6) * (this.fogMul ?? 1);
    fog.far = 1700 * FOGK * (1 - this.rain * 0.5) * (this.fogMul ?? 1);
    // a place can make the air close in and go gloomy (Bigfoot country: game/bigfoot-country.js)
    if (this.gloom) fog.color.lerp(ca.set(0x46524a), this.gloom);
    const sunI = lerpKey(h, 'sunI');
    lerpKey(h, 'hemiS', this.hemi.color);
    lerpKey(h, 'hemiG', this.hemi.groundColor);
    this.hemi.intensity = lerpKey(h, 'hemiI') * (1 - over * 0.12) * (1 - (this.gloom || 0) * 0.45);
    // the directional light becomes the moon at night
    const lightDir = this.sunDir.y > -0.05 ? this.sunDir : this.sunDir.clone().negate();
    this.sun.color.copy(u.uSunCol.value);
    this.sun.intensity = sunI * smooth(-0.05, 0.12, Math.abs(lightDir.y)) * (1 - over * 0.6);
    if (this.roomDim != null) { this.hemi.intensity *= this.roomDim; this.sun.intensity *= this.roomDim; }   // a room's light mode (world/bedroom.js)
    this.sun.position.copy(focus).addScaledVector(lightDir, 300);
    this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.updateMatrixWorld();

    // shared lighting for custom shaders (grass, water)
    this.shared.uSunCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.32);
    this.shared.uAmbCol.value.copy(this.hemi.color).lerp(this.hemi.groundColor, 0.4).multiplyScalar(this.hemi.intensity * 0.55);
    this.shared.uSunDir.value.copy(lightDir);
    this.shared.uNight.value = night;

    this.dome.position.copy(focus);
    // cloud colours: lit side catches the sun, shade side is the sky's ambient; rim glows when the sun is behind
    const cu = this.cloudU;
    cu.uDark.value.copy(this.hemi.color).multiplyScalar(0.42 * this.hemi.intensity).lerp(u.uHor.value, 0.3).multiplyScalar(1 - over * 0.35);
    cu.uLit.value.copy(this.hemi.color).multiplyScalar(0.32 * this.hemi.intensity)
      .add(cb.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.36 / (1 - over * 0.6) * (1 - over * 0.55)));
    cu.uRim.value.copy(u.uSunCol.value).multiplyScalar(smooth(-0.2, 0.05, this.sunDir.y) * (1 - over * 0.7));
    // rain: a box of streaks that follows the player, drawn only while it rains
    const fall = this.realWx && this.lockWeather == null ? this.rain : WINTER ? this.snowfall : this.rain;
    this.rainMesh.visible = fall > 0.01;
    this.rainU.uRain.value = fall;
    this.rainU.uFocus.value.copy(focus);
    this.rainU.uCol.value.copy(this.hemi.color).multiplyScalar(0.5 + 0.5 * this.hemi.intensity / 1.7);
  }

  // Low-poly clouds: puffy icosphere clusters with flat bottoms, all in one mesh (one draw call).
  // Each cloud has a rank 0..1; weather shows the clouds whose rank is below the cover, so more cloud = more of them.
  buildClouds() {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pos = [], cen = [], rank = [];
    const NC = 170;
    for (let c = 0; c < NC; c++) {
      const cx = (rnd() - 0.5) * 3800, cz = (rnd() - 0.5) * 3600, cy = 200 + rnd() * 90;
      const big = 1.1 + rnd() * 1.7, n = 4 + Math.floor(rnd() * 5), r = rank.length;
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0.5 : i / (n - 1);
        const rad = (7 + rnd() * 6) * big * (1 - Math.abs(t - 0.5) * 0.9);
        const g = new THREE.IcosahedronGeometry(rad, 1);          // already non-indexed
        const ox = (t - 0.5) * n * 7 * big + (rnd() - 0.5) * 4, oz = (rnd() - 0.5) * 9 * big, oy = rad * 0.25 + rnd() * 3;
        const p = g.attributes.position.array;
        for (let k = 0; k < p.length; k += 3) {
          // jitter a little for a hand-made look, squash, then flatten the underside
          const j = Math.sin(p[k] * 12.9898 + p[k + 1] * 78.233 + p[k + 2] * 37.719 + i * 3.1 + c) * 43758.5453;
          const jit = 1 + ((j - Math.floor(j)) - 0.5) * 0.14;      // same nudge for corners that share a point
          let x = p[k] * jit, y = p[k + 1] * 0.72 * jit, z = p[k + 2] * jit;
          y = Math.max(y + oy, 0);
          pos.push(cx + x + ox, cy + y, cz + z + oz);
          cen.push(cx, cy, cz);
        }
      }
      const verts = pos.length / 3 - (rank.length);
      for (let k = 0; k < verts; k++) rank.push((c + 0.5) / NC);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('center', new THREE.Float32BufferAttribute(cen, 3));
    g.setAttribute('rank', new THREE.Float32BufferAttribute(rank, 1));
    g.computeVertexNormals();      // non-indexed: one flat normal per facet (no screen-space derivatives in the shader)
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.cloudU, fog: true, transparent: true, depthWrite: false,
      vertexShader: `
        #include <common>
        #include <fog_pars_vertex>
        uniform float uTime, uCover; attribute vec3 center; attribute float rank;
        varying vec3 vW; varying float vH; varying float vShow; varying vec3 vN;
        void main(){
          vN = normal;
          float speed = 2.0 + fract(rank * 97.0) * 2.5;
          vec3 c = center; c.x = mod(c.x + uTime * speed + 1900.0, 3800.0) - 1900.0;
          vec3 local = position - center;
          // a rank shuffled so the visible set is spread over the sky
          float r = fract(rank * 7.31);
          vShow = smoothstep(r - 0.03, r + 0.03, 0.2 + uCover * 0.85);
          float grow = 0.75 + uCover * 0.45;
          vec3 w = c + local * grow * vShow;
          vW = w; vH = clamp(local.y / 18.0, 0.0, 1.0);
          vec4 mvPosition = viewMatrix * vec4(w, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        #include <common>
        #include <fog_pars_fragment>
        uniform vec3 uLit, uDark, uRim, uSunDir; varying vec3 vW; varying float vH; varying float vShow; varying vec3 vN;
        void main(){
          if (vShow < 0.01) discard;                      // hidden clouds are collapsed: draw nothing
          vec3 n = normalize(vN + 1e-5);
          float l = clamp(dot(n, normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0);
          l = l * 0.75 + vH * 0.35;                       // tops brighter, flat bellies darker
          vec3 col = mix(uDark, uLit, clamp(l, 0.0, 1.0));
          vec3 v = normalize(cameraPosition - vW);
          col += uRim * pow(1.0 - abs(dot(n, v)), 3.0) * 0.5;   // sunset edges
          gl_FragColor = vec4(col, 0.97 * vShow);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    }));
    m.frustumCulled = false;
    m.renderOrder = 1;
    this.scene.add(m);
    this.cloudMesh = m;
  }

  buildRain() {
    const N = 2600, B = 70, H = 36;
    const base = new Float32Array(N * 2 * 3), tip = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const x = Math.random() * B, y = Math.random() * H, z = Math.random() * B;
      for (let k = 0; k < 2; k++) { base.set([x, y, z], (i * 2 + k) * 3); tip[i * 2 + k] = k; }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(base, 3));
    g.setAttribute('tip', new THREE.BufferAttribute(tip, 1));
    this.rainU = { uTime: this.shared.uTime, uFocus: { value: new THREE.Vector3() }, uRain: { value: 0 }, uCol: { value: new THREE.Color() }, uSnow: { value: WINTER ? 1 : 0 } };
    const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      uniforms: this.rainU, transparent: true, depthWrite: false, fog: false,
      vertexShader: `
        uniform float uTime; uniform vec3 uFocus; uniform float uSnow; attribute float tip; varying float vA;
        void main(){
          vec3 p = position;
          vec3 w;
          w.xz = uFocus.xz + mod(p.xz - uFocus.xz + ${B / 2}.0, ${B}.0) - ${B / 2}.0;
          w.y = uFocus.y - 8.0 + mod(p.y - uTime * mix(30.0, 2.6, uSnow), ${H}.0);
          w.x += sin(uTime * 1.1 + p.y * 0.7) * 0.7 * uSnow; w.z += cos(uTime * 0.9 + p.x * 0.5) * 0.5 * uSnow;   // snowflakes drift
          w += mix(vec3(0.25, 1.1, 0.08), vec3(0.07, 0.07, 0.05), uSnow) * tip;              // rain: a slanted streak; snow: a fleck
          vA = (1.0 - abs(w.y - uFocus.y - 6.0) / ${H}.0 * 1.6) * (0.5 + 0.5 * tip);
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
      fragmentShader: `uniform vec3 uCol; uniform float uRain; uniform float uSnow; varying float vA;
        void main(){ gl_FragColor = vec4(mix(uCol, vec3(1.0), uSnow * 0.85), clamp(vA, 0.0, 1.0) * mix(0.42, 0.95, uSnow) * uRain); }`,
    }));
    m.frustumCulled = false;
    m.renderOrder = 3;
    m.visible = false;
    this.scene.add(m);
    this.rainMesh = m;
  }

  clockText() {
    const H = this.real?.on && this.realHour != null ? this.realHour : this.hour;   // real time: the real clock
    const hh = Math.floor(H), mm = Math.floor((H % 1) * 60);
    const ap = hh >= 12 ? 'PM' : 'AM';
    return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${ap}`;
  }
}
