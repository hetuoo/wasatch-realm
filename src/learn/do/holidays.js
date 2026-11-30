// Ingrid's holiday calendar (winter event, run by the workshop engine): holidays and why we celebrate them
// (ss.history level 3, Utah 2.3.6), and for kindergarten, picking the holiday from its picture (k.history).
//   grade 2+  why do we celebrate it? · put four holidays in calendar order · which holiday is it?
//   K         spoken: "which picture is ...?" (three pictures)
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// [icon, name, month (1-12), why] (said plainly and fairly for every family)
export const HOLIDAYS = [
  ['🎆', 'New Year’s Day', 1, 'A brand-new year begins, and people make plans and wishes for it.'],
  ['✊', 'Martin Luther King Jr. Day', 1, 'We remember Dr. King, who worked peacefully so everyone would be treated fairly.'],
  ['🎩', 'Presidents’ Day', 2, 'We honor American presidents, especially George Washington and Abraham Lincoln.'],
  ['🎖️', 'Memorial Day', 5, 'We remember the soldiers who died serving our country.'],
  ['🎇', 'Independence Day', 7, 'The United States declared its independence on July 4, 1776.'],
  ['🛞', 'Pioneer Day', 7, 'Utah remembers the pioneers who reached the Salt Lake Valley on July 24, 1847.'],
  ['🇺🇸', 'Veterans Day', 11, 'We thank everyone who has served in the military.'],
  ['🦃', 'Thanksgiving', 11, 'Families give thanks for the harvest and their blessings, often with a big meal together.'],
  ['🕎', 'Hanukkah', 12, 'The Jewish Festival of Lights remembers a small jar of oil that burned for eight nights.'],
  ['🎄', 'Christmas', 12, 'Christians celebrate the birth of Jesus; many families give gifts and gather together.'],
  ['🕯️', 'Kwanzaa', 12, 'A week celebrating African American culture, family and community.'],
];
const MON = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const HOLIDAYS_P = {
  id: 'holidays', icon: '📅', unit: 'Page', skills: ['ss.history', 'k.history'],
  title: () => 'Ingrid’s holiday calendar',
  item(L) {
    if (L.inBand('k.history') && !L.inBand('ss.history')) return { skill: 'k.history', subject: 'social', level: 1, review: false };
    return { skill: 'ss.history', subject: 'social', level: 3, review: false };
  },
  task(item, g, opts, i) {
    if (item.skill === 'k.history') return picture();
    return [why, order, which, why][i % 4]();
  },
  reward(g, c, first) { if (first) g.player.add('coins', 3); },
};
const pickOne = (sel, el, key, answer) => {
  let v = null;
  el.querySelectorAll(sel).forEach((b) => (b.onclick = () => { v = +b.dataset.i; el.querySelectorAll(sel).forEach((x) => x.classList.toggle('on', x === b)); }));
  return { value: () => v, solve: (d) => { v = answer; el.querySelector(`${sel}[data-i="${answer}"]`)?.classList.add('right'); d(); } };
};
function why() {
  const [h, ...others] = shuffle(HOLIDAYS), opts = shuffle([h, ...others.filter((o) => o[3] !== h[3]).slice(0, 2)]), answer = opts.indexOf(h);
  return {
    key: `hol:why:${h[1]}`, answer, go: '✔ That’s why',
    say: `${h[0]} ${h[1]}: why do we celebrate it?`,
    hints: [`${h[1]} is in ${MON[h[2]]}.`, 'Read each reason. Which one fits the name of the holiday?', h[3]],
    react: () => 'Not quite. Think about what the name of the holiday tells you.',
    mount(el) {
      el.innerHTML = `<div class="hol-big">${h[0]}<b>${esc(h[1])}</b></div><div class="hol-why">${opts.map((o, k) => `<button data-i="${k}">${esc(o[3])}</button>`).join('')}</div>`;
      return pickOne('.hol-why button', el, 'why', answer);
    },
  };
}
function which() {
  const [h, ...others] = shuffle(HOLIDAYS), opts = shuffle([h, ...others.slice(0, 2)]), answer = opts.indexOf(h);
  return {
    key: `hol:which:${h[1]}`, answer, go: '✔ That holiday',
    say: `Which holiday is this? “${h[3]}”`,
    hints: ['Look for a clue word in the reason.', `It comes in ${MON[h[2]]}.`, `It’s ${h[1]}.`],
    react: () => 'Read the reason again: which holiday matches?',
    mount(el) {
      el.innerHTML = `<p class="hol-quote">“${esc(h[3])}”</p><div class="hol-pick">${opts.map((o, k) => `<button data-i="${k}"><span>${o[0]}</span>${esc(o[1])}</button>`).join('')}</div>`;
      return pickOne('.hol-pick button', el, 'which', answer);
    },
  };
}
function order() {
  // four holidays in four different months
  const set = []; for (const h of shuffle(HOLIDAYS)) if (!set.some((x) => x[2] === h[2]) && set.length < 4) set.push(h);
  const items = set.sort((a, b) => a[2] - b[2]); let tiles = shuffle(items); if (tiles.every((x, k) => x === items[k])) tiles = [...tiles].reverse();
  const answer = items.map((x) => x[1]).join('|');
  return {
    key: `hol:order:${answer}`.slice(0, 120), answer, check: (v) => v === answer, go: '📅 Pin them on the calendar',
    say: 'Put these holidays in calendar order, starting from January.', empty: 'Tap the holidays in order.',
    hints: ['The calendar starts in January and ends in December.', `The first one is ${items[0][1]}.`, items.map((x) => `${x[1]} (${MON[x[2]]})`).join(' → ')],
    react: () => 'Something’s out of order. Which comes first in the year?',
    mount(el) {
      el.innerHTML = `<div class="mu-line"><small>January</small><div class="mu-slots">${items.map((_, k) => `<i data-s="${k}"></i>`).join('')}</div><small>December</small></div><div class="mu-tiles">${tiles.map((x, k) => `<button data-i="${k}"><span>${x[0]}</span>${esc(x[1])}</button>`).join('')}</div>`;
      let placed = [];
      const slots = [...el.querySelectorAll('.mu-slots i')], btns = [...el.querySelectorAll('.mu-tiles button')];
      const draw = (reveal) => { slots.forEach((s, k) => { const x = placed[k] != null ? tiles[placed[k]] : null; s.innerHTML = x ? `<span>${x[0]}</span><b>${esc(x[1])}</b>${reveal ? `<em>${MON[x[2]]}</em>` : ''}` : ''; s.classList.toggle('full', !!x); }); btns.forEach((b, k) => b.classList.toggle('used', placed.includes(k))); };
      btns.forEach((b, k) => (b.onclick = () => { if (!placed.includes(k) && placed.length < slots.length) { placed.push(k); draw(); } }));
      slots.forEach((s, k) => (s.onclick = () => { if (placed[k] != null) { placed.splice(k, 1); draw(); } }));
      return {
        value: () => (placed.length === slots.length ? placed.map((k) => tiles[k][1]).join('|') : null),
        solve: (d) => { placed = items.map((x) => tiles.indexOf(x)); draw(true); d(); },
        celebrate: () => draw(true),
      };
    },
  };
}
function picture() {
  const pool = HOLIDAYS.filter((h) => ['🦃', '🎄', '🕎', '🎆', '🎇'].includes(h[0])), [h, ...others] = shuffle(pool), opts = shuffle([h, ...others.slice(0, 2)]), answer = opts.indexOf(h);
  const hint = { '🦃': 'when we say thank you and share a big meal', '🎄': 'with a tree and presents', '🕎': 'the Festival of Lights, with candles', '🎆': 'when a new year starts', '🎇': 'with fireworks in the summer' }[h[0]];
  return {
    key: `hol:pic:${h[1]}`, answer, go: '✔ That one', speak: `Which picture is ${h[1]}, ${hint}?`,
    say: `Which picture is ${h[1]}, ${hint}?`,
    hints: ['Look at each picture.', `${h[1]} is ${hint}.`, `It’s the ${h[0]}.`],
    mount(el) {
      el.innerHTML = `<div class="wx-pick">${opts.map((o, k) => `<button data-i="${k}"><span>${o[0]}</span></button>`).join('')}</div>`;
      return pickOne('.wx-pick button', el, 'pic', answer);
    },
  };
}
