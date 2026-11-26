// Math generators. gen[skill][level](r) -> item
// item: { prompt, say?, visual?, answer, hints: [gentle, scaffold, worked], explain? }
//   answer: {type:'number', value, unit?} | {type:'choice', choices, correct} | {type:'coins', value}
//   hints[1] is shown together with visual.reveal = true (labels, jumps, counts appear)
import { choice, nearNumbers, NAMES, THINGS, plural } from './util.js';

const COIN = { penny: 1, nickel: 5, dime: 10, quarter: 25, dollar: 100 };
const fmtCents = (c) => (c >= 100 ? `$${(c / 100).toFixed(2)}` : `${c}¢`);
const pad2 = (n) => String(n).padStart(2, '0');
const fmtTime = (h, m) => `${h}:${pad2(m)}`;
const ones = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const tensW = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export function numberName(n) {
  if (n < 20) return ones[n];
  if (n < 100) return tensW[Math.floor(n / 10)] + (n % 10 ? '-' + ones[n % 10] : '');
  const h = Math.floor(n / 100), rest = n % 100;
  return ones[h] + ' hundred' + (rest ? ' ' + numberName(rest) : '');
}

// ------------------------------------------------------------------ add & subtract
function addSubFact(r, max, minSum = 0) {
  if (r.chance(0.5)) {
    const a = r.int(1, max - 1), b = r.int(Math.max(1, minSum - a), max - a);
    return { a, b, op: '+', ans: a + b };
  }
  const c = r.int(Math.max(minSum, 3), max), b = r.int(1, c - 1);
  return { a: c, b, op: '−', ans: c - b };
}
function jumpHints(a, b, op, ans) {
  const toTen = op === '+' ? (10 - (a % 10)) % 10 : a % 10;
  const worked = op === '+'
    ? (toTen && b > toTen ? `${a} + ${toTen} = ${a + toTen}. Then ${b - toTen} more makes ${ans}.` : `Start at ${a} and count on ${b}: that lands on ${ans}.`)
    : (toTen && b > toTen ? `${a} − ${toTen} = ${a - toTen}. Then take ${b - toTen} more to get ${ans}.` : `Start at ${a} and count back ${b}: that lands on ${ans}.`);
  return [
    op === '+' ? `Start at the bigger number and count on.` : `Start at ${a} and count back ${b}.`,
    op === '+' ? `Try making a ten first. Watch the jumps on the number line.` : `Take away to the ten first, then the rest.`,
    worked,
  ];
}
const nl = (a, b, op) => {
  const lo = op === '+' ? a : a - b, hi = op === '+' ? a + b : a;
  const span = hi - lo;
  const step = span > 40 ? 10 : 1;
  return { type: 'numberline', min: Math.floor((lo - 2) / step) * step, max: Math.ceil((hi + 2) / step) * step, from: a, to: op === '+' ? a + b : a - b, step };
};

const addsub = [
  (r) => { const f = addSubFact(r, 20); return { prompt: `${f.a} ${f.op} ${f.b} = ?`, visual: nl(f.a, f.b, f.op === '+' ? '+' : '-'), answer: { type: 'number', value: f.ans }, hints: jumpHints(f.a, f.b, f.op === '+' ? '+' : '-', f.ans) }; },
  (r) => {
    const a = r.int(6, 9), b = r.int(11 - a, 9);
    if (r.chance(0.5)) return { prompt: `${a} + ${b} = ?`, visual: nl(a, b, '+'), answer: { type: 'number', value: a + b }, hints: jumpHints(a, b, '+', a + b) };
    const c = a + b;
    return { prompt: `${c} − ${b} = ?`, visual: nl(c, b, '-'), answer: { type: 'number', value: a }, hints: [`Think: ${b} + ? = ${c}`, `Subtraction is addition backwards. ${b} plus what makes ${c}?`, `${b} + ${a} = ${c}, so ${c} − ${b} = ${a}.`] };
  },
  (r) => {
    const a = r.int(21, 89), b = r.int(2, 9), op = r.chance(0.5) ? '+' : '-';
    const ans = op === '+' ? a + b : a - b;
    if (ans > 100) return addsub[2](r);
    return { prompt: `${a} ${op === '+' ? '+' : '−'} ${b} = ?`, visual: nl(a, b, op), answer: { type: 'number', value: ans }, hints: jumpHints(a, b, op, ans) };
  },
  (r) => {
    const a = r.int(23, 78), b = r.int(11, 99 - a), op = r.chance(0.5) ? '+' : '-';
    if (op === '-') { const big = a + b; return { prompt: `${big} − ${b} = ?`, visual: { type: 'blocks', n: big }, answer: { type: 'number', value: a }, hints: [`Take away the tens first, then the ones.`, `${big} − ${Math.floor(b / 10) * 10} = ${big - Math.floor(b / 10) * 10}. Now take away ${b % 10} more.`, `${big} − ${b} = ${a}`] }; }
    return { prompt: `${a} + ${b} = ?`, visual: { type: 'blocks', n: a, add: b }, answer: { type: 'number', value: a + b }, hints: [`Add the tens, then add the ones.`, `${Math.floor(a / 10) * 10} + ${Math.floor(b / 10) * 10} = ${(Math.floor(a / 10) + Math.floor(b / 10)) * 10}, and ${a % 10} + ${b % 10} = ${(a % 10) + (b % 10)}.`, `So ${a} + ${b} = ${a + b}.`] };
  },
  (r) => {
    const t = r.pick(THINGS), n1 = r.pick(NAMES), n2 = r.pick(NAMES.filter((x) => x !== n1));
    const kind = r.int(0, 3);
    const a = r.int(15, 60), b = r.int(8, 39);
    if (kind === 0) return { prompt: `${n1} had ${plural(a, t)}. ${n1} found ${b} more. How many ${t.many} does ${n1} have now?`, visual: { type: 'emoji', text: t.icon }, answer: { type: 'number', value: a + b }, hints: [`"Found more" means the number gets bigger. Add.`, `${a} + ${b} = ?`, `${a} + ${b} = ${a + b}.`] };
    if (kind === 1) return { prompt: `${n1} had some ${t.many}. ${n1} got ${b} more and now has ${a + b}. How many did ${n1} have at the start?`, visual: { type: 'emoji', text: t.icon }, answer: { type: 'number', value: a }, hints: [`The start is missing. What plus ${b} makes ${a + b}?`, `? + ${b} = ${a + b}. Try ${a + b} − ${b}.`, `${a + b} − ${b} = ${a}.`] };
    if (kind === 2) return { prompt: `${n1} has ${plural(a + b, t)}. ${n2} has ${b} fewer. How many does ${n2} have?`, visual: { type: 'emoji', text: t.icon }, answer: { type: 'number', value: a }, hints: [`"Fewer" means ${n2} has less. Subtract.`, `${a + b} − ${b} = ?`, `${a + b} − ${b} = ${a}.`] };
    return { prompt: `${n1} had ${plural(a + b, t)} and gave some to ${n2}. Now ${n1} has ${a}. How many did ${n1} give away?`, visual: { type: 'emoji', text: t.icon }, answer: { type: 'number', value: b }, hints: [`How far is it from ${a} up to ${a + b}?`, `${a} + ? = ${a + b}`, `${a + b} − ${a} = ${b}.`] };
  },
  (r) => {
    const a = r.int(120, 780), b = r.int(105, 999 - a), op = r.chance(0.5) ? '+' : '-';
    if (op === '+') return { prompt: `${a} + ${b} = ?`, visual: { type: 'blocks', n: a, add: b }, answer: { type: 'number', value: a + b }, hints: [`Add hundreds, then tens, then ones.`, `Hundreds: ${Math.floor(a / 100)}+${Math.floor(b / 100)}. Tens: ${Math.floor(a / 10) % 10}+${Math.floor(b / 10) % 10}. Ones: ${a % 10}+${b % 10}. Trade 10 ones for a ten if you need to.`, `${a} + ${b} = ${a + b}.`] };
    const big = a + b;
    return { prompt: `${big} − ${b} = ?`, visual: { type: 'blocks', n: big }, answer: { type: 'number', value: a }, hints: [`Subtract hundreds, then tens, then ones.`, `If you don't have enough ones, break a ten into 10 ones.`, `${big} − ${b} = ${a}.`] };
  },
  (r) => {
    const n = r.int(3, 4), nums = Array.from({ length: n }, () => r.int(11, 39));
    const sum = nums.reduce((a, b) => a + b, 0);
    return { prompt: `${nums.join(' + ')} = ?`, answer: { type: 'number', value: sum }, hints: [`Add the tens together, then the ones.`, `Tens: ${nums.map((x) => Math.floor(x / 10) * 10).join(' + ')}. Ones: ${nums.map((x) => x % 10).join(' + ')}.`, `${nums.reduce((a, x) => a + Math.floor(x / 10) * 10, 0)} + ${nums.reduce((a, x) => a + (x % 10), 0)} = ${sum}.`] };
  },
];

