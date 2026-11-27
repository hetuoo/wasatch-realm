// Math for grades 4-8 (Utah Core, see reference/utah-grade-4-8-standards.md).
// Every level is a generator; wrong answers are the mistakes students really make.
import { choice } from './util.js';

const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const lcm = (a, b) => (a / gcd(a, b)) * b;
const fr = (n, d) => { if (d < 0) { n = -n; d = -d; } const g = gcd(Math.abs(n), d) || 1; n /= g; d /= g; return d === 1 ? `${n}` : `${n}/${d}`; };
const fmt = (x) => (Number.isInteger(x) ? x.toLocaleString('en-US') : String(+x.toFixed(4)));
// near-miss answers of the same shape, used when the planned mistakes happen to equal the answer
function nearMiss(c) {
  const m = String(c).match(/^(-?\d+)\/(\d+)$/);
  if (m) { const a = +m[1], b = +m[2]; return [`${a + 1}/${b}`, `${a}/${b + 1}`, `${b}/${a || 1}`, `${a + 2}/${b}`]; }
  const n = parseFloat(String(c).replace(/[^\d.-]/g, ''));
  if (isFinite(n)) { const pre = String(c).match(/^[^\d-]*/)[0], suf = String(c).match(/[^\d.]*$/)[0]; return [n + 1, n - 1, n + 2, n * 2].map((x) => `${pre}${+x.toFixed(4)}${suf}`); }
  return [];
}
const pickN = (r, correct, wrongs, n = 4) => choice(r, { text: correct }, [...new Set([...wrongs.map(String), ...nearMiss(correct)])].filter((w) => w !== String(correct) && !/NaN|undefined|Infinity/.test(w)).map((t) => ({ text: t })), n, (o) => o.text);
const Q = (prompt, correct, wrongs, hints, extra = {}) => (r) => ({ prompt, answer: pickN(r, String(correct), wrongs.map(String)), hints, explain: hints[2], ...extra });
const money = (x) => `$${x.toFixed(2)}`;
const NAMES = ['Wren', 'Hollis', 'Marta', 'Brann', 'Juniper', 'Tomas', 'Dana', 'Ezra', 'Lupe', 'Cyrus'];

// ------------------------------------------------------------------ big-number arithmetic
const bigops = [
  (r) => {
    const add = r.chance(0.5), a = r.int(1200, 9800), b = r.int(300, add ? 9000 : a - 100);
    const ans = add ? a + b : a - b;
    const slip = add ? ans - 100 : ans + 100, noBorrow = add ? ans + 10 : ans - 90;
    return Q(`${fmt(a)} ${add ? '+' : '−'} ${fmt(b)} = ?`, fmt(ans), [fmt(slip), fmt(noBorrow), fmt(ans + (add ? -10 : 10))],
      [`Line up the ones, tens, hundreds and thousands.`, add ? `Remember to carry when a column adds to 10 or more.` : `Remember to borrow when the top digit is smaller.`, `${fmt(a)} ${add ? '+' : '−'} ${fmt(b)} = ${fmt(ans)}.`])(r);
  },
  (r) => {
    const a = r.int(120, 4999), b = r.int(3, 9), ans = a * b;
    return Q(`A wagon road needs ${fmt(a)} stones per mile. How many stones for ${b} miles?`, fmt(ans), [fmt(ans - b * 10), fmt(a * (b - 1)), fmt(ans + 100)],
      [`This is ${fmt(a)} × ${b}.`, `Multiply each place: ones, tens, hundreds, thousands, and add the parts.`, `${fmt(a)} × ${b} = ${fmt(ans)}.`])(r);
  },
  (r) => {
    const b = r.int(3, 9), q = r.int(12, 220), rem = r.int(0, b - 1), a = b * q + rem;
    const right = rem ? `${q} R${rem}` : `${q}`;
    return Q(`${fmt(a)} ÷ ${b} = ?`, right, [rem ? `${q}` : `${q} R1`, `${q + 1}${rem ? ` R${rem}` : ''}`, `${q - 1} R${Math.min(b - 1, rem + 1)}`],
      [`How many groups of ${b} fit into ${fmt(a)}?`, `Check: ${b} × ${q} = ${b * q}. What is left over?`, `${fmt(a)} ÷ ${b} = ${right}.`])(r);
  },
  (r) => {
    const a = r.int(23, 99), b = r.int(12, 89), ans = a * b;
    return Q(`${a} × ${b} = ?`, fmt(ans), [fmt(a * (b % 10) + a * Math.floor(b / 10)), fmt(ans + 10 * a), fmt(ans - a)],
      [`Split it: ${a} × ${Math.floor(b / 10) * 10} plus ${a} × ${b % 10}.`, `${a} × ${Math.floor(b / 10) * 10} = ${fmt(a * Math.floor(b / 10) * 10)} and ${a} × ${b % 10} = ${a * (b % 10)}.`, `${a} × ${b} = ${fmt(ans)}.`])(r);
  },
  (r) => {
    if (r.chance(0.5)) {
      const b = r.int(12, 48), q = r.int(14, 96), a = b * q;
      return Q(`${fmt(a)} ÷ ${b} = ?`, q, [q + 1, q - 1, q + 10], [`Estimate first: about how many ${b}s are in ${fmt(a)}?`, `Try ${b} × ${q - (q % 10)} and see what is left.`, `${fmt(a)} ÷ ${b} = ${q}.`])(r);
    }
    const x = r.int(2, 9) * r.pick([2, 3, 4]), y = r.int(2, 9) * r.pick([2, 3, 5]), g = gcd(x, y), l = lcm(x, y);
    return r.chance(0.5)
      ? Q(`What is the greatest common factor of ${x} and ${y}?`, g, [Math.min(x, y), g * 2, 1, x * y].filter((v) => v !== g), [`List the factors of each number.`, `Find the biggest number on both lists.`, `The GCF of ${x} and ${y} is ${g}.`])(r)
      : Q(`What is the least common multiple of ${x} and ${y}?`, l, [x * y, l * 2, Math.max(x, y)].filter((v) => v !== l), [`List multiples of each number.`, `Find the smallest number on both lists.`, `The LCM of ${x} and ${y} is ${l}.`])(r);
  },
];

