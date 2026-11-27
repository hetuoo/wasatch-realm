// SVG pictures for learning items. render(visual, reveal) -> HTML string.
// `reveal` (hint step 2) adds labels, counts and jump arcs — the scaffold, never the answer by itself.
const INK = '#3b2a17', SOFT = '#8a6a3a', ACC = '#e0902a', BLUE = '#3f7fd0', GREEN = '#3f9f5a';
const svg = (w, h, body, extra = '') => `<svg viewBox="0 0 ${w} ${h}" width="${Math.round(w)}" height="${Math.round(h)}" class="lv" ${extra} xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const T = (x, y, s, size = 14, fill = INK, anchor = 'middle', weight = 700) => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}" font-family="Figtree, sans-serif">${s}</text>`;
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

const R = {
  emoji: (v) => `<div class="lv-emoji">${v.text}</div>`,

  // ---- kindergarten pictures
  // things to count, in rows of five (like a ten-frame); `split` colours the second group, `gone` crosses out the last few
  count: (v) => {
    const cells = Array.from({ length: v.n }, (_, i) => `<span class="${v.gone && i >= v.n - v.gone ? 'gone' : ''} ${v.split && i >= v.split ? 'more' : ''}">${v.emoji}</span>`);
    const rows = []; for (let i = 0; i < cells.length; i += 5) rows.push(`<div class="row">${cells.slice(i, i + 5).join('')}</div>`);
    return `<div class="lv-count">${rows.join('')}</div>`;
  },
  // two groups side by side
  compare: (v) => `<div class="lv-compare">${[v.a, v.b].map((g) => `<div class="grp">${Array(g.n).fill(`<span>${g.e}</span>`).join('')}</div>`).join('<div class="vs"></div>')}</div>`,
  // a big letter or a short word to read
  letter: (v) => `<div class="lv-letter ${v.word ? 'word' : ''}">${esc(v.text)}</div>`,
  // above / below / beside a box
  pos: (v) => {
    const at = { above: [1, 0], below: [1, 2], beside: [2, 1] }[v.where];
    let h = '';
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) h += `<span>${r === 1 && c === 1 ? '📦' : r === at[1] && c === at[0] ? v.obj : ''}</span>`;
    return `<div class="lv-pos">${h}</div>`;
  },

  passage: (v) => `<div class="lv-passage"><h3>${esc(v.title)}</h3>${esc(v.text).split(/\n\s*\n/).map((p) => `<p>${p}</p>`).join('')}</div>`,

  numberline: (v, reveal) => {
    const W = 520, H = 92, pad = 26;
    const span = v.max - v.min;
    const X = (n) => pad + ((n - v.min) / span) * (W - pad * 2);
    let b = `<line x1="${pad - 8}" y1="60" x2="${W - pad + 8}" y2="60" stroke="${INK}" stroke-width="3"/>`;
    const step = v.step || 1;
    const every = span / step > 24 ? Math.ceil(span / step / 12) : 1;
    let k = 0;
    for (let n = v.min; n <= v.max + 1e-9; n += step, k++) {
      const big = k % every === 0;
      b += `<line x1="${X(n)}" y1="${big ? 50 : 54}" x2="${X(n)}" y2="${big ? 70 : 66}" stroke="${INK}" stroke-width="2"/>`;
      if (big) b += T(X(n), 88, n, 12, SOFT);
    }
    if (v.point != null) b += `<circle cx="${X(v.point)}" cy="60" r="7" fill="${ACC}" stroke="${INK}" stroke-width="2"/>`;
    if (reveal && v.from !== v.to) {
      b += `<circle cx="${X(v.from)}" cy="60" r="6" fill="${BLUE}"/>`;
      const mid = (X(v.from) + X(v.to)) / 2, h = Math.min(46, Math.abs(X(v.to) - X(v.from)) / 2 + 10);
      b += `<path d="M ${X(v.from)} 56 Q ${mid} ${56 - h} ${X(v.to)} 56" fill="none" stroke="${ACC}" stroke-width="3" stroke-dasharray="6 4"/>`;
      b += `<polygon points="${X(v.to)},58 ${X(v.to) - 6},48 ${X(v.to) + 6},48" fill="${ACC}"/>`;
      b += T(X(v.from), 42, v.from, 13, BLUE);
    }
    return svg(W, H, b);
  },

  blocks: (v, reveal) => {
    const draw = (n, ox) => {
      const h = Math.floor(n / 100), t = Math.floor(n / 10) % 10, o = n % 10;
      let b = '', x = ox;
      for (let i = 0; i < h; i++) { b += `<rect x="${x}" y="10" width="50" height="50" fill="#f4c76a" stroke="${INK}" stroke-width="1.5"/>`; for (let g = 1; g < 10; g++) b += `<line x1="${x + g * 5}" y1="10" x2="${x + g * 5}" y2="60" stroke="${INK}" stroke-opacity=".25"/><line x1="${x}" y1="${10 + g * 5}" x2="${x + 50}" y2="${10 + g * 5}" stroke="${INK}" stroke-opacity=".25"/>`; x += 56; }
      for (let i = 0; i < t; i++) { b += `<rect x="${x}" y="10" width="6" height="50" fill="#7fc4f0" stroke="${INK}" stroke-width="1.2"/>`; x += 9; }
      x += t ? 6 : 0;
      for (let i = 0; i < o; i++) b += `<rect x="${x + (i % 3) * 8}" y="${44 - Math.floor(i / 3) * 8}" width="6" height="6" fill="#8fdc7a" stroke="${INK}" stroke-width="1"/>`;
      x += o ? 30 : 0;
      const lab = reveal ? T((ox + x) / 2, 80, `${h ? h + ' hundreds, ' : ''}${t} tens, ${o} ones`, 12, SOFT) : '';
      return { b: b + lab, x };
    };
    const a = draw(v.n, 6);
    let body = a.b, W = a.x + 6;
    if (v.add) { body += T(W + 10, 42, '+', 26); const c = draw(v.add, W + 26); body += c.b; W = c.x + 6; }
    return svg(Math.max(W, 120), 92, body);
  },

  clock: (v, reveal) => {
    const cx = 80, cy = 80, r = 68;
    let b = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fffaf0" stroke="${INK}" stroke-width="4"/>`;
    for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; b += T(cx + Math.sin(a) * (r - 16), cy - Math.cos(a) * (r - 16) + 6, i, 16); }
    for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, big = i % 5 === 0; if (!v.ticks && !big) continue; b += `<line x1="${cx + Math.sin(a) * (r - (big ? 7 : 4))}" y1="${cy - Math.cos(a) * (r - (big ? 7 : 4))}" x2="${cx + Math.sin(a) * (r - 1)}" y2="${cy - Math.cos(a) * (r - 1)}" stroke="${INK}" stroke-width="${big ? 2 : 1}"/>`; }
    if (reveal) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b += T(cx + Math.sin(a) * (r + 13), cy - Math.cos(a) * (r + 13) + 4, i * 5, 9, ACC); }
    const ma = (v.m / 60) * Math.PI * 2, ha = (((v.h % 12) + v.m / 60) / 12) * Math.PI * 2;
    b += `<line x1="${cx}" y1="${cy}" x2="${cx + Math.sin(ha) * 36}" y2="${cy - Math.cos(ha) * 36}" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`;
    b += `<line x1="${cx}" y1="${cy}" x2="${cx + Math.sin(ma) * 56}" y2="${cy - Math.cos(ma) * 56}" stroke="${BLUE}" stroke-width="4" stroke-linecap="round"/>`;
    b += `<circle cx="${cx}" cy="${cy}" r="5" fill="${INK}"/>`;
    return svg(160 + (reveal ? 20 : 0), 160 + (reveal ? 20 : 0), reveal ? `<g transform="translate(10,10)">${b}</g>` : b);
  },

  coins: (v, reveal) => {
    const spec = { penny: [15, '#c9773d', '1¢'], nickel: [19, '#c8cdd2', '5¢'], dime: [13, '#d8dde2', '10¢'], quarter: [22, '#c8cdd2', '25¢'], dollar: [0, '#9fd48a', '$1'] };
    let x = 8, b = '';
    for (const c of v.coins) {
      const [r, col, lab] = spec[c];
      if (c === 'dollar') { b += `<rect x="${x}" y="18" width="92" height="46" rx="4" fill="${col}" stroke="#3f6f2f" stroke-width="2"/><circle cx="${x + 46}" cy="41" r="13" fill="#cfeac2" stroke="#3f6f2f"/>` + T(x + 14, 34, '1', 14, '#2f5f2f') + T(x + 78, 58, '1', 14, '#2f5f2f') + (reveal ? T(x + 46, 80, '$1 = 100¢', 11, SOFT) : ''); x += 100; continue; }
      b += `<circle cx="${x + r}" cy="41" r="${r}" fill="${col}" stroke="${INK}" stroke-width="1.5"/><circle cx="${x + r}" cy="41" r="${r - 4}" fill="none" stroke="${INK}" stroke-opacity=".3"/>`;
      b += T(x + r, 46, c === 'penny' ? '1' : c === 'nickel' ? '5' : c === 'dime' ? '10' : '25', r > 16 ? 13 : 10, INK);
      if (reveal) b += T(x + r, 80, lab, 12, SOFT);
      x += Math.max(r * 2 + 10, 36);
    }
    return svg(Math.max(x, 100), 90, b);
  },

  ruler: (v, reveal) => {
    const unitPx = 34, len = Math.max(v.len, v.len2 || 0), W = (len + 1.5) * unitPx + 20;
    let b = '';
    const bar = (l, y, e, col) => `<rect x="20" y="${y}" width="${l * unitPx}" height="18" rx="9" fill="${col}" stroke="${INK}" stroke-width="1.5"/>` + T(20 + l * unitPx / 2, y + 14, e, 14);
    b += bar(v.len, 6, v.emoji, '#e8c890');
    if (v.len2) b += bar(v.len2, 30, v.emoji2, '#bfe0f0');
    const ry = v.len2 ? 56 : 32;
    b += `<rect x="12" y="${ry}" width="${W - 20}" height="34" fill="#f7e08a" stroke="${INK}" stroke-width="1.5"/>`;
    for (let i = 0; i <= len + 1; i++) {
      b += `<line x1="${20 + i * unitPx}" y1="${ry}" x2="${20 + i * unitPx}" y2="${ry + 14}" stroke="${INK}" stroke-width="2"/>` + T(20 + i * unitPx, ry + 28, i, 12);
      if (i <= len) b += `<line x1="${20 + (i + 0.5) * unitPx}" y1="${ry}" x2="${20 + (i + 0.5) * unitPx}" y2="${ry + 8}" stroke="${INK}"/>`;
    }
    if (reveal) { b += `<line x1="${20 + v.len * unitPx}" y1="4" x2="${20 + v.len * unitPx}" y2="${ry + 16}" stroke="${ACC}" stroke-width="2" stroke-dasharray="4 3"/>`; if (v.len2) b += `<line x1="${20 + v.len2 * unitPx}" y1="28" x2="${20 + v.len2 * unitPx}" y2="${ry + 16}" stroke="${BLUE}" stroke-width="2" stroke-dasharray="4 3"/>`; }
    b += T(W - 14, ry + 50, v.unit, 11, SOFT, 'end');
    return svg(W, ry + 56, b);
  },

  groups: (v, reveal) => {
    if (v.hidden && !reveal) {
      const n = v.groups * v.each;
      return `<div class="lv-pile">${Array(n).fill(v.emoji).join('')}</div>`;
    }
    return `<div class="lv-groups">${Array.from({ length: v.groups }, (_, i) => `<div class="g">${Array(v.each).fill(v.emoji).join('')}${reveal ? `<b>${v.each}</b>` : ''}</div>`).join('')}</div>`;
  },

  array: (v, reveal) => `<div class="lv-array" style="grid-template-columns:repeat(${v.cols},auto)">${Array.from({ length: v.rows * v.cols }, (_, i) => `<span>${v.emoji}</span>`).join('')}</div>${reveal ? `<div class="lv-cap">${v.rows} rows of ${v.cols}</div>` : ''}`,

  pairs: (v, reveal) => {
    let b = '';
    const rows = Math.ceil(v.n / 2);
    for (let i = 0; i < v.n; i++) {
      const r = Math.floor(i / 2), c = i % 2;
      b += `<circle cx="${30 + r * 30}" cy="${22 + c * 30}" r="10" fill="${i === v.n - 1 && v.n % 2 ? ACC : BLUE}" stroke="${INK}"/>`;
    }
    if (reveal) for (let r = 0; r < Math.floor(v.n / 2); r++) b += `<rect x="${17 + r * 30}" y="9" width="26" height="56" rx="12" fill="none" stroke="${GREEN}" stroke-width="2"/>`;
    return svg(40 + rows * 30, 76, b);
  },

  fraction: (v, reveal) => {
    const n = v.parts, shaded = v.shaded;
    let b = '';
    if (v.shape === 'circle') {
      const cx = 70, cy = 70, r = 60;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
        const large = a1 - a0 > Math.PI ? 1 : 0;
        b += `<path d="M ${cx} ${cy} L ${cx + Math.cos(a0) * r} ${cy + Math.sin(a0) * r} A ${r} ${r} 0 ${large} 1 ${cx + Math.cos(a1) * r} ${cy + Math.sin(a1) * r} Z" fill="${i < shaded ? ACC : '#fff8e8'}" stroke="${INK}" stroke-width="2.5"/>`;
        if (reveal) { const am = (a0 + a1) / 2; b += T(cx + Math.cos(am) * r * 0.62, cy + Math.sin(am) * r * 0.62 + 5, i + 1, 13, SOFT); }
      }
      return svg(140, 140, b);
    }
    const W = v.shape === 'bar' ? 300 : 180, H = v.shape === 'bar' ? 50 : 120;
    for (let i = 0; i < n; i++) {
      b += `<rect x="${6 + (i * (W - 12)) / n}" y="6" width="${(W - 12) / n}" height="${H - 12}" fill="${i < shaded ? ACC : '#fff8e8'}" stroke="${INK}" stroke-width="2.5"/>`;
      if (reveal) b += T(6 + ((i + 0.5) * (W - 12)) / n, H / 2 + 5, i + 1, 13, SOFT);
    }
    return svg(W, H, b);
  },

  fracline: (v, reveal) => {
    const W = 460, pad = 30, X = (f) => pad + f * (W - 2 * pad);
    let b = `<line x1="${pad}" y1="40" x2="${W - pad}" y2="40" stroke="${INK}" stroke-width="3"/>`;
    for (let i = 0; i <= v.den; i++) {
      b += `<line x1="${X(i / v.den)}" y1="30" x2="${X(i / v.den)}" y2="50" stroke="${INK}" stroke-width="2"/>`;
      if (i === 0 || i === v.den) b += T(X(i / v.den), 70, i === 0 ? 0 : 1, 14);
      else if (reveal) b += T(X(i / v.den), 70, `${i}/${v.den}`, 11, SOFT);
    }
    b += `<circle cx="${X(v.num / v.den)}" cy="40" r="8" fill="${ACC}" stroke="${INK}" stroke-width="2"/>`;
    return svg(W, 80, b);
  },

  fracbars: (v, reveal) => {
    const W = 320;
    let b = '';
    v.fracs.forEach(([a, d], k) => {
      const y = 8 + k * 44;
      for (let i = 0; i < d; i++) b += `<rect x="${10 + (i * (W - 20)) / d}" y="${y}" width="${(W - 20) / d}" height="34" fill="${i < a ? (k ? BLUE : ACC) : '#fff8e8'}" stroke="${INK}" stroke-width="2"/>`;
      if (reveal) b += T(W - 6, y + 22, `${a}/${d}`, 12, SOFT, 'end');
    });
    return svg(W, 8 + v.fracs.length * 44, b);
  },

  bars: (v, reveal) => {
    const rows = v.cats.map((c) => {
      const n = c.value / (v.scale || 1);
      const body = v.kind === 'picture'
        ? `<span class="pics">${Array(n).fill(v.emoji).join('')}</span>`
        : `<span class="bar" style="width:${c.value * 22}px"></span>`;
      return `<div class="row"><b>${esc(c.label)}</b>${body}${reveal ? `<em>${c.value}</em>` : ''}</div>`;
    }).join('');
    const scaleRow = v.kind === 'bar' ? `<div class="row axis"><b></b><span class="ticks">${Array.from({ length: Math.max(...v.cats.map((c) => c.value)) + 1 }, (_, i) => `<i>${i}</i>`).join('')}</span></div>` : '';
    return `<div class="lv-graph ${v.kind}">${v.title ? `<div class="gt">${esc(v.title)}</div>` : ''}${rows}${scaleRow}${v.scale > 1 ? `<div class="key">${v.emoji} = ${v.scale}</div>` : ''}</div>`;
  },

  shape: (v) => {
    const cx = 70, cy = 70, r = 55;
    const pts = Array.from({ length: v.sides }, (_, i) => { const a = v.rot + (i / v.sides) * Math.PI * 2; return `${cx + Math.cos(a) * r},${cy + Math.sin(a) * r}`; }).join(' ');
    return svg(140, 140, `<polygon points="${pts}" fill="#bfe0f0" stroke="${INK}" stroke-width="3"/>`);
  },

  grid: (v, reveal) => {
    const s = 30;
    let b = '';
    for (let r = 0; r < v.rows; r++) for (let c = 0; c < v.cols; c++) {
      b += `<rect x="${6 + c * s}" y="${6 + r * s}" width="${s}" height="${s}" fill="${reveal && r === 0 ? '#ffe2a8' : '#dff0ff'}" stroke="${INK}" stroke-width="1.5"/>`;
      if (reveal && r === 0) b += T(6 + c * s + s / 2, 6 + s / 2 + 5, c + 1, 11, SOFT);
    }
    return svg(12 + v.cols * s, 12 + v.rows * s, b);
  },

  rect: (v, reveal) => {
    const s = Math.min(26, 260 / (typeof v.w === 'number' ? v.w : 6)), w = (typeof v.w === 'number' ? v.w : 6) * s, h = (typeof v.h === 'number' ? v.h : 4) * s;
    let b = `<rect x="40" y="20" width="${w}" height="${h}" fill="${v.perimeter ? '#f4ecd8' : '#dff0ff'}" stroke="${v.perimeter ? ACC : INK}" stroke-width="${v.perimeter ? 5 : 3}"/>`;
    if (reveal && !v.perimeter && typeof v.h === 'number') for (let r = 1; r < v.h; r++) b += `<line x1="40" y1="${20 + r * s}" x2="${40 + w}" y2="${20 + r * s}" stroke="${INK}" stroke-opacity=".3"/>`;
    if (reveal && !v.perimeter && typeof v.w === 'number') for (let c = 1; c < v.w; c++) b += `<line x1="${40 + c * s}" y1="20" x2="${40 + c * s}" y2="${20 + h}" stroke="${INK}" stroke-opacity=".3"/>`;
    b += T(40 + w / 2, 14, `${v.w} ${v.unit}`, 13) + T(32, 20 + h / 2 + 5, `${v.h} ${v.unit}`, 13, INK, 'end');
    if (v.perimeter) b += T(40 + w / 2, 20 + h + 18, `${v.w} ${v.unit}`, 12, SOFT) + T(48 + w, 20 + h / 2 + 5, `${v.h} ${v.unit}`, 12, SOFT, 'start');
    return svg(w + 120, h + 44, b);
  },

  compass: (v) => {
    const cx = 90, cy = 90;
    let b = `<circle cx="${cx}" cy="${cy}" r="62" fill="#fffaf0" stroke="${INK}" stroke-width="2"/>`;
    const lab = v.points === 8 ? ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] : ['N', 'E', 'S', 'W'];
    lab.forEach((l, i) => {
      const a = (i / lab.length) * Math.PI * 2, long = l.length === 1;
      const len = long ? 58 : 38;
      b += `<polygon points="${cx + Math.sin(a) * len},${cy - Math.cos(a) * len} ${cx + Math.sin(a + 0.25) * 12},${cy - Math.cos(a + 0.25) * 12} ${cx + Math.sin(a - 0.25) * 12},${cy - Math.cos(a - 0.25) * 12}" fill="${long ? INK : SOFT}"/>`;
      b += T(cx + Math.sin(a) * (long ? 76 : 70), cy - Math.cos(a) * (long ? 76 : 70) + 5, l, long ? 16 : 12, long ? INK : SOFT);
    });
    if (v.arrow != null) {
      const a = (v.arrow / 180) * Math.PI;
      b += `<line x1="${cx}" y1="${cy}" x2="${cx + Math.sin(a) * 52}" y2="${cy - Math.cos(a) * 52}" stroke="${ACC}" stroke-width="7" stroke-linecap="round"/>`;
      b += `<circle cx="${cx + Math.sin(a) * 54}" cy="${cy - Math.cos(a) * 54}" r="8" fill="${ACC}" stroke="${INK}" stroke-width="2"/>`;
    }
    // when an arrow is shown, hide the direction letters around it so the question isn't answered by reading
    if (v.arrow != null) b = b.replace(/<text[^>]*>(NE|SE|SW|NW|E|S|W)<\/text>/g, '');
    return svg(180, 180, b);
  },

  mapkey: (v) => {
    const spots = [[18, 24], [62, 58], [30, 76], [78, 22], [50, 34], [86, 72]];
    const items = v.keys.map((k, i) => `<span style="left:${spots[i][0]}%;top:${spots[i][1]}%">${k[0]}</span>`).join('');
    return `<div class="lv-map"><div class="mt">${esc(v.title)}</div><div class="mbody">${items}<i class="rose">N↑</i></div><div class="mk"><b>Key</b>${v.keys.map((k) => `<div>${k[0]} ${k[1]}</div>`).join('')}</div></div>`;
  },

  mapgrid: (v) => {
    const L = 'ABCDEFGH';
    let html = `<div class="lv-grid" style="grid-template-columns:24px repeat(${v.cols},44px)"><b></b>${Array.from({ length: v.cols }, (_, c) => `<b>${L[c]}</b>`).join('')}`;
    for (let r = 0; r < v.rows; r++) {
      html += `<b>${r + 1}</b>`;
      for (let c = 0; c < v.cols; c++) { const it = v.items.find((i) => i.c === c && i.rr === r); html += `<span>${it ? it.e : ''}</span>`; }
    }
    return html + '</div>';
  },
};

export function renderVisual(v, reveal = false) {
  if (!v || !R[v.type]) return '';
  return `<div class="lv-wrap lv-${v.type}">${R[v.type](v, reveal)}</div>`;
}