// ------------------------------------------------------------------ place value
const place = [
  (r) => {
    const n = r.int(12, 99), t = Math.floor(n / 10), o = n % 10;
    if (r.chance(0.5)) return { prompt: `What number do these blocks show?`, visual: { type: 'blocks', n }, answer: { type: 'number', value: n }, hints: [`Count the tens rods, then the ones cubes.`, `There are ${t} tens and ${o} ones.`, `${t} tens = ${t * 10}, plus ${o} ones = ${n}.`] };
    return { prompt: `How many tens are in ${n}?`, visual: { type: 'blocks', n }, answer: choice(r, t, [o, n, t + 1, t - 1]), hints: [`The tens digit is on the left.`, `${n} is ${t} tens and ${o} ones.`, `${t} tens.`] };
  },
  (r) => {
    const n = r.int(101, 999), h = Math.floor(n / 100), t = Math.floor(n / 10) % 10, o = n % 10;
    if (r.chance(0.5)) return { prompt: `What number do these blocks show?`, visual: { type: 'blocks', n }, answer: { type: 'number', value: n }, hints: [`Count the hundreds flats, the tens rods, then the ones.`, `${h} hundreds, ${t} tens, ${o} ones.`, `${h * 100} + ${t * 10} + ${o} = ${n}.`] };
    const which = r.pick(['hundreds', 'tens', 'ones']);
    const ans = which === 'hundreds' ? h : which === 'tens' ? t : o;
    return { prompt: `In ${n}, what digit is in the ${which} place?`, answer: choice(r, ans, [h, t, o, (ans + 1) % 10, (ans + 5) % 10]), hints: [`From the right: ones, then tens, then hundreds.`, `${n}: ${h} is hundreds, ${t} is tens, ${o} is ones.`, `The ${which} digit is ${ans}.`] };
  },
  (r) => {
    const n = r.int(101, 999), h = Math.floor(n / 100), t = Math.floor(n / 10) % 10, o = n % 10;
    if (r.chance(0.5)) {
      const parts = [h * 100, t * 10, o].filter((x) => x).join(' + ');
      return { prompt: `Which number is ${parts}?`, answer: choice(r, n, [h * 100 + o * 10 + t, t * 100 + h * 10 + o, +(`${h}0${t}${o}`), n + 10]), hints: [`Put the hundreds, tens and ones together.`, `${h} hundreds, ${t} tens, ${o} ones.`, `${parts} = ${n}.`] };
    }
    return { prompt: `Which number is "${numberName(n)}"?`, say: `Which number is ${numberName(n)}?`, answer: choice(r, n, [h * 100 + o * 10 + t, h * 100 + o, +(`${h}${t}${o}`) + 100, +(`${h}0${t}${o}`)]), hints: [`Listen for the hundreds first.`, `"${ones[h]} hundred" means ${h} in the hundreds place.`, `"${numberName(n)}" is ${n}.`] };
  },
  (r) => {
    const a = r.int(100, 999);
    let b = r.chance(0.2) ? a : r.chance(0.5) ? +String(a).split('').reverse().join('') : a + r.pick([-100, 100, -10, 10, -1, 1]) * r.int(1, 3);
    if (b < 100 || b > 999) b = a + 1;
    const sign = a > b ? '>' : a < b ? '<' : '=';
    return { prompt: `${a}  ☐  ${b}`, say: `Which sign goes in the box between ${a} and ${b}?`, answer: choice(r, { text: sign }, [{ text: '>' }, { text: '<' }, { text: '=' }], 3, (o) => o.text), hints: [`Compare the hundreds first. If they match, compare the tens.`, `The open mouth of > and < always eats the bigger number.`, `${a} ${sign} ${b}`] };
  },
  (r) => {
    const n = r.int(11, 89) * 10 + r.int(0, 9), d = r.pick([10, 100]) * r.pick([1, -1]);
    const ans = n + d;
    if (ans < 100 || ans > 999) return place[4](r);
    return { prompt: `What is ${Math.abs(d)} ${d > 0 ? 'more' : 'less'} than ${n}?`, answer: { type: 'number', value: ans }, hints: [`Only the ${Math.abs(d) === 10 ? 'tens' : 'hundreds'} digit changes.`, `${n}: change the ${Math.abs(d) === 10 ? 'tens' : 'hundreds'} digit by one.`, `${n} ${d > 0 ? '+' : '−'} ${Math.abs(d)} = ${ans}.`] };
  },
  (r) => {
    const to = r.pick([10, 100]), n = to === 10 ? r.int(11, 989) : r.int(110, 989);
    if (n % to === to / 2) return place[5](r);
    const ans = Math.round(n / to) * to;
    return { prompt: `Round ${n} to the nearest ${to}.`, visual: { type: 'numberline', min: Math.floor(n / to) * to, max: Math.floor(n / to) * to + to, from: n, to: n, step: to / 10, point: n }, answer: choice(r, ans, [Math.floor(n / to) * to === ans ? ans + to : ans - to, n, ans + to * 2]), hints: [`Which ${to === 10 ? 'ten' : 'hundred'} is ${n} closer to?`, `Look at the ${to === 10 ? 'ones' : 'tens'} digit: 5 or more rounds up.`, `${n} rounds to ${ans}.`] };
  },
];