// ------------------------------------------------------------------ fractions
const frac2 = [
  (r) => {
    if (r.chance(0.5)) {
      const n = r.int(1, 5), d = r.int(n + 1, 8), k = r.int(2, 4);
      return Q(`Which fraction is equal to ${n}/${d}?`, `${n * k}/${d * k}`, [`${n + k}/${d + k}`, `${n * k}/${d}`, `${n}/${d * k}`],
        [`Multiply the top and bottom by the same number.`, `${n} × ${k} and ${d} × ${k}.`, `${n}/${d} = ${n * k}/${d * k}.`])(r);
    }
    let a = [r.int(1, 7), r.int(2, 8)], b = [r.int(1, 7), r.int(2, 8)];
    if (a[0] >= a[1]) a[0] = a[1] - 1; if (b[0] >= b[1]) b[0] = b[1] - 1;
    if (a[0] * b[1] === b[0] * a[1]) b[0] = Math.max(1, b[0] - 1) === b[0] ? b[0] + 1 : b[0] - 1;
    if (b[0] >= b[1] || b[0] < 1) b = [1, b[1] + 1];
    const big = a[0] * b[1] > b[0] * a[1] ? `${a[0]}/${a[1]}` : `${b[0]}/${b[1]}`;
    return Q(`Which is greater: ${a[0]}/${a[1]} or ${b[0]}/${b[1]}?`, big, [big === `${a[0]}/${a[1]}` ? `${b[0]}/${b[1]}` : `${a[0]}/${a[1]}`, 'They are equal'],
      [`Give them a common denominator, or compare each to 1/2.`, `${a[0]}/${a[1]} = ${a[0] * b[1]}/${a[1] * b[1]} and ${b[0]}/${b[1]} = ${b[0] * a[1]}/${a[1] * b[1]}.`, `${big} is greater.`])(r);
  },
  (r) => {
    const d = r.int(4, 12), a = r.int(1, d - 1), b = r.int(1, d - 1), add = r.chance(0.6) || a <= b;
    const n = add ? a + b : a - b;
    return Q(`${a}/${d} ${add ? '+' : '−'} ${b}/${d} = ?`, fr(n, d), [`${n}/${d + d}`, fr(n + 1, d), `${a + b}/${d * 2}`].filter((x) => x !== fr(n, d)),
      [`The denominators are the same, so the pieces are the same size.`, `${add ? 'Add' : 'Subtract'} the tops; keep the bottom.`, `${a}/${d} ${add ? '+' : '−'} ${b}/${d} = ${n}/${d}${fr(n, d) !== `${n}/${d}` ? ` = ${fr(n, d)}` : ''}.`])(r);
  },
  (r) => {
    const w = r.int(2, 9), n = r.int(1, 4), d = r.int(n + 1, 8);
    return Q(`${w} × ${n}/${d} = ?`, fr(w * n, d), [`${w * n}/${w * d}`, fr(n, w * d), fr(w + n, d)].filter((x) => x !== fr(w * n, d)),
      [`${w} × ${n}/${d} means ${w} groups of ${n}/${d}.`, `Multiply the whole number by the top only.`, `${w} × ${n}/${d} = ${w * n}/${d}${fr(w * n, d) !== `${w * n}/${d}` ? ` = ${fr(w * n, d)}` : ''}.`])(r);
  },
  (r) => {
    const d1 = r.pick([2, 3, 4, 5, 6]), d2 = r.pick([3, 4, 6, 8, 10].filter((x) => x !== d1)), n1 = r.int(1, d1 - 1), n2 = r.int(1, d2 - 1), add = r.chance(0.6);
    const L = lcm(d1, d2), N = add ? n1 * (L / d1) + n2 * (L / d2) : n1 * (L / d1) - n2 * (L / d2);
    return Q(`${n1}/${d1} ${add ? '+' : '−'} ${n2}/${d2} = ?`, fr(N, L), [`${add ? n1 + n2 : n1 - n2}/${d1 + d2}`, fr(N + 1, L), fr(add ? n1 + n2 : Math.abs(n1 - n2), L)].filter((x) => x !== fr(N, L)),
      [`You can’t ${add ? 'add' : 'subtract'} until the denominators match.`, `Use ${L} as the common denominator: ${n1 * (L / d1)}/${L} and ${n2 * (L / d2)}/${L}.`, `The answer is ${fr(N, L)}.`])(r);
  },
  (r) => {
    const a = [r.int(1, 5), r.int(2, 9)], b = [r.int(1, 5), r.int(2, 9)];
    return Q(`${a[0]}/${a[1]} × ${b[0]}/${b[1]} = ?`, fr(a[0] * b[0], a[1] * b[1]), [fr(a[0] + b[0], a[1] + b[1]), fr(a[0] * b[1], a[1] * b[0]), `${a[0] * b[0]}/${a[1] + b[1]}`].filter((x) => x !== fr(a[0] * b[0], a[1] * b[1])),
      [`Multiply top times top and bottom times bottom.`, `${a[0]} × ${b[0]} over ${a[1]} × ${b[1]}. Then simplify.`, `= ${fr(a[0] * b[0], a[1] * b[1])}.`])(r);
  },
  (r) => {
    const a = [r.int(1, 7), r.int(2, 9)], b = [r.int(1, 5), r.int(2, 6)];
    return Q(`${a[0]}/${a[1]} ÷ ${b[0]}/${b[1]} = ?`, fr(a[0] * b[1], a[1] * b[0]), [fr(a[0] * b[0], a[1] * b[1]), fr(a[1] * b[0], a[0] * b[1]), fr(a[0] + b[1], a[1] + b[0])].filter((x) => x !== fr(a[0] * b[1], a[1] * b[0])),
      [`Dividing by a fraction is the same as multiplying by its reciprocal.`, `${a[0]}/${a[1]} × ${b[1]}/${b[0]}.`, `= ${fr(a[0] * b[1], a[1] * b[0])}.`])(r);
  },
];

