import * as THREE from 'three';
// Hal's orchard (arrays, area, perimeter: skills m.patterns and m.shapes), run by the workshop engine (workshop.js).
//   plant  "4 rows of 6 trees": drag across the field to plant a rectangle of saplings (m.patterns L3, m.shapes L1)
//   area   a plot is staked out: how many trees fit, one per square? (counting squares, then length x width)
//   fence  how many fence pieces go all the way around the plot? (perimeter)
// What you plant is REALLY planted: the rows go in a field beside Hal and grow over the next few real days
// (OrchardField below), so the orchard you made is there when you come back.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const COLS = 10, ROWS = 6;

export const ORCHARD = {
  id: 'orchard', icon: '🌳', unit: 'Job', skills: ['m.patterns', 'm.shapes'],
  hands: { 'm.patterns': [3], 'm.shapes': [1, 2, 3, 4] },   // the levels this activity can do with your hands
  title: () => 'Hal’s orchard',
  pickSkill: (L) => {
    // planting arrays fits the 2nd-3rd grade band; area and perimeter come in as the child is ready for them
    const sh = L.sk('m.shapes').lvl;
    return Math.random() < (sh >= 2 ? 0.6 : 0.35) ? 'm.shapes' : 'm.patterns';
  },
  task(item) {
    const lv = item.level;
    if (item.skill === 'm.patterns' && lv === 3) return plant();
    if (item.skill === 'm.shapes') { if (lv === 1) return plant(true); if (lv === 2 || lv === 3) return area(lv === 3); if (lv === 4) return fence(); }
    return null;
  },
  reward(g, c, first) {
    g.player.skills.add('foraging', first ? 10 : 4, g.player.xpBonus);
    if (c.task.plants) { const f = (g.player.flags.orchard ||= []); f.push({ r: c.task.plants.r, c: c.task.plants.c, t: Date.now() }); while (f.length > 8) f.shift(); g.orchardField?.rebuild(); }
  },
  finished(g) { g.guide?.say(g.guideTalk?.T?.orGrow || 'Your trees are in the ground! Come back in a few days to see them grow.', { hold: 6000, now: true }); },
};

// a field grid the child works on: cells, a plot outline, saplings, fence pieces
function field(el, { plot, labels, drag } = {}) {
  el.innerHTML = `<div class="or-wrap"><div class="or-field" style="--c:${COLS};--r:${ROWS}">${Array.from({ length: ROWS * COLS }, (_, i) => `<i data-i="${i}"></i>`).join('')}</div><div class="or-run"></div></div>`;
  const F = el.querySelector('.or-field'), cells = [...F.children];
  const at = (r, c) => cells[r * COLS + c];
  if (plot) {
    for (let r = 0; r < plot.h; r++) for (let c = 0; c < plot.w; c++) at(plot.r + r, plot.c + c).classList.add('plot');
    if (labels) {
      F.insertAdjacentHTML('beforeend', `<b class="or-lab or-w" style="--x:${plot.c + plot.w / 2};--y:${plot.r + plot.h}">${plot.w}</b><b class="or-lab or-h" style="--x:${plot.c + plot.w};--y:${plot.r + plot.h / 2}">${plot.h}</b>`);
    }
  }
  return { F, cells, at, run: el.querySelector('.or-run') };
}

