// The family kitchen (the stove in the family home): cook a real recipe with your hands, run by the workshop engine.
// Pick a recipe (scrambled eggs, pancakes, grilled cheese, hot cocoa), then four steps, each one a real problem
// from the child's own skills at their own level, turned into kitchen work:
//   1 GATHER  crack the eggs / scoop the flour / lay out the cheese: counting (K), putting together and taking away
//             (K), groups of ("2 eggs for each of 4 plates", grades 2-3)
//   2 MIX     whisk N times, counting (K); fill the measuring cup to 3/4 (fractions, grade 3); pour 250 mL (3.2)
//   3 COOK    the pan: heat knob, stir, take it off at just the right moment (everyone, never graded), then for
//             grade 2+ a "materials and heat" question about what just happened in the pan (2.3.1, 2.3.2, 2.3.4)
//   4 SERVE   one on each plate (K, one-to-one), which plate has more (K), cut it into equal shares (2.G.3),
//             deal a stack out fairly (division)
// A step nobody's skills cover (grown-ups, or a skill out of reach) is the same work as practice, not graded.
// The dish goes in your pack. Skye reads every instruction aloud, so pre-readers cook too.
import { stageId } from '../stage.js';
// Y: a young cook (kindergarten / 1st grade, the Age Rules doc): every instruction 8 words or fewer and spoken,
// one big button at a time, no heat bar (the stove is turn on, stir, done), Skye nudges if nothing happens.
let Y = false;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export const RECIPES = {
  eggs: {
    id: 'eggs', name: 'Scrambled eggs', icon: '🍳', blurb: 'Crack, whisk, scramble!',
    ing: { one: 'egg', many: 'eggs', icon: '🥚', verb: 'Crack', done: '🟡' },
    mix: { tool: 'whisk', verb: 'Whisk', liquid: 'milk' },
    cook: { food: 'eggs', raw: 'runny', done: 'fluffy and yellow', icon: '🍳', c0: '#f7e27a', c1: '#f2c94c', c2: '#9a6a2a' },
    serve: { one: 'scoop of eggs', many: 'scoops of eggs', icon: '🍳', shape: 'circle', thing: 'the eggs' },
    food: 'scrambled_eggs',
    change: { q: 'Heat turned our runny eggs fluffy and firm. If they cool down, will they turn back into runny eggs?', a: 'No. Cooking changed them for good.', w: ['Yes, they turn runny again when they cool.', 'Yes, if we put them in the fridge.'] },
  },
  pancakes: {
    id: 'pancakes', name: 'Pancakes', icon: '🥞', blurb: 'Fluffy stacks with syrup',
    ing: { one: 'scoop of flour', many: 'scoops of flour', icon: '🌾', verb: 'Scoop', done: '⚪' },
    mix: { tool: 'spoon', verb: 'Stir', liquid: 'milk' },
    cook: { food: 'pancake', raw: 'gooey', done: 'golden brown', icon: '🥞', c0: '#f3e6c4', c1: '#d9a05a', c2: '#6a4020' },
    serve: { one: 'pancake', many: 'pancakes', icon: '🥞', shape: 'circle', thing: 'the big pancake' },
    food: 'pancakes',
    change: { q: 'Heat turned our gooey batter into a soft pancake. Can the pancake ever turn back into batter?', a: 'No. Cooking changed it for good.', w: ['Yes, if it cools down.', 'Yes, if we add water.'] },
  },
  grilled: {
    id: 'grilled', name: 'Grilled cheese', icon: '🧀', blurb: 'Melty, crunchy, yum',
    ing: { one: 'slice of cheese', many: 'slices of cheese', icon: '🧀', verb: 'Add', done: '🟨' },
    mix: { tool: 'butter knife', verb: 'Spread butter', liquid: 'melted butter' },
    cook: { food: 'sandwich', raw: 'cold and pale', done: 'golden and melty', icon: '🥪', c0: '#f3e6c4', c1: '#e0a850', c2: '#5a3818' },
    serve: { one: 'half sandwich', many: 'half sandwiches', icon: '🥪', shape: 'square', thing: 'the sandwich' },
    food: 'grilled_cheese',
    change: { q: 'The cheese melted in the hot pan. What happens when it cools down?', a: 'It gets firm again.', w: ['It turns back into milk.', 'It stays runny forever.'] },
  },
  cocoa: {
    id: 'cocoa', name: 'Hot cocoa', icon: '☕', blurb: 'Warm and chocolatey',
    ing: { one: 'scoop of cocoa', many: 'scoops of cocoa', icon: '🍫', verb: 'Scoop', done: '🟤' },
    mix: { tool: 'spoon', verb: 'Stir', liquid: 'milk' },
    cook: { food: 'cocoa', raw: 'cold', done: 'warm and steamy', icon: '☕', c0: '#c8a888', c1: '#8a5a3a', c2: '#3a2010', liquid: true },
    serve: { one: 'mug', many: 'mugs', icon: '☕', shape: 'circle', thing: 'the cocoa' },
    food: 'hot_cocoa',
    change: { q: 'The chocolate melted into the hot milk. If you put a bar of chocolate in the fridge after it melts, what happens?', a: 'It gets hard again.', w: ['It turns into milk.', 'It stays melted forever.'] },
  },
};
export const DISHES = {
  scrambled_eggs: { name: 'Scrambled eggs', icon: '🍳', value: 10, heal: 12 },
  pancakes: { name: 'Pancakes', icon: '🥞', value: 12, heal: 14 },
  grilled_cheese: { name: 'Grilled cheese', icon: '🥪', value: 12, heal: 14 },
  hot_cocoa: { name: 'Hot cocoa', icon: '☕', value: 8, heal: 10 },
};