// ------------------------------------------------------------------ decimals
const decimals = [
  (r) => {
    if (r.chance(0.5)) { const h = r.int(1, 99); return Q(`Write ${h}/100 as a decimal.`, (h / 100).toFixed(2), [(h / 10).toFixed(1), `${h}.00`, (h / 1000).toFixed(3)], [`Hundredths have two places after the decimal point.`, `${h} hundredths.`, `${h}/100 = ${(h / 100).toFixed(2)}.`])(r); }
    const t = r.int(1, 9); return Q(`Which decimal equals ${t}/10?`, `0.${t}`, [`0.0${t}`, `${t}.0`, `0.${t}${t}`], [`Tenths have one place after the decimal point.`, `${t} tenths.`, `${t}/10 = 0.${t}.`])(r);
  },
  (r) => {
    if (r.chance(0.5)) {
      const a = (r.int(10, 99) / 100), b = +(r.int(1, 9) / 10).toFixed(1), x = r.chance(0.5) ? a : b, y = x === a ? b : a;
      const big = Math.max(a, b);
      return Q(`Which is greater: ${a.toFixed(2)} or ${b.toFixed(1)}?`, big === a ? a.toFixed(2) : b.toFixed(1), [big === a ? b.toFixed(1) : a.toFixed(2), 'They are equal'],
        [`Write both with two decimal places.`, `${a.toFixed(2)} vs ${b.toFixed(2)}.`, `${big === a ? a.toFixed(2) : b.toFixed(1)} is greater.`])(r);
    }
    const v = r.int(1000, 9999) / 100;
    return Q(`Round ${v.toFixed(2)} to the nearest tenth.`, (Math.round(v * 10) / 10).toFixed(1), [(Math.floor(v * 10) / 10 + (Math.round(v * 10) === Math.floor(v * 10) ? 0.1 : 0)).toFixed(1), Math.round(v).toFixed(0), v.toFixed(1) === (Math.round(v * 10) / 10).toFixed(1) ? (Math.round(v * 10) / 10 + 0.1).toFixed(1) : v.toFixed(1)],
      [`Look at the hundredths digit.`, `5 or more rounds up; 4 or less stays.`, `${v.toFixed(2)} rounds to ${(Math.round(v * 10) / 10).toFixed(1)}.`])(r);
  },
  (r) => {
    const op = r.pick(['+', '−', '×']);
    const a = r.int(110, 999) / 100, b = op === '×' ? r.int(2, 9) : r.int(11, 99) / 10;
    const ans = op === '+' ? a + b : op === '−' ? a - b : a * b;
    if (op === '−' && ans < 0) return decimals[2](r);
    const wrong = op === '×' ? [(a * b * 10).toFixed(2), (a * b / 10).toFixed(2), (a * (b + 1)).toFixed(2)] : [(op === '+' ? a + b / 10 : a - b / 10).toFixed(2), (ans + 0.1).toFixed(2), (ans - 1).toFixed(2)];
    return Q(`${a.toFixed(2)} ${op} ${op === '×' ? b : b.toFixed(1)} = ?`, ans.toFixed(2), wrong,
      [op === '×' ? `Multiply as whole numbers, then place the decimal point.` : `Line up the decimal points first.`, op === '×' ? `${Math.round(a * 100)} × ${b} = ${Math.round(a * 100) * b}; there are two decimal places.` : `Write ${b.toFixed(1)} as ${b.toFixed(2)}.`, `= ${ans.toFixed(2)}.`])(r);
  },
  (r) => {
    const b = r.pick([0.2, 0.4, 0.5, 0.25, 0.3]), q = r.int(3, 40), a = +(b * q).toFixed(2);
    return Q(`${a} ÷ ${b} = ?`, q, [q / 10, q * 10, +(a * b).toFixed(3)], [`Move both decimal points the same number of places to make the divisor a whole number.`, `${a} ÷ ${b} = ${+(a * (b === 0.25 ? 100 : 10)).toFixed(1)} ÷ ${b === 0.25 ? 25 : b * 10}.`, `= ${q}.`])(r);
  },
];