// ------------------------------------------------------------------ patterns
const patterns = [
  (r) => {
    const s = r.pick([5, 10]), start = s * r.int(0, 15), miss = r.int(1, 3), seq = [0, 1, 2, 3, 4].map((i) => start + i * s);
    return { prompt: `Count by ${s}s: ${seq.map((v, i) => (i === miss ? '?' : v)).join(', ')}`, answer: { type: 'number', value: seq[miss] }, hints: [`Each number is ${s} more than the one before.`, `${seq[miss - 1]} + ${s} = ?`, `The missing number is ${seq[miss]}.`] };
  },
  (r) => {
    const s = r.pick([100, 10, 5]), start = s === 100 ? 100 * r.int(0, 4) : r.int(10, 90) * 10, miss = r.int(1, 3), seq = [0, 1, 2, 3, 4].map((i) => start + i * s);
    return { prompt: `What comes in the gap? ${seq.map((v, i) => (i === miss ? '?' : v)).join(', ')}`, answer: { type: 'number', value: seq[miss] }, hints: [`How much does it grow each time?`, `It grows by ${s}.`, `${seq[miss - 1]} + ${s} = ${seq[miss]}.`] };
  },
  (r) => {
    const n = r.int(4, 20), even = n % 2 === 0;
    return { prompt: `Is ${n} odd or even?`, visual: { type: 'pairs', n }, answer: choice(r, { text: even ? 'Even' : 'Odd' }, [{ text: even ? 'Odd' : 'Even' }], 2, (o) => o.text), hints: [`Even numbers can be split into pairs with none left over.`, `Look at the pairs. Is one left over?`, `${n} ${even ? 'makes pairs with none left: even.' : 'has one left over: odd.'}`] };
  },
  (r) => {
    const rows = r.int(2, 5), cols = r.int(2, 5), t = r.pick(THINGS);
    if (r.chance(0.5)) return { prompt: `${rows} rows of ${plural(cols, t)}. How many in all?`, visual: { type: 'array', rows, cols, emoji: t.icon }, answer: { type: 'number', value: rows * cols }, hints: [`Count one row, then add the rows together.`, `${Array(rows).fill(cols).join(' + ')}`, `${Array(rows).fill(cols).join(' + ')} = ${rows * cols}`] };
    const eq = Array(rows).fill(cols).join(' + ');
    return { prompt: `Which addition matches the array?`, visual: { type: 'array', rows, cols, emoji: t.icon }, answer: choice(r, { text: eq }, [{ text: Array(cols).fill(rows + 1).join(' + ') }, { text: `${rows} + ${cols}` }, { text: Array(rows).fill(cols + 1).join(' + ') }], 3, (o) => o.text), hints: [`Each row is one number in the sum.`, `There are ${rows} rows with ${cols} in each row.`, eq] };
  },
  (r) => {
    const step = r.int(3, 9), start = r.int(1, 12), seq = [0, 1, 2, 3].map((i) => start + i * step);
    return { prompt: `What is the rule? ${seq.join(', ')}, ...`, answer: choice(r, { text: `add ${step}` }, [{ text: `add ${step + 1}` }, { text: `add ${step - 1}` }, { text: `subtract ${step}` }], 4, (o) => o.text), hints: [`Find how much it grows from one number to the next.`, `${seq[1]} − ${seq[0]} = ${step}. Check the others too.`, `The rule is add ${step}.`] };
  },
];

