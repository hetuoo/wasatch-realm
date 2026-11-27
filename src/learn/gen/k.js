// Kindergarten / pre-reader items. Rules for every item here:
//   - the prompt is short and is SPOKEN (`say`), the child never has to read it
//   - answers are pictures (an emoji at the start of the text) or numbers/letters the child is learning
//   - each sentence is built from a small, fixed set of words, so every line can be pre-recorded
// Standards: reference/utah-k-standards.md
import { choice } from './util.js';

const PICS = [
  { e: '🍎', one: 'apple', many: 'apples' }, { e: '🐟', one: 'fish', many: 'fish' }, { e: '⭐', one: 'star', many: 'stars' },
  { e: '🐞', one: 'ladybug', many: 'ladybugs' }, { e: '🌸', one: 'flower', many: 'flowers' }, { e: '🐤', one: 'chick', many: 'chicks' },
  { e: '🍪', one: 'cookie', many: 'cookies' }, { e: '🎈', one: 'balloon', many: 'balloons' }, { e: '🐸', one: 'frog', many: 'frogs' }, { e: '🦋', one: 'butterfly', many: 'butterflies' },
];
export const NUM_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const near = (r, n, lo = 0, hi = 20) => r.shuffle([n - 1, n + 1, n - 2, n + 2, n + 3].filter((x) => x >= lo && x <= hi && x !== n));
const numChoice = (r, n, lo = 0, hi = 20) => choice(r, n, near(r, n, lo, hi), 3);
const item = (prompt, visual, answer, hints, extra = {}) => ({ prompt, say: prompt, visual, answer, hints, k: true, ...extra });

// ------------------------------------------------------------------ math
const count = [5, 10, 20].map((max) => (r) => {
  const p = r.pick(PICS), n = r.int(max === 5 ? 1 : max === 10 ? 3 : 8, max);
  return item(`How many ${p.many}?`, { type: 'count', emoji: p.e, n }, numChoice(r, n, 1, 20),
    [`Touch each one as you count. One, two, three…`, `Count them in rows of five.`, `There are ${NUM_WORDS[n]}.`], { explain: `There are ${n}.` });
}).concat([(r) => {
  const n = r.int(2, 10), p = r.pick(PICS);
  const groups = r.shuffle([n, ...near(r, n, 1, 10).slice(0, 2)]);
  return item(`Which group has ${NUM_WORDS[n]}?`, null,
    choice(r, { text: `${p.e.repeat(n)}`, n }, groups.filter((g) => g !== n).map((g) => ({ text: p.e.repeat(g), n: g })), 3, (o) => o.text),
    [`Count each group.`, `Find the group with ${NUM_WORDS[n]}.`, `The group with ${NUM_WORDS[n]} ${p.many}.`], { picChoices: true });
}]);

const compare = [
  (r) => {
    const [a, b] = r.shuffle(PICS).slice(0, 2);
    let x = r.int(1, 7), y = r.int(1, 7); while (y === x) y = r.int(1, 7);
    const more = x > y ? a : b;
    return item(`Which has more? The ${a.many} or the ${b.many}?`, { type: 'compare', a: { e: a.e, n: x }, b: { e: b.e, n: y } },
      choice(r, { text: `${more.e} The ${more.many}` }, [{ text: `${(more === a ? b : a).e} The ${(more === a ? b : a).many}` }], 2, (o) => o.text),
      [`Line them up and match them one to one.`, `The group with some left over has more.`, `There are more ${more.many}.`]);
  },
  (r) => {
    const [a, b] = r.shuffle(PICS).slice(0, 2);
    const x = r.int(2, 8), y = r.chance(0.3) ? x : r.int(2, 8);
    const ask = r.pick(['more', 'fewer']);
    const ansT = x === y ? '🟰 They are the same' : (ask === 'more') === (x > y) ? `${a.e} The ${a.many}` : `${b.e} The ${b.many}`;
    return item(`Which has ${ask}? Or are they the same?`, { type: 'compare', a: { e: a.e, n: x }, b: { e: b.e, n: y } },
      choice(r, { text: ansT }, [{ text: `${a.e} The ${a.many}` }, { text: `${b.e} The ${b.many}` }, { text: '🟰 They are the same' }].filter((c) => c.text !== ansT), 3, (o) => o.text),
      [`Count each group.`, `${ask === 'more' ? 'More means the bigger number.' : 'Fewer means the smaller number.'}`, `The answer is: ${ansT.replace(/^\S+ /, '')}.`]);
  },
  (r) => {
    let x = r.int(1, 10), y = r.int(1, 10); while (y === x) y = r.int(1, 10);
    return item(`Which number is bigger, ${NUM_WORDS[x]} or ${NUM_WORDS[y]}?`, null, choice(r, Math.max(x, y), [Math.min(x, y)], 2),
      [`Count up: one, two, three… The one you say later is bigger.`, `Picture ${x} fingers and ${y} fingers.`, `${NUM_WORDS[Math.max(x, y)]} is bigger.`]);
  },
];

