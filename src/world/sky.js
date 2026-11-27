import * as THREE from 'three';
import { clamp, smooth } from '../util/noise.js';

// Day/night keyframes (hour -> look). Colours are sRGB hex.
const KEYS = [
  { h: 0, top: 0x0b1030, hor: 0x1d2a55, fog: 0x18234a, sun: 0x7f9cff, sunI: 0.35, hemiS: 0x31407a, hemiG: 0x1a2030, hemiI: 0.55 },
  { h: 5, top: 0x1a2350, hor: 0x5a4a7a, fog: 0x4a4670, sun: 0x9fb0ff, sunI: 0.3, hemiS: 0x4a5590, hemiG: 0x2a2a35, hemiI: 0.6 },
  { h: 6.5, top: 0x4f7fd0, hor: 0xffb07a, fog: 0xf0b48c, sun: 0xffb070, sunI: 1.4, hemiS: 0xa0b4e0, hemiG: 0x6a5a40, hemiI: 0.9 },
  { h: 9, top: 0x3d8ef0, hor: 0xbfe3ff, fog: 0xc6e2f5, sun: 0xfff1d6, sunI: 2.3, hemiS: 0xc8e4ff, hemiG: 0x8a9a5a, hemiI: 1.7 },
  { h: 15, top: 0x3a8cf0, hor: 0xc4e6ff, fog: 0xcbe5f6, sun: 0xfff4e0, sunI: 2.4, hemiS: 0xc8e4ff, hemiG: 0x8a9a5a, hemiI: 1.7 },
  { h: 18.6, top: 0x4a6fc0, hor: 0xffa060, fog: 0xf2a77a, sun: 0xff9a50, sunI: 1.7, hemiS: 0xb09ad0, hemiG: 0x6a4a3a, hemiI: 0.9 },
  { h: 19.7, top: 0x232b66, hor: 0x8a4a6a, fog: 0x5a4068, sun: 0xff7a60, sunI: 0.5, hemiS: 0x5a5090, hemiG: 0x2a2030, hemiI: 0.65 },
  { h: 21.2, top: 0x0b1030, hor: 0x1d2a55, fog: 0x18234a, sun: 0x7f9cff, sunI: 0.35, hemiS: 0x31407a, hemiG: 0x1a2030, hemiI: 0.55 },
  { h: 24, top: 0x0b1030, hor: 0x1d2a55, fog: 0x18234a, sun: 0x7f9cff, sunI: 0.35, hemiS: 0x31407a, hemiG: 0x1a2030, hemiI: 0.55 },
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
      uTime: shared.uTime, uCloud: (shared.uCloud ||= { value: 0.45 }), uWind: { value: new THREE.Vector2(0.012, 0.004) },
      uCloudLit: { value: new THREE.Color() }, uCloudDark: { value: new THREE.Color() },
    };
    // water and anything else that reflects the sky reads these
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
          uniform vec3 uTop, uHor, uSunDir, uSunCol, uCloudLit, uCloudDark; uniform float uNight, uTime, uCloud; uniform vec2 uWind;
          varying vec3 vDir;
          float hash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
          float h2(vec2 p){ p = fract(p*vec2(0.1031, 0.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
          float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
            return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
          #ifdef LOW
          #define OCT 3
          #else
          #define OCT 5
          #endif
          float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<OCT;i++){ s+=a*vn(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }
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
            // painted clouds on a flat layer high overhead
            float cov = 0.0;
            if (d.y > 0.0) {
              vec2 cp = d.xz / (d.y + 0.1) * 1.9 + uWind * uTime;
              float n = fbm(cp);
              cov = smoothstep(0.64 - uCloud * 0.36, 0.8 - uCloud * 0.36, n) * smoothstep(0.0, 0.14, d.y);
              #ifdef LOW
              float lit = clamp(0.35 + (n - 0.45) * 2.5, 0.0, 1.0);   // phones: one noise lookup
              #else
              float n2 = fbm(cp + uSunDir.xz * 0.25);
              float lit = clamp(0.6 + (n - n2) * 3.0, 0.0, 1.0);
              #endif
              vec3 cc = mix(uCloudDark, uCloudLit, lit);
              cc += uSunCol * (pow(sd, 8.0) * 0.5 + low * pow(az, 2.0) * 0.4) * (1.0 - cov * 0.6);
              col = mix(col, cc, cov * 0.95);
            }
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
    scene.fog = new THREE.Fog(0xc6e2f5, 250, 1700);
    this.buildRain();

  }

  // Low graphics (phones): cheaper clouds
  setLow() { this.dome.material.defines = { LOW: 1 }; this.dome.material.needsUpdate = true; }

  get isNight() { return this.hour < 6 || this.hour > 19.6; }

  update(dt, focus) {
    this.hour = (this.hour + (dt / this.dayLength) * 24) % 24;
    const h = this.hour;
    const u = this.uniforms;
    // weather drifts slowly: some days clear, some overcast, now and then rain (one in-game day = 24 real minutes)
    const wt = shared_t(this) / 1440 + this.weatherSeed;
    const target = clamp(0.42 + 0.3 * Math.sin(wt * 1.7) + 0.18 * Math.sin(wt * 4.3 + 1.3), 0.12, 0.95);
    this.weather += ((this.lockWeather ?? target) - this.weather) * Math.min(1, dt * 0.2);
    u.uCloud.value = this.weather;
    const over = smooth(0.5, 0.95, this.weather);      // how overcast (dims the sun)
    this.rain = smooth(0.8, 0.93, this.weather);         // 0 dry .. 1 steady rain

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
    fog.near = 250 * (1 - this.rain * 0.6);
    fog.far = 1700 * (1 - this.rain * 0.5);
    const sunI = lerpKey(h, 'sunI');
    lerpKey(h, 'hemiS', this.hemi.color);
    lerpKey(h, 'hemiG', this.hemi.groundColor);
    this.hemi.intensity = lerpKey(h, 'hemiI') * (1 - over * 0.12);
    // the directional light becomes the moon at night
    const lightDir = this.sunDir.y > -0.05 ? this.sunDir : this.sunDir.clone().negate();
    this.sun.color.copy(u.uSunCol.value);
    this.sun.intensity = sunI * smooth(-0.05, 0.12, Math.abs(lightDir.y)) * (1 - over * 0.6);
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
    // cloud colours: lit side catches the sun, shade side is the sky's ambient
    u.uCloudDark.value.copy(this.hemi.color).multiplyScalar(0.36 * this.hemi.intensity).lerp(u.uHor.value, 0.25).multiplyScalar(1 - over * 0.3);
    u.uCloudLit.value.copy(this.hemi.color).multiplyScalar(0.3 * this.hemi.intensity)
      .add(cb.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.34 / (1 - over * 0.6) * (1 - over * 0.5)));

    // rain: a box of streaks that follows the player, drawn only while it rains
    this.rainMesh.visible = this.rain > 0.01;
    this.rainU.uRain.value = this.rain;
    this.rainU.uFocus.value.copy(focus);
    this.rainU.uCol.value.copy(this.hemi.color).multiplyScalar(0.5 + 0.5 * this.hemi.intensity / 1.7);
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
    this.rainU = { uTime: this.shared.uTime, uFocus: { value: new THREE.Vector3() }, uRain: { value: 0 }, uCol: { value: new THREE.Color() } };
    const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      uniforms: this.rainU, transparent: true, depthWrite: false, fog: false,
      vertexShader: `
        uniform float uTime; uniform vec3 uFocus; attribute float tip; varying float vA;
        void main(){
          vec3 p = position;
          vec3 w;
          w.xz = uFocus.xz + mod(p.xz - uFocus.xz + ${B / 2}.0, ${B}.0) - ${B / 2}.0;
          w.y = uFocus.y - 8.0 + mod(p.y - uTime * 30.0, ${H}.0);
          w += vec3(0.25, 1.1, 0.08) * tip;              // streak, slanted by the wind
          vA = (1.0 - abs(w.y - uFocus.y - 6.0) / ${H}.0 * 1.6) * (0.5 + 0.5 * tip);
          gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
        }`,
      fragmentShader: `uniform vec3 uCol; uniform float uRain; varying float vA;
        void main(){ gl_FragColor = vec4(uCol, clamp(vA, 0.0, 1.0) * 0.42 * uRain); }`,
    }));
    m.frustumCulled = false;
    m.renderOrder = 3;
    m.visible = false;
    this.scene.add(m);
    this.rainMesh = m;
  }

  clockText() {
    const hh = Math.floor(this.hour), mm = Math.floor((this.hour % 1) * 60);
    const ap = hh >= 12 ? 'PM' : 'AM';
    return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${ap}`;
  }
}