// ------------------------------------------------------------------ multiply & divide
const timesHint = (a, b) => [
  `${a} × ${b} means ${a} groups of ${b}.`,
  `Skip-count by ${b}, ${a} times.`,
  `${Array.from({ length: a }, (_, i) => b * (i + 1)).join(', ')}. So ${a} × ${b} = ${a * b}.`,
];
const multdiv = [
  (r) => {
    const g = r.int(2, 5), each = r.pick([2, 5, 10]), t = r.pick(THINGS);
    return { prompt: `${g} baskets with ${plural(each, t)} in each. How many ${t.many}?`, visual: { type: 'groups', groups: g, each, emoji: t.icon }, answer: { type: 'number', value: g * each }, hints: timesHint(g, each) };
  },
  (r) => { const a = r.int(0, 5), b = r.int(1, 10); const [x, y] = r.chance(0.5) ? [a, b] : [b, a]; return { prompt: `${x} × ${y} = ?`, visual: x * y <= 30 && x && y ? { type: 'array', rows: x, cols: y, emoji: '●' } : null, answer: { type: 'number', value: x * y }, hints: x === 0 || y === 0 ? [`Zero groups of anything is...`, `Anything times 0 is 0.`, `${x} × ${y} = 0.`] : timesHint(x, y) }; },
  (r) => { const a = r.int(2, 10), b = r.int(2, 10); return { prompt: `${a} × ${b} = ?`, answer: { type: 'number', value: a * b }, hints: [`Use a fact you know. ${a} × ${b} = ${b} × ${a}.`, `${a} × ${b - 1} = ${a * (b - 1)}, then add one more ${a}.`, `${a * (b - 1)} + ${a} = ${a * b}.`] }; },
  (r) => {
    const d = r.int(2, 10), q = r.int(2, 10), n = d * q, t = r.pick(THINGS);
    if (r.chance(0.5)) return { prompt: `${n} ÷ ${d} = ?`, answer: { type: 'number', value: q }, hints: [`Think: ${d} times what makes ${n}?`, `${d} × ? = ${n}`, `${d} × ${q} = ${n}, so ${n} ÷ ${d} = ${q}.`] };
    return { prompt: `Share ${plural(n, t)} equally into ${d} piles. How many in each pile?`, visual: n <= 30 ? { type: 'groups', groups: d, each: q, emoji: t.icon, hidden: true } : null, answer: { type: 'number', value: q }, hints: [`Deal them out one at a time.`, `${d} piles × ? = ${n}`, `${d} × ${q} = ${n}, so each pile has ${q}.`] };
  },
  (r) => {
    const a = r.int(2, 10), b = r.int(2, 10), p = a * b;
    const forms = [
      [`${a} × ? = ${p}`, b, `${p} ÷ ${a} = ${b}`],
      [`? × ${b} = ${p}`, a, `${p} ÷ ${b} = ${a}`],
      [`${p} ÷ ? = ${b}`, a, `${b} × ${a} = ${p}`],
      [`? ÷ ${a} = ${b}`, p, `${a} × ${b} = ${p}`],
    ];
    const [q, ans, w] = r.pick(forms);
    return { prompt: `What number makes this true?  ${q}`, answer: { type: 'number', value: ans }, hints: [`Multiplication and division undo each other.`, `Use the fact family for ${a}, ${b} and ${p}.`, w] };
  },
  (r) => {
    const n1 = r.pick(NAMES), a = r.int(3, 9), b = r.int(2, 9);
    const stories = [
      () => ({ prompt: `${n1} is making ${a} swords. Each sword needs ${b} bars of bronze. How many bars does ${n1} need?`, ans: a * b, hint: `${a} groups of ${b}`, worked: `${a} × ${b} = ${a * b}` }),
      () => ({ prompt: `${n1} picked ${a * b} apples and puts ${b} in each basket. How many baskets?`, ans: a, hint: `How many groups of ${b} fit in ${a * b}?`, worked: `${a * b} ÷ ${b} = ${a}` }),
      () => ({ prompt: `A garden has ${a} rows of carrots with ${b} carrots in each row. How many carrots?`, ans: a * b, hint: `${a} rows of ${b}`, worked: `${a} × ${b} = ${a * b}` }),
      () => ({ prompt: `${a * b} travelers share ${a} boats equally. How many ride in each boat?`, ans: b, hint: `Split ${a * b} into ${a} equal groups.`, worked: `${a * b} ÷ ${a} = ${b}` }),
    ];
    const s = r.pick(stories)();
    return { prompt: s.prompt, answer: { type: 'number', value: s.ans }, hints: [`Is it equal groups? Then multiply or divide.`, s.hint, s.worked] };
  },
  (r) => { const a = r.int(2, 9), b = r.int(1, 9) * 10; return { prompt: `${a} × ${b} = ?`, answer: { type: 'number', value: a * b }, hints: [`${b} is ${b / 10} tens.`, `${a} × ${b / 10} tens = ${a * (b / 10)} tens.`, `${a * (b / 10)} tens = ${a * b}.`] }; },
  (r) => {
    const n1 = r.pick(NAMES), g = r.int(3, 8), each = r.int(3, 6), sold = r.int(2, g * each - 2);
    return { prompt: `${n1} fills ${g} baskets with ${each} apples each, then sells ${sold} apples. How many apples are left?`, answer: { type: 'number', value: g * each - sold }, hints: [`Two steps: first find all the apples, then take away.`, `${g} × ${each} = ${g * each} apples in all.`, `${g * each} − ${sold} = ${g * each - sold}.`] };
  },
];