const addsub = [
  (r) => {
    const p = r.pick(PICS), a = r.int(1, 3), b = r.int(1, 5 - a);
    return item(`${NUM_WORDS[a]} ${a === 1 ? p.one : p.many} and ${NUM_WORDS[b]} more. How many ${p.many} in all?`.replace(/^./, (c) => c.toUpperCase()),
      { type: 'count', emoji: p.e, n: a + b, split: a }, numChoice(r, a + b, 1, 10),
      [`Count all of them together.`, `Start at ${NUM_WORDS[a]} and count on ${NUM_WORDS[b]} more.`, `${a} and ${b} make ${a + b}.`], { explain: `${a} + ${b} = ${a + b}` });
  },
  (r) => {
    const p = r.pick(PICS), a = r.int(2, 5), b = r.int(1, a - 1);
    return item(`${NUM_WORDS[a]} ${p.many}. ${NUM_WORDS[b]} go away. How many are left?`.replace(/^./, (c) => c.toUpperCase()),
      { type: 'count', emoji: p.e, n: a, gone: b }, numChoice(r, a - b, 0, 10),
      [`The ones with an X went away.`, `Count only the ones that are still there.`, `${a} take away ${b} is ${a - b}.`], { explain: `${a} − ${b} = ${a - b}` });
  },
  (r) => {
    const p = r.pick(PICS), add = r.chance(0.55);
    if (add) { const a = r.int(2, 6), b = r.int(1, 10 - a); return item(`There are ${NUM_WORDS[a]} ${p.many}. ${NUM_WORDS[b]} more come. How many now?`.replace(/(^|\. )([a-z])/g, (m, s, c) => s + c.toUpperCase()), { type: 'count', emoji: p.e, n: a + b, split: a }, numChoice(r, a + b, 1, 10), [`Count them all.`, `Start at ${NUM_WORDS[a]} and count on.`, `${a} and ${b} make ${a + b}.`]); }
    const a = r.int(4, 10), b = r.int(1, a - 1);
    return item(`There are ${NUM_WORDS[a]} ${p.many}. ${NUM_WORDS[b]} go away. How many are left?`.replace(/(^|\. )([a-z])/g, (m, s, c) => s + c.toUpperCase()), { type: 'count', emoji: p.e, n: a, gone: b }, numChoice(r, a - b, 0, 10), [`Count the ones without an X.`, `Count back ${NUM_WORDS[b]} from ${NUM_WORDS[a]}.`, `${a} take away ${b} is ${a - b}.`]);
  },
  (r) => {
    const add = r.chance(0.5), a = r.int(0, 5), b = add ? r.int(0, 5 - a) : r.int(0, a);
    const ans = add ? a + b : a - b;
    return item(`What is ${NUM_WORDS[a]} ${add ? 'plus' : 'minus'} ${NUM_WORDS[b]}?`, { type: 'emoji', text: `${a} ${add ? '+' : '−'} ${b} = ?` }, numChoice(r, ans, 0, 10),
      [`Use your fingers.`, add ? `Start at ${a} and count up ${b}.` : `Start at ${a} and count back ${b}.`, `${a} ${add ? '+' : '−'} ${b} = ${ans}.`]);
  },
];

