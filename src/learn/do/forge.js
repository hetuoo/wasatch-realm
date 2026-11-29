// Brann's forge orders (multiplying and dividing, skill m.multdiv), run by the workshop engine (workshop.js).
//   L0-L2  an order like "3 swords, 2 bars each": stack bars in the crate (+1 / +5 / +10), then fire the forge
//   L3     share bars equally: deal them out to the smiths one round at a time, then say how many each got
//   L4     "48 nails in boxes of 8": stack boxes until the order is filled; how many boxes is the answer
//   higher levels and other skills go on the slate (word problems, x10s, two-step)
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const GOODS = [['sword', 'swords', '⚔️'], ['pickaxe', 'pickaxes', '⛏️'], ['axe', 'axes', '🪓'], ['lantern', 'lanterns', '🏮'], ['shield', 'shields', '🛡️'], ['bell', 'bells', '🔔']];
const BUYERS = ['The Citadel guard', 'The Alta miners', 'A farmer from Lehi', 'The Provo watch', 'A trader from Ogden', 'The Kamas lumber camp'];
const BAR = '<i class="fg-bar"></i>';

export const FORGE = {
  id: 'forge', icon: '⚒️', unit: 'Order', skills: ['m.multdiv'],
  hands: { 'm.multdiv': [0, 1, 2, 3, 4] },
  title: (npc) => `${npc ? npc.def.name.split(' ').pop() : 'The'}’s forge`,
  pickSkill: () => 'm.multdiv',
  task(item) {
    if (item.skill !== 'm.multdiv') return null;
    const lv = item.level;
    if (lv <= 2) return build(lv);
    if (lv === 3) return deal();
    if (lv === 4) return boxes();
    return null;
  },
  reward(g, c, first) { g.player.skills.add('smithing', first ? 12 : 5, g.player.xpBonus); if (first) g.player.add('coins', 2); },
};

// ---- stack bars for an order
function build(lv) {
  const [one, many, icon] = pick(GOODS), who = pick(BUYERS);
  const n = lv === 0 ? int(2, 5) : lv === 1 ? int(2, 5) : int(3, 9);
  const each = lv === 0 ? pick([2, 5, 10]) : lv === 1 ? int(1, 5) : int(3, 10);
  const total = n * each;
  return {
    key: `forge:${n}x${each}`, answer: total, go: '🔥 Fire the forge',
    say: `${who} wants ${n} ${many}. Each ${one} takes ${each} bar${each > 1 ? 's' : ''}. Stack the bars we need in the crate!`,
    hints: [`${n} ${many}, ${each} bar${each > 1 ? 's' : ''} for each one. That's ${n} groups of ${each}.`, `Count by ${each}s, once for each ${one}: ${Array.from({ length: n }, (_, i) => (i + 1) * each).join(', ')}.`, `${n} × ${each} = ${total} bars.`],
    react: (v) => (v < total ? `We’re short! ${Math.max(1, Math.floor((total - v) / each) || 1)} of those ${many} would have no metal.` : `That’s too many bars. Bronze isn’t cheap, friend!`),
    thanks: `${n} ${many}, coming right up!`,
    mount(el) {
      let bars = 0, help = false;
      el.innerHTML = `<div class="fg-order"><small>Order</small><div class="fg-items">${Array.from({ length: n }, () => `<span class="fg-item"><b>${icon}</b><i class="fg-need">${each}</i><s class="fg-fill"></s></span>`).join('')}</div></div>
        <div class="fg-crate"><small>Crate</small><div class="fg-bars"></div><div class="fg-run"></div></div>
        <div class="fg-act"><button data-a="1">+1 bar</button><button data-a="5">+5 bars</button>${lv >= 2 ? '<button data-a="10">+10 bars</button>' : ''}<button data-a="-1">−1</button><button data-a="0">Empty</button></div>`;
      const draw = () => {
        el.querySelector('.fg-bars').innerHTML = bars <= 40 ? BAR.repeat(bars) : `${BAR.repeat(10)}<span class="fg-many">… ${bars} bars</span>`;
        el.querySelector('.fg-run').textContent = help ? `So far: ${bars} bar${bars === 1 ? '' : 's'}` : '';
        // with help on, each item shows how much of it the bars would cover
        el.querySelectorAll('.fg-item').forEach((it, i) => { const k = Math.max(0, Math.min(1, (bars - i * each) / each)); it.querySelector('.fg-fill').style.height = help ? `${k * 100}%` : '0'; });
      };
      el.querySelectorAll('.fg-act button').forEach((b) => (b.onclick = () => { const a = +b.dataset.a; bars = a === 0 ? 0 : Math.max(0, Math.min(150, bars + a)); draw(); }));
      draw();
      return {
        value: () => bars,
        help: (on) => { help = on; draw(); },
        solve: (done) => { bars = 0; help = true; let k = 0; const step = () => { if (k >= n) return done(); bars += each; k++; draw(); setTimeout(step, 450); }; draw(); setTimeout(step, 300); },
        celebrate: () => el.querySelectorAll('.fg-item').forEach((it, i) => setTimeout(() => it.classList.add('made'), i * 120)),
      };
    },
  };
}

