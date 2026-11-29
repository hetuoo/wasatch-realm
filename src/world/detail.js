import * as THREE from 'three';
// Surface detail painted in the shader, so the low-poly world keeps its look but stops feeling flat up close.
// Everything fades out with distance (no shimmer far away).
//   default   faint world-space grain; plaster walls get a soft lime-wash mottle; sloped coloured roofs get shingle rows
//   stone     (its own material: only real stonework) irregular fieldstones with soft mortar, not a brick grid
//   flags     (plazas) irregular flagstones on flat ground
// addDetail(material, { mode: 'default' | 'stone' | 'flags', grain, roofs, plaster })
const VORONOI = `
float dHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 dHash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
float dNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = dHash(i.xy + i.z * 17.0), b = dHash(i.xy + vec2(1, 0) + i.z * 17.0), c = dHash(i.xy + vec2(0, 1) + i.z * 17.0), d = dHash(i.xy + vec2(1, 1) + i.z * 17.0);
  float e = dHash(i.xy + (i.z + 1.0) * 17.0), f2 = dHash(i.xy + vec2(1, 0) + (i.z + 1.0) * 17.0), g = dHash(i.xy + vec2(0, 1) + (i.z + 1.0) * 17.0), h = dHash(i.xy + vec2(1, 1) + (i.z + 1.0) * 17.0);
  return mix(mix(mix(a, b, f.x), mix(c, d, f.x), f.y), mix(mix(e, f2, f.x), mix(g, h, f.x), f.y), f.z);
}
// x: distance to the cell edge (0 on the mortar line), y: the cell's own random value
vec2 dVor(vec2 p) {
  vec2 n = floor(p), f = fract(p);
  float d1 = 8.0, d2 = 8.0; vec2 id = vec2(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j));
    vec2 o = 0.15 + 0.7 * dHash2(n + g);
    float d = length(g + o - f);
    if (d < d1) { d2 = d1; d1 = d; id = n + g; } else if (d < d2) d2 = d;
  }
  return vec2(d2 - d1, dHash(id));
}`;

// linear-space colour literal for GLSL
const lin = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };

// Roads + town squares painted from the road map (world/paths.js). s < 0 is paved; the edge is antialiased per pixel.
const ROADS = () => `
{
  vec2 ruv = vec2((wp.x + uRoadMap.x * 0.5) / uRoadMap.x, (wp.z + uRoadMap.y * 0.5) / uRoadMap.y);
  vec4 rd = texture2D(uRoad, ruv);
  float s = rd.r * 12.0 - 4.0;
  if (s < 1.6) {
    float lat = rd.g * 20.0 - 10.0, cob = rd.b, sq = rd.a;
    float n1 = dNoise(wp * 0.8), n2 = dNoise(wp * 3.1);
    // dirt roads get a soft, ragged edge; cobbles a clean kerb line
    float rag = (n1 - 0.5) * 0.7 * (1.0 - cob) + (n2 - 0.5) * 0.12;
    float se = s + rag;
    float aa = max(fwidth(s), 0.02) * 1.2;
    float paved = 1.0 - smoothstep(-aa, aa, se);
    vec3 ground = diffuseColor.rgb;
    // worn verge: just outside a dirt road the grass is trampled and a little dusty
    float verge = (1.0 - smoothstep(0.0, 1.1, se)) * (1.0 - cob) * (1.0 - paved);
    ground = mix(ground, ground * ${lin(0xd8c08a)} * 1.25, verge * 0.45);
    // ---- dirt: packed earth, two wheel ruts, a grassy crown down the middle, pebbles
    vec3 dirt = mix(${lin(0xb48a58)}, ${lin(0x9c744a)}, smoothstep(0.35, 0.75, n1));
    float al = abs(lat);
    float rut = (1.0 - smoothstep(0.16, 0.36, abs(al - 0.95))) * step(lat, 8.0);
    dirt *= 1.0 - rut * 0.2;
    float crown = (1.0 - smoothstep(0.15, 0.4, al)) * smoothstep(0.45, 0.7, n2) * step(lat, 8.0);
    dirt = mix(dirt, ${lin(0x8a9a4a)}, crown * 0.45);
    vec2 pc = floor(wp.xz * 5.0);
    float peb = step(0.94, dHash(pc)) * step(length(fract(wp.xz * 5.0) - 0.5), 0.28);
    dirt = mix(dirt, ${lin(0xcfc2a8)}, peb * 0.7 * near * DETAIL(5.0));
    // ---- cobbles: small domed setts in grey-brown stone, a kerb of long stones along the edge
    vec2 cv = dVor(wp.xz * vec2(2.9, 2.5));
    float dome = smoothstep(0.0, 0.22, cv.x);
    vec3 sett = mix(${lin(0x9a948c)}, ${lin(0x857c72)}, cv.y) * (0.82 + 0.26 * dome);
    sett = mix(sett, ${lin(0xa39a86)}, step(0.85, cv.y) * 0.5);
    float cobAA = wpx * 2.9;
    vec3 cobC = mix(${lin(0x4a4540)}, sett, smoothstep(0.02, 0.1 + cobAA * 0.5, cv.x));
    cobC = mix(${lin(0x857e75)} * (0.9 + 0.2 * n1), cobC, DETAIL(2.9));
    float kerb = (1.0 - sq) * smoothstep(-0.45, -0.3, s);
    vec2 kv = dVor(vec2(lat * 3.0, (wp.x + wp.z) * 0.9));
    vec3 kerbC = mix(${lin(0x55504a)}, ${lin(0x8e877c)} * (0.9 + kv.y * 0.15), smoothstep(0.02, 0.09 + wpx * 3.0, kv.x));
    kerbC = mix(${lin(0x7a746b)}, kerbC, DETAIL(3.0));
    cobC = mix(cobC, kerbC, kerb * cob);
    // ---- town squares: big flagstones
    vec2 fv = dVor(wp.xz * 0.95);
    vec3 flag = mix(${lin(0x5d5750)}, mix(${lin(0xbab2a4)}, ${lin(0xa59c8e)}, fv.y) * (0.94 + 0.1 * n2), smoothstep(0.02, 0.07 + wpx * 1.2, fv.x));
    flag = mix(${lin(0xa79f91)}, flag, DETAIL(0.95));
    vec3 far = mix(dirt, mix(${lin(0x948e86)}, ${lin(0xb0a898)}, sq), cob);      // what it averages out to far away
    vec3 surf = mix(mix(dirt, cobC, cob), flag, sq);
    surf = mix(far, surf, near);
    diffuseColor.rgb = mix(ground, surf, paved);
  }
}`;