// ------------------------------------------------------------------ ratios and percents
const ratio = [
  (r) => {
    if (r.chance(0.5)) {
      const a = r.int(2, 9), b = r.int(2, 9), k = r.int(2, 6), [x, y] = r.shuffle(['pine logs', 'oak logs', 'copper ore', 'tin ore', 'apples', 'pears']);
      return Q(`A recipe uses ${a} ${x} for every ${b} ${y}. How many ${y} go with ${a * k} ${x}?`, b * k, [b + k, a * k - a + b, b * (k + 1)],
        [`The ratio is ${a} : ${b}.`, `${a * k} is ${k} times ${a}, so multiply ${b} by ${k} too.`, `${b} × ${k} = ${b * k}.`])(r);
    }
    const h = r.int(2, 8), m = h * r.int(6, 15);
    return Q(`A wagon travels ${m} miles in ${h} hours. What is its speed in miles per hour?`, m / h, [m * h, m - h, m / h + 2], [`A unit rate is "per 1".`, `Divide the miles by the hours.`, `${m} ÷ ${h} = ${m / h} miles per hour.`])(r);
  },
  (r) => {
    const p = r.pick([10, 20, 25, 30, 40, 50, 75, 5, 15]), n = r.int(2, 40) * (p % 25 === 0 ? 4 : 10);
    const ans = (p * n) / 100;
    return Q(`What is ${p}% of ${n}?`, fmt(ans), [fmt(n / p), fmt(ans * 10), fmt(n - ans)], [`Percent means "out of 100".`, `${p}% = ${p}/100. Multiply ${n} by ${p / 100}.`, `${p}% of ${n} = ${fmt(ans)}.`])(r);
  },
  (r) => {
    const price = r.int(8, 80), off = r.pick([10, 20, 25, 30, 50]);
    if (r.chance(0.5)) {
      const ans = price * (1 - off / 100);
      return Q(`A pickaxe costs ${money(price)}. It is ${off}% off. What is the sale price?`, money(ans), [money(price * off / 100), money(price - off), money(price * (1 + off / 100))],
        [`Find ${off}% of ${money(price)}.`, `${off}% of ${price} is ${money(price * off / 100)}. Subtract it.`, `${money(price)} − ${money(price * off / 100)} = ${money(ans)}.`])(r);
    }
    const tax = r.pick([5, 6, 7, 8]), ans = price * (1 + tax / 100);
    return Q(`A lantern costs ${money(price)} plus ${tax}% sales tax. What is the total?`, money(ans), [money(price * tax / 100), money(price + tax), money(price * (1 - tax / 100))],
      [`Tax is added on top of the price.`, `${tax}% of ${money(price)} is ${money(price * tax / 100)}.`, `Total = ${money(ans)}.`])(r);
  },
  (r) => {
    const a = r.int(2, 20) * 10, ch = r.pick([10, 20, 25, 50]), up = r.chance(0.5), b = up ? a * (1 + ch / 100) : a * (1 - ch / 100);
    return Q(`A town grew from ${fmt(a)} people to ${fmt(b)} people. What is the percent ${up ? 'increase' : 'decrease'}?`.replace('grew', up ? 'grew' : 'shrank'), `${ch}%`, [`${Math.round(Math.abs(b - a))}%`, `${Math.round((Math.abs(b - a) / b) * 100)}%`, `${ch * 2}%`],
      [`Percent change = change ÷ original × 100.`, `The change is ${fmt(Math.abs(b - a))}; the original is ${fmt(a)}.`, `${fmt(Math.abs(b - a))} ÷ ${fmt(a)} = ${ch / 100}, so ${ch}%.`])(r);
  },
];