// ------------------------------------------------------------------ money
function coinSet(r, kinds, maxTotal) {
  const coins = [];
  let total = 0;
  const n = r.int(2, 6);
  for (let i = 0; i < n; i++) {
    const k = r.pick(kinds);
    if (total + COIN[k] > maxTotal) continue;
    coins.push(k); total += COIN[k];
  }
  if (!coins.length) { coins.push(kinds[0]); total = COIN[kinds[0]]; }
  coins.sort((a, b) => COIN[b] - COIN[a]);
  return { coins, total };
}
const coinHint = (coins) => {
  let run = 0;
  return `Count the biggest coins first: ${coins.map((c) => (run += COIN[c])).map((v) => v + '¢').join(', ')}.`;
};
const money = [
  (r) => { const s = coinSet(r, ['dime', 'nickel', 'penny'], 49); return { prompt: `How many cents is this?`, visual: { type: 'coins', coins: s.coins }, answer: { type: 'number', value: s.total, unit: '¢' }, hints: [`Dime = 10¢, nickel = 5¢, penny = 1¢.`, coinHint(s.coins), `It's ${s.total}¢.`] }; },
  (r) => {
    if (r.chance(0.35)) { const v = r.int(12, 95); return { prompt: `Pay exactly ${v}¢. Tap the coins.`, answer: { type: 'coins', value: v }, hints: [`Start with quarters if you can.`, `How many quarters fit in ${v}¢ without going over? Then dimes, nickels, pennies.`, `${Math.floor(v / 25)} quarters, then make the remaining ${v % 25}¢.`] }; }
    const s = coinSet(r, ['quarter', 'dime', 'nickel', 'penny'], 99); return { prompt: `How many cents is this?`, visual: { type: 'coins', coins: s.coins }, answer: { type: 'number', value: s.total, unit: '¢' }, hints: [`Quarter = 25¢. Two quarters = 50¢.`, coinHint(s.coins), `It's ${s.total}¢.`] };
  },
  (r) => {
    const dollars = r.int(1, 4), s = coinSet(r, ['quarter', 'dime', 'nickel', 'penny'], 99);
    const total = dollars * 100 + s.total;
    const coins = [...Array(dollars).fill('dollar'), ...s.coins];
    return { prompt: `How much money is this?`, visual: { type: 'coins', coins }, answer: choice(r, { text: fmtCents(total) }, [{ text: fmtCents(dollars * 100 + (s.total % 10) * 10 + Math.floor(s.total / 10)) }, { text: `$${dollars + s.total}.00` }, { text: fmtCents(total + 10) }, { text: fmtCents(total - 5) }], 4, (o) => o.text), hints: [`Count the dollar bills first, then the coins.`, `${dollars} dollar${dollars > 1 ? 's' : ''} and ${s.total} cents.`, `That's ${fmtCents(total)}.`] };
  },
  (r) => {
    const n1 = r.pick(NAMES), price = r.int(11, 89), pay = price <= 50 && r.chance(0.5) ? 50 : 100;
    const item = r.pick(['a loaf of bread', 'a fishing hook', 'a honey scone', 'a lantern wick', 'a bag of nails']);
    if (r.chance(0.5)) return { prompt: `${item[0].toUpperCase() + item.slice(1)} costs ${price}¢. ${n1} pays with ${pay === 100 ? 'a dollar' : 'two quarters'} (${pay}¢). How much change does ${n1} get back?`, answer: { type: 'number', value: pay - price, unit: '¢' }, hints: [`Change means: how much more from the price up to what you paid.`, `Count up from ${price}¢ to ${pay}¢.`, `${pay} − ${price} = ${pay - price}¢.`] };
    const b = r.int(10, 45);
    return { prompt: `${n1} buys ${item} for ${price}¢ and a ribbon for ${b}¢. How much is that in all?`, answer: { type: 'number', value: price + b, unit: '¢' }, hints: [`"In all" means add.`, `${price}¢ + ${b}¢`, `${price + b}¢ ${price + b >= 100 ? `which is ${fmtCents(price + b)}` : ''}`] };
  },
];

// ------------------------------------------------------------------ time
function clockWrongs(r, h, m, fives) {
  const wrong = [];
  const swapH = Math.max(1, Math.round(m / 5)) || 12, swapM = (h % 12) * 5;
  wrong.push([swapH, swapM]);
  wrong.push([h === 12 ? 1 : h + 1, m]);
  wrong.push([h, (m + (fives ? 15 : 10)) % 60]);
  wrong.push([h === 1 ? 12 : h - 1, m]);
  return wrong.map(([a, b]) => ({ text: fmtTime(a, b) }));
}
const time = [
  (r) => { const h = r.int(1, 12), m = r.pick([0, 30]); return { prompt: `What time does the clock show?`, visual: { type: 'clock', h, m }, answer: choice(r, { text: fmtTime(h, m) }, clockWrongs(r, h, m, true), 4, (o) => o.text), hints: [`The short hand shows the hour. The long hand shows the minutes.`, m === 0 ? `The long hand points straight up at 12: that's o'clock.` : `The long hand points down at 6: that's 30 minutes, half past.`, `It's ${fmtTime(h, m)}.`] }; },
  (r) => { const h = r.int(1, 12), m = r.int(0, 11) * 5; return { prompt: `What time does the clock show?`, visual: { type: 'clock', h, m }, answer: choice(r, { text: fmtTime(h, m) }, clockWrongs(r, h, m, true), 4, (o) => o.text), hints: [`Count by 5s for each number the long hand passes.`, `The long hand is on the ${m / 5 || 12}: that's ${m} minutes.`, `It's ${fmtTime(h, m)}.`] }; },
  (r) => {
    const acts = [['eats breakfast', 7, 'a.m.'], ['goes to sleep', 8, 'p.m.'], ['watches the sunset', 7, 'p.m.'], ['opens the market', 9, 'a.m.'], ['eats lunch', 12, 'p.m.'], ['sees the moon come up', 9, 'p.m.'], ['milks the goats at sunrise', 6, 'a.m.'], ['eats supper', 6, 'p.m.']];
    const [a, h, ap] = r.pick(acts), n1 = r.pick(NAMES);
    return { prompt: `${n1} ${a} at ${h}:00. Is that a.m. or p.m.?`, answer: choice(r, { text: ap }, [{ text: ap === 'a.m.' ? 'p.m.' : 'a.m.' }], 2, (o) => o.text), hints: [`a.m. is from midnight to noon: the morning.`, `p.m. is from noon to midnight: afternoon and night.`, `${a} happens in the ${ap === 'a.m.' ? 'morning' : h === 12 ? 'middle of the day' : 'evening'}, so it's ${ap}`] };
  },
  (r) => { const h = r.int(1, 12), m = r.int(1, 59); return { prompt: `What time does the clock show?`, visual: { type: 'clock', h, m, ticks: true }, answer: choice(r, { text: fmtTime(h, m) }, [{ text: fmtTime(h, (m + 5) % 60) }, { text: fmtTime(h, Math.max(0, m - 1)) === fmtTime(h, m) ? fmtTime(h, m + 2) : fmtTime(h, m - 1) }, { text: fmtTime(h === 12 ? 1 : h + 1, m) }], 4, (o) => o.text), hints: [`Count by 5s to the last number, then count the little marks by 1s.`, `The long hand is a few marks past the ${Math.floor(m / 5) || 12}.`, `It's ${fmtTime(h, m)}.`] }; },
  (r) => {
    const h = r.int(1, 11), m = r.int(0, 8) * 5, dur = r.int(2, 9) * 5, e = m + dur;
    const end = e >= 60 ? fmtTime(h + 1, e - 60) : fmtTime(h, e);
    const n1 = r.pick(NAMES), what = r.pick(['fishing', 'chopping wood', 'baking bread', 'walking to Orem', 'reading at the archive']);
    if (r.chance(0.5)) return { prompt: `${n1} started ${what} at ${fmtTime(h, m)} and stopped at ${end}. How many minutes was that?`, visual: { type: 'numberline', min: 0, max: 60, from: 0, to: dur, step: 5, timeLine: { h, m } }, answer: { type: 'number', value: dur, unit: 'minutes' }, hints: [`Count forward from ${fmtTime(h, m)} to ${end} by 5s.`, `Jump to the next hour if you need to, then add the rest.`, `It took ${dur} minutes.`] };
    return { prompt: `${n1} starts ${what} at ${fmtTime(h, m)} and takes ${dur} minutes. What time does ${n1} finish?`, answer: choice(r, { text: end }, [{ text: fmtTime(h, (m + dur + 10) % 60) }, { text: fmtTime(h + 1, m) }, { text: fmtTime(h, Math.max(0, (m + dur - 10) % 60)) }], 4, (o) => o.text), hints: [`Add ${dur} minutes to ${fmtTime(h, m)}.`, `${m} + ${dur} = ${m + dur} minutes${m + dur >= 60 ? `, and 60 minutes makes a new hour` : ''}.`, `${n1} finishes at ${end}.`] };
  },
];

