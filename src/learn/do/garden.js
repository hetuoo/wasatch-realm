import * as THREE from 'three';
// The Sun and Shade Garden (science by doing, phase 3), with Juniper in Provo. A real experiment over real time:
//   1. plant   two bean seeds, one in the sunny bed, one in the shady bed under the little roof; predict which
//              grows taller (a guess, not graded)
//   2. wait    about 15 real minutes: go play. The two seedlings really grow in Juniper's beds while you're away.
//   3. observe measure each seedling with the ruler, then say what happened and why (graded, logged like any answer:
//              k.weather "sun and shade" for kindergarten, s.life "life cycles" for grade 2+)
// The workshop engine runs the panel (workshop.js); GardenBeds below is the real thing in the world.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const GROW_MS = 15 * 60 * 1000;

export const GARDEN = {
  id: 'garden', icon: '🌱', unit: 'Step', skills: ['s.life', 'k.weather'],
  title: () => 'The sun and shade garden',
  // the experiment's own problems, not the adaptive picker (the steps are always the same experiment)
  item(L) {
    const K = L.inBand('k.weather') && !L.inBand('s.life');
    return { skill: K ? 'k.weather' : 's.life', subject: 'science', level: K ? 2 : 0, review: false };
  },
  task(item, g, opts, index) {
    const f = g.player.flags;
    if (opts.mode === 'plant') return plant(g);
    const G = f.garden || { sun: 10, shade: 3 };
    if (index === 0) return measure('sun', G.sun);
    if (index === 1) return measure('shade', G.shade);
    return conclude(G, item.skill === 'k.weather');
  },
  finished(g, res) { g.gardenBeds?.rebuild(); },
};

function plant(g) {
  let planted = { sun: false, shade: false }, guess = null;
  return {
    key: 'garden:plant', practice: true, go: '🌱 All planted!', answer: 0, check: (v) => v != null,
    say: 'Plant one bean seed in the sunny bed and one in the shady bed under the roof. Then: which one do you think will grow taller?',
    hints: ['Tap both beds to plant a seed in each.', 'Then pick what you think will happen. It’s a guess, so any answer is OK!', 'Plant both, guess, and press the green button.'],
    empty: 'Plant both seeds and make a guess first!',
    thanks: 'Now we wait and see. Science takes patience!',
    mount(el) {
      el.innerHTML = `<div class="gd-beds"><button class="gd-bed sun" data-b="sun"><span>☀️</span><b>Sunny bed</b><i></i></button><button class="gd-bed shade" data-b="shade"><span>⛱️</span><b>Shady bed</b><i></i></button></div>
        <div class="gd-guess"><small>Which will grow taller?</small><div><button data-g="sun">☀️ The sunny one</button><button data-g="shade">⛱️ The shady one</button><button data-g="same">🤷 The same</button></div></div>`;
      const draw = () => { for (const b of el.querySelectorAll('.gd-bed')) { b.classList.toggle('done', planted[b.dataset.b]); b.querySelector('i').textContent = planted[b.dataset.b] ? '🌰 planted' : 'tap to plant'; } el.querySelector('.gd-guess').classList.toggle('on', planted.sun && planted.shade); };
      el.querySelectorAll('.gd-bed').forEach((b) => (b.onclick = () => { planted[b.dataset.b] = true; g.hud.sfx('tick'); draw(); }));
      el.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => { guess = b.dataset.g; el.querySelectorAll('[data-g]').forEach((x) => x.classList.toggle('on', x === b)); }));
      draw();
      return {
        value: () => (planted.sun && planted.shade && guess ? guess : null),
        solve: (done) => { planted = { sun: true, shade: true }; guess = guess || 'sun'; draw(); done(); },
        celebrate: () => {
          const f = g.player.flags, t = Date.now();
          f.garden = { t, ready: t + GROW_MS, sun: 8 + Math.floor(Math.random() * 5), shade: 2 + Math.floor(Math.random() * 3), guess };
          g.gardenBeds?.rebuild();
        },
      };
    },
  };
}

function measure(which, h) {
  return {
    key: `garden:measure:${which}`, answer: h, keypad: true, unit: 'cm', slateLabel: `The ${which === 'sun' ? 'sunny' : 'shady'} seedling is`,
    say: `Let’s measure the ${which === 'sun' ? 'sunny' : 'shady'} seedling. How tall is it? Read the ruler.`,
    hints: ['Start at the 0 at the bottom of the ruler.', 'Find the number right next to the top leaf.', `It reaches ${h}: ${h} centimeters.`],
    react: (v) => (v < h ? 'Look again: the top leaf is higher than that.' : 'Hmm, not quite that tall. Look again.'),
    mount(el) {
      el.innerHTML = `<div class="gd-measure"><div class="gd-ruler">${Array.from({ length: 16 }, (_, i) => `<i style="--i:${i}"><b>${i}</b></i>`).join('')}</div>
        <div class="gd-plant ${which}" style="--h:${h}"><span class="gd-stem"></span><span class="gd-leaf">🌿</span></div><div class="gd-pot">${which === 'sun' ? '☀️ Sunny bed' : '⛱️ Shady bed'}</div></div>`;
      return { help: () => el.querySelector('.gd-plant').classList.add('mark'), solve: (done) => { el.querySelector('.gd-plant').classList.add('mark'); done(); } };
    },
  };
}