// ------------------------------------------------------------------ integers
const integers = [
  (r) => {
    if (r.chance(0.5)) { const a = -r.int(1, 30); return Q(`What is the absolute value of ${a}?`, -a, [a, 0, -a + 1], [`Absolute value is the distance from 0.`, `Distance is never negative.`, `|${a}| = ${-a}.`])(r); }
    const xs = r.shuffle([-r.int(1, 9), r.int(1, 9), -r.int(10, 20), 0]);
    const lo = Math.min(...xs);
    return Q(`Which number is the least: ${xs.join(', ')}?`, lo, xs.filter((x) => x !== lo), [`On a number line, smaller numbers are farther left.`, `Negative numbers are less than zero; the further from zero, the smaller.`, `${lo} is the least.`])(r);
  },
  (r) => {
    const a = r.int(-15, 15), b = r.int(-15, 15), add = r.chance(0.5), ans = add ? a + b : a - b;
    const show = (x) => (x < 0 ? `(${x})` : `${x}`);
    return Q(`${a} ${add ? '+' : '−'} ${show(b)} = ?`, ans, [add ? a - b : a + b, -ans, ans + 2].filter((x) => x !== ans),
      [add ? `Adding a negative is like subtracting.` : `Subtracting a negative is like adding.`, `Picture moving along a number line from ${a}.`, `= ${ans}.`])(r);
  },
  (r) => {
    const a = r.int(-12, 12) || 3, b = r.int(-9, 9) || -4, mul = r.chance(0.6);
    if (mul) return Q(`${a} × ${b < 0 ? `(${b})` : b} = ?`, a * b, [-(a * b), a + b, a * b + (a * b > 0 ? -1 : 1)], [`Same signs give a positive; different signs give a negative.`, `${Math.abs(a)} × ${Math.abs(b)} = ${Math.abs(a * b)}.`, `= ${a * b}.`])(r);
    const p = a * b;
    return Q(`${p} ÷ ${b < 0 ? `(${b})` : b} = ?`, a, [-a, p - b, a + 1].filter((x) => x !== a), [`Division follows the same sign rules as multiplication.`, `${Math.abs(p)} ÷ ${Math.abs(b)} = ${Math.abs(a)}.`, `= ${a}.`])(r);
  },
  (r) => {
    const a = r.int(-6, 6), b = r.int(2, 5), c = r.int(-8, 8), ans = a * b + c * c;
    return Q(`${a} × ${b} + (${c})² = ?`, ans, [a * b + c * 2, (a * b + c) ** 2, a * b - c * c], [`Exponents first, then multiply, then add.`, `(${c})² = ${c * c} (a negative times a negative is positive).`, `${a * b} + ${c * c} = ${ans}.`])(r);
  },
];

// ------------------------------------------------------------------ expressions and equations
const algebra = [
  (r) => {
    const a = r.int(2, 9), b = r.int(2, 6), c = r.int(1, 9), e = r.int(2, 3);
    const ans = a + b * c ** e;
    return Q(`${a} + ${b} × ${c}${e === 2 ? '²' : '³'} = ?`, ans, [(a + b) * c ** e, a + (b * c) ** e, a + b * c * e], [`Order: exponents, then multiply, then add.`, `${c}${e === 2 ? '²' : '³'} = ${c ** e}.`, `${a} + ${b} × ${c ** e} = ${ans}.`])(r);
  },
  (r) => {
    const x = r.int(2, 9), a = r.int(2, 8), b = r.int(1, 20), ans = a * x + b;
    return Q(`Evaluate ${a}x + ${b} when x = ${x}.`, ans, [a + x + b, a * (x + b), Number(`${a}${x}`) + b], [`${a}x means ${a} times x.`, `${a} × ${x} = ${a * x}.`, `${a * x} + ${b} = ${ans}.`])(r);
  },
  (r) => {
    const x = r.int(2, 30), k = r.int(2, 12), kind = r.pick(['+', '×', '−']);
    if (kind === '+') return Q(`Solve: x + ${k} = ${x + k}`, `x = ${x}`, [`x = ${x + 2 * k}`, `x = ${k}`, `x = ${x + k}`], [`Undo the + ${k}.`, `Subtract ${k} from both sides.`, `x = ${x + k} − ${k} = ${x}.`])(r);
    if (kind === '−') return Q(`Solve: x − ${k} = ${x}`, `x = ${x + k}`, [`x = ${x - k}`, `x = ${x}`, `x = ${k}`], [`Undo the − ${k}.`, `Add ${k} to both sides.`, `x = ${x} + ${k} = ${x + k}.`])(r);
    return Q(`Solve: ${k}x = ${k * x}`, `x = ${x}`, [`x = ${k * x - k}`, `x = ${k * x * k}`, `x = ${k}`], [`${k}x means ${k} times x.`, `Divide both sides by ${k}.`, `x = ${k * x} ÷ ${k} = ${x}.`])(r);
  },
  (r) => {
    const x = r.int(-9, 12), a = r.int(2, 9), b = r.int(-15, 15), c = a * x + b;
    const bs = b < 0 ? `− ${-b}` : `+ ${b}`;
    return Q(`Solve: ${a}x ${bs} = ${c}`, `x = ${x}`, [`x = ${(c + b) / a % 1 === 0 ? (c + b) / a : x + 1}`, `x = ${c - b - a}`, `x = ${-x}`], [`Undo the ${bs} first.`, `${a}x = ${c - b}.`, `x = ${c - b} ÷ ${a} = ${x}.`])(r);
  },
  (r) => {
    const x = r.int(-8, 10), a = r.int(4, 9), c = r.int(1, a - 1), b = r.int(-10, 10), d = (a - c) * x + b;
    return Q(`Solve: ${a}x ${b < 0 ? `− ${-b}` : `+ ${b}`} = ${c}x ${d < 0 ? `− ${-d}` : `+ ${d}`}`, `x = ${x}`, [`x = ${-x}`, `x = ${x + 1}`, `x = ${Math.round((d + b) / (a + c))}`],
      [`Get the x terms on one side: subtract ${c}x from both sides.`, `${a - c}x ${b < 0 ? `− ${-b}` : `+ ${b}`} = ${d}, so ${a - c}x = ${d - b}.`, `x = ${x}.`])(r);
  },
  (r) => {
    const m = r.pick([-3, -2, -1, 1, 2, 3, 4, 0.5]), b = r.int(-5, 6), x1 = r.int(-3, 2), x2 = x1 + r.pick([2, 4]);
    if (r.chance(0.5)) {
      const y1 = m * x1 + b, y2 = m * x2 + b;
      return Q(`What is the slope of the line through (${x1}, ${y1}) and (${x2}, ${y2})?`, String(m), [String((x2 - x1) / (y2 - y1 || 1)), String(-m), String(y2 - y1)],
        [`Slope = rise ÷ run = change in y ÷ change in x.`, `(${y2} − ${y1}) ÷ (${x2} − ${x1}).`, `Slope = ${m}.`])(r);
    }
    return Q(`In y = ${m}x ${b < 0 ? `− ${-b}` : `+ ${b}`}, what is the y-intercept?`, String(b), [String(m), String(-b), '0'].filter((v) => v !== String(b)), [`y = mx + b. b is where the line crosses the y-axis.`, `Put x = 0.`, `The y-intercept is ${b}.`])(r);
  },
  (r) => {
    const x = r.int(-5, 8), y = r.int(-5, 8), s = x + y, d = x - y;
    return Q(`Solve the system: x + y = ${s} and x − y = ${d}. What is (x, y)?`, `(${x}, ${y})`, [`(${y}, ${x})`, `(${s}, ${d})`, `(${x + 1}, ${y - 1})`].filter((v) => v !== `(${x}, ${y})`),
      [`Add the two equations to eliminate y.`, `2x = ${s + d}, so x = ${x}.`, `Then y = ${s} − ${x} = ${y}. Answer: (${x}, ${y}).`])(r);
  },
];

