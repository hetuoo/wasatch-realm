// Bank-driven items (science, social studies) and generated map skills.
import { choice } from './util.js';
import { SCIENCE } from '../data/science.js';
import { SOCIAL } from '../data/social.js';
import { KBANK } from '../data/kbank.js';
import { UPPER } from '../data/upper.js';

const FIRST_HINT = {
  's.earth': 'Think about how water and wind shape the land.',
  's.living': 'Think about what that living thing needs and where it lives.',
  's.matter': 'Think about what the material is like: hard, soft, bendy, see-through?',
  's.weather': 'Think about the pattern: what usually happens?',
  's.life': 'Think about how living things grow and stay alive.',
  's.forces': 'Remember: a force is a push or a pull.',
  'ss.maps': 'Picture a map or a globe.',
  'ss.utah': 'Think about Utah: its land, its symbols, its people.',
  'ss.history': 'Think about what happened long ago and why it matters.',
  'ss.civics': 'Think about what helps a community work well and fairly.',
  'ss.econ': 'Think about buying, selling, saving and working.',
};

export function bankItem(bankItemDef, skill, r) {
  const it = bankItemDef;
  const ans = choice(r, { text: it.a }, it.w.map((t) => ({ text: t })), 4, (o) => o.text);
  const wrongIdx = ans.choices.map((c, i) => i).filter((i) => i !== ans.correct);
  const elim = ans.choices[r.pick(wrongIdx)].text;
  return {
    prompt: it.q, visual: it.e ? { type: 'emoji', text: it.e } : null, answer: ans,
    hints: [FIRST_HINT[skill] || 'Read the question again slowly.', ans.choices.length > 2 ? `It is NOT "${elim}". Which of the others fits best?` : `Read both answers again. Which one makes sense?`, it.why],
    explain: it.why, tags: it.tags,
  };
}

// kindergarten bank items: 3 picture answers, spoken hints
export function kBankItem(it, r) {
  const ans = choice(r, { text: it.a }, it.w.map((t) => ({ text: t })), 3, (o) => o.text);
  return { prompt: it.q, say: it.q, visual: null, answer: ans, hints: ['Listen again, and think about each picture.', `It is not ${ans.choices.find((c, i) => i !== ans.correct).text.replace(/^\S+ /, '')}.`, it.why], explain: it.why, k: true, picChoices: true };
}
const BANKS = { ...SCIENCE, ...SOCIAL, ...UPPER, ...KBANK };

// ------------------------------------------------------------------ maps (generated)
const DIR4 = ['north', 'east', 'south', 'west'];
const DIR8 = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const KEY = [['⛺', 'campsite'], ['🌲', 'forest'], ['⛰️', 'mountain'], ['🏠', 'town'], ['🌊', 'lake'], ['🌉', 'bridge'], ['⛏️', 'mine'], ['🏰', 'castle'], ['🌾', 'farm field'], ['⛲', 'well']];