// ------------------------------------------------------------------ measure
const OBJ = [['🪵', 'log'], ['🗡️', 'sword'], ['🖍️', 'crayon'], ['🥖', 'loaf'], ['🪶', 'feather'], ['🐟', 'fish'], ['🥕', 'carrot'], ['🔑', 'key']];
const measure = [
  (r) => { const [e, n] = r.pick(OBJ), len = r.int(2, 11), unit = r.pick(['inches', 'centimeters']); return { prompt: `How long is the ${n}?`, visual: { type: 'ruler', len, unit, emoji: e, start: 0 }, answer: { type: 'number', value: len, unit }, hints: [`Line up the end of the ${n} with 0.`, `Read the number at the other end.`, `The ${n} is ${len} ${unit} long.`] }; },
  (r) => { const [e1, n1] = r.pick(OBJ), [e2, n2] = r.pick(OBJ.filter((o) => o[1] !== n1)); const a = r.int(6, 12), b = r.int(2, a - 1); return { prompt: `How much longer is the ${n1} than the ${n2}?`, visual: { type: 'ruler', len: a, len2: b, unit: 'inches', emoji: e1, emoji2: e2, start: 0 }, answer: { type: 'number', value: a - b, unit: 'inches' }, hints: [`Measure both, then find the difference.`, `The ${n1} is ${a} inches. The ${n2} is ${b} inches.`, `${a} − ${b} = ${a - b} inches longer.`] }; },
  (r) => {
    const items = [['the length of a canoe', 'feet', ['inches', 'feet']], ['the width of a book', 'inches', ['inches', 'feet']], ['the length of a pencil', 'centimeters', ['centimeters', 'meters']], ['the height of a pine tree', 'meters', ['centimeters', 'meters']], ['the length of a bee', 'centimeters', ['centimeters', 'meters']], ['the length of a road between towns', 'miles', ['inches', 'miles']], ['the length of a bed', 'feet', ['inches', 'feet']]];
    const [what, ans, opts] = r.pick(items);
    return { prompt: `Which unit is best for measuring ${what}?`, answer: choice(r, { text: ans }, opts.map((t) => ({ text: t })), 2, (o) => o.text), hints: [`Small things use small units. Big things use big units.`, `An inch is about a thumb. A foot is about a big shoe. A meter is about a big step.`, `Use ${ans}.`] };
  },
  (r) => {
    const n1 = r.pick(NAMES), total = r.int(30, 99), done = r.int(10, total - 5);
    return { prompt: `The trail to the waterfall is ${total} meters long. ${n1} has walked ${done} meters. How many meters are left?`, visual: { type: 'numberline', min: 0, max: Math.ceil(total / 10) * 10, from: done, to: total, step: 10 }, answer: { type: 'number', value: total - done, unit: 'meters' }, hints: [`Find the jump from ${done} to ${total}.`, `Jump to the next ten, then on to ${total}.`, `${total} − ${done} = ${total - done} meters.`] };
  },
  (r) => {
    if (r.chance(0.5)) {
      const items = [['a bucket of water', 'liters', ['liters', 'milliliters']], ['a spoonful of honey', 'milliliters', ['liters', 'milliliters']], ['a horse', 'kilograms', ['grams', 'kilograms']], ['a feather', 'grams', ['grams', 'kilograms']], ['a bathtub of water', 'liters', ['liters', 'milliliters']], ['an apple', 'grams', ['grams', 'kilograms']]];
      const [what, ans, opts] = r.pick(items);
      return { prompt: `Which unit fits best to measure ${what}?`, answer: choice(r, { text: ans }, opts.map((t) => ({ text: t })), 2, (o) => o.text), hints: [`Grams and kilograms measure how heavy. Liters and milliliters measure liquid.`, `"Kilo" and "liter" are the bigger units.`, `Use ${ans}.`] };
    }
    const a = r.int(12, 45), b = r.int(5, 30), u = r.pick(['liters', 'kilograms']);
    return { prompt: u === 'liters' ? `The cook has ${a} liters of soup and makes ${b} more liters. How many liters now?` : `A sack of ore weighs ${a + b} kilograms. ${b} kilograms are taken out. How heavy is it now?`, answer: { type: 'number', value: u === 'liters' ? a + b : a, unit: u }, hints: [`Same units, so just add or subtract.`, u === 'liters' ? `${a} + ${b}` : `${a + b} − ${b}`, `${u === 'liters' ? a + b : a} ${u}.`] };
  },
];