// ---- share bars equally by dealing them out
function deal() {
  const d = int(2, 5), q = int(2, 8), n = d * q;
  return {
    key: `forge:deal:${n}/${d}`, answer: q, keypad: true, slateLabel: 'Bars for each smith',
    say: `${n} bars came in from the smelter, and ${d} of my smiths need to share them equally. How many does each smith get? Deal them out if you like!`,
    hints: [`Deal them out: one to each smith, again and again, until the pile is gone.`, `${d} smiths. How many rounds of ${d} fit in ${n}?`, `${n} ÷ ${d} = ${q} bars each.`],
    react: (v) => (v < q ? 'Then there’d be bars left over in the pile!' : 'There aren’t enough bars for that many each!'),
    mount(el) {
      let pile = n, each = 0;
      el.innerHTML = `<div class="fg-pile"><small>Pile</small><div class="fg-bars"></div></div><div class="fg-smiths">${Array.from({ length: d }, (_, i) => `<div class="fg-smith"><b>🧑‍🏭</b><div class="fg-bars"></div><i></i></div>`).join('')}</div>
        <div class="fg-act"><button data-a="deal">Deal one to each smith</button><button data-a="back">Put them back</button></div>`;
      const draw = () => {
        el.querySelector('.fg-pile .fg-bars').innerHTML = BAR.repeat(pile) || '<span class="fg-empty">empty!</span>';
        el.querySelectorAll('.fg-smith').forEach((s) => { s.querySelector('.fg-bars').innerHTML = BAR.repeat(each); s.querySelector('i').textContent = each ? each : ''; });
      };
      el.querySelector('[data-a="deal"]').onclick = () => { if (pile >= d) { pile -= d; each++; draw(); } };
      el.querySelector('[data-a="back"]').onclick = () => { pile = n; each = 0; draw(); };
      draw();
      return { solve: (done) => { pile = n; each = 0; draw(); const step = () => { if (pile < d) return done(); pile -= d; each++; draw(); setTimeout(step, 380); }; setTimeout(step, 300); } };
    },
  };
}

// ---- fill an order with boxes of a fixed size
function boxes() {
  const per = int(3, 9), b = int(3, 9), total = per * b;
  const thing = pick([['nails', '🔩'], ['rivets', '⚙️'], ['horseshoes', '🧲'], ['hinges', '🔧']]);
  return {
    key: `forge:boxes:${total}/${per}`, answer: b, go: '📦 Ship it',
    say: `The order is ${total} ${thing[0]}. They come in boxes of ${per}. Stack up just enough boxes!`,
    hints: [`Each box holds ${per}. Keep adding boxes until you have ${total}.`, `${per} × ? = ${total}. Count by ${per}s until you reach ${total}.`, `${per} × ${b} = ${total}, so ${b} boxes.`],
    react: (v) => (v * per < total ? `That’s only ${v * per} ${thing[0]}. Not enough!` : `That’s ${v * per} ${thing[0]}. Too many!`),
    mount(el) {
      let n = 0, help = false;
      el.innerHTML = `<div class="fg-order"><small>Order</small><div class="fg-big">${thing[1]} ${total} ${esc(thing[0])}</div></div>
        <div class="fg-crate"><small>Boxes</small><div class="fg-boxes"></div><div class="fg-run"></div></div>
        <div class="fg-act"><button data-a="1">+1 box</button><button data-a="-1">−1 box</button></div>`;
      const draw = () => {
        el.querySelector('.fg-boxes').innerHTML = Array.from({ length: n }, () => `<span class="fg-box">📦<i>${per}</i></span>`).join('');
        el.querySelector('.fg-run').textContent = help ? `${n} box${n === 1 ? '' : 'es'} = ${n * per} ${thing[0]}` : `${n} box${n === 1 ? '' : 'es'}`;
      };
      el.querySelectorAll('.fg-act button').forEach((bt) => (bt.onclick = () => { n = Math.max(0, Math.min(15, n + +bt.dataset.a)); draw(); }));
      draw();
      return { value: () => n, help: (on) => { help = on; draw(); }, solve: (done) => { n = 0; help = true; draw(); const step = () => { if (n >= b) return done(); n++; draw(); setTimeout(step, 420); }; setTimeout(step, 300); } };
    },
  };
}