const SHAPES = [['⚪', 'circle'], ['🟦', 'square'], ['🔺', 'triangle'], ['▬', 'rectangle'], ['⭐', 'star'], ['❤️', 'heart'], ['🔷', 'diamond']];
const SOLIDS = [['⚽', 'ball', 'solid'], ['🎲', 'block', 'solid'], ['🥫', 'can', 'solid'], ['🍦', 'cone', 'solid'], ['🟦', 'square', 'flat'], ['🔺', 'triangle', 'flat'], ['⚪', 'circle', 'flat']];
const shapes = [
  (r) => {
    const [e, n] = r.pick(SHAPES.slice(0, 4));
    return item(`What shape is this?`, { type: 'shape', shape: n }, choice(r, { text: `${e} ${n[0].toUpperCase() + n.slice(1)}` }, SHAPES.filter((s) => s[1] !== n).map(([e2, n2]) => ({ text: `${e2} ${n2[0].toUpperCase() + n2.slice(1)}` })), 3, (o) => o.text),
      [`Count the sides and corners.`, n === 'circle' ? `It is round, with no corners.` : n === 'triangle' ? `It has three sides.` : n === 'square' ? `Four sides, all the same.` : `Four sides, two long and two short.`, `It is a ${n}.`]);
  },
  (r) => {
    const [obj, oname] = r.pick([['🐱', 'cat'], ['🐦', 'bird'], ['⚽', 'ball'], ['🐶', 'dog']]);
    const where = r.pick(['above', 'below', 'beside']);
    const label = { above: '⬆️ Above the box', below: '⬇️ Below the box', beside: '➡️ Beside the box' };
    return item(`Where is the ${oname}?`, { type: 'pos', obj, where }, choice(r, { text: label[where] }, Object.values(label).filter((t) => t !== label[where]).map((t) => ({ text: t })), 3, (o) => o.text),
      [`Look at the box. Then look at the ${oname}.`, `Above means on top. Below means under. Beside means next to.`, `The ${oname} is ${where} the box.`]);
  },
  (r) => {
    const [e, n, kind] = r.pick(SOLIDS);
    return item(`Is a ${n} flat, or solid?`, { type: 'emoji', text: e }, choice(r, { text: kind === 'flat' ? '📄 Flat' : '📦 Solid' }, [{ text: kind === 'flat' ? '📦 Solid' : '📄 Flat' }], 2, (o) => o.text),
      [`Could you hold it in your hand and roll or stack it?`, `Flat shapes are like drawings. Solid shapes take up space.`, `A ${n} is ${kind}.`]);
  },
];

