// Surface detail painted in the shader, so the low-poly world keeps its look but stops feeling flat up close:
//   stone walls (grey, upright faces) get block courses + mortar, grey ground gets cobbles, sloped roofs get shingle
//   rows, everything gets a faint world-space grain. All of it fades out with distance (no shimmer far away).
// addDetail(material, { stone, roofs, cobbles, grain })
export function addDetail(material, opts = {}) {
  const o = { stone: true, roofs: true, cobbles: true, grain: 0.07, cobbleSat: 0.1, ...opts };
  material.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDetailPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvDetailPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vDetailPos;
float dHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float dNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = dHash(i.xy + i.z * 17.0), b = dHash(i.xy + vec2(1, 0) + i.z * 17.0), c = dHash(i.xy + vec2(0, 1) + i.z * 17.0), d = dHash(i.xy + vec2(1, 1) + i.z * 17.0);
  float e = dHash(i.xy + (i.z + 1.0) * 17.0), f2 = dHash(i.xy + vec2(1, 0) + (i.z + 1.0) * 17.0), g = dHash(i.xy + vec2(0, 1) + (i.z + 1.0) * 17.0), h = dHash(i.xy + vec2(1, 1) + (i.z + 1.0) * 17.0);
  return mix(mix(mix(a, b, f.x), mix(c, d, f.x), f.y), mix(mix(e, f2, f.x), mix(g, h, f.x), f.y), f.z);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 wp = vDetailPos;
  vec3 nrm = normalize(cross(dFdx(wp), dFdy(wp)));
  float dist = length(cameraPosition - wp);
  float near = 1.0 - smoothstep(25.0, 90.0, dist);
  vec3 col = diffuseColor.rgb;
  float sat = max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b));
  float grain = dNoise(wp * 0.7) * 0.6 + dNoise(wp * 2.3) * 0.4;
  diffuseColor.rgb *= 1.0 + (grain - 0.5) * ${o.grain.toFixed(3)} * (0.4 + 0.6 * near);
  ${o.stone ? `
  if (sat < 0.07 && abs(nrm.y) < 0.45 && near > 0.0) {            // grey upright faces: stone courses
    float row = floor(wp.y * 2.2);
    float u = (abs(nrm.x) > abs(nrm.z) ? wp.z : wp.x) * 1.1 + row * 0.5;
    float mortar = smoothstep(0.0, 0.07, fract(wp.y * 2.2)) * smoothstep(0.0, 0.05, fract(u)) * smoothstep(1.0, 0.95, fract(u));
    float block = 0.92 + dHash(vec2(row, floor(u))) * 0.16;
    diffuseColor.rgb *= mix(1.0, mix(0.7, block, mortar), near);
  }` : ''}
  ${o.cobbles ? `
  if (sat < ${o.cobbleSat.toFixed(3)} && nrm.y > 0.9 && near > 0.0) {                    // grey ground: cobbles
    vec2 q = wp.xz * 1.6; q.x += floor(q.y) * 0.5;
    vec2 fq = fract(q);
    float gap = smoothstep(0.0, 0.08, fq.x) * smoothstep(1.0, 0.92, fq.x) * smoothstep(0.0, 0.08, fq.y) * smoothstep(1.0, 0.92, fq.y);
    float stone = 0.9 + dHash(floor(q)) * 0.2;
    diffuseColor.rgb *= mix(1.0, mix(0.78, stone, gap), near);
  }` : ''}
  ${o.roofs ? `
  if (nrm.y > 0.3 && nrm.y < 0.93 && sat > 0.12 && near > 0.0) {    // coloured sloped faces: shingle rows
    float r = fract(wp.y * 3.2);
    float tab = fract((wp.x + wp.z) * 1.6 + floor(wp.y * 3.2) * 0.5);
    diffuseColor.rgb *= mix(1.0, (0.86 + 0.14 * smoothstep(0.0, 0.18, r)) * (0.95 + 0.05 * step(0.06, tab)), near);
  }` : ''}
}`);
  };
  material.customProgramCacheKey = () => 'detail' + JSON.stringify(o);
  material.needsUpdate = true;
  return material;
}