// which skill each step can be, and the levels its hands-on work covers (highest-priority first)
const STAGES = [
  { id: 'gather', skills: { 'k.count': [0, 1, 2, 3], 'k.addsub': [0, 1], 'm.multdiv': [0, 1, 2] } },
  { id: 'mix', skills: { 'k.count': [0, 1, 2], 'm.fractions': [1, 2, 3, 4], 'm.measure': [4] } },
  { id: 'cook', skills: { 's.matter': [0, 1, 2] } },
  { id: 'serve', skills: { 'k.count': [0, 1], 'k.compare': [0, 1], 'm.fractions': [0], 'm.multdiv': [3] } },
];

export const KITCHEN = {
  id: 'kitchen', icon: '🍳', unit: 'Step', recipe: RECIPES.eggs,
  skills: ['k.count', 'k.addsub', 'k.compare', 'm.fractions', 'm.measure', 'm.multdiv', 's.matter'],
  title() { return `Cooking: ${this.recipe.name}`; },
  // each step picks a skill it can turn into kitchen work, from the child's own band and level
  item(L, i) {
    const st = STAGES[i] || STAGES[0];
    if (this.adult) return { skill: null, stage: st.id };
    const fits = Object.entries(st.skills).filter(([s, lv]) => { try { return L.inBand(s) && lv.includes(L.sk(s).lvl); } catch { return false; } }).map(([s]) => s);
    if (!fits.length) return { skill: null, stage: st.id };
    const it = L.next(pick(fits));
    it.stage = st.id;
    return it;
  },
  task(item) {
    const R = this.recipe, st = item.stage, s = item.skill, lv = item.level;
    if (st === 'gather') {
      if (s === 'k.count' && lv === 3) return matchCount(R);
      if (s === 'k.count') return crack(R, lv);
      if (s === 'k.addsub') return lv === 0 ? together(R) : takeAway(R);
      if (s === 'm.multdiv') return groups(R, lv);
      return crack(R, 1, true);
    }
    if (st === 'mix') {
      if (s === 'k.count') return whisk(R, lv);
      if (s === 'm.fractions') return cup(R, lv);
      if (s === 'm.measure') return beaker(R);
      return whisk(R, 1, true);
    }
    if (st === 'cook') return Y ? kidPan(R) : pan(R, s === 's.matter' ? lv : null);
    if (st === 'serve') {
      if (s === 'k.count') return plates(R, lv);
      if (s === 'k.compare') return compare(R, lv);
      if (s === 'm.fractions') return cut(R);
      if (s === 'm.multdiv') return deal(R);
      return plates(R, 0, true);
    }
    return null;
  },
  reward(g, c, first) { g.player.skills?.add?.('cooking', first ? 10 : 5, g.player.xpBonus); },
  finished(g) {
    const R = this.recipe, d = DISHES[R.food];
    g.player.add(R.food, 2);
    g.player.skills?.add?.('cooking', 25, g.player.xpBonus);
    g.hud.chat(`${d.icon} You made ${R.name.toLowerCase()}! Two servings went in your pack.`, 'good');
    g.hud.showBanner?.(`${d.icon} ${R.name}`, 'Made from scratch in the family kitchen');
    g.guide?.say?.(pick([`Yum! You cooked ${R.name.toLowerCase()} all by yourself. I'm so proud of you!`, `That smells amazing! Real chef work.`, `Mmm! Best ${R.name.toLowerCase()} in the whole valley!`]), { hold: 6000, now: true });
  },
};

// ---------------------------------------------------------------- the recipe picker (from the stove)
export function openKitchen(g) {
  if (g.workshop?.active) return;
  const ui = g.ui;
  ui.openModal('kitchen', `<div class="mhead">🍳 What should we make?<button class="x" title="Close (Esc)">✕</button></div>
    <div class="kt-menu">${Object.values(RECIPES).map((r) => `<button class="kt-card" data-r="${r.id}" data-say="${esc(r.name)}"><span class="kt-big">${r.icon}</span><b>${esc(r.name)}</b><small>${esc(r.blurb)}</small></button>`).join('')}</div>
    <div class="kt-foot">Cook it step by step. It goes in your pack when it's done!</div>`);
  g.guide?.say?.('What should we make? Pick one!', { hold: 4000, now: true });
  ui.modalEl.querySelectorAll('.kt-card').forEach((b) => (b.onclick = () => {
    ui.closeModal();
    KITCHEN.recipe = RECIPES[b.dataset.r];
    KITCHEN.adult = !!g.adventure;
    Y = !g.adventure && ['pre', 'early'].includes(stageId(g.profile));
    g.workshop.start({ kind: 'kitchen', count: 4, ctx: 'kitchen' });
  }));
}

// ---------------------------------------------------------------- shared bits
function numberCards(el, n, hi = 10) {
  // big numeral cards; returns a getter for the chosen one
  let chosen = null;
  const nums = shuffle([...new Set([n, Math.max(0, n - 1), n + 1, Math.max(0, n - 2), Math.min(hi + 2, n + 2)])]).slice(0, 4);
  if (!nums.includes(n)) nums[0] = n;
  const box = document.createElement('div'); box.className = 'kt-nums';
  box.innerHTML = shuffle(nums).map((x) => `<button data-n="${x}" data-say="${x}">${x}</button>`).join('');
  el.appendChild(box);
  box.querySelectorAll('button').forEach((b) => (b.onclick = () => { chosen = +b.dataset.n; box.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); }));
  return { get: () => chosen, show: (on) => box.classList.toggle('hidden', !on), set: (v) => { chosen = v; box.querySelectorAll('button').forEach((x) => x.classList.toggle('on', +x.dataset.n === v)); } };
}
const speakTask = (t) => ({ ...t, speak: t.say });

