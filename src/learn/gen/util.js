// Small helpers shared by every generator.
export function rngFrom(seed) {
  let a = seed >>> 0 || 1;
  const r = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  r.chance = (p) => r() < p;
  return r;
}

// Multiple choice from a correct value and candidate wrong values (deduped, shuffled).
export function choice(r, correct, wrongs, n = 4, fmt = (x) => String(x)) {
  const seen = new Set([fmt(correct)]);
  const opts = [correct];
  for (const w of wrongs) {
    if (opts.length >= n) break;
    const f = fmt(w);
    if (seen.has(f) || w === undefined || w === null || (typeof w === 'number' && (!isFinite(w) || w < 0))) continue;
    seen.add(f); opts.push(w);
  }
  const shuffled = r.shuffle(opts);
  return { type: 'choice', choices: shuffled.map((o) => (typeof o === 'object' && o !== null ? o : { text: fmt(o) })), correct: shuffled.indexOf(correct) };
}

// Plausible wrong numbers near a correct one (classic slips: ±1, ±10, swapped digits)
export function nearNumbers(r, x, extra = []) {
  const s = String(x);
  const swapped = s.length >= 2 ? +(s.slice(0, -2) + s[s.length - 1] + s[s.length - 2]) : x + 2;
  return r.shuffle([x + 1, x - 1, x + 10, x - 10, swapped, x + 2, x - 2, ...extra]).filter((v) => v >= 0 && v !== x);
}

export const NAMES = ['Wren', 'Hal', 'Marta', 'Brann', 'Ruth', 'Tomas', 'Dana', 'Nell', 'Gus', 'Ingrid', 'Ezra', 'Rosa', 'Abel', 'Lupe', 'Cyrus'];
export const THINGS = [
  { one: 'apple', many: 'apples', icon: '🍎' }, { one: 'fish', many: 'fish', icon: '🐟' }, { one: 'log', many: 'logs', icon: '🪵' },
  { one: 'stone', many: 'stones', icon: '🪨' }, { one: 'arrow', many: 'arrows', icon: '🏹' }, { one: 'loaf of bread', many: 'loaves of bread', icon: '🍞' },
  { one: 'egg', many: 'eggs', icon: '🥚' }, { one: 'horseshoe', many: 'horseshoes', icon: '🧲' }, { one: 'berry', many: 'berries', icon: '🫐' },
  { one: 'shell', many: 'shells', icon: '🐚' }, { one: 'feather', many: 'feathers', icon: '🪶' }, { one: 'gem', many: 'gems', icon: '💎' },
];
export const plural = (n, t) => `${n} ${n === 1 ? t.one : t.many}`;