// ------------------------------------------------------------------ letters and sounds
// picture words: [emoji, word, first sound letter, last letter sound]
const W = [
  ['🐻', 'bear', 'b'], ['🚌', 'bus', 'b', 's'], ['🐝', 'bee', 'b'], ['🍌', 'banana', 'b'], ['🛏️', 'bed', 'b', 'd'], ['🐱', 'cat', 'c', 't'], ['🚗', 'car', 'c'],
  ['🎂', 'cake', 'c'], ['🐶', 'dog', 'd', 'g'], ['🦆', 'duck', 'd'], ['🥁', 'drum', 'd', 'm'], ['🐟', 'fish', 'f'], ['🦊', 'fox', 'f'], ['🐸', 'frog', 'f', 'g'],
  ['🐐', 'goat', 'g', 't'], ['🎁', 'gift', 'g', 't'], ['🎩', 'hat', 'h', 't'], ['🐴', 'horse', 'h'], ['🏠', 'house', 'h'], ['🧃', 'juice', 'j'],
  ['🪁', 'kite', 'k', 't'], ['🔑', 'key', 'k'], ['🦁', 'lion', 'l', 'n'], ['🍋', 'lemon', 'l', 'n'], ['🍃', 'leaf', 'l'], ['🌙', 'moon', 'm', 'n'], ['🐭', 'mouse', 'm'],
  ['🥛', 'milk', 'm'], ['🐵', 'monkey', 'm'], ['🪺', 'nest', 'n', 't'], ['👃', 'nose', 'n'], ['🐷', 'pig', 'p', 'g'], ['🍕', 'pizza', 'p'], ['🍐', 'pear', 'p'],
  ['🐰', 'rabbit', 'r', 't'], ['💍', 'ring', 'r'], ['🚀', 'rocket', 'r', 't'], ['☀️', 'sun', 's', 'n'], ['🧦', 'sock', 's'], ['🐍', 'snake', 's'], ['⭐', 'star', 's'],
  ['🐯', 'tiger', 't'], ['⛺', 'tent', 't', 't'], ['🌳', 'tree', 't'], ['🐢', 'turtle', 't'], ['🚐', 'van', 'v', 'n'], ['🌋', 'volcano', 'v'], ['🕸️', 'web', 'w', 'b'],
  ['🪱', 'worm', 'w', 'm'], ['🐺', 'wolf', 'w'], ['🧶', 'yarn', 'y', 'n'], ['🦓', 'zebra', 'z'], ['🍎', 'apple', 'a'], ['🐜', 'ant', 'a', 't'], ['🪓', 'ax', 'a'],
  ['🥚', 'egg', 'e', 'g'], ['🐘', 'elephant', 'e', 't'], ['🐙', 'octopus', 'o'], ['🦦', 'otter', 'o'], ['☂️', 'umbrella', 'u'], ['🐛', 'insect', 'i', 't'],
];
const pic = (w) => ({ text: `${w[0]} ${w[1]}` });
const CONS = [...new Set(W.filter((w) => !'aeiou'.includes(w[2])).map((w) => w[2]))];
const letters = [
  (r) => {
    const L = r.pick('ABCDEFGHIJKLMNOPRSTW'.split('')), lower = r.chance(0.4);
    const shown = lower ? L.toLowerCase() : L;
    const others = r.shuffle('ABCDEFGHIJKLMNOPRSTW'.split('').filter((x) => x !== L && !(L === 'B' && x === 'D') && !(L === 'D' && x === 'B')));
    return item(`What letter is this?`, { type: 'letter', text: shown }, choice(r, { text: L }, others.slice(0, 2).map((x) => ({ text: x })), 3, (o) => o.text),
      [`Say the alphabet song and stop at this letter.`, `It looks like the letter in a word you know.`, `It is ${L}.`], { letterChoices: true });
  },
  (r) => {
    const l = r.pick(CONS), good = r.pick(W.filter((w) => w[2] === l)), bad = r.shuffle(W.filter((w) => w[2] !== l && !'aeiou'.includes(w[2]))).slice(0, 2);
    return item(`Which picture starts with the letter ${l.toUpperCase()}?`, { type: 'letter', text: l.toUpperCase() + l }, choice(r, pic(good), bad.map(pic), 3, (o) => o.text),
      [`Say each word slowly. Listen to the very first sound.`, `What sound does ${l.toUpperCase()} make?`, `${good[1]} starts with ${l.toUpperCase()}.`], { picChoices: true });
  },
  (r) => {
    const v = r.pick('aeiou'.split('').filter((x) => W.some((w) => w[2] === x)));
    const good = r.pick(W.filter((w) => w[2] === v)), bad = r.shuffle(W.filter((w) => 'aeiou'.includes(w[2]) && w[2] !== v)).slice(0, 2);
    return item(`Which picture starts with the short ${v.toUpperCase()} sound?`, { type: 'letter', text: v }, choice(r, pic(good), bad.map(pic), 3, (o) => o.text),
      [`Say each word slowly.`, `Listen to the first sound only.`, `${good[1]} starts with the short ${v} sound.`], { picChoices: true });
  },
  (r) => {
    const cvc = W.filter((w) => /^[a-z]{3}$/.test(w[1]));
    const good = r.pick(cvc), bad = r.shuffle(cvc.filter((w) => w !== good)).slice(0, 2);
    return item(`Read this word. Which picture is it?`, { type: 'letter', text: good[1], word: true }, choice(r, { text: good[0] }, bad.map((w) => ({ text: w[0] })), 3, (o) => o.text),
      [`Say each letter's sound.`, `Now blend the sounds together, slowly then fast.`, `The word is ${good[1]}.`], { picChoices: true, noReadChoices: true, say: 'Read this word. Which picture is it?' });
  },
];

const SYL = [['🐱', 'cat', 1], ['☀️', 'sun', 1], ['🐶', 'dog', 1], ['🌳', 'tree', 1], ['🐵', 'monkey', 2], ['🐰', 'rabbit', 2], ['🍕', 'pizza', 2], ['🚀', 'rocket', 2], ['🐯', 'tiger', 2],
  ['🍌', 'banana', 3], ['🐘', 'elephant', 3], ['🦋', 'butterfly', 3], ['🐙', 'octopus', 3], ['☂️', 'umbrella', 3], ['🦕', 'dinosaur', 3], ['🍉', 'watermelon', 4], ['🐊', 'alligator', 4]];