// ---------------------------------------------------------------- 1 GATHER
// crack N eggs (or scoop N scoops) into the bowl: count as you go
function crack(R, lv, practice = false) {
  const I = R.ing, n = practice ? int(2, 4) : lv === 0 ? int(2, 5) : lv === 1 ? int(4, 10) : int(11, 20);
  const extra = Math.max(3, Math.ceil(n * 0.4));
  return speakTask({
    key: `kt:crack:${n}`, answer: n, practice, go: '🥣 That’s enough',
    say: Y ? `${I.verb} ${n} ${n === 1 ? I.one : I.many}!` : `${I.verb} ${plural(n, I.one, I.many)} into the bowl!`,
    hints: Y ? ['Tap one at a time. Count out loud!', `Stop when you say ${n}.`, `${n}! Let’s count together.`] : [`Count out loud as you go: one, two, three… Stop at ${n}.`, `Look in the bowl and count them. Is it ${n}?`, `${n} ${I.many}. Let’s count them together.`],
    react: (v) => (v < n ? `We need more! The recipe says ${n}.` : `Oops, that’s too many! Take some out.`),
    thanks: pick(['Perfect amount!', 'Just right for the recipe!']),
    mount(el) { return bowlUI(el, I, n + extra, 0, n); },
  });
}
// a bowl + a pile to take from; value = how many are in the bowl
function bowlUI(el, I, have, start, target, opts = {}) {
  let inBowl = start, left = have, help = false;
  el.innerHTML = `<div class="kt-row"><div class="kt-pile"><small>${opts.pileLabel || 'Tap to ' + I.verb.toLowerCase()}</small><div class="kt-items"></div></div>
    <div class="kt-bowl"><small>${opts.bowlLabel || 'Bowl'}</small><div class="kt-in"></div><i class="kt-run"></i></div></div>
    <div class="ws-act kt-act"><button data-a="out">↩ Take one out</button></div>`;
  const draw = () => {
    el.querySelector('.kt-items').innerHTML = Array.from({ length: left }, (_, i) => `<button class="kt-it" data-i="${i}">${I.icon}</button>`).join('') || '<span class="kt-empty">all gone!</span>';
    el.querySelector('.kt-in').innerHTML = Array.from({ length: inBowl }, (_, i) => `<span class="kt-drop" style="--r:${(i * 47) % 360}deg">${I.done || I.icon}</span>`).join('');
    el.querySelector('.kt-run').textContent = help ? `${inBowl} in the bowl` : '';
    el.querySelectorAll('.kt-it').forEach((b) => (b.onclick = () => { if (left <= 0) return; left--; inBowl++; opts.onAdd?.(); draw(); }));
  };
  el.querySelector('[data-a="out"]').onclick = () => { if (inBowl > start) { inBowl--; left++; draw(); } };
  draw();
  return {
    value: () => inBowl - (opts.countAll ? 0 : start),
    help: (on) => { help = on; draw(); },
    solve: (done) => { inBowl = start; left = have; help = true; draw(); const step = () => { if (inBowl - start >= target) return done(); inBowl++; left--; draw(); setTimeout(step, 420); }; setTimeout(step, 300); },
    get inBowl() { return inBowl; },
  };
}
// K.CC.3: how many eggs are in the bowl? pick the number
function matchCount(R) {
  const I = R.ing, n = int(5, 15);
  return speakTask({
    key: `kt:match:${n}`, answer: n,
    say: Y ? `How many ${I.many}? Tap the number!` : `How many ${I.many} are in the bowl? Count them, then tap the number!`,
    hints: ['Touch each one as you count it, so you don’t count one twice.', `Count again slowly. Then find that number.`, `There are ${n}.`],
    react: () => 'Hmm, count them again carefully.',
    mount(el) {
      el.innerHTML = `<div class="kt-row"><div class="kt-bowl big"><small>Bowl</small><div class="kt-in">${Array.from({ length: n }, (_, i) => `<span class="kt-drop" style="--r:${(i * 47) % 360}deg">${I.icon}</span>`).join('')}</div></div></div>`;
      const nc = numberCards(el, n, 20);
      return { value: nc.get, solve: (done) => { nc.set(n); setTimeout(done, 400); } };
    },
  });
}
// K.OA (put together within 5): a in the bowl, b more go in: how many now?
function together(R) {
  const I = R.ing, a = int(1, 3), b = int(1, 5 - a);
  return speakTask({
    key: `kt:plus:${a}+${b}`, answer: a + b,
    say: Y ? `${a} in the bowl. ${I.verb} ${b} more! How many now?` : `There ${a === 1 ? 'is' : 'are'} ${plural(a, I.one, I.many)} in the bowl. ${I.verb} ${b} more. How many are in the bowl now? Tap the number!`,
    hints: [`${I.verb} the ${b} into the bowl, then count everything in the bowl.`, `${a} and ${b} more. Count on from ${a}: ${Array.from({ length: b }, (_, i) => a + i + 1).join(', ')}.`, `${a} and ${b} make ${a + b}.`],
    react: () => 'Count everything in the bowl again.',
    mount(el) {
      const ui = bowlUI(el, I, b, a, b, { countAll: true });
      const nc = numberCards(el, a + b);
      return { value: nc.get, help: ui.help, solve: (done) => ui.solve(() => { nc.set(a + b); done(); }) };
    },
  });
}
// K.OA (take away within 5): the carton has n; crack k; how many are left?
function takeAway(R) {
  const I = R.ing, n = int(3, 5), k = int(1, n - 1);
  return speakTask({
    key: `kt:minus:${n}-${k}`, answer: n - k,
    say: Y ? `We have ${n}. ${I.verb} ${k}. How many left?` : `We have ${plural(n, I.one, I.many)}. ${I.verb} ${k} into the bowl. How many are left over? Tap the number!`,
    hints: [`${I.verb} ${k} into the bowl. Then count the ones that are left.`, `${n} take away ${k}. Count what’s still on the counter.`, `${n} take away ${k} is ${n - k}.`],
    react: () => 'Count the ones still on the counter.',
    mount(el) {
      const ui = bowlUI(el, I, n, 0, k, { pileLabel: 'On the counter' });
      const nc = numberCards(el, n - k, 5);
      return { value: nc.get, help: ui.help, solve: (done) => ui.solve(() => { nc.set(n - k); done(); }) };
    },
  });
}
// groups of (2.OA / 3.OA): each person gets e, cooking for p people
function groups(R, lv) {
  const I = R.ing, p = int(2, lv === 0 ? 4 : 5), e = lv === 0 ? pick([2, 5]) : int(2, lv === 1 ? 4 : 6), n = p * e;
  return speakTask({
    key: `kt:groups:${p}x${e}`, answer: n, go: '🥣 That’s enough',
    say: `Each person needs ${plural(e, I.one, I.many)}, and we’re cooking for ${p} people. ${I.verb} just enough into the bowl!`,
    hints: [`${p} people, ${e} for each person. That’s ${p} groups of ${e}.`, `Count by ${e}s, once for each person: ${Array.from({ length: p }, (_, i) => (i + 1) * e).join(', ')}.`, `${p} × ${e} = ${n}.`],
    react: (v) => (v < n ? `Not enough! Somebody would go hungry.` : `That’s too many. We’d have extra!`),
    mount(el) {
      const ui = bowlUI(el, I, n + e + 2, 0, n);
      const people = document.createElement('div'); people.className = 'kt-people';
      people.innerHTML = Array.from({ length: p }, () => `<span>🧑<i>${e}</i></span>`).join('');
      el.prepend(people);
      return ui;
    },
  });
}

