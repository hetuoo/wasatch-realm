// Social studies by doing (phase 4), run by the workshop engine:
//   MUSEUM (Ingrid's archive): put the artifacts in time order by tapping them onto the timeline; the years show
//     after. "Long ago and today" for the young ones (ss.history), real Utah history for older kids (ss.utah4/ss.utah7).
//   COUNCIL (Marshal Ostrander's town council): sort needs from wants (ss.econ), spend the town's budget so every
//     need is paid for without going over (ss.econ scarcity), and count the votes (ss.civics).
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ------------------------------------------------------------------------------------------------ the museum
const LONG_AGO = [
  [['🕯️', 'Candle'], ['🪔', 'Oil lamp'], ['💡', 'Light bulb']],
  [['🐎', 'Horse and wagon'], ['🚂', 'Steam train'], ['🚗', 'Car'], ['✈️', 'Airplane']],
  [['✉️', 'Letter by Pony Express'], ['☎️', 'Telephone'], ['📱', 'Cell phone']],
  [['🪶', 'Quill pen'], ['✏️', 'Pencil'], ['⌨️', 'Keyboard']],
  [['🧺', 'Washboard'], ['🌀', 'Wringer washer'], ['🫧', 'Washing machine']],
];
const UTAH = [
  ['🏺', 'Fremont people farm and make pottery', 1000], ['🧭', 'Domínguez and Escalante explore Utah Valley', 1776],
  ['🦫', 'Fur trappers at the Great Salt Lake', 1824], ['🛞', 'Pioneers arrive in the Salt Lake Valley', 1847],
  ['🏇', 'The Pony Express crosses Utah', 1860], ['🚂', 'The Golden Spike joins the railroad', 1869],
  ['🗽', 'Utah becomes a state', 1896], ['⛏️', 'The Bingham copper pit grows huge', 1906],
  ['🏭', 'Geneva Steel opens near Orem', 1944], ['🏅', 'The Winter Olympics come to Salt Lake', 2002],
];
export const MUSEUM = {
  id: 'museum', icon: '🏛️', unit: 'Exhibit', skills: ['ss.history', 'ss.utah4', 'ss.utah7', 'k.history'],
  title: () => 'The archive museum',
  item(L) {
    const s = ['ss.utah7', 'ss.utah4', 'ss.history', 'k.history'].find((x) => L.inBand(x)) || 'ss.history';
    return { skill: s, subject: 'social', level: s === 'ss.history' || s === 'k.history' ? 0 : Math.min(L.sk(s).lvl, 2), review: false };
  },
  task(item) {
    const young = item.skill === 'ss.history' || item.skill === 'k.history';
    if (young) { const set = pick(LONG_AGO); return order(set.map(([e, t], i) => ({ e, t, k: i })), 'Put these in order, from LONG AGO to TODAY.', item.skill === 'k.history', null); }
    const n = item.skill === 'ss.utah7' ? 5 : 4;
    const set = shuffle(UTAH).slice(0, n).sort((a, b) => a[2] - b[2]);
    return order(set.map(([e, t, y], i) => ({ e, t, y, k: i })), 'Put these moments in Utah history in order, the earliest first.', false, true);
  },
  reward(g, c, first) { if (first) g.player.add('coins', 3); },
};
function order(items, say, read, years) {
  let tiles = shuffle(items);
  if (tiles.every((x, i) => x.k === i)) tiles = [...tiles].reverse();   // never already in order
  const answer = items.map((x) => x.k).join(',');
  return {
    key: `museum:${items.map((x) => x.t).join('|')}`.slice(0, 120), answer, check: (v) => v === answer, go: '🏛️ Hang the exhibit',
    say, speak: read ? say : undefined, empty: 'Tap the pictures in order to put them on the timeline.',
    hints: years ? ['Think about what had to come first. Could there be a railroad before there were people to ride it?', `The earliest one is: ${items[0].t}.`, items.map((x) => `${x.y}: ${x.t}`).join(' → ')]
      : ['Which one did people use the longest time ago?', `The oldest is the ${items[0].t.toLowerCase()}.`, items.map((x) => x.t).join(' → ')],
    react: () => 'Hmm, something’s out of order. Which one came first?',
    mount(el) {
      el.innerHTML = `<div class="mu-line"><small>${years ? 'Earliest' : 'Long ago'}</small><div class="mu-slots">${items.map((_, i) => `<i data-s="${i}"></i>`).join('')}</div><small>${years ? 'Latest' : 'Today'}</small></div>
        <div class="mu-tiles">${tiles.map((x, i) => `<button data-i="${i}"><span>${x.e}</span>${esc(x.t)}</button>`).join('')}</div>`;
      let placed = [];
      const slots = [...el.querySelectorAll('.mu-slots i')], btns = [...el.querySelectorAll('.mu-tiles button')];
      const draw = (reveal) => {
        slots.forEach((s, i) => { const x = placed[i] != null ? tiles[placed[i]] : null; s.innerHTML = x ? `<span>${x.e}</span><b>${esc(x.t)}</b>${reveal && years ? `<em>${x.y}</em>` : ''}` : ''; s.classList.toggle('full', !!x); });
        btns.forEach((b, i) => b.classList.toggle('used', placed.includes(i)));
      };
      btns.forEach((b, i) => (b.onclick = () => { if (!placed.includes(i) && placed.length < slots.length) { placed.push(i); draw(); } }));
      slots.forEach((s, i) => (s.onclick = () => { if (placed[i] != null) { placed.splice(i, 1); draw(); } }));
      return {
        value: () => (placed.length === slots.length ? placed.map((i) => tiles[i].k).join(',') : null),
        help: () => { if (!placed.length) { placed = [tiles.findIndex((x) => x.k === 0)]; draw(); } },
        solve: (d) => { placed = []; draw(); let k = 0; const step = () => { if (k >= items.length) return d(); placed.push(tiles.findIndex((x) => x.k === k)); k++; draw(); setTimeout(step, 450); }; setTimeout(step, 300); },
        celebrate: () => draw(true),
      };
    },
  };
}

