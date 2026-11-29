// Fixing the footbridge behind Brann's smithy (place value m.place, measuring m.measure), run by workshop.js.
//   planks   fill a gap of 47 with long planks of 10 and short planks of 1 (tens and ones); bigger gaps add the
//            giant 100-planks (hundreds, tens and ones)
//   ruler    how long is the gap? read it off the ruler laid across the creek
//   longer   this plank is 28, the gap is 45: how much longer does the next piece need to be?
// Other levels go on the slate.
const int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

export const BRIDGE = {
  id: 'bridge', icon: '🌉', unit: 'Gap', skills: ['m.place', 'm.measure'],
  hands: { 'm.place': [0, 1, 2], 'm.measure': [0, 1] },
  title: () => 'The footbridge',
  pickSkill: () => (Math.random() < 0.6 ? 'm.place' : 'm.measure'),
  task(item) {
    const lv = item.level;
    if (item.skill === 'm.place') { if (lv === 0) return planks(int(21, 99), false); if (lv === 1 || lv === 2) return planks(int(112, 480), true); }
    if (item.skill === 'm.measure') { if (lv === 0) return ruler(); if (lv === 1) return longer(); }
    return null;
  },
  reward(g, c, first) { g.player.skills.add('crafting', first ? 10 : 4, g.player.xpBonus); if (first) g.player.add('coins', 2); },
};

// the creek and the gap, drawn to scale: planks laid from the left bank
function creek(el, gap, scale) {
  el.innerHTML = `<div class="br-scene"><div class="br-bank l"></div><div class="br-gap" style="--w:${gap * scale}px"><div class="br-water"></div><div class="br-planks"></div><div class="br-mark"></div></div><div class="br-bank r"></div></div><div class="br-run"></div>`;
  return { planks: el.querySelector('.br-planks'), run: el.querySelector('.br-run'), gapEl: el.querySelector('.br-gap') };
}

function planks(gap, hundreds) {
  const H = Math.floor(gap / 100), Tn = Math.floor((gap % 100) / 10), O = gap % 10;
  const scale = Math.min(5.6, 520 / gap);
  return {
    key: `bridge:planks:${gap}`, answer: gap, go: '🔨 Nail them down',
    say: `The gap in the footbridge is ${gap} hands long. ${hundreds ? 'We have giant planks of 100, long planks of 10 and little ones of 1.' : 'We have long planks of 10 and little ones of 1.'} Cover it exactly!`,
    hints: hundreds
      ? [`Use the biggest planks first, then the 10s, then the 1s.`, `${gap} is ${H} hundred${H === 1 ? '' : 's'}, ${Tn} ten${Tn === 1 ? '' : 's'} and ${O} one${O === 1 ? '' : 's'}.`, `${H} giant, ${Tn} long and ${O} little planks: ${H * 100} + ${Tn * 10} + ${O} = ${gap}.`]
      : [`Lay the long planks first, then fill the rest with little ones.`, `${gap} is ${Tn} tens and ${O} ones.`, `${Tn} long planks and ${O} little ones: ${Tn * 10} + ${O} = ${gap}.`],
    react: (v) => (v < gap ? 'There’s still a gap! Somebody’s going to fall in the creek.' : 'Too long! It sticks out past the bank.'),
    thanks: 'Solid as a rock. Thank you!',
    mount(el) {
      const c = creek(el, gap, scale);
      let laid = [], help = false;
      el.insertAdjacentHTML('beforeend', `<div class="br-act">${hundreds ? '<button data-p="100">+ giant plank (100)</button>' : ''}<button data-p="10">+ long plank (10)</button><button data-p="1">+ little plank (1)</button><button data-p="-1">↶ Undo</button></div>`);
      const sum = () => laid.reduce((a, b) => a + b, 0);
      const draw = () => {
        c.planks.innerHTML = laid.map((p) => `<i class="br-p p${p}" style="--w:${p * scale}px"></i>`).join('');
        const h = laid.filter((p) => p === 100).length, t = laid.filter((p) => p === 10).length, o = laid.filter((p) => p === 1).length;
        c.run.textContent = help ? `${hundreds ? `${h} hundred${h === 1 ? '' : 's'} + ` : ''}${t} ten${t === 1 ? '' : 's'} + ${o} one${o === 1 ? '' : 's'} = ${sum()}` : `${laid.length} plank${laid.length === 1 ? '' : 's'} laid`;
        c.gapEl.classList.toggle('over', sum() > gap);
      };
      el.querySelectorAll('.br-act button').forEach((b) => (b.onclick = () => { const p = +b.dataset.p; if (p < 0) laid.pop(); else if (laid.length < 40) laid.push(p); draw(); }));
      draw();
      return {
        value: () => (laid.length ? sum() : null),
        help: (on) => { help = on; draw(); },
        solve: (done) => { laid = []; help = true; const seq = [...Array(H).fill(100), ...Array(Tn).fill(10), ...Array(O).fill(1)]; let k = 0; const step = () => { if (k >= seq.length) return done(); laid.push(seq[k++]); draw(); setTimeout(step, 300); }; draw(); setTimeout(step, 300); },
        celebrate: () => c.gapEl.classList.add('done'),
      };
    },
  };
}

function ruler() {
  const gap = int(4, 14), scale = 36;
  return {
    key: `bridge:ruler:${gap}`, answer: gap, keypad: true, unit: 'hands', slateLabel: 'The gap is',
    say: 'Before we cut a plank, we measure. How long is the gap? Read it off the ruler.',
    hints: ['Start at 0 on the left bank.', 'Look where the right bank lines up with the ruler.', `It lines up with ${gap}: the gap is ${gap} hands.`],
    react: (v) => (v < gap ? 'A plank that short would fall right in!' : 'Hmm, measure again from the 0.'),
    mount(el) {
      const c = creek(el, gap, scale);
      el.insertAdjacentHTML('beforeend', `<div class="br-ruler" style="--s:${scale}px">${Array.from({ length: 16 }, (_, i) => `<i style="--i:${i}"><b>${i}</b></i>`).join('')}</div>`);
      return { help: () => { c.gapEl.classList.add('show-end'); }, solve: (done) => { c.gapEl.classList.add('show-end'); c.run.textContent = `0 … ${gap}`; done(); } };
    },
  };
}

function longer() {
  const gap = int(30, 80), have = int(12, gap - 8), need = gap - have, scale = Math.min(6, 520 / gap);
  return {
    key: `bridge:longer:${gap}-${have}`, answer: need, keypad: true, unit: 'hands', slateLabel: 'Cut a piece this long',
    say: `This old plank is ${have} hands long, but the gap is ${gap}. How much longer does the new piece need to be?`,
    hints: ['Count up from the plank to the far bank.', `From ${have} up to ${gap}. Try jumping to the next ten first.`, `${gap} − ${have} = ${need} hands.`],
    react: (v) => (v < need ? 'Still a gap at the end!' : 'That piece would stick out past the bank.'),
    mount(el) {
      const c = creek(el, gap, scale);
      c.planks.innerHTML = `<i class="br-p p10" style="--w:${have * scale}px"><b>${have}</b></i><i class="br-need" style="--w:${need * scale}px"></i>`;
      c.run.textContent = `Gap: ${gap} hands`;
      return {
        help: () => { c.planks.querySelector('.br-need').classList.add('show'); c.run.textContent = `${have} … up to ${gap}`; },
        solve: (done) => { const n = c.planks.querySelector('.br-need'); n.classList.add('show', 'fill'); n.innerHTML = `<b>${need}</b>`; done(); },
      };
    },
  };
}