function conclude(G, K) {
  const opts = K
    ? [['☀️ Plants need sun to grow big', true], ['⛱️ Plants grow better in the dark', false], ['🌧️ Plants don’t need anything', false]]
    : [['Plants need sunlight to make their food, so the sunny one grew taller', true], ['The shady one was cooler, so it grew taller', false], ['Sunlight doesn’t change how plants grow', false]];
  const shuffled = [...opts].sort(() => Math.random() - 0.5), answer = shuffled.findIndex((o) => o[1]);
  let picked = null;
  return {
    key: 'garden:conclude', answer,
    say: `The sunny seedling grew to ${G.sun} cm and the shady one only to ${G.shade} cm. ${G.guess === 'sun' ? 'Just like you guessed!' : G.guess ? 'Not what you guessed. That’s fine: that’s why we test!' : ''} What does that tell us?`,
    hints: ['Look at the two numbers. Which plant got more sunlight?', 'The one with more sun grew more. What do plants use sunlight for?', K ? 'Plants need sun to grow big.' : 'Plants use sunlight to make their food, so more sun, more growth.'],
    react: () => 'Look at the two measurements again.',
    mount(el) {
      el.innerHTML = `<div class="gd-results"><div>☀️ Sunny: <b>${G.sun} cm</b></div><div>⛱️ Shady: <b>${G.shade} cm</b></div></div><div class="ws-choices one">${shuffled.map((o, i) => `<button data-i="${i}">${esc(o[0])}</button>`).join('')}</div>`;
      el.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => { picked = +b.dataset.i; el.querySelectorAll('[data-i]').forEach((x) => x.classList.toggle('on', x === b)); }));
      return { value: () => picked, solve: (done) => { picked = answer; el.querySelector(`[data-i="${answer}"]`).classList.add('right'); done(); } };
    },
  };
}

// ---------------------------------------------------------------------------------------- the beds by Juniper
export class GardenBeds {
  constructor(g) { this.g = g; this.grp = null; this.key = ''; this.sprouts = null; }
  rebuild() {
    const g = this.g, j = g.npcs?.byId?.juniper;
    if (this.grp) { g.scene.remove(this.grp); this.grp = null; }
    if (!j) return;
    const T = g.terrain, home = j.home;
    let dx = home.x - j.town.x, dz = home.z - j.town.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const rx = dz, rz = -dx, grp = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x8a5a32 }), soil = new THREE.MeshLambertMaterial({ color: 0x4a3020 }), roof = new THREE.MeshLambertMaterial({ color: 0x5a6a3a, side: THREE.DoubleSide });
    const stemM = new THREE.MeshLambertMaterial({ color: 0x5aa83a }), leafM = new THREE.MeshLambertMaterial({ color: 0x6ac84a, flatShading: true });
    this.sprouts = {};
    for (const [k, side] of [['sun', -1], ['shade', 1]]) {
      const x = home.x + dx * 3 + rx * side * 2.2, z = home.z + dz * 3 + rz * side * 2.2, y = T.heightAt(x, z);
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 1.0), wood); box.position.set(x, y + 0.25, z); grp.add(box);
      const dirt = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.8), soil); dirt.position.set(x, y + 0.5, z); grp.add(dirt);
      if (k === 'shade') {
        for (const s of [-1, 1]) for (const t of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.9, 0.08), wood); post.position.set(x + s * 0.8, y + 0.95, z + t * 0.55); grp.add(post); }
        const top = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 1.5), roof); top.position.set(x, y + 1.9, z); grp.add(top);
      }
      const sprout = new THREE.Group(); sprout.position.set(x, y + 0.53, z);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1, 5), stemM); stem.position.y = 0.5; sprout.add(stem);
      for (const s of [-1, 1]) { const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.12, 5, 3), leafM); leaf.scale.set(1.4, 0.4, 0.8); leaf.position.set(s * 0.12, 1, 0); sprout.add(leaf); }
      grp.add(sprout); this.sprouts[k] = sprout;
    }
    g.scene.add(grp); this.grp = grp;
    this.update(true);
  }
  // the seedlings grow with real time since they were planted
  update(force) {
    const g = this.g;
    if (!g.started || !g.player) return;
    const G = g.player.flags.garden, key = G ? G.t : 'none';
    if (key !== this.key || !this.grp) { this.key = key; if (!this.grp || force !== true) return this.rebuild(); }
    if (!this.sprouts) return;
    const k = G ? Math.min(1, (Date.now() - G.t) / GROW_MS) : 0;
    for (const which of ['sun', 'shade']) {
      const s = this.sprouts[which];
      s.visible = !!G;
      if (G) s.scale.setScalar(Math.max(0.05, (G[which] / 100) * 3 * k + 0.05));
    }
  }
}