// ---- plant a rectangle of trees by dragging
function plant(small = false) {
  const R = small ? int(2, 4) : int(2, 5), C = small ? int(2, 5) : int(3, 7);   // fits the 10 x 6 field
  return {
    key: `orchard:plant:${R}x${C}`, answer: R * C, plants: { r: R, c: C }, go: '🌱 Plant them',
    check: (v) => (v.r === R && v.c === C) || (v.r === C && v.c === R),
    say: `Plant ${R} rows of trees, with ${C} trees in each row. Drag across the field to plant them!`,
    hints: [`Press on one square and drag to another: that plants a whole rectangle.`, `${R} rows going down, ${C} trees across in each row.`, `${R} rows of ${C}: ${R} × ${C} = ${R * C} trees.`],
    react: (v) => (v.r * v.c === R * C ? `That’s the right number of trees, but I asked for ${R} rows of ${C}!` : `Count your rows again: I wanted ${R} rows with ${C} in each.`),
    empty: 'Drag across the field to plant some trees first!',
    thanks: `${R} rows of ${C}. That’s ${R * C} new apple trees!`,
    mount(el) {
      const f = field(el);
      let a = null, b = null, help = false, down = false;
      const sel = () => (a && b ? { r0: Math.min(a.r, b.r), r1: Math.max(a.r, b.r), c0: Math.min(a.c, b.c), c1: Math.max(a.c, b.c) } : null);
      const draw = () => {
        const s = sel();
        f.cells.forEach((cell, i) => { const r = Math.floor(i / COLS), c = i % COLS; cell.classList.toggle('tree', !!s && r >= s.r0 && r <= s.r1 && c >= s.c0 && c <= s.c1); });
        const rows = s ? s.r1 - s.r0 + 1 : 0, cols = s ? s.c1 - s.c0 + 1 : 0;
        f.run.textContent = s ? (help ? `${rows} row${rows > 1 ? 's' : ''} of ${cols} = ${rows * cols} trees` : `${rows * cols} tree${rows * cols > 1 ? 's' : ''} planted`) : 'Drag across the field';
      };
      const cellOf = (e) => { const t = document.elementFromPoint(e.clientX, e.clientY); const i = t?.dataset?.i; return i == null || !f.F.contains(t) ? null : { r: Math.floor(+i / COLS), c: +i % COLS }; };
      f.F.addEventListener('pointerdown', (e) => { const p = cellOf(e); if (!p) return; down = true; a = p; b = p; f.F.setPointerCapture?.(e.pointerId); draw(); });
      f.F.addEventListener('pointermove', (e) => { if (!down) return; const p = cellOf(e); if (p) { b = p; draw(); } });
      addEventListener('pointerup', () => { down = false; });
      draw();
      return {
        value: () => { const s = sel(); return s ? { r: s.r1 - s.r0 + 1, c: s.c1 - s.c0 + 1 } : null; },
        help: (on) => { help = on; draw(); },
        solve: (done) => { a = { r: 0, c: 0 }; let k = 0; const step = () => { if (k >= R) return done(); b = { r: k, c: C - 1 }; k++; draw(); setTimeout(step, 450); }; step(); },
        celebrate: () => f.cells.forEach((cell) => cell.classList.contains('tree') && cell.classList.add('grow')),
        // test hook: plant r x c from the top-left corner
        plantTest: (r, c) => { a = { r: 0, c: 0 }; b = { r: r - 1, c: c - 1 }; draw(); },
      };
    },
  };
}

// ---- how many trees fit in a staked-out plot (one per square)?
function area(lw) {
  const w = int(3, 8), h = int(2, 4), plot = { r: 1, c: 1, w, h };
  return {
    key: `orchard:area:${w}x${h}`, answer: w * h, keypad: true, slateLabel: 'Trees that fit',
    say: lw ? `This plot is ${w} squares long and ${h} squares wide. How many trees fit, one in each square?` : `I’ve staked out a plot. How many trees fit in it, one in each square?`,
    hints: lw ? [`Area is length times width.`, `${h} rows of ${w} squares.`, `${w} × ${h} = ${w * h}.`] : [`Count the squares inside the stakes. Try counting one row, then add the rows.`, `Each row has ${w} squares, and there are ${h} rows.`, `${h} rows of ${w} = ${w * h} trees.`],
    react: (v) => (v < w * h ? 'That would leave some squares empty!' : 'We can’t squeeze that many in there.'),
    mount(el) {
      const f = field(el, { plot, labels: lw });
      const draw = (help) => { f.run.textContent = help ? `Each row has ${w}. There are ${h} rows.` : ''; if (help) for (let r = 0; r < h; r++) f.at(plot.r + r, plot.c + w - 1).dataset.n = (r + 1) * w; };
      draw(false);
      return {
        help: () => draw(true),
        solve: (done) => { let k = 0; const cells = []; for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) cells.push(f.at(plot.r + r, plot.c + c)); const step = () => { if (k >= cells.length) return done(); cells[k].classList.add('tree'); cells[k].dataset.n = k + 1; k++; setTimeout(step, Math.max(60, 900 / cells.length)); }; step(); },
        celebrate: () => { for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) f.at(plot.r + r, plot.c + c).classList.add('tree', 'grow'); },
      };
    },
  };
}