const maps = [
  (r) => {
    if (r.chance(0.35)) {
      const qs = [
        ['You are in Provo and walk toward the Wasatch Mountains. Which direction are you going?', 'east'],
        ['From Provo, Utah Lake is toward the setting sun. Which direction is that?', 'west'],
        ['The sun comes up in the morning in the...', 'east'],
        ['Salt Lake City is above Provo on the map. Which direction is Salt Lake City from Provo?', 'north'],
        ['Payson is below Provo on the map. Which direction is Payson from Provo?', 'south'],
      ];
      const [q, a] = r.pick(qs);
      return { prompt: q, visual: { type: 'compass', points: 4 }, answer: choice(r, { text: cap(a) }, DIR4.map((d) => ({ text: cap(d) })), 4, (o) => o.text), hints: [`On a map, north is up, south is down, east is right, west is left.`, `The Wasatch Mountains are east of the valleys. The sun rises in the east and sets in the west.`, `The answer is ${a}.`] };
    }
    const d = r.int(0, 3);
    return { prompt: `Which direction does the arrow point?`, visual: { type: 'compass', points: 4, arrow: d * 90 }, answer: choice(r, { text: cap(DIR4[d]) }, DIR4.map((x) => ({ text: cap(x) })), 4, (o) => o.text), hints: [`N is north at the top.`, `Going clockwise: north, east, south, west. "Never Eat Soggy Waffles."`, `It points ${DIR4[d]}.`] };
  },
  (r) => {
    if (r.chance(0.4)) {
      const i = r.int(0, 3) * 2 + 1, a = DIR8[i - 1], b = DIR8[(i + 1) % 8];
      return { prompt: `Which direction is halfway between ${a} and ${b}?`, visual: { type: 'compass', points: 8 }, answer: choice(r, { text: cap(DIR8[i]) }, DIR8.filter((x, k) => k % 2 === 1).map((x) => ({ text: cap(x) })), 4, (o) => o.text), hints: [`In-between directions join the two names together.`, `North or south always comes first: north-east, south-west...`, `Between ${a} and ${b} is ${DIR8[i]}.`] };
    }
    const d = r.int(0, 7);
    return { prompt: `Which direction does the arrow point?`, visual: { type: 'compass', points: 8, arrow: d * 45 }, answer: choice(r, { text: cap(DIR8[d]) }, [DIR8[(d + 1) % 8], DIR8[(d + 7) % 8], DIR8[(d + 4) % 8], DIR8[(d + 2) % 8]].map((x) => ({ text: cap(x) })), 4, (o) => o.text), hints: [`Find the two main directions the arrow is between.`, `The 8 points: N, NE, E, SE, S, SW, W, NW.`, `It points ${DIR8[d]}.`] };
  },
  (r) => {
    const keys = r.shuffle(KEY).slice(0, 5);
    if (r.chance(0.35)) {
      const qs = [['What part of a map tells you what the symbols mean?', 'The key (legend)', ['The title', 'The compass rose', 'The grid']], ['What part of a map tells you what the map is about?', 'The title', ['The key', 'The compass rose', 'The scale']], ['What part of a map shows directions?', 'The compass rose', ['The key', 'The title', 'The symbols']]];
      const [q, a, w] = r.pick(qs);
      return { prompt: q, visual: { type: 'mapkey', keys, title: 'Map of Timber Hollow' }, answer: choice(r, { text: a }, w.map((t) => ({ text: t })), 4, (o) => o.text), hints: [`A map has a title, a key, symbols and a compass rose.`, `The key is a little box that matches each symbol to its meaning.`, `The answer is: ${a}.`] };
    }
    const [e, name] = r.pick(keys);
    return { prompt: `On this map, what does ${e} stand for?`, visual: { type: 'mapkey', keys, title: 'Map of Timber Hollow' }, answer: choice(r, { text: name }, keys.filter((k) => k[1] !== name).map((k) => ({ text: k[1] })), 4, (o) => o.text), hints: [`Look at the map key.`, `Find ${e} in the key and read the word next to it.`, `${e} means ${name}.`] };
  },
  (r) => {
    const cols = 5, rows = 4, letters = 'ABCDE';
    const items = r.shuffle(KEY).slice(0, 5).map(([e, n]) => ({ e, n, c: r.int(0, cols - 1), rr: r.int(0, rows - 1) }));
    const uniq = []; for (const it of items) if (!uniq.some((u) => u.c === it.c && u.rr === it.rr)) uniq.push(it);
    const t = r.pick(uniq), sq = `${letters[t.c]}${t.rr + 1}`;
    if (r.chance(0.5)) return { prompt: `What is in square ${sq}?`, visual: { type: 'mapgrid', cols, rows, items: uniq }, answer: choice(r, { text: `${t.e} ${t.n}` }, uniq.filter((u) => u !== t).map((u) => ({ text: `${u.e} ${u.n}` })), 4, (o) => o.text), hints: [`Find the letter ${letters[t.c]} along the top, then the number ${t.rr + 1} down the side.`, `Go down column ${letters[t.c]} until you reach row ${t.rr + 1}.`, `Square ${sq} has the ${t.n}.`] };
    const wrong = [`${letters[(t.c + 1) % cols]}${t.rr + 1}`, `${letters[t.c]}${((t.rr + 1) % rows) + 1}`, `${letters[(t.c + 2) % cols]}${((t.rr + 2) % rows) + 1}`, `${t.rr + 1}${letters[t.c]}`];
    return { prompt: `Which square has the ${t.e} ${t.n}?`, visual: { type: 'mapgrid', cols, rows, items: uniq }, answer: choice(r, { text: sq }, wrong.map((w) => ({ text: w })), 4, (o) => o.text), hints: [`Find the ${t.n} on the map.`, `Read the letter above it, then the number beside it.`, `The ${t.n} is in ${sq}.`] };
  },
];

export const BANK_SKILLS = Object.keys(BANKS);
export function bankGen(skill, level) {
  if (skill === 'ss.maps' && level <= 3) return maps[level];
  const list = BANKS[skill]?.[level];
  if (!list) return null;
  if (KBANK[skill]) return (r) => kBankItem(r.pick(list), r);
  return (r) => bankItem(r.pick(list), skill, r);
}
export function bankList(skill, level) { return BANKS[skill]?.[level] || null; }
export { BANKS };