// ------------------------------------------------------------------ data
// Each graph set knows how to talk about itself so questions read naturally.
const GRAPH_SETS = [
  { labels: ['Marta', 'Hal', 'Ruth', 'Gus'], title: 'Fish caught', icon: '🐟', thing: 'fish', how: (l) => `How many fish did ${l} catch?`, more: (a, b) => `How many more fish did ${a} catch than ${b}?`, all: (a, b) => `How many fish did ${a} and ${b} catch in all?`, most: 'Who caught the most fish?' },
  { labels: ['Monday', 'Tuesday', 'Wednesday', 'Thursday'], title: 'Apples picked', icon: '🍎', thing: 'apples', how: (l) => `How many apples were picked on ${l}?`, more: (a, b) => `How many more apples were picked on ${a} than on ${b}?`, all: (a, b) => `How many apples were picked on ${a} and ${b} in all?`, most: 'On which day were the most apples picked?' },
  { labels: ['Carp', 'Bass', 'Catfish', 'Walleye'], title: 'Fish in the net', icon: '🐟', thing: 'fish', how: (l) => `How many ${l.toLowerCase()} are in the net?`, more: (a, b) => `How many more ${a.toLowerCase()} than ${b.toLowerCase()} are in the net?`, all: (a, b) => `How many ${a.toLowerCase()} and ${b.toLowerCase()} are in the net in all?`, most: 'Which fish is there the most of?' },
  { labels: ['Wren', 'Tomas', 'Nell', 'Dana'], title: 'Logs chopped', icon: '🪵', thing: 'logs', how: (l) => `How many logs did ${l} chop?`, more: (a, b) => `How many more logs did ${a} chop than ${b}?`, all: (a, b) => `How many logs did ${a} and ${b} chop in all?`, most: 'Who chopped the most logs?' },
];
function graphData(r, n = 3, max = 9, set = r.pick(GRAPH_SETS)) {
  const cats = set.labels.slice(0, n).map((label) => ({ label, value: r.int(1, max) }));
  return { set, cats };
}
const data = [
  (r) => {
    const { set, cats } = graphData(r, r.int(3, 4), 8);
    const vis = { type: 'bars', kind: 'picture', cats, emoji: set.icon, scale: 1, title: set.title };
    if (r.chance(0.5)) { const c = r.pick(cats); return { prompt: set.how(c.label), visual: vis, answer: { type: 'number', value: c.value }, hints: [`Find the row for ${c.label}.`, `Count each picture in that row.`, `${c.label}: ${c.value}.`] }; }
    const max = Math.max(...cats.map((c) => c.value)); const top = cats.filter((c) => c.value === max);
    if (top.length > 1) return data[0](r);
    return { prompt: set.most, visual: vis, answer: choice(r, { text: top[0].label }, cats.filter((c) => c !== top[0]).map((c) => ({ text: c.label })), 4, (o) => o.text), hints: [`Look for the longest row.`, `Count each row.`, `${top[0].label} has ${max}, the most.`] };
  },
  (r) => {
    const { set, cats } = graphData(r, r.int(3, 4), 12);
    const [a, b] = r.shuffle(cats);
    if (a.value === b.value) return data[1](r);
    const [big, small] = a.value > b.value ? [a, b] : [b, a];
    const vis = { type: 'bars', kind: 'bar', cats, scale: 1, title: set.title };
    if (r.chance(0.5)) return { prompt: set.more(big.label, small.label), visual: vis, answer: { type: 'number', value: big.value - small.value }, hints: [`Read both bars, then subtract.`, `${big.label}: ${big.value}. ${small.label}: ${small.value}.`, `${big.value} − ${small.value} = ${big.value - small.value}.`] };
    return { prompt: set.all(a.label, b.label), visual: vis, answer: { type: 'number', value: a.value + b.value }, hints: [`Read both bars, then add.`, `${a.label}: ${a.value}. ${b.label}: ${b.value}.`, `${a.value} + ${b.value} = ${a.value + b.value}.`] };
  },
  (r) => {
    const scale = r.pick([2, 5, 10]);
    const set = r.pick([GRAPH_SETS[0], GRAPH_SETS[3]]);
    const { cats } = graphData(r, r.int(3, 4), 6, set);
    cats.forEach((c) => (c.value *= scale));
    const c = r.pick(cats);
    return { prompt: `Each ${set.icon} stands for ${scale} ${set.thing}. ${set.how(c.label)}`, visual: { type: 'bars', kind: 'picture', cats, emoji: set.icon, scale, title: set.title }, answer: { type: 'number', value: c.value }, hints: [`Count the pictures, then count by ${scale}s.`, `${c.label} has ${c.value / scale} pictures.`, `${c.value / scale} × ${scale} = ${c.value}.`] };
  },
];