// ------------------------------------------------------------------------------------------------ the council
const NEEDS = [['💧', 'Clean water'], ['🍞', 'Food'], ['🏠', 'A safe home'], ['🧥', 'Warm clothes'], ['🩺', 'A doctor']];
const WANTS = [['🍭', 'Candy'], ['🎮', 'Video games'], ['🎆', 'Fireworks'], ['🧸', 'A new toy'], ['🎡', 'A fair ride']];
const PROJECTS = { need: [['🌉', 'Fix the broken bridge', 30], ['💧', 'Dig a new well', 20], ['🚒', 'Fix the fire wagon', 25], ['🧱', 'Repair the school roof', 25]], want: [['🎆', 'Fireworks show', 20], ['⛲', 'A fancy fountain', 25], ['🎪', 'A summer fair', 15], ['🗿', 'A big statue', 30]] };
export const COUNCIL = {
  id: 'council', icon: '🗳️', unit: 'Vote', skills: ['ss.econ', 'ss.civics', 'k.needs'],
  title: () => 'The town council',
  item(L, i) {
    if (L.inBand('k.needs') && !L.inBand('ss.econ')) return { skill: 'k.needs', subject: 'social', level: 0, review: false };
    return i === 2 && L.inBand('ss.civics') ? { skill: 'ss.civics', subject: 'social', level: Math.min(L.sk('ss.civics').lvl, 4), review: false } : { skill: 'ss.econ', subject: 'social', level: i === 0 ? 0 : 3, review: false };   // 0 needs and wants, 3 scarcity and choices
  },
  task(item, g, opts, i) {
    if (item.skill === 'ss.civics') return votes();
    if (item.skill === 'k.needs' || i === 0) return sort(item.skill === 'k.needs');
    return budget();
  },
  reward(g, c, first) { if (first) g.player.add('coins', 3); },
};
function sort(read) {
  const items = shuffle([...shuffle(NEEDS).slice(0, 3).map((x) => [...x, 'need']), ...shuffle(WANTS).slice(0, 3).map((x) => [...x, 'want'])]);
  const answer = items.map((x) => x[2]).join(',');
  const say = 'Before we spend anything: which of these does a town NEED, and which does it just WANT? Tap each one to sort it.';
  return {
    key: `council:sort:${items.map((x) => x[1]).join('|')}`.slice(0, 120), answer, check: (v) => v === answer, go: '✔ Sorted',
    say, speak: read ? 'Which ones do we need, and which ones do we just want?' : undefined, empty: 'Tap each card to sort it: need or want.',
    hints: ['A NEED is something people can’t live without. A WANT is nice, but you’d be okay without it.', 'Could people live without it? Then it’s a want.', items.map((x) => `${x[1]}: ${x[2]}`).join(', ')],
    react: () => 'Look again: could people live without some of those?',
    mount(el) {
      const v = items.map(() => null);
      el.innerHTML = `<div class="co-sort">${items.map((x, i) => `<button data-i="${i}"><span>${x[0]}</span>${esc(x[1])}<em></em></button>`).join('')}</div><small class="co-key">Tap once: NEED · twice: WANT</small>`;
      const draw = () => el.querySelectorAll('.co-sort button').forEach((b, i) => { b.className = v[i] || ''; b.querySelector('em').textContent = v[i] ? v[i].toUpperCase() : ''; });
      el.querySelectorAll('.co-sort button').forEach((b, i) => (b.onclick = () => { v[i] = v[i] === 'need' ? 'want' : 'need'; draw(); }));
      return { value: () => (v.every(Boolean) ? v.join(',') : null), solve: (d) => { items.forEach((x, i) => (v[i] = x[2])); draw(); d(); } };
    },
  };
}
function budget() {
  const needs = shuffle(PROJECTS.need).slice(0, 2), wants = shuffle(PROJECTS.want).slice(0, 2);
  const needCost = needs.reduce((a, x) => a + x[2], 0), money = needCost + 5 + 5 * Math.floor(Math.random() * 3);
  const list = shuffle([...needs.map((x) => [...x, true]), ...wants.map((x) => [...x, false])]);
  const ok = (sel) => { const cost = sel.reduce((a, i) => a + list[i][2], 0); return cost <= money && list.every((x, i) => !x[3] || sel.includes(i)); };
  return {
    key: `council:budget:${money}:${list.map((x) => x[1]).join('|')}`.slice(0, 120), answer: 0, check: (v) => v && ok(v), go: '🗳️ Vote yes on these',
    say: `The town has ${money} coins to spend. Pick what to pay for. Every NEED has to be paid for, and you can’t spend more than ${money}.`,
    hints: ['First find the NEEDS: the things the town can’t do without.', `The needs cost ${needCost} together. What’s left for anything else?`, `Pay for ${needs.map((x) => x[1].toLowerCase()).join(' and ')} (${needCost} coins). ${money - needCost} coins are left: not enough for the extras.`],
    react: (v) => { const cost = (v || []).reduce((a, i) => a + list[i][2], 0); return cost > money ? `That costs ${cost}. We only have ${money}!` : 'But the town needs something you left out!'; },
    empty: 'Pick at least one thing to pay for.',
    mount(el) {
      let sel = [];
      el.innerHTML = `<div class="co-budget">${list.map((x, i) => `<button data-i="${i}"><span>${x[0]}</span>${esc(x[1])}<b>${x[2]} 🪙</b></button>`).join('')}</div><div class="co-total"></div>`;
      const draw = () => { const cost = sel.reduce((a, i) => a + list[i][2], 0); el.querySelector('.co-total').innerHTML = `Spending <b class="${cost > money ? 'over' : ''}">${cost}</b> of ${money} coins`; el.querySelectorAll('.co-budget button').forEach((b, i) => b.classList.toggle('on', sel.includes(i))); };
      el.querySelectorAll('.co-budget button').forEach((b, i) => (b.onclick = () => { sel = sel.includes(i) ? sel.filter((x) => x !== i) : [...sel, i]; draw(); }));
      draw();
      return { value: () => (sel.length ? sel : null), solve: (d) => { sel = list.map((x, i) => (x[3] ? i : -1)).filter((i) => i >= 0); draw(); d(); } };
    },
  };
}
function votes() {
  const opts = shuffle([['🌳', 'A new park'], ['🏊', 'A swimming pool'], ['📚', 'A bigger library']]).map((x) => [...x, 4 + Math.floor(Math.random() * 14)]);
  // three different vote counts, so there's one clear winner
  const used = new Set(); for (const x of opts) { while (used.has(x[2])) x[2]++; used.add(x[2]); }
  const win = opts.reduce((b, x, i) => (x[2] > opts[b][2] ? i : b), 0), total = opts.reduce((a, x) => a + x[2], 0);
  let v = null;
  return {
    key: `council:vote:${opts.map((x) => x[2]).join('-')}`, answer: win, go: '🗳️ Announce the winner',
    say: `The town voted! ${opts.map((x) => `${x[1]}: ${x[2]} votes`).join('. ')}. In a vote, the choice with the most votes wins. Which one won?`,
    hints: ['Look for the biggest number of votes.', `Compare ${opts.map((x) => x[2]).join(', ')}.`, `${opts[win][1]} won with ${opts[win][2]} of the ${total} votes.`],
    react: () => 'Count again: which has the MOST votes?',
    mount(el) {
      el.innerHTML = `<div class="co-votes">${opts.map((x, i) => `<button data-i="${i}"><span>${x[0]}</span>${esc(x[1])}<b>${'🗳️'.repeat(Math.min(x[2], 18))}</b><em>${x[2]}</em></button>`).join('')}</div>`;
      el.querySelectorAll('.co-votes button').forEach((b) => (b.onclick = () => { v = +b.dataset.i; el.querySelectorAll('.co-votes button').forEach((x) => x.classList.toggle('on', x === b)); }));
      return { value: () => v, solve: (d) => { v = win; el.querySelector(`.co-votes [data-i="${win}"]`).classList.add('right'); d(); } };
    },
  };
}
