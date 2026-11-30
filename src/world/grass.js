import * as THREE from 'three';
import { mulberry32 } from '../util/noise.js';

// Grass & wildflowers that wrap around the camera. Every blade samples the
// real heightmap in the vertex shader, so there is no CPU cost per frame.
const TERRAIN_GLSL = /* glsl */ `
  uniform sampler2D uData;   // R height, G grass density, B field type
  uniform sampler2D uColor;  // ground colour
  uniform vec4 uGrid;        // W, D, cellX, cellZ
  uniform float uN;
  uniform sampler2D uRoad;   // road map (world/paths.js): R = distance outside the paved surface
  float roadS(vec2 w) { return texture2D(uRoad, vec2((w.x + uGrid.x * 0.5) / uGrid.x, (w.y + uGrid.y * 0.5) / uGrid.y)).r * 12.0 - 4.0; }
  vec4 fetchD(int i, int j) { return texelFetch(uData, ivec2(clamp(i, 0, int(uN) - 1), clamp(j, 0, int(uN) - 1)), 0); }
  float terrainH(vec2 w, out vec4 info) {
    float gx = clamp((w.x + uGrid.x * 0.5) / uGrid.z, 0.0, uN - 1.001);
    float gz = clamp((w.y + uGrid.y * 0.5) / uGrid.w, 0.0, uN - 1.001);
    int i = int(floor(gx)); int j = int(floor(gz));
    float fx = gx - float(i), fz = gz - float(j);
    vec4 a = fetchD(i, j), b = fetchD(i + 1, j), c = fetchD(i, j + 1), d = fetchD(i + 1, j + 1);
    info = (fx < 0.5 ? (fz < 0.5 ? a : c) : (fz < 0.5 ? b : d));
    float h00 = a.r, h10 = b.r, h01 = c.r, h11 = d.r;
    return fx >= fz ? h00 + fx * (h10 - h00) + fz * (h11 - h10) : h00 + fz * (h01 - h00) + fx * (h11 - h01);
  }
`;

