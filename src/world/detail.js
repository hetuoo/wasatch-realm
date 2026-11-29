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
    diffuseColor.rgb *= mix(1.0, mix(0.8, face, mortar), near);
    diffuseColor.rgb *= mix(vec3(1.0), vec3(1.03, 1.0, 0.95), v.y * near * 0.6);   // warm and cool stones mixed
  }`,
    flags: `
  if (sat < 0.16 && nrm.y > 0.7 && col.b > col.r + 0.004) {         // cobbled streets: small rounded setts
    vec2 v = dVor(wp.xz * 2.3);
    float gap = smoothstep(0.03, 0.16, v.x);
    float face = 0.88 + v.y * 0.2 + (dNoise(wp * 4.0) - 0.5) * 0.08;
    diffuseColor.rgb *= mix(1.0, mix(0.62, face * (0.92 + 0.12 * gap), gap), near);
  } else if (sat < 0.16 && nrm.y > 0.9) {
    vec2 v = dVor(wp.xz * 0.95);
    float mortar = smoothstep(0.02, 0.09, v.x);
    float face = 0.92 + v.y * 0.14 + (dNoise(wp * 2.0) - 0.5) * 0.06;
    diffuseColor.rgb *= mix(1.0, mix(0.84, face, mortar), near);
  }`,
  }[o.mode];
  material.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDetailPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvDetailPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vDetailPos;${VORONOI}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 wp = vDetailPos;
  vec3 nrm = normalize(cross(dFdx(wp), dFdy(wp)));
  float dist = length(cameraPosition - wp);
  float near = 1.0 - smoothstep(25.0, 90.0, dist);
  vec3 col = diffuseColor.rgb;
  float sat = max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b));
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  float grain = dNoise(wp * 0.7) * 0.6 + dNoise(wp * 2.3) * 0.4;
  diffuseColor.rgb *= 1.0 + (grain - 0.5) * ${o.grain.toFixed(3)} * (0.4 + 0.6 * near);
  if (near > 0.0) {${body}
  }
}`);
  };
  material.customProgramCacheKey = () => 'detail' + JSON.stringify(o);
  material.needsUpdate = true;
  return material;
}