// ------------------------------------------------------------------ fractions
const fracName = { 2: 'halves', 3: 'thirds', 4: 'fourths', 6: 'sixths', 8: 'eighths' };
const fracOne = { 2: 'half', 3: 'third', 4: 'fourth', 6: 'sixth', 8: 'eighth' };
const fractions = [
  (r) => { const b = r.pick([2, 3, 4]), shape = r.pick(['circle', 'rect']); return { prompt: `This ${shape === 'circle' ? 'pie' : 'cake'} is cut into equal parts. What are the parts called?`, visual: { type: 'fraction', shape, parts: b, shaded: 0 }, answer: choice(r, { text: fracName[b] }, Object.values(fracName).slice(0, 3).map((t) => ({ text: t })), 3, (o) => o.text), hints: [`Count the equal parts.`, `There are ${b} equal parts.`, `${b} equal parts are called ${fracName[b]}.`] }; },
  (r) => { const b = r.pick([2, 3, 4, 6, 8]); return { prompt: `What fraction is shaded?`, visual: { type: 'fraction', shape: r.pick(['circle', 'rect', 'bar']), parts: b, shaded: 1 }, answer: choice(r, { text: `1/${b}` }, [2, 3, 4, 6, 8].filter((x) => x !== b).map((x) => ({ text: `1/${x}` })), 4, (o) => o.text), hints: [`The bottom number is how many equal parts in all.`, `There are ${b} equal parts and 1 is shaded.`, `1 out of ${b}: 1/${b}, one ${fracOne[b]}.`] }; },
  (r) => { const b = r.pick([3, 4, 6, 8]), a = r.int(2, b - 1); return { prompt: `What fraction is shaded?`, visual: { type: 'fraction', shape: r.pick(['circle', 'rect', 'bar']), parts: b, shaded: a }, answer: choice(r, { text: `${a}/${b}` }, [{ text: `${b - a}/${b}` }, { text: `${b}/${a}` }, { text: `${a}/${b + 1}` }, { text: `1/${b}` }], 4, (o) => o.text), hints: [`Bottom number: parts in all. Top number: parts shaded.`, `${a} shaded out of ${b}.`, `${a}/${b}`] }; },
  (r) => { const b = r.pick([2, 3, 4, 6, 8]), a = r.int(1, b - 1); return { prompt: `What fraction is at the dot?`, visual: { type: 'fracline', den: b, num: a }, answer: choice(r, { text: `${a}/${b}` }, [{ text: `${a}/${b === 8 ? 6 : b + 1}` }, { text: `${b - a}/${b}` }, { text: `1/${b}` }, { text: `${a + 1}/${b}` }].filter((o) => o.text !== `${a}/${b}`), 4, (o) => o.text), hints: [`The space from 0 to 1 is cut into equal parts.`, `There are ${b} parts. Count the jumps from 0 to the dot.`, `${a} jumps of 1/${b} is ${a}/${b}.`] }; },
  (r) => { const pairs = [[1, 2, 2, 4], [1, 2, 3, 6], [1, 2, 4, 8], [1, 3, 2, 6], [2, 3, 4, 6], [1, 4, 2, 8], [3, 4, 6, 8]]; const [a, b, c, d] = r.pick(pairs); return { prompt: `${a}/${b} = ?/${d}`, visual: { type: 'fracbars', fracs: [[a, b], [c, d]], reveal: false }, answer: { type: 'number', value: c }, hints: [`Equal fractions take up the same amount of the bar.`, `Look at the bars: how many ${fracName[d]} cover the same as ${a}/${b}?`, `${a}/${b} = ${c}/${d}.`] }; },
  (r) => {
    if (r.chance(0.5)) { const b = r.pick([3, 4, 6, 8]); let a1 = r.int(1, b - 1), a2 = r.int(1, b - 1); if (a1 === a2) a2 = a1 === 1 ? 2 : 1; const s = a1 > a2 ? '>' : '<'; return { prompt: `${a1}/${b}  ☐  ${a2}/${b}`, say: `Which sign goes between ${a1} ${fracName[b]} and ${a2} ${fracName[b]}?`, visual: { type: 'fracbars', fracs: [[a1, b], [a2, b]] }, answer: choice(r, { text: s }, [{ text: '>' }, { text: '<' }, { text: '=' }], 3, (o) => o.text), hints: [`Same-size parts. Who has more parts?`, `${a1} parts vs ${a2} parts.`, `${a1}/${b} ${s} ${a2}/${b}`] }; }
    let [b1, b2] = r.shuffle([2, 3, 4, 6, 8]); const s = b1 < b2 ? '>' : '<';
    return { prompt: `1/${b1}  ☐  1/${b2}`, say: `Which sign goes between one ${fracOne[b1]} and one ${fracOne[b2]}?`, visual: { type: 'fracbars', fracs: [[1, b1], [1, b2]] }, answer: choice(r, { text: s }, [{ text: '>' }, { text: '<' }, { text: '=' }], 3, (o) => o.text), hints: [`More pieces means smaller pieces.`, `Cut a pie into ${b1} or into ${b2}. Which slices are bigger?`, `1/${b1} ${s} 1/${b2}`] };
  },
];

// ------------------------------------------------------------------ shapes
const SHAPE_NAMES = { 3: 'triangle', 4: 'quadrilateral', 5: 'pentagon', 6: 'hexagon' };
const shapes = [
  (r) => {
    if (r.chance(0.25)) return { prompt: `How many faces does a cube have?`, visual: { type: 'emoji', text: '🎲' }, answer: { type: 'number', value: 6 }, hints: [`A face is a flat side.`, `Top, bottom, front, back, left, right.`, `A cube has 6 faces.`] };
    const n = r.int(3, 6);
    return { prompt: `What is this shape called?`, visual: { type: 'shape', sides: n, rot: r() * 6 }, answer: choice(r, { text: SHAPE_NAMES[n] }, Object.values(SHAPE_NAMES).map((t) => ({ text: t })), 4, (o) => o.text), hints: [`Count the sides.`, `It has ${n} sides and ${n} corners.`, `A shape with ${n} sides is a ${SHAPE_NAMES[n]}.`] };
  },
  (r) => { const rows = r.int(2, 5), cols = r.int(2, 6); return { prompt: `How many squares cover this rectangle?`, visual: { type: 'grid', rows, cols }, answer: { type: 'number', value: rows * cols }, hints: [`Count the squares in one row.`, `${rows} rows of ${cols}.`, `${Array(rows).fill(cols).join(' + ')} = ${rows * cols}.`] }; },
  (r) => { const rows = r.int(2, 6), cols = r.int(2, 7); return { prompt: `What is the area? (Each square is 1 square unit.)`, visual: { type: 'grid', rows, cols }, answer: { type: 'number', value: rows * cols, unit: 'square units' }, hints: [`Area is how many squares cover the shape.`, `${rows} rows with ${cols} in each.`, `${rows} × ${cols} = ${rows * cols} square units.`] }; },
  (r) => { const w = r.int(3, 10), h = r.int(2, 9), u = r.pick(['feet', 'meters']); return { prompt: `A garden is ${w} ${u} long and ${h} ${u} wide. What is its area?`, visual: { type: 'rect', w, h, unit: u }, answer: { type: 'number', value: w * h, unit: `square ${u}` }, hints: [`Area = length × width.`, `${w} × ${h}`, `${w} × ${h} = ${w * h} square ${u}.`] }; },
  (r) => {
    const w = r.int(3, 12), h = r.int(2, 9);
    if (r.chance(0.6)) return { prompt: `Tomas builds a fence around a pen ${w} feet long and ${h} feet wide. How many feet of fence?`, visual: { type: 'rect', w, h, unit: 'ft', perimeter: true }, answer: { type: 'number', value: 2 * (w + h), unit: 'feet' }, hints: [`Perimeter is the distance all the way around.`, `Add all four sides: ${w} + ${h} + ${w} + ${h}.`, `${2 * (w + h)} feet.`] };
    const p = 2 * (w + h);
    return { prompt: `A rectangle has a perimeter of ${p} feet. One side is ${w} feet. How long is the other side?`, visual: { type: 'rect', w, h: '?', unit: 'ft', perimeter: true }, answer: { type: 'number', value: h, unit: 'feet' }, hints: [`Two long sides and two short sides add up to ${p}.`, `${w} + ${w} = ${2 * w}. That leaves ${p - 2 * w} for the two other sides.`, `${p - 2 * w} ÷ 2 = ${h} feet.`] };
  },
];

export const MATH = {
  'm.addsub': addsub, 'm.place': place, 'm.patterns': patterns, 'm.multdiv': multdiv, 'm.money': money,
  'm.time': time, 'm.measure': measure, 'm.data': data, 'm.fractions': fractions, 'm.shapes': shapes,
};
export { COIN, fmtCents };
