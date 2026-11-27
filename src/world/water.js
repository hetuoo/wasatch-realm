import * as THREE from 'three';

// Faceted low-poly lakes: Utah Lake (fresh, blue) and the Great Salt Lake (teal).
export function createWater(terrain, shared) {
  const t = terrain, N = t.N;
  const pos = [], lake = [];
  const SUB = 2;
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
    const k = t.idx(i, j);
    const w = t.water[k] || t.water[k + 1] || t.water[k + N] || t.water[k + N + 1];
    if (!w) continue;
    const y = w === 1 ? t.utahLevel : t.gslLevel;
    const x0 = t.wx(i), z0 = t.wz(j);
    const sx = t.cx / SUB, sz = t.cz / SUB;
    for (let b = 0; b < SUB; b++) for (let a = 0; a < SUB; a++) {
      const ax = x0 + a * sx, az = z0 + b * sz;
      pos.push(ax, y, az, ax, y, az + sz, ax + sx, y, az + sz, ax, y, az, ax + sx, y, az + sz, ax + sx, y, az);
      for (let q = 0; q < 6; q++) lake.push(w);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('lake', new THREE.Float32BufferAttribute(lake, 1));
  g.computeBoundingSphere();

  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uData: { value: null }, uGrid: { value: new THREE.Vector4(t.W, t.D, t.cx, t.cz) }, uN: { value: N },
  }]);
  uniforms.uData.value = t.dataTex;
  uniforms.uTime = shared.uTime; uniforms.uSun = shared.uSunCol; uniforms.uAmb = shared.uAmbCol;
  uniforms.uSunDir = shared.uSunDir; uniforms.uNight = shared.uNight;
  uniforms.uSkyTop = (shared.uSkyTop ||= { value: new THREE.Color() }); uniforms.uSkyHor = (shared.uSkyHor ||= { value: new THREE.Color() });
  uniforms.uCloud = (shared.uCloud ||= { value: 0.45 });

  const mat = new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true,
    extensions: { derivatives: true },
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      uniform float uTime;
      uniform sampler2D uData; uniform vec4 uGrid; uniform float uN;
      attribute float lake;
      varying vec3 vWorld; varying float vDepth; varying float vLake;
      void main() {
        vec3 p = position;
        float w1 = sin(p.x * 0.18 + uTime * 1.3) * cos(p.z * 0.15 + uTime * 1.1);
        float w2 = sin((p.x + p.z) * 0.33 + uTime * 2.1);
        p.y += w1 * 0.22 + w2 * 0.09 - 0.05;
        ivec2 c = ivec2(clamp((p.x + uGrid.x * 0.5) / uGrid.z + 0.5, 0.0, uN - 1.0), clamp((p.z + uGrid.y * 0.5) / uGrid.w + 0.5, 0.0, uN - 1.0));
        vDepth = position.y - texelFetch(uData, c, 0).r;
        vLake = lake;
        vWorld = p;
        vec4 mvPosition = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      uniform vec3 uSun, uAmb, uSunDir, uSkyTop, uSkyHor; uniform float uTime, uNight, uCloud;
      varying vec3 vWorld; varying float vDepth; varying float vLake;
      void main() {
        vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        if (n.y < 0.0) n = -n;
        vec3 v = normalize(cameraPosition - vWorld);
        bool salt = vLake > 1.5;
        vec3 shallow = salt ? vec3(0.45, 0.85, 0.82) : vec3(0.35, 0.78, 0.85);
        vec3 deep = salt ? vec3(0.10, 0.45, 0.55) : vec3(0.08, 0.32, 0.62);
        float d = clamp(vDepth / 4.5, 0.0, 1.0);
        vec3 col = mix(shallow, deep, d);
        float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        col = col * (uAmb * 1.6 + uSun * 0.7);
        // reflect the sky: horizon colour at grazing angles, zenith colour looking down; sunsets show in the lake
        vec3 r = reflect(-v, n);
        vec3 sky = mix(uSkyHor, uSkyTop, smoothstep(0.0, 0.7, r.y));
        col = mix(col, sky * (1.0 - uCloud * 0.25), clamp(0.12 + fres * 0.85, 0.0, 0.8));
        vec3 h = normalize(uSunDir + v);
        float spec = pow(max(dot(n, h), 0.0), 120.0);
        // glitter path toward the sun: sparkles on the facing facets
        float sp = fract(sin(dot(floor(vWorld.xz * 1.5 + uTime * 0.6), vec2(12.9898, 78.233))) * 43758.5453);
        float glit = pow(max(dot(r, uSunDir), 0.0), 40.0) * step(0.7, sp);
        col += uSun * (spec * 2.0 + glit * 1.6) * (1.0 - uCloud * 0.6) * step(0.0, uSunDir.y);
        // shore foam
        float foam = 1.0 - smoothstep(0.05, 0.55, vDepth + sin(uTime * 2.0 + vWorld.x * 0.5 + vWorld.z * 0.4) * 0.12);
        col = mix(col, (uAmb + uSun) * 0.95, foam * 0.8);
        float alpha = mix(0.72, 0.93, d) + foam * 0.1;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.renderOrder = 2;
  return mesh;
}
