import * as THREE from 'three';
import { GeoBuilder, mat } from '../util/geo.js';
import { mulberry32, clamp, smooth } from '../util/noise.js';

// Day/night keyframes (hour -> look). Colours are sRGB hex.
const KEYS = [
  { h: 0, top: 0x0b1030, hor: 0x1d2a55, fog: 0x18234a, sun: 0x7f9cff, sunI: 0.35, hemiS: 0x31407a, hemiG: 0x1a2030, hemiI: 0.55 },
  { h: 5, top: 0x1a2350, hor: 0x5a4a7a, fog: 0x4a4670, sun: 0x9fb0ff, sunI: 0.3, hemiS: 0x4a5590, hemiG: 0x2a2a35, hemiI: 0.6 },
  { h: 6.5, top: 0x4f7fd0, hor: 0xffb07a, fog: 0xf0b48c, sun: 0xffb070, sunI: 1.4, hemiS: 0xa0b4e0, hemiG: 0x6a5a40, hemiI: 0.9 },
  { h: 9, top: 0x3d8ef0, hor: 0xbfe3ff, fog: 0xc6e2f5, sun: 0xfff1d6, sunI: 2.3, hemiS: 0xc8e4ff, hemiG: 0x8a9a5a, hemiI: 1.7 },
  { h: 15, top: 0x3a8cf0, hor: 0xc4e6ff, fog: 0xcbe5f6, sun: 0xfff4e0, sunI: 2.4, hemiS: 0xc8e4ff, hemiG: 0x8a9a5a, hemiI: 1.7 },
  { h: 18.2, top: 0x4a6fc0, hor: 0xffa060, fog: 0xf2a77a, sun: 0xff9a50, sunI: 1.7, hemiS: 0xb09ad0, hemiG: 0x6a4a3a, hemiI: 0.9 },
  { h: 19.6, top: 0x232b66, hor: 0x8a4a6a, fog: 0x5a4068, sun: 0xff7a60, sunI: 0.5, hemiS: 0x5a5090, hemiG: 0x2a2030, hemiI: 0.65 },
  { h: 21, top: 0x0b1030, hor: 0x1d2a55, fog: 0x18234a, sun: 0x7f9cff, sunI: 0.35, hemiS: 0x31407a, hemiG: 0x1a2030, hemiI: 0.55 },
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

export class Sky {
  constructor(scene, renderer, shared) {
    this.scene = scene;
    this.shared = shared;
    this.hour = 9.5;
    this.dayLength = 24 * 60; // real seconds per in-game day (24 min)
    this.sunDir = new THREE.Vector3();

    this.uniforms = {
      uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() },
      uSunDir: { value: this.sunDir }, uSunCol: { value: new THREE.Color() }, uNight: { value: 0 },
    };
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(4000, 32, 16),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
        fragmentShader: `
          uniform vec3 uTop, uHor, uSunDir, uSunCol; uniform float uNight; varying vec3 vDir;
          float hash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
          void main(){
            vec3 d = normalize(vDir);
            float h = clamp(d.y, -0.2, 1.0);
            vec3 col = mix(uHor, uTop, pow(smoothstep(-0.02, 0.6, h), 0.7));
            col = mix(col, uHor * 0.85, (1.0 - smoothstep(-0.2, 0.0, d.y)));
            float sd = max(dot(d, uSunDir), 0.0);
            col += uSunCol * (pow(sd, 900.0) * 3.0 + pow(sd, 12.0) * 0.25 + pow(sd, 3.0) * 0.08);
            // moon opposite the sun
            float md = max(dot(d, -uSunDir), 0.0);
            col += vec3(0.85,0.9,1.0) * pow(md, 1600.0) * 2.5 * uNight;
            // stars
            vec3 g = floor(d * 260.0);
            float s = step(0.9965, hash(g)) * smoothstep(0.0, 0.25, d.y) * uNight;
            col += vec3(s);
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

    this.buildClouds();
  }

  buildClouds() {
    const rng = mulberry32(42);
    const b = new GeoBuilder();
    const white = new THREE.Color(0xffffff);
    this.clouds = new THREE.Group();
    for (let c = 0; c < 70; c++) {
      const cb2 = new GeoBuilder();
      const n = 4 + Math.floor(rng() * 5);
      for (let i = 0; i < n; i++) {
        const r = 6 + rng() * 9;
        cb2.add(new THREE.IcosahedronGeometry(r, 0), mat((i - n / 2) * 8 + rng() * 4, rng() * 4, rng() * 10 - 5, rng() * 3, 1, 0.7, 1), white, 0.04);
      }
      const m = new THREE.Mesh(cb2.build(), this.cloudMat ||= new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x8090a0, emissiveIntensity: 0.35, transparent: true, opacity: 0.94 }));
      m.position.set((rng() - 0.5) * 3600, 190 + rng() * 80, (rng() - 0.5) * 3400);
      m.scale.setScalar(0.9 + rng() * 1.3);
      m.userData.speed = 2 + rng() * 2;
      this.clouds.add(m);
    }
    this.scene.add(this.clouds);
  }

  get isNight() { return this.hour < 6 || this.hour > 19.5; }

  update(dt, focus) {
    this.hour = (this.hour + (dt / this.dayLength) * 24) % 24;
    const h = this.hour;
    // sun path: rises east (+x), sets west, tilted south (+z is south)
    const ang = ((h - 6) / 12) * Math.PI;
    this.sunDir.set(Math.cos(ang), Math.sin(ang), 0.35).normalize();
    const u = this.uniforms;
    lerpKey(h, 'top', u.uTop.value);
    lerpKey(h, 'hor', u.uHor.value);
    lerpKey(h, 'sun', u.uSunCol.value);
    const night = 1 - smooth(-0.15, 0.1, this.sunDir.y);
    u.uNight.value = night;
    lerpKey(h, 'fog', this.scene.fog.color);
    const sunI = lerpKey(h, 'sunI');
    lerpKey(h, 'hemiS', this.hemi.color);
    lerpKey(h, 'hemiG', this.hemi.groundColor);
    this.hemi.intensity = lerpKey(h, 'hemiI');
    // the directional light becomes the moon at night
    const lightDir = this.sunDir.y > -0.05 ? this.sunDir : this.sunDir.clone().negate();
    this.sun.color.copy(u.uSunCol.value);
    this.sun.intensity = sunI * smooth(-0.05, 0.12, Math.abs(lightDir.y));
    this.sun.position.copy(focus).addScaledVector(lightDir, 300);
    this.sun.target.position.copy(focus);
    // snap shadow camera to texels to avoid shimmering
    const sc = this.sun.shadow.camera;
    sc.updateMatrixWorld();

    // shared lighting for custom shaders (grass, water)
    this.shared.uSunCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.32);
    this.shared.uAmbCol.value.copy(this.hemi.color).lerp(this.hemi.groundColor, 0.4).multiplyScalar(this.hemi.intensity * 0.55);
    this.shared.uSunDir.value.copy(lightDir);
    this.shared.uNight.value = night;

    this.dome.position.copy(focus);
    for (const c of this.clouds.children) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 1900) c.position.x = -1900;
    }
    this.cloudMat.emissive.copy(this.hemi.color).multiplyScalar(0.5);
  }

  clockText() {
    const hh = Math.floor(this.hour), mm = Math.floor((this.hour % 1) * 60);
    const ap = hh >= 12 ? 'PM' : 'AM';
    return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${ap}`;
  }
}
