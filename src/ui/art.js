// Hand-made-looking low-poly illustrations for menus and the story, drawn as SVG so they match the 3D world
// (faceted mountains, flat-shaded facets) instead of emoji. Everything is seeded, so a chapter always looks the same.

const rng = (seed) => { let s = (seed * 9301 + 49297) % 233280 || 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
const hex = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

// One mountain range as flat-shaded triangles: a jagged ridge line, each peak split into a lit and a shaded face.
function range(r, y0, h, col, lit, shade, W, H) {
  // alternate peaks and saddles across the width
  const pts = [];
  let x = -40, up = true;
  while (x < W + 80) {
    pts.push([x, up ? y0 - h * (0.55 + r() * 0.45) : y0 - h * (0.05 + r() * 0.25)]);
    x += 50 + r() * 70; up = !up;
  }
  let out = `<polygon points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')} ${W + 80},${H} -40,${H}" fill="${col}"/>`;
  for (let i = 1; i < pts.length - 1; i += 2) {
    const [px, py] = pts[i], [lx, ly] = pts[i - 1], [rx, ry] = pts[i + 1];
    const fx = px + (r() - 0.3) * 14;               // where the two faces meet at the foot
    out += `<polygon points="${px},${py} ${lx},${ly} ${fx},${H}" fill="${lit}"/>`;     // sun side
    out += `<polygon points="${px},${py} ${rx},${ry} ${fx},${H}" fill="${shade}"/>`;   // shade side
  }
  return out;
}

// A vista for a story chapter: sky in the chapter's colours, a moon or sun, three ranges, sometimes the lake,
// and the glowing feather piece. sky = [top, horizon]; night when the top colour is dark.
export function vista({ seed = 1, sky = ['#14214a', '#3b4f9a'], lake = true, feather = true, W = 720, H = 200 } = {}) {
  const r = rng(seed);
  const [top, hor] = sky;
  const dark = hex(top).reduce((a, b) => a + b) < 220;
  const far = mix(hor, '#3a4a66', 0.35), mid = mix(hor, '#24344a', 0.6), near = mix(top, '#141d28', 0.45);
  let stars = '';
  if (dark) for (let i = 0; i < 40; i++) stars += `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * H * 0.5).toFixed(0)}" r="${(0.6 + r() * 1.2).toFixed(1)}" fill="#fff" opacity="${(0.4 + r() * 0.6).toFixed(2)}"/>`;
  const bx = W * (0.62 + r() * 0.25), by = H * (0.2 + r() * 0.12);
  const body = dark
    ? `<circle cx="${bx}" cy="${by}" r="16" fill="#f3efe0"/><circle cx="${bx + 7}" cy="${by - 4}" r="14" fill="${top}"/>`
    : `<circle cx="${bx}" cy="${by}" r="34" fill="#fff3c4" opacity=".35"/><circle cx="${bx}" cy="${by}" r="18" fill="#fff6d8"/>`;
  const lakeY = H * 0.8;
  const water = lake ? `<rect x="0" y="${lakeY}" width="${W}" height="${H - lakeY}" fill="${mix(hor, '#163042', 0.5)}"/>
    <rect x="0" y="${lakeY}" width="${W}" height="3" fill="${mix(hor, '#ffffff', 0.3)}" opacity=".5"/>
    <polygon points="${bx - 30},${lakeY + 6} ${bx + 30},${lakeY + 6} ${bx + 8},${H} ${bx - 8},${H}" fill="${dark ? '#e8f2ff' : '#fff3c4'}" opacity=".18"/>` : '';
  const fx = W * (0.18 + r() * 0.2), fy = H * 0.5;
  const piece = feather ? `<g transform="translate(${fx} ${fy}) rotate(-25)">
      <circle r="20" fill="#8fe3ff" opacity=".18"/><circle r="11" fill="#8fe3ff" opacity=".28"/>
      <polygon points="0,-13 5,-2 2,12 -2,12 -5,-2" fill="#bff1ff"/><polygon points="0,-13 5,-2 0,12" fill="#7fd6f5"/></g>` : '';
  return `<svg class="vista" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="vs${seed}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${hor}"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#vs${seed})"/>${stars}${body}
    ${range(r, H * 0.62, H * 0.42, far, mix(far, '#ffffff', 0.16), mix(far, '#000000', 0.1), W, H)}
    ${range(r, H * 0.74, H * 0.36, mid, mix(mid, '#ffffff', 0.14), mix(mid, '#000000', 0.15), W, H)}
    ${water}${piece}
    ${range(r, H * 1.02, H * 0.26, near, mix(near, '#ffffff', 0.1), mix(near, '#000000', 0.18), W, H)}
  </svg>`;
}

// A faceted medallion (hexagon of flat-shaded triangles) with a short label or symbol in the middle.
// tone: 'gold' | 'sage' | 'lake' | 'sand' | 'slate'
const TONES = { gold: ['#f2c75c', '#b98a24'], sage: ['#a9c08f', '#5f7a4a'], lake: ['#7ac3e0', '#2f7896'], sand: ['#e08a5a', '#a2471f'], slate: ['#8796a8', '#3c4858'] };
export function badge(label = '★', tone = 'gold', size = 88) {
  const [l, d] = TONES[tone] || TONES.gold;
  const pts = []; for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; pts.push([50 + Math.cos(a) * 46, 50 + Math.sin(a) * 46]); }
  let tris = '';
  for (let i = 0; i < 6; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % 6];
    const t = [0.0, 0.25, 0.55, 0.8, 0.6, 0.3][i];
    tris += `<polygon points="50,50 ${ax},${ay} ${bx},${by}" fill="${mix(l, d, t)}"/>`;
  }
  const inner = pts.map(([x, y]) => `${50 + (x - 50) * 0.72},${50 + (y - 50) * 0.72}`).join(' ');
  const fs = String(label).length > 2 ? 22 : 34;
  return `<svg class="badge" width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    ${tris}<polygon points="${inner}" fill="${mix(l, d, 0.35)}" stroke="${mix(l, '#ffffff', 0.4)}" stroke-width="1.5"/>
    <text x="50" y="${fs > 30 ? 62 : 58}" text-anchor="middle" font-family="Zilla Slab, Georgia, serif" font-weight="700" font-size="${fs}" fill="#fffaf0">${label}</text>
  </svg>`;
}

// A low-poly treasure chest (closed); the lid lifts with CSS when .open is set on a parent.
export function chest(tone = 'gold', size = 120) {
  const trim = tone === 'gold' ? '#e8b84a' : tone === 'lake' ? '#7ac3e0' : '#c9d1da';
  return `<svg class="chest-svg" width="${size}" height="${size}" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="60" cy="108" rx="44" ry="7" fill="#000" opacity=".25"/>
    <polygon points="18,58 102,58 98,104 22,104" fill="#7a4424"/><polygon points="18,58 60,58 60,104 22,104" fill="#8d5230"/>
    <rect x="18" y="74" width="84" height="7" fill="${trim}"/><rect x="54" y="66" width="12" height="18" fill="${trim}"/><rect x="58" y="72" width="4" height="7" fill="#3a2414"/>
    <g class="lid"><polygon points="16,58 104,58 96,34 24,34" fill="#9a5a34"/><polygon points="16,58 60,58 60,34 24,34" fill="#ad6a3e"/>
      <polygon points="24,34 96,34 86,24 34,24" fill="#b87446"/><rect x="16" y="52" width="88" height="6" fill="${trim}"/></g>
  </svg>`;
}