// ---------------------------------------------------------------- 2 MIX
function whisk(R, lv, practice = false) {
  const M = R.mix, n = practice ? 5 : lv === 0 ? int(3, 5) : lv === 1 ? int(6, 10) : int(11, 15);
  return speakTask({
    key: `kt:whisk:${n}`, answer: n, practice, go: '✔ All mixed',
    say: Y ? `${M.verb.split(' ')[0]} ${n} times! Count out loud!` : `${M.verb} ${n} times! Count each one out loud.`,
    hints: ['Say a number every time you tap.', `Keep going until you say ${n}.`, `${n} times. Let’s count together.`],
    react: (v) => (v < n ? `Keep going! ${M.verb} ${n} times.` : `Whoa, that’s more than ${n}!`),
    mount(el) {
      let k = 0, help = false;
      el.innerHTML = `<div class="kt-row"><div class="kt-mixbowl"><div class="kt-swirl"></div><span class="kt-tool">${M.tool === 'whisk' ? '🥢' : M.tool === 'butter knife' ? '🔪' : '🥄'}</span></div>
        <div class="kt-tally"></div></div><div class="ws-act kt-act"><button data-a="go" class="kt-bigbtn">🌀 ${esc(M.verb)}!</button><button data-a="redo">↺ Start over</button></div>`;
      const sw = el.querySelector('.kt-swirl'), draw = () => { el.querySelector('.kt-tally').innerHTML = help ? Array.from({ length: k }, (_, i) => `<i class="${(i + 1) % 5 === 0 ? 'five' : ''}"></i>`).join('') + `<b>${k}</b>` : ''; };
      el.querySelector('[data-a="go"]').onclick = () => { k++; sw.classList.remove('spin'); void sw.offsetWidth; sw.classList.add('spin'); draw(); };
      el.querySelector('[data-a="redo"]').onclick = () => { k = 0; draw(); };
      draw();
      return { value: () => k, help: (on) => { help = on; draw(); }, solve: (done) => { k = 0; help = true; const step = () => { if (k >= n) return done(); k++; sw.classList.remove('spin'); void sw.offsetWidth; sw.classList.add('spin'); draw(); setTimeout(step, 380); }; setTimeout(step, 300); } };
    },
  });
}
// fill the measuring cup to a/b (fractions); lv 4: the recipe says 1/2 or 3/4 but the scoop is 1/4 or 1/8
function cup(R, lv) {
  const liq = R.mix.liquid;
  let a, b, scoop = null;
  if (lv === 1) { b = pick([2, 3, 4]); a = 1; }
  else if (lv === 4) { const t = pick([[1, 2], [3, 4], [1, 2]]); b = pick(t[1] === 4 ? [8] : [4, 8]); scoop = b; a = (t[0] * b) / t[1]; }
  else { b = pick([3, 4, 6, 8]); a = int(1, b - 1); }
  const target = lv === 4 ? `${a * 2 === b ? '1/2' : '3/4'}` : `${a}/${b}`;
  return speakTask({
    key: `kt:cup:${a}/${b}`, answer: a, go: '🥛 Pour it in',
    say: scoop ? `The recipe needs ${target} cup of ${liq}, but our only scoop holds 1/${b} cup. Scoop until the cup has ${target} cup!` : `The recipe needs ${a}/${b} cup of ${liq}. Fill the measuring cup to ${a}/${b}!`,
    hints: scoop ? [`Each scoop is 1/${b} of a cup. How many of those make ${target}?`, `${target} is the same as ${a}/${b}.`, `${a} scoops of 1/${b} make ${target} cup.`] : [`The cup has ${b} equal parts. Each part is 1/${b} cup.`, `${a}/${b} means ${a} of the ${b} equal parts.`, `Fill ${a} parts out of ${b}.`],
    react: (v) => (v < a ? 'Not quite enough yet.' : 'Too much! It’s over the line.'),
    mount(el) {
      let k = 0, help = false;
      el.innerHTML = `<div class="kt-row"><div class="kt-cup"><div class="kt-fill"></div>${Array.from({ length: b - 1 }, (_, i) => `<i style="bottom:${((i + 1) / b) * 100}%"><em>${help ? '' : ''}</em></i>`).join('')}<b>1 cup</b></div>
        <div class="kt-cupread"></div></div><div class="ws-act kt-act"><button data-a="1" class="kt-bigbtn">🥛 ${scoop ? `Add a 1/${b} scoop` : `Pour 1/${b} cup`}</button><button data-a="-1">↩ Pour some back</button></div>`;
      const draw = () => { el.querySelector('.kt-fill').style.height = `${(k / b) * 100}%`; el.querySelector('.kt-cupread').textContent = help ? `${k}/${b} cup${scoop ? ` (${k} scoop${k === 1 ? '' : 's'})` : ''}` : (scoop ? `${k} scoop${k === 1 ? '' : 's'}` : ''); el.querySelectorAll('.kt-cup i').forEach((m, i) => (m.dataset.l = help ? `${i + 1}/${b}` : '')); };
      el.querySelectorAll('[data-a]').forEach((bt) => (bt.onclick = () => { k = Math.max(0, Math.min(b, k + +bt.dataset.a)); draw(); }));
      draw();
      return { value: () => k, help: (on) => { help = on; draw(); }, solve: (done) => { k = 0; help = true; draw(); const step = () => { if (k >= a) return done(); k++; draw(); setTimeout(step, 450); }; setTimeout(step, 300); } };
    },
  });
}
// pour mL into a measuring jug (3.MD.2)
function beaker(R) {
  const t = pick([150, 200, 250, 300, 350, 400]);
  return speakTask({
    key: `kt:ml:${t}`, answer: t, go: '🥛 Pour it in',
    say: `Pour ${t} milliliters of ${R.mix.liquid} into the jug. Watch the lines!`,
    hints: ['Each line on the jug is 50 milliliters.', `Count up by 50s: 50, 100, 150… until ${t}.`, `${t} mL is ${t / 50} lines up.`],
    react: (v) => (v < t ? 'A little more.' : 'Too much! Pour some back.'),
    mount(el) {
      let v = 0;
      el.innerHTML = `<div class="kt-row"><div class="kt-cup jug"><div class="kt-fill"></div>${Array.from({ length: 9 }, (_, i) => `<i style="bottom:${((i + 1) / 10) * 100}%" data-l="${(i + 1) * 50}"></i>`).join('')}<b>500 mL</b></div><div class="kt-cupread"></div></div>
        <div class="ws-act kt-act"><button data-a="50" class="kt-bigbtn">🥛 Pour 50 mL</button><button data-a="-50">↩ Pour 50 back</button></div>`;
      const draw = () => { el.querySelector('.kt-fill').style.height = `${(v / 500) * 100}%`; el.querySelector('.kt-cupread').textContent = `${v} mL`; };
      el.querySelectorAll('[data-a]').forEach((bt) => (bt.onclick = () => { v = Math.max(0, Math.min(500, v + +bt.dataset.a)); draw(); }));
      draw();
      return { value: () => v, solve: (done) => { v = 0; draw(); const step = () => { if (v >= t) return done(); v += 50; draw(); setTimeout(step, 350); }; setTimeout(step, 300); } };
    },
  });
}