// ------------------------------------------------------------------ geometry
const geo2 = [
  (r) => {
    const l = r.int(4, 25), w = r.int(3, 18);
    return r.chance(0.5)
      ? Q(`A garden is ${l} m long and ${w} m wide. What is its area?`, `${l * w} m²`, [`${2 * (l + w)} m²`, `${l + w} m²`, `${l * w * 2} m²`], [`Area = length × width.`, `${l} × ${w}.`, `${l * w} square meters.`], { visual: { type: 'rect', w: Math.min(l, 12), h: Math.min(w, 8) } })(r)
      : Q(`A pen is ${l} m long and ${w} m wide. How much fence goes around it?`, `${2 * (l + w)} m`, [`${l * w} m`, `${l + w} m`, `${2 * l + w} m`], [`Perimeter is the distance all the way around.`, `${l} + ${w} + ${l} + ${w}.`, `${2 * (l + w)} meters.`])(r);
  },
  (r) => {
    const l = r.int(2, 12), w = r.int(2, 10), h = r.int(2, 9);
    return Q(`A crate is ${l} ft by ${w} ft by ${h} ft. What is its volume?`, `${l * w * h} ft³`, [`${l * w + h} ft³`, `${2 * (l * w + l * h + w * h)} ft³`, `${l + w + h} ft³`], [`Volume = length × width × height.`, `${l} × ${w} = ${l * w}, then × ${h}.`, `${l * w * h} cubic feet.`])(r);
  },
  (r) => {
    const b = r.int(3, 20) * 2, h = r.int(2, 15);
    return Q(`A triangle has a base of ${b} cm and a height of ${h} cm. What is its area?`, `${(b * h) / 2} cm²`, [`${b * h} cm²`, `${b + h} cm²`, `${(b + h) / 2} cm²`], [`A triangle is half of a rectangle.`, `Area = ½ × base × height.`, `½ × ${b} × ${h} = ${(b * h) / 2}.`])(r);
  },
  (r) => {
    const rad = r.int(2, 12), area = r.chance(0.5);
    const ans = area ? Math.PI * rad * rad : 2 * Math.PI * rad;
    return Q(`A circle has a radius of ${rad} m. About how ${area ? 'big is its area' : 'long is its circumference'}? (Use π ≈ 3.14)`, `${(area ? 3.14 * rad * rad : 2 * 3.14 * rad).toFixed(2)} ${area ? 'm²' : 'm'}`,
      [`${(area ? 2 * 3.14 * rad : 3.14 * rad * rad).toFixed(2)} ${area ? 'm²' : 'm'}`, `${(3.14 * rad).toFixed(2)} ${area ? 'm²' : 'm'}`, `${(area ? 3.14 * 2 * rad * 2 * rad : 3.14 * rad * rad * 2).toFixed(2)} ${area ? 'm²' : 'm'}`],
      [area ? `Area = π × r².` : `Circumference = 2 × π × r.`, area ? `3.14 × ${rad} × ${rad}.` : `2 × 3.14 × ${rad}.`, `≈ ${ans.toFixed(2)}.`])(r);
  },
  (r) => {
    const kind = r.pick(['supplementary', 'complementary', 'vertical']), a = r.int(15, kind === 'complementary' ? 80 : 165);
    const ans = kind === 'supplementary' ? 180 - a : kind === 'complementary' ? 90 - a : a;
    return Q(`Two angles are ${kind}. One is ${a}°. What is the other?`, `${ans}°`, [`${kind === 'supplementary' ? 90 - a : 180 - a}°`, `${360 - a}°`, `${a + 10}°`].filter((v) => !v.startsWith('-') && v !== `${ans}°`),
      [kind === 'supplementary' ? `Supplementary angles add up to 180°.` : kind === 'complementary' ? `Complementary angles add up to 90°.` : `Vertical angles are equal.`, kind === 'vertical' ? `They are across from each other where two lines cross.` : `${kind === 'supplementary' ? 180 : 90} − ${a}.`, `The other angle is ${ans}°.`])(r);
  },
  (r) => {
    const [a, b, c] = r.pick([[3, 4, 5], [5, 12, 13], [6, 8, 10], [8, 15, 17], [9, 12, 15], [7, 24, 25]]);
    if (r.chance(0.6)) return Q(`A right triangle has legs ${a} and ${b}. How long is the hypotenuse?`, c, [a + b, c + 1, Math.round(Math.sqrt(a * b) * 2)], [`a² + b² = c².`, `${a}² + ${b}² = ${a * a} + ${b * b} = ${c * c}.`, `c = √${c * c} = ${c}.`])(r);
    return Q(`A ladder ${c} ft long leans on a wall. Its foot is ${a} ft from the wall. How high up the wall does it reach?`, `${b} ft`, [`${c - a} ft`, `${c + a} ft`, `${Math.round(Math.sqrt(c * c + a * a))} ft`], [`The ladder is the hypotenuse.`, `${c}² − ${a}² = ${c * c - a * a}.`, `√${c * c - a * a} = ${b} ft.`])(r);
  },
  (r) => {
    const rad = r.int(1, 6), h = r.int(2, 10), kind = r.pick(['cylinder', 'cone', 'sphere']);
    const V = kind === 'cylinder' ? 3.14 * rad * rad * h : kind === 'cone' ? (3.14 * rad * rad * h) / 3 : (4 / 3) * 3.14 * rad ** 3;
    const wrong = kind === 'cylinder' ? [3.14 * rad * h, 2 * 3.14 * rad * h, (3.14 * rad * rad * h) / 3] : kind === 'cone' ? [3.14 * rad * rad * h, 3.14 * rad * h / 3, 3.14 * rad * rad] : [4 * 3.14 * rad * rad, 3.14 * rad ** 3, (4 / 3) * 3.14 * rad * rad];
    return Q(`What is the volume of a ${kind} with radius ${rad} cm${kind !== 'sphere' ? ` and height ${h} cm` : ''}? (π ≈ 3.14)`, `${V.toFixed(2)} cm³`, wrong.map((w) => `${w.toFixed(2)} cm³`),
      [kind === 'cylinder' ? `V = π r² h.` : kind === 'cone' ? `V = ⅓ π r² h.` : `V = ⁴⁄₃ π r³.`, `r = ${rad}${kind !== 'sphere' ? `, h = ${h}` : ''}.`, `V ≈ ${V.toFixed(2)} cm³.`])(r);
  },
];