function makeMaterial(uniforms, isFlower) {
  return new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    fog: true,
    lights: true,          // so the sun's shadow map reaches the grass (you, trees and houses cast shadows on it)
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      #include <shadowmap_pars_vertex>
      ${TERRAIN_GLSL}
      attribute vec4 offset;   // x, z, random, random2
      attribute vec3 tint;
      uniform vec3 uCenter;
      uniform float uTile;
      uniform float uTime;
      varying vec3 vCol;
      varying float vTip;
      void main() {
        vec2 p = offset.xy;
        vec2 w = p + floor((uCenter.xz - p) / uTile + 0.5) * uTile;
        vec4 info;
        float h = terrainH(w, info);
        float dist = length(w - uCenter.xz);
        float fade = 1.0 - smoothstep(uTile * 0.32, uTile * 0.5, dist);
        float dens = info.g;
        float field = info.b;
        float keep = step(offset.z, dens * ${isFlower ? '0.55' : '1.0'});
        // no grass on roads and squares; it thins and shortens along the edge (a worn verge, not a cut line)
        float rs = roadS(w) + (offset.w - 0.5) * 0.5;
        keep *= step(0.15, rs);
        float verge = smoothstep(0.15, 1.6, rs);
        ${isFlower ? 'keep *= step(field, 0.5) * step(h, 38.0);' : ''}
        float tall = 1.0;
        ${isFlower ? '' : `
        if (field > 0.5 && field < 1.5) tall = 2.6;   // wheat
        else if (field > 1.5 && field < 2.5) tall = 1.7;   // crops
        else if (field > 5.5) tall = 0.17;   // a home's lawn, freshly mowed
        else if (field > 4.5) tall = 0.34;   // mowed town lawn
        else if (field > 3.5) tall = 0.8;`}
        float s = fade * keep * (0.7 + offset.w * 0.6) * (0.45 + 0.55 * verge);
        vec3 pos = position;
        pos.y *= tall;
        // rotate per instance
        float ang = offset.w * 6.2831;
        float cs = cos(ang), sn = sin(ang);
        pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;
        // wind
        float sway = sin(uTime * 2.1 + w.x * 0.35 + w.y * 0.2) * 0.25 + sin(uTime * 3.7 + w.x * 0.9) * 0.08;
        pos.x += sway * position.y * 0.6;
        pos.z += sway * position.y * 0.3;
        vec3 world = vec3(w.x, h - 0.05, w.y) + pos * s;
        vTip = position.y;
        vec2 uv = vec2((w.x + uGrid.x * 0.5) / uGrid.x, (w.y + uGrid.y * 0.5) / uGrid.y);
        vec3 ground = texture2D(uColor, uv).rgb;
        ${isFlower ? 'vCol = mix(ground, tint, step(0.3, position.y));' : `
        vec3 base = ground * 0.78;
        vec3 tipc = ground * 1.18 + vec3(0.03, 0.05, 0.0);
        if (field > 0.5 && field < 1.5) tipc = vec3(0.95, 0.78, 0.33);
        vCol = mix(base, tipc, clamp(position.y / 0.8, 0.0, 1.0)) * tint;`}
        vec4 mvPosition = viewMatrix * vec4(world, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        vec4 worldPosition = vec4(world, 1.0);
        vec3 transformedNormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        #include <shadowmap_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <packing>
      #include <fog_pars_fragment>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
      uniform vec3 uSun; uniform vec3 uAmb;
      varying vec3 vCol;
      varying float vTip;
      void main() {
        vec3 c = vCol * (uAmb + uSun * 0.85 * getShadowMask());
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

export function createGrass(terrain, colorTex, shared) {
  const t = terrain;
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, THREE.UniformsLib.lights, {
    uData: { value: t.dataTex }, uColor: { value: colorTex },
    uGrid: { value: new THREE.Vector4(t.W, t.D, t.cx, t.cz) }, uN: { value: t.N },
    uCenter: { value: new THREE.Vector3() }, uTile: { value: 110 },
  }]);
  // share time + lighting uniforms by reference
  uniforms.uTime = shared.uTime; uniforms.uSun = shared.uSunCol; uniforms.uAmb = shared.uAmbCol;
  uniforms.uData.value = t.dataTex; uniforms.uColor.value = colorTex;
  uniforms.uRoad = { value: t.roadTex };

  // tuft of 3 bent blades
  const blade = [];
  for (let b = 0; b < 3; b++) {
    const a = (b / 3) * Math.PI, ca = Math.cos(a), sa = Math.sin(a), w = 0.09, h = 0.75 + b * 0.12;
    const off = (b - 1) * 0.12;
    blade.push(-w * ca + off, 0, -w * sa, w * ca + off, 0, w * sa, off + 0.08, h, 0.05);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(blade, 3));
  const COUNT = 70000;
  const rng = mulberry32(77);
  const off = new Float32Array(COUNT * 4), tint = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    off[i * 4] = rng() * 110; off[i * 4 + 1] = rng() * 110; off[i * 4 + 2] = rng(); off[i * 4 + 3] = rng();
    const k = 0.85 + rng() * 0.3; tint[i * 3] = k; tint[i * 3 + 1] = k * (0.95 + rng() * 0.1); tint[i * 3 + 2] = k;
  }
  g.setAttribute('offset', new THREE.InstancedBufferAttribute(off, 4));
  g.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3));
  g.instanceCount = COUNT;
  const grass = new THREE.Mesh(g, makeMaterial(uniforms, false));
  grass.frustumCulled = false; grass.receiveShadow = true;

  // flowers: stem + little diamond head
  const fl = [
    -0.02, 0, 0, 0.02, 0, 0, 0, 0.45, 0,
    -0.14, 0.45, 0, 0, 0.32, 0, 0.14, 0.45, 0,
    -0.14, 0.45, 0, 0.14, 0.45, 0, 0, 0.6, 0,
    0, 0.45, -0.14, 0, 0.32, 0, 0, 0.45, 0.14,
    0, 0.45, -0.14, 0, 0.45, 0.14, 0, 0.6, 0,
  ];
  const fg = new THREE.InstancedBufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(fl, 3));
  const FC = 9000;
  const foff = new Float32Array(FC * 4), ftint = new Float32Array(FC * 3);
  const petals = [[1, 0.95, 0.4], [1, 1, 1], [0.95, 0.45, 0.75], [0.6, 0.55, 1], [1, 0.55, 0.3]];
  for (let i = 0; i < FC; i++) {
    foff[i * 4] = rng() * 110; foff[i * 4 + 1] = rng() * 110; foff[i * 4 + 2] = rng(); foff[i * 4 + 3] = rng();
    const p = petals[Math.floor(rng() * petals.length)];
    ftint.set(p, i * 3);
  }
  fg.setAttribute('offset', new THREE.InstancedBufferAttribute(foff, 4));
  fg.setAttribute('tint', new THREE.InstancedBufferAttribute(ftint, 3));
  fg.instanceCount = FC;
  const flowers = new THREE.Mesh(fg, makeMaterial(uniforms, true));
  flowers.frustumCulled = false; flowers.receiveShadow = true;

  return { grass, flowers, uniforms };
}