// ---------------------------------------------------------------- 3 COOK: the pan (everyone), then the science
function pan(R, lv) {
  const K = R.cook, Q = lv == null ? null : lv === 2 ? R.change : lv === 1 ? MATERIAL[0] : MATERIAL[1];
  const opts = Q ? shuffle([Q.a, ...Q.w]) : null;
  return {
    key: `kt:cook:${R.id}:${lv ?? 'p'}`, practice: !Q, answer: Q ? opts.indexOf(Q.a) : 1, go: Q ? '✔ That’s my answer' : '🍽 Next',
    say: `Turn on the heat. ${K.liquid ? 'Stir it' : 'Stir it so it doesn’t stick'}. When it looks ${K.done}, take it off the heat!`,
    speak: `Turn on the heat. Stir it so it doesn't stick. When it looks ${K.done}, take it off the heat!`,
    hints: Q ? ['Think about what the heat did in the pan.', 'Some changes can go back, and some can’t.', `${Q.a}`] : ['Medium heat is safest.', 'Watch the color change.', 'Take it off when the bar is in the green.'],
    empty: 'First cook it, then answer the question!',
    react: () => 'Hmm, think about it again.',
    thanks: Q ? pick(['You’re a real kitchen scientist!', 'Exactly right!']) : pick(['Looks delicious!', 'Chef’s kiss!']),
    mount(el, { g }) {
      let heat = 0, doneness = 0, lastStir = 0, off = false, chosen = null, t = 0, result = '';
      el.innerHTML = `<div class="kt-row"><div class="kt-stove"><div class="kt-pan ${K.liquid ? 'pot' : ''}"><div class="kt-food">${K.icon}</div><div class="kt-steam"><i></i><i></i><i></i></div><div class="kt-sizzle"></div></div>
          <div class="kt-flame"></div></div>
        <div class="kt-gauge"><small>${esc(K.raw)} → ${esc(K.done)}</small><div class="kt-bar"><i class="zone"></i><b></b></div><div class="kt-status">The stove is off.</div></div></div>
        <div class="ws-act kt-act"><button data-h="1">🔥 Low</button><button data-h="2">🔥🔥 Medium</button><button data-h="3">🔥🔥🔥 High</button><button data-a="stir">🥄 Stir!</button><button data-a="off" class="kt-bigbtn">🍽 Take it off the heat</button></div>
        <div class="kt-q hidden"></div>`;
      const q = (s) => el.querySelector(s);
      const food = q('.kt-food'), bar = q('.kt-bar b'), status = q('.kt-status'), flame = q('.kt-flame'), pann = q('.kt-pan');
      const color = () => { const d = Math.min(1.2, doneness / 100); const c = d < 0.75 ? mix(K.c0, K.c1, d / 0.75) : mix(K.c1, K.c2, Math.min(1, (d - 0.75) / 0.45)); food.style.filter = `drop-shadow(0 0 0 ${c})`; pann.style.setProperty('--food', c); };
      const say = (s) => { status.textContent = s; };
      el.querySelectorAll('[data-h]').forEach((b) => (b.onclick = () => { if (off) return; heat = +b.dataset.h; el.querySelectorAll('[data-h]').forEach((x) => x.classList.toggle('on', x === b)); flame.dataset.h = heat; g.hud.sfx?.('blip'); }));
      q('[data-a="stir"]').onclick = () => { if (off) return; lastStir = t; food.classList.remove('stir'); void food.offsetWidth; food.classList.add('stir'); };
      q('[data-a="off"]').onclick = () => {
        if (off) return;
        if (doneness < 55) { say(`Still ${K.raw}! Give it a little longer.`); g.guide?.say?.(`Not yet! It's still ${K.raw}. Keep cooking.`, { hold: 3000, now: true }); return; }
        off = true; heat = 0; flame.dataset.h = 0;
        result = doneness <= 95 ? 'perfect' : 'crispy';
        say(result === 'perfect' ? `Perfect! ${K.done[0].toUpperCase() + K.done.slice(1)}.` : 'A little crispy… but still yummy!');
        pann.classList.add('done');
        if (Q) {
          const box = q('.kt-q'); box.classList.remove('hidden');
          box.innerHTML = `<div class="ws-note">${esc(Q.q)}</div><div class="ws-choices">${opts.map((o, i) => `<button data-i="${i}" data-say="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
          box.querySelectorAll('button').forEach((b) => (b.onclick = () => { chosen = +b.dataset.i; box.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); }));
          g.guide?.say?.(Q.q, { hold: 8000, now: true });
        }
      };
      const tick = setInterval(() => {
        if (!el.isConnected) return clearInterval(tick);
        t += 0.1;
        if (off) return;
        const rate = [0, 5, 10, 19][heat];
        doneness += rate * 0.1;
        // hot and not stirred: it sticks and browns faster
        const stuck = heat >= 2 && t - lastStir > (K.liquid ? 4 : 3);
        if (stuck) doneness += heat * 0.25;
        pann.classList.toggle('hot', heat > 0); pann.classList.toggle('stuck', stuck);
        bar.style.left = `${Math.min(100, doneness / 1.2)}%`;
        color();
        if (heat === 0) say(doneness > 0 ? 'The heat is off.' : 'The stove is off. Turn on the heat!');
        else if (stuck) say(K.liquid ? 'Bubbling up! Give it a stir!' : 'It’s sticking! Stir it!');
        else if (doneness < 55) say(`Cooking… still ${K.raw}.`);
        else if (doneness <= 95) say(`Looking ${K.done}! Take it off now!`);
        else say('Uh oh, it’s getting crispy!');
      }, 100);
      return {
        value: () => (!off ? null : Q ? chosen : 1),
        solve: (done) => { heat = 2; flame.dataset.h = 2; const run = setInterval(() => { lastStir = t; if (doneness >= 75 || !el.isConnected) { clearInterval(run); q('[data-a="off"]').click(); setTimeout(() => { if (Q) { chosen = opts.indexOf(Q.a); q(`.kt-q [data-i="${chosen}"]`)?.classList.add('on'); } done(); }, 500); } }, 120); },
        celebrate: () => pann.classList.add('yum'),
      };
    },
  };
}
// the young cook's stove: one big button at a time. Turn it on, stir until the stars fill up, and it's done
// (finishes by itself: no extra Done button to find)
function kidPan(R) {
  const K = R.cook, need = 5;
  return {
    key: `kt:cookk:${R.id}`, practice: true, answer: 1, auto: true,
    say: 'Turn on the stove!', speak: 'Turn on the stove!',
    hints: ['Tap the big fire button!', 'Now tap Stir!', 'Keep stirring!'],
    thanks: pick(['Yum! It looks perfect!', 'You cooked it! Great job!']),
    mount(el, { g }) {
      let st = 0, stirs = 0;
      el.innerHTML = `<div class="kt-row"><div class="kt-stove"><div class="kt-pan ${K.liquid ? 'pot' : ''}"><div class="kt-food">${K.icon}</div><div class="kt-steam"><i></i><i></i><i></i></div></div><div class="kt-flame"></div></div>
        <div class="kt-stars">${Array.from({ length: need }, () => '<i>☆</i>').join('')}</div></div><div class="ws-act kt-act"><button class="kt-bigbtn kt-k">🔥 Turn on the stove</button></div>`;
      const q = (s) => el.querySelector(s), btn = q('.kt-k'), pann = q('.kt-pan'), food = q('.kt-food'), flame = q('.kt-flame');
      const say = (t) => g.guide?.say?.(t, { hold: 3000, now: true });
      const tap = () => {
        if (st === 0) { st = 1; flame.dataset.h = 2; pann.classList.add('hot'); btn.textContent = '🥄 Stir!'; g.hud.sfx?.('blip'); say('Stir, stir, stir!'); return; }
        if (st !== 1) return;
        stirs++; food.classList.remove('stir'); void food.offsetWidth; food.classList.add('stir'); g.hud.sfx?.('blip');
        q('.kt-stars').innerHTML = Array.from({ length: need }, (_, i) => `<i class="${i < stirs ? 'on' : ''}">${i < stirs ? '★' : '☆'}</i>`).join('');
        pann.style.setProperty('--food', mix(K.c0, K.c1, stirs / need));
        if (stirs >= need) {
          st = 2; flame.dataset.h = 0; pann.classList.remove('hot'); pann.classList.add('done', 'yum'); btn.textContent = '🍽 It’s ready!'; btn.disabled = true;
          say('It’s ready! Yum!');
          setTimeout(() => { if (el.isConnected) g.workshop?.submit?.(); }, 1200);
        }
      };
      btn.onclick = tap;
      return { value: () => (st === 2 ? 1 : null), solve: (done) => { const run = setInterval(() => { if (!el.isConnected || st === 2) { clearInterval(run); done(); return; } tap(); }, 350); } };
    },
  };
}
const MATERIAL = [
  { q: 'The pan is really hot. Which spoon should we stir with?', a: 'A wooden spoon', w: ['A chocolate spoon', 'A paper spoon'] },          // 2.3.2 right material for the job
  { q: 'Which of these is soft and squishy?', a: 'A marshmallow', w: ['The frying pan', 'A metal spoon'] },                                  // 2.3.1 sort by properties
];
function mix(a, b, t) {
  const h = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)), A = h(a), B = h(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * Math.max(0, Math.min(1, t)))).join(',')})`;
}

// ---------------------------------------------------------------- 4 SERVE
// one on each plate (K.CC.4: one-to-one)
function plates(R, lv, practice = false) {
  const S = R.serve, n = practice ? 3 : lv === 0 ? int(2, 5) : int(4, 8);
  let state = [];
  return speakTask({
    key: `kt:plates:${n}`, answer: n, practice, go: '🍽 Dinner’s ready!',
    say: Y ? `One ${S.one} on each plate!` : `Put one ${S.one} on each plate!`,
    hints: ['Look at each plate. Does it have exactly one?', 'Tap a plate that’s still empty.', 'One for each plate, no more, no less.'],
    check: () => state.every((x) => x === 1),
    react: () => (state.some((x) => x > 1) ? 'Some plates have too many!' : 'Some plates are still empty!'),
    mount(el) {
      state = Array(n).fill(0);
      el.innerHTML = `<div class="kt-plates">${state.map((_, i) => `<button class="kt-plate" data-i="${i}"></button>`).join('')}</div><div class="ws-act kt-act"><button data-a="clear">↺ Clear the plates</button></div>`;
      const draw = () => el.querySelectorAll('.kt-plate').forEach((p, i) => (p.innerHTML = Array.from({ length: state[i] }, () => `<span>${S.icon}</span>`).join('')));
      el.querySelectorAll('.kt-plate').forEach((p) => (p.onclick = () => { state[+p.dataset.i] = Math.min(4, state[+p.dataset.i] + 1); draw(); }));
      el.querySelector('[data-a="clear"]').onclick = () => { state.fill(0); draw(); };
      return { value: () => state.reduce((a, b) => a + b, 0), solve: (done) => { state.fill(0); draw(); let i = 0; const step = () => { if (i >= n) return done(); state[i++] = 1; draw(); setTimeout(step, 350); }; setTimeout(step, 300); } };
    },
  });
}
// K.CC.6: which plate has more?
function compare(R, lv) {
  const S = R.serve, fewer = lv === 1 && Math.random() < 0.5;
  let a = int(1, 8), b = int(1, 8); while (a === b) b = int(1, 8);
  const ans = fewer ? (a < b ? 0 : 1) : (a > b ? 0 : 1), word = fewer ? 'FEWER' : 'MORE';
  const bits = '🫐';
  return speakTask({
    key: `kt:cmp:${a}v${b}:${word}`, answer: ans,
    say: Y ? `Which plate has ${word.toLowerCase()} blueberries?` : `Here’s a snack with the ${S.many}! Which plate has ${word.toLowerCase()} blueberries? Tap that plate.`,
    hints: ['Count the blueberries on each plate.', 'Match them up one by one. Which plate runs out first?', `This plate has ${word.toLowerCase()}.`],
    react: () => 'Count them again!',
    mount(el) {
      let chosen = null;
      el.innerHTML = `<div class="kt-plates two">${[a, b].map((n, i) => `<button class="kt-plate" data-i="${i}">${Array.from({ length: n }, () => `<span>${bits}</span>`).join('')}</button>`).join('')}</div>`;
      el.querySelectorAll('.kt-plate').forEach((p) => (p.onclick = () => { chosen = +p.dataset.i; el.querySelectorAll('.kt-plate').forEach((x) => x.classList.toggle('on', x === p)); }));
      return { value: () => chosen, solve: (done) => { chosen = ans; el.querySelectorAll('.kt-plate')[ans].classList.add('on'); setTimeout(done, 400); } };
    },
  });
}
// 2.G.3: cut it into equal shares for everyone
function cut(R) {
  const S = R.serve, p = pick([2, 3, 4]);
  const choices = shuffle([{ k: 2, eq: true }, { k: 3, eq: true }, { k: 4, eq: true }, { k: 2, eq: false }]);
  return speakTask({
    key: `kt:cut:${p}`, answer: p, go: '🔪 Cut it!',
    say: `There are ${p} of us. Pick the way to cut ${S.thing} so everyone gets an EQUAL piece!`,
    hints: ['Equal pieces are all the same size.', `We need ${p} pieces, all the same size.`, `${p} equal pieces: ${['', '', 'halves', 'thirds', 'fourths'][p]}.`],
    check: (v) => v === p,
    react: (v) => (v === -1 ? 'Those pieces aren’t the same size! Somebody gets a tiny piece.' : 'That’s not enough pieces for everyone, or too many!'),
    mount(el) {
      let chosen = null;
      el.innerHTML = `<div class="kt-people">${Array.from({ length: p }, () => '<span>🧑</span>').join('')}</div><div class="kt-cuts">${choices.map((c, i) => `<button data-i="${i}">${cutSVG(S.shape, c.k, c.eq)}<small>${c.eq ? `${c.k} equal pieces` : '2 pieces'}</small></button>`).join('')}</div>`;
      el.querySelectorAll('.kt-cuts button').forEach((b) => (b.onclick = () => { const c = choices[+b.dataset.i]; chosen = c.eq ? c.k : -1; el.querySelectorAll('.kt-cuts button').forEach((x) => x.classList.toggle('on', x === b)); }));
      return { value: () => chosen, solve: (done) => { const i = choices.findIndex((c) => c.eq && c.k === p); chosen = p; el.querySelectorAll('.kt-cuts button')[i].classList.add('on'); setTimeout(done, 400); } };
    },
  });
}
function cutSVG(shape, k, eq) {
  const lines = [];
  if (shape === 'square') {
    if (!eq) lines.push('M70 10 L70 90');
    else if (k === 2) lines.push('M50 10 L50 90');
    else if (k === 3) lines.push('M36.7 10 L36.7 90', 'M63.3 10 L63.3 90');
    else lines.push('M50 10 L50 90', 'M10 50 L90 50');
    return `<svg viewBox="0 0 100 100"><rect x="10" y="10" width="80" height="80" rx="8" fill="#e8b860" stroke="#9a6a2a" stroke-width="4"/>${lines.map((d) => `<path d="${d}" stroke="#5a3818" stroke-width="4"/>`).join('')}</svg>`;
  }
  if (!eq) lines.push('M72 14 L72 86');
  else for (let i = 0; i < k; i++) { const a = (i / k) * Math.PI * 2 - Math.PI / 2; lines.push(`M50 50 L${(50 + Math.cos(a) * 40).toFixed(1)} ${(50 + Math.sin(a) * 40).toFixed(1)}`); }
  if (eq && k === 2) lines.splice(0, lines.length, 'M50 10 L50 90');
  return `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#e0a850" stroke="#8a5a2a" stroke-width="4"/>${lines.map((d) => `<path d="${d}" stroke="#5a3818" stroke-width="4"/>`).join('')}</svg>`;
}
// division: deal a stack out to the plates fairly
function deal(R) {
  const S = R.serve, d = int(2, 5), q = int(2, 6), n = d * q;
  return {
    key: `kt:deal:${n}/${d}`, answer: q, keypad: true, slateLabel: `${S.many[0].toUpperCase() + S.many.slice(1)} on each plate`,
    say: `We made ${n} ${S.many}! Share them equally on ${d} plates. How many go on each plate? Deal them out if you like!`,
    speak: `We made ${n} ${S.many}! Share them equally on ${d} plates. How many go on each plate?`,
    hints: [`Deal them out: one on each plate, again and again, until they’re gone.`, `${d} plates. How many rounds of ${d} fit in ${n}?`, `${n} ÷ ${d} = ${q} on each plate.`],
    react: (v) => (v < q ? 'Then there’d be some left over!' : 'There aren’t enough for that many each!'),
    mount(el) {
      let pile = n, each = 0;
      el.innerHTML = `<div class="kt-row"><div class="kt-pile"><small>The stack</small><div class="kt-items stack"></div></div></div><div class="kt-plates">${Array.from({ length: d }, () => '<div class="kt-plate"></div>').join('')}</div>
        <div class="ws-act kt-act"><button data-a="deal">🍽 One on each plate</button><button data-a="back">↺ Stack them up again</button></div>`;
      const draw = () => { el.querySelector('.kt-items').innerHTML = Array.from({ length: pile }, () => `<span>${S.icon}</span>`).join('') || '<span class="kt-empty">all gone!</span>'; el.querySelectorAll('.kt-plate').forEach((p) => (p.innerHTML = Array.from({ length: each }, () => `<span>${S.icon}</span>`).join(''))); };
      el.querySelector('[data-a="deal"]').onclick = () => { if (pile >= d) { pile -= d; each++; draw(); } };
      el.querySelector('[data-a="back"]').onclick = () => { pile = n; each = 0; draw(); };
      draw();
      return { solve: (done) => { pile = n; each = 0; draw(); const step = () => { if (pile < d) return done(); pile -= d; each++; draw(); setTimeout(step, 380); }; setTimeout(step, 300); } };
    },
  };
}