// ---- how many fence pieces go all the way around?
function fence() {
  const w = int(3, 8), h = int(2, 4), plot = { r: 1, c: 1, w, h }, P = 2 * (w + h);
  return {
    key: `orchard:fence:${w}x${h}`, answer: P, keypad: true, slateLabel: 'Fence pieces',
    say: `Deer keep eating my saplings. Each side of a square needs one fence piece. How many pieces go all the way around this plot?`,
    hints: [`Go around the outside: top, right side, bottom, left side.`, `Top ${w} + right ${h} + bottom ${w} + left ${h}.`, `${w} + ${h} + ${w} + ${h} = ${P} pieces.`],
    react: (v) => (v < P ? 'There’d be a gap, and the deer would walk right in!' : 'That’s more fence than we need.'),
    mount(el) {
      const f = field(el, { plot, labels: true });
      const edge = (r, c, side, n) => { const cell = f.at(r, c); cell.classList.add('fence-' + side); if (n) cell.dataset['f' + side[0]] = n; };
      const order = [];
      for (let c = 0; c < w; c++) order.push([plot.r, plot.c + c, 'top']);
      for (let r = 0; r < h; r++) order.push([plot.r + r, plot.c + w - 1, 'right']);
      for (let c = w - 1; c >= 0; c--) order.push([plot.r + h - 1, plot.c + c, 'bottom']);
      for (let r = h - 1; r >= 0; r--) order.push([plot.r + r, plot.c, 'left']);
      return {
        help: () => { f.run.textContent = `Top ${w} + right ${h} + bottom ${w} + left ${h}`; },
        solve: (done) => { let k = 0; const step = () => { if (k >= order.length) { f.run.textContent = `${P} fence pieces`; return done(); } const [r, c, s] = order[k++]; edge(r, c, s); f.run.textContent = `${k}`; setTimeout(step, Math.max(70, 1400 / order.length)); }; step(); },
        celebrate: () => order.forEach(([r, c, s]) => edge(r, c, s)),
      };
    },
  };
}

// ---------------------------------------------------------------------------------------------------- the real field
// The rows you planted for Hal, beside his spot in Santaquin, growing over three real days.
export class OrchardField {
  constructor(g) { this.g = g; this.key = ''; this.mesh = null; }
  update() {
    const g = this.g;
    if (!g.started || !g.player) return;
    const rows = g.player.flags.orchard || [];
    const key = rows.map((x) => x.t).join(',') + ':' + Math.floor(Date.now() / 3.6e6);   // re-grow hourly
    if (key !== this.key) this.rebuild();
  }
  rebuild() {
    const g = this.g, hal = g.npcs?.byId?.hal;
    const rows = g.player?.flags.orchard || [];
    this.key = rows.map((x) => x.t).join(',') + ':' + Math.floor(Date.now() / 3.6e6);
    if (this.mesh) { g.scene.remove(this.mesh); this.mesh = null; }
    if (!hal || !rows.length) return;
    const town = hal.town, home = hal.home;
    let dx = home.x - town.x, dz = home.z - town.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const rx = dz, rz = -dx;
    const ox = home.x + dx * (town.r * 0.55 + 6), oz = home.z + dz * (town.r * 0.55 + 6);
    // trunk + crown in one small low-poly geometry
    const geo = new THREE.ConeGeometry(0.9, 2.2, 6); geo.translate(0, 2.2, 0);
    const trunk = new THREE.CylinderGeometry(0.12, 0.16, 1.2, 5); trunk.translate(0, 0.6, 0);
    const mat = new THREE.MeshLambertMaterial({ color: 0x5f9e3a, flatShading: true }), tmat = new THREE.MeshLambertMaterial({ color: 0x6b4a2a });
    let n = 0; for (const b of rows) n += b.r * b.c;
    const crowns = new THREE.InstancedMesh(geo, mat, n), trunks = new THREE.InstancedMesh(trunk, tmat, n);
    const m = new THREE.Matrix4(), s = new THREE.Vector3(), q = new THREE.Quaternion(), p = new THREE.Vector3();
    let i = 0, row0 = 0;
    for (const b of rows) {
      const grow = Math.min(1, (Date.now() - b.t) / (3 * 864e5));
      const k = 0.35 + 0.65 * grow;
      for (let r = 0; r < b.r; r++) for (let c = 0; c < b.c; c++) {
        const x = ox + rx * (c - b.c / 2) * 2.6 + dx * (row0 + r) * 2.6, z = oz + rz * (c - b.c / 2) * 2.6 + dz * (row0 + r) * 2.6;
        p.set(x, g.terrain.heightAt(x, z) - 0.05, z); s.setScalar(k);
        crowns.setMatrixAt(i, m.compose(p, q, s)); trunks.setMatrixAt(i, m.compose(p, q, s)); i++;
      }
      row0 += b.r + 1;
    }
    const grp = new THREE.Group(); grp.add(crowns, trunks);
    crowns.castShadow = trunks.castShadow = true;
    g.scene.add(grp); this.mesh = grp;
  }
}