export function addDetail(material, opts = {}) {
  const o = { mode: 'default', grain: 0.07, roofs: true, plaster: true, ...opts };
  const body = {
    default: `
  ${o.plaster ? `
  if (sat < 0.2 && lum > 0.62 && abs(nrm.y) < 0.45) {           // pale upright faces: lime-washed plaster, softly uneven
    float m = dNoise(wp * 0.55) * 0.65 + dNoise(wp * 1.7) * 0.35;
    diffuseColor.rgb *= mix(1.0, 0.94 + m * 0.1, near);
  }` : ''}
  ${o.roofs ? `
  if (nrm.y > 0.3 && nrm.y < 0.93 && sat > 0.12) {                // coloured sloped faces: shingle rows
    float r = fract(wp.y * 3.2);
    float tab = fract((wp.x + wp.z) * 1.6 + floor(wp.y * 3.2) * 0.5);
    diffuseColor.rgb *= mix(1.0, (0.88 + 0.12 * smoothstep(0.0, 0.18, r)) * (0.96 + 0.04 * step(0.06, tab)), near);
  }` : ''}`,
    stone: `
  {
    vec2 q = abs(nrm.y) > 0.6 ? wp.xz * 1.5 : vec2((abs(nrm.x) > abs(nrm.z) ? wp.z : wp.x) * 1.05, wp.y * 1.6);
    vec2 v = dVor(q);
    float mortar = smoothstep(0.02, 0.11, v.x);
    float face = 0.9 + v.y * 0.2 + (dNoise(wp * 3.0) - 0.5) * 0.08;
    float sd = near * DETAIL(1.6);
    diffuseColor.rgb *= mix(1.0, mix(0.8, face, mortar), sd);
    diffuseColor.rgb *= mix(vec3(1.0), vec3(1.03, 1.0, 0.95), v.y * sd * 0.6);   // warm and cool stones mixed
  }`,
    flags: `
  if (sat < 0.16 && nrm.y > 0.7 && col.b > col.r + 0.004) {         // cobbled streets: small rounded setts
    vec2 v = dVor(wp.xz * 2.3);
    float gap = smoothstep(0.03, 0.16, v.x);
    float face = 0.88 + v.y * 0.2 + (dNoise(wp * 4.0) - 0.5) * 0.08;
    diffuseColor.rgb *= mix(1.0, mix(0.62, face * (0.92 + 0.12 * gap), gap), near * DETAIL(2.3));
  } else if (sat < 0.16 && nrm.y > 0.9) {
    vec2 v = dVor(wp.xz * 0.95);
    float mortar = smoothstep(0.02, 0.09, v.x);
    float face = 0.92 + v.y * 0.14 + (dNoise(wp * 2.0) - 0.5) * 0.06;
    diffuseColor.rgb *= mix(1.0, mix(0.84, face, mortar), near * DETAIL(0.95));
  }`,
    none: '',
  }[o.mode];
  material.onBeforeCompile = (sh) => {
    if (o.roads) { sh.uniforms.uRoad = { value: o.roads.tex }; sh.uniforms.uRoadMap = { value: new THREE.Vector2(o.roads.W, o.roads.D) }; }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDetailPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvDetailPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vDetailPos;${VORONOI}${o.roads ? '\nuniform sampler2D uRoad; uniform vec2 uRoadMap;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 wp = vDetailPos;
  vec3 nrm = normalize(cross(dFdx(wp), dFdy(wp)));
  float dist = length(cameraPosition - wp);
  float near = 1.0 - smoothstep(25.0, 90.0, dist);
  // how much ground one pixel covers (grows fast at low camera angles). Patterns smaller than ~3 pixels shimmer
  // and break into jagged specks, so each one fades to its average colour before it gets that small.
  float wpx = max(length(fwidth(wp)), 1e-4);
  #define DETAIL(freq) (1.0 - smoothstep(0.3, 0.75, wpx * (freq)))
  vec3 col = diffuseColor.rgb;
  float sat = max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b));
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  float grain = dNoise(wp * 0.7) * 0.6 + dNoise(wp * 2.3) * 0.4;
  diffuseColor.rgb *= 1.0 + (grain - 0.5) * ${o.grain.toFixed(3)} * (0.4 + 0.6 * near);
  if (near > 0.0) {${body}
  }${o.roads ? ROADS() : ''}
}`);
  };
  material.customProgramCacheKey = () => 'detail' + JSON.stringify({ ...o, roads: !!o.roads });
  material.needsUpdate = true;
  return material;
}