const CLAPS = ['', '👏 1 clap', '👏👏 2 claps', '👏👏👏 3 claps', '👏👏👏👏 4 claps'];
const COMPOUND = [['☀️', 'sun', '🌻', 'flower', 'sunflower'], ['⭐', 'star', '🐟', 'fish', 'starfish'], ['❄️', 'snow', '👨', 'man', 'snowman'], ['🌧️', 'rain', '🧥', 'coat', 'raincoat'],
  ['☕', 'cup', '🎂', 'cake', 'cupcake'], ['🦶', 'foot', '⚽', 'ball', 'football'], ['🌙', 'moon', '💡', 'light', 'moonlight'], ['🐝', 'bee', '🏠', 'hive', 'beehive']];
const sounds = [
  (r) => {
    const [e, w, n] = r.pick(SYL);
    return item(`Clap the word: ${w}. How many claps?`, { type: 'emoji', text: e }, choice(r, { text: CLAPS[n] }, [1, 2, 3, 4].filter((x) => x !== n).map((x) => ({ text: CLAPS[x] })), 3, (o) => o.text),
      [`Say ${w} slowly and clap each part.`, `Put your hand under your chin. Each time your chin drops is one clap.`, `${w} has ${n} clap${n > 1 ? 's' : ''}.`]);
  },
  (r) => {
    const t = r.pick(W.filter((w) => !'aeiou'.includes(w[2])));
    const good = r.pick(W.filter((w) => w[2] === t[2] && w !== t)) || t, bad = r.shuffle(W.filter((w) => w[2] !== t[2])).slice(0, 2);
    return item(`Which one starts with the same sound as ${t[1]}?`, { type: 'emoji', text: t[0] }, choice(r, pic(good), bad.map(pic), 3, (o) => o.text),
      [`Say ${t[1]}. What is the first sound?`, `Say each picture's name. Which starts the same way?`, `${t[1]} and ${good[1]} start the same.`], { picChoices: true });
  },
  (r) => {
    const ends = W.filter((w) => w[3]);
    const t = r.pick(ends), good = r.pick(ends.filter((w) => w[3] === t[3] && w !== t));
    if (!good) return sounds[1](r);
    const bad = r.shuffle(ends.filter((w) => w[3] !== t[3])).slice(0, 2);
    return item(`Which one ends with the same sound as ${t[1]}?`, { type: 'emoji', text: t[0] }, choice(r, pic(good), bad.map(pic), 3, (o) => o.text),
      [`Say ${t[1]}. Listen to the very last sound.`, `Say each picture's name and listen to the end.`, `${t[1]} and ${good[1]} end the same.`], { picChoices: true });
  },
  (r) => {
    const c = r.pick(COMPOUND), others = r.shuffle(COMPOUND.filter((x) => x !== c)).slice(0, 2);
    return item(`Put ${c[1]} and ${c[3]} together. What word do you get?`, { type: 'emoji', text: `${c[0]} + ${c[2]}` }, choice(r, { text: c[4] }, others.map((o) => ({ text: o[4] })), 3, (o) => o.text),
      [`Say the two words fast, one after the other.`, `${c[1]}… ${c[3]}…`, `${c[1]} plus ${c[3]} is ${c[4]}.`]);
  },
];

const SIGHT1 = ['the', 'a', 'and', 'I', 'to', 'is', 'you', 'it', 'in', 'my', 'see', 'we', 'can', 'go'];
const SIGHT2 = ['like', 'me', 'look', 'he', 'she', 'up', 'no', 'said', 'was', 'are', 'for', 'have', 'they', 'of'];
const sight = [SIGHT1, SIGHT1.concat(SIGHT2)].map((list) => (r) => {
  const w = r.pick(list), others = r.shuffle(list.filter((x) => x !== w && x.length > 1)).slice(0, 2);
  return item(`Find the word: ${w}.`, null, choice(r, { text: w }, others.map((x) => ({ text: x })), 3, (o) => o.text),
    [`Look at the first letter of each word.`, `"${w}" starts with ${w[0].toUpperCase()}.`, `This one says "${w}".`], { noReadChoices: true, bigText: true });
});

