import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// Graphics tiers (Settings → Graphics):
//   low     straight render, no shadows/grass (phones, old laptops)
//   medium  + MSAA, soft bloom on lights and the sun, colour grade + vignette
//   high    + full-resolution rendering and sharper shadows (ambient occlusion is the next step: GTAO didn't
//           suit this world's scale - 40 m per unit, 4 km view - and darkened everything)
export const TIERS = ['low', 'medium', 'high'];
export function defaultTier() {
  try {
    const v = localStorage.getItem('wasatch-gfx');
    if (TIERS.includes(v)) return v;
    if (localStorage.getItem('wasatch-lowgfx') === '1') return 'low';
  } catch {}
  return matchMedia('(pointer: coarse)').matches ? 'low' : 'high';
}

// A gentle grade: a little contrast and saturation, warm highlights / cool shadows, vignette.
const Grade = {
  uniforms: { tDiffuse: { value: null }, uSat: { value: 1.02 }, uContrast: { value: 1.03 }, uVignette: { value: 0.2 }, uWarm: { value: 0.03 }, uNight: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uSat, uContrast, uVignette, uWarm, uNight; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = mix(vec3(l), c.rgb, uSat);
      c.rgb = (c.rgb - 0.18) * uContrast + 0.18;               // contrast around mid-grey (linear)
      c.rgb += vec3(uWarm, uWarm * 0.4, -uWarm) * smoothstep(0.2, 1.2, l);    // warm highlights
      c.rgb += vec3(-0.003, 0.0, 0.008) * (1.0 - smoothstep(0.0, 0.25, l)) * (1.0 + uNight * 0.4);   // cool shadows
      vec2 d = vUv - 0.5;
      c.rgb *= 1.0 - uVignette * smoothstep(0.35, 0.85, length(d * vec2(1.1, 1.0)));
      gl_FragColor = vec4(max(c.rgb, 0.0), c.a);
    }`,
};

export class Post {
  constructor(renderer, scene, camera, tier = 'high') {
    this.r = renderer; this.scene = scene; this.camera = camera; this.tier = tier;
    if (tier === 'low') return;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, rt);
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.32, 0.45, 0.9);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(Grade);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
  }
  setSize(w, h) {
    if (!this.composer) return;
    this.composer.setPixelRatio(this.r.getPixelRatio());
    this.composer.setSize(w, h);
  }
  render(night = 0) {
    if (!this.composer) { this.r.render(this.scene, this.camera); return; }
    // night: lamps and windows glow more, colours a touch cooler
    this.bloom.enabled = !this.noBloom;   // a TV picture showing through the canvas (world/tv.js): no bloom over it
    this.bloom.strength = 0.28 + night * 0.18;
    this.bloom.threshold = 0.9 - night * 0.12;
    this.grade.uniforms.uNight.value = night;
    this.grade.uniforms.uSat.value = 1.02 - night * 0.3;          // moonlight washes colour out a little
    this.grade.uniforms.uWarm.value = 0.03 * (1 - night);
    this.composer.render();
  }
}