// ------------------------------------------------------------------ data, chance, powers
const stats = [
  (r) => {
    const xs = Array.from({ length: 5 }, () => r.int(2, 20)), sorted = [...xs].sort((a, b) => a - b), sum = xs.reduce((a, b) => a + b, 0);
    const kind = r.pick(['mean', 'median', 'range']);
    if (kind === 'mean' && sum % 5) { xs[4] += 5 - (sum % 5); }
    const s2 = [...xs].sort((a, b) => a - b), m = xs.reduce((a, b) => a + b, 0) / 5;
    const ans = kind === 'mean' ? m : kind === 'median' ? s2[2] : s2[4] - s2[0];
    return Q(`Fish caught each day: ${xs.join(', ')}. What is the ${kind}?`, ans, [kind === 'mean' ? s2[2] : m, kind === 'range' ? s2[4] : s2[4] - s2[0], xs[2]].filter((v) => Number.isInteger(v) && v !== ans).concat([ans + 1]),
      [kind === 'mean' ? `Mean = add them all, then divide by how many.` : kind === 'median' ? `Median = the middle number once they are in order.` : `Range = biggest minus smallest.`, `In order: ${s2.join(', ')}.`, `The ${kind} is ${ans}.`])(r);
  },
  (r) => {
    const red = r.int(1, 6), blue = r.int(1, 6), green = r.int(1, 6), tot = red + blue + green, c = r.pick([['red', red], ['blue', blue], ['green', green]]);
    return Q(`A bag has ${red} red, ${blue} blue and ${green} green gems. You pick one without looking. What is the probability it is ${c[0]}?`, fr(c[1], tot), [fr(c[1], tot - c[1] || 1), `${c[1]}/${3}`, fr(tot - c[1], tot)].filter((v) => v !== fr(c[1], tot)),
      [`Probability = ways to win ÷ all possible outcomes.`, `There are ${c[1]} ${c[0]} out of ${tot} gems.`, `P = ${c[1]}/${tot}${fr(c[1], tot) !== `${c[1]}/${tot}` ? ` = ${fr(c[1], tot)}` : ''}.`])(r);
  },
  (r) => {
    if (r.chance(0.5)) return Q(`You flip a coin and roll a 6-sided die. What is the probability of heads AND a 6?`, '1/12', ['1/8', '1/6', '2/12'].slice(0, 2).concat(['7/12']), [`List all outcomes, or multiply the probabilities.`, `P(heads) = 1/2 and P(6) = 1/6.`, `1/2 × 1/6 = 1/12.`])(r);
    const n = r.pick([2, 3]);
    return Q(`You flip ${n} coins. What is the probability that ALL of them land heads?`, `1/${2 ** n}`, [`1/${2 * n}`, `${n}/${2 ** n}`, '1/2'], [`Each coin is 1/2.`, `Multiply: ${Array(n).fill('1/2').join(' × ')}.`, `= 1/${2 ** n}.`])(r);
  },
  (r) => {
    const kind = r.pick(['mul', 'div', 'pow', 'root']), b = r.int(2, 9), m = r.int(2, 6), n = r.int(2, 5);
    if (kind === 'mul') return Q(`Simplify: ${b}^${m} × ${b}^${n}`, `${b}^${m + n}`, [`${b}^${m * n}`, `${b * b}^${m + n}`, `${b}^${Math.abs(m - n)}`], [`Same base: add the exponents when multiplying.`, `${m} + ${n}.`, `${b}^${m + n}.`])(r);
    if (kind === 'div') return Q(`Simplify: ${b}^${m + n} ÷ ${b}^${n}`, `${b}^${m}`, [`${b}^${(m + n) / n % 1 ? m + 2 * n : (m + n) / n}`, `1^${m}`, `${b}^${m + 2 * n}`], [`Same base: subtract the exponents when dividing.`, `${m + n} − ${n}.`, `${b}^${m}.`])(r);
    if (kind === 'pow') return Q(`Simplify: (${b}^${m})^${n}`, `${b}^${m * n}`, [`${b}^${m + n}`, `${b * n}^${m}`, `${b}^${m ** n}`], [`A power of a power: multiply the exponents.`, `${m} × ${n}.`, `${b}^${m * n}.`])(r);
    const s = r.int(4, 15);
    return r.chance(0.5) ? Q(`√${s * s} = ?`, s, [s * 2, s * s / 2, s + 1], [`What number times itself is ${s * s}?`, `${s} × ${s} = ${s * s}.`, `√${s * s} = ${s}.`])(r)
      : Q(`∛${(s % 6 + 2) ** 3} = ?`, s % 6 + 2, [((s % 6 + 2) ** 3) / 3, s % 6 + 3, (s % 6 + 2) ** 2], [`What number times itself three times gives ${(s % 6 + 2) ** 3}?`, `Try small numbers: 2³ = 8, 3³ = 27, 4³ = 64…`, `∛${(s % 6 + 2) ** 3} = ${s % 6 + 2}.`])(r);
  },
  (r) => {
    const m = r.int(11, 99) / 10, e = r.int(3, 9);
    if (r.chance(0.5)) return Q(`Write ${fmt(Math.round(m * 10 ** e))} in scientific notation.`, `${m} × 10^${e}`, [`${m} × 10^${e + 1}`, `${m * 10} × 10^${e - 1}`, `${m} × 10^${e - 1}`], [`Move the decimal point so one digit is in front of it.`, `Count how many places you moved it.`, `${m} × 10^${e}.`])(r);
    const a = r.int(2, 4), b = r.int(2, 3), x = r.int(2, 5), y = r.int(2, 6);
    return Q(`(${a} × 10^${x}) × (${b} × 10^${y}) = ?`, `${a * b} × 10^${x + y}`, [`${a * b} × 10^${x * y}`, `${a + b} × 10^${x + y}`, `${a * b} × 10^${Math.abs(x - y)}`], [`Multiply the numbers, then multiply the powers of 10.`, `${a} × ${b} = ${a * b}; 10^${x} × 10^${y} = 10^${x + y}.`, `${a * b} × 10^${x + y}.`])(r);
  },
];

export const MATH2 = { 'm.bigops': bigops, 'm.frac2': frac2, 'm.decimals': decimals, 'm.ratio': ratio, 'm.integers': integers, 'm.algebra': algebra, 'm.geo2': geo2, 'm.stats': stats };