export const KGEN = { 'k.count': count, 'k.compare': compare, 'k.addsub': addsub, 'k.shapes': shapes, 'k.letters': letters, 'k.sounds': sounds, 'k.sight': sight };

// every fixed sentence these items can say (for the voice bake): prompts are built from these pieces
export function kLines() {
  const out = new Set();
  for (const p of PICS) {
    out.add(`How many ${p.many}?`);
    for (let a = 0; a <= 10; a++) for (let b = 0; b <= 10; b++) {
      if (a + b <= 5 && a >= 1 && b >= 1 && a <= 3) out.add(`${NUM_WORDS[a]} ${a === 1 ? p.one : p.many} and ${NUM_WORDS[b]} more. How many ${p.many} in all?`.replace(/^./, (c) => c.toUpperCase()));
      if (a >= 2 && a <= 5 && b >= 1 && b < a) out.add(`${NUM_WORDS[a]} ${p.many}. ${NUM_WORDS[b]} go away. How many are left?`.replace(/^./, (c) => c.toUpperCase()));
      if (a >= 2 && a <= 10 && b >= 1 && a + b <= 10) out.add(`There are ${NUM_WORDS[a]} ${p.many}. ${NUM_WORDS[b]} more come. How many now?`.replace(/(^|\. )([a-z])/g, (m, s, c) => s + c.toUpperCase()));
      if (a >= 2 && a <= 10 && b >= 1 && b < a) out.add(`There are ${NUM_WORDS[a]} ${p.many}. ${NUM_WORDS[b]} go away. How many are left?`.replace(/(^|\. )([a-z])/g, (m, s, c) => s + c.toUpperCase()));
    }
    for (const q of PICS) if (q !== p) out.add(`Which has more? The ${p.many} or the ${q.many}?`);
  }
  for (let n = 0; n <= 20; n++) { out.add(`Which group has ${NUM_WORDS[n]}?`); for (let m = 0; m <= 10; m++) out.add(`Which number is bigger, ${NUM_WORDS[n]} or ${NUM_WORDS[m]}?`); }
  for (let a = 0; a <= 5; a++) for (let b = 0; b <= 5; b++) { out.add(`What is ${NUM_WORDS[a]} plus ${NUM_WORDS[b]}?`); out.add(`What is ${NUM_WORDS[a]} minus ${NUM_WORDS[b]}?`); }
  ['Which has more? Or are they the same?', 'Which has fewer? Or are they the same?', 'What shape is this?', 'What letter is this?', 'Read this word. Which picture is it?'].forEach((t) => out.add(t));
  for (const [, n] of [['🐱', 'cat'], ['🐦', 'bird'], ['⚽', 'ball'], ['🐶', 'dog']]) out.add(`Where is the ${n}?`);
  for (const [, n] of SOLIDS) out.add(`Is a ${n} flat, or solid?`);
  for (const l of 'abcdefghijklmnopqrstuvwxyz') { out.add(`Which picture starts with the letter ${l.toUpperCase()}?`); out.add(`Which picture starts with the short ${l.toUpperCase()} sound?`); }
  for (const w of W) { out.add(`Which one starts with the same sound as ${w[1]}?`); out.add(`Which one ends with the same sound as ${w[1]}?`); out.add(w[1]); }
  for (const [, w] of SYL) out.add(`Clap the word: ${w}. How many claps?`);
  for (const c of COMPOUND) { out.add(`Put ${c[1]} and ${c[3]} together. What word do you get?`); out.add(c[4]); }
  for (const w of SIGHT1.concat(SIGHT2)) out.add(`Find the word: ${w}.`);
  for (const c of CLAPS.slice(1)) out.add(c);
  for (let n = 0; n <= 20; n++) out.add(String(n));
  for (const l of 'ABCDEFGHIJKLMNOPRSTW') out.add(l);
  for (const [, n] of SHAPES) out.add(n[0].toUpperCase() + n.slice(1));
  ['Above the box', 'Below the box', 'Beside the box', 'Flat', 'Solid', 'They are the same'].forEach((t) => out.add(t));
  for (const p of PICS) out.add(`The ${p.many}`);
  return [...out];
}
