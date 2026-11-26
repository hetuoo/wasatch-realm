// Validates every learning generator and content bank: node tools/learn-test.mjs
import { SKILLS, SUBJECT_IDS, skillsOf, startLevel } from '../src/learn/curriculum.js';
import { generate, generator, Learner } from '../src/learn/learner.js';
import { PASSAGES } from '../src/learn/data/passages.js';
import { BANKS } from '../src/learn/gen/banks.js';

let fails = 0, checks = 0;
const fail = (msg) => { fails++; if (fails < 60) console.log('FAIL', msg); };
const bad = (s) => typeof s !== 'string' || !s.trim() || /undefined|NaN|\[object|null/.test(s);

for (const [id, def] of Object.entries(SKILLS)) {
  def.levels.forEach((lv, li) => {
    if (!generator(id, li)) { fail(`${id} L${li}: no generator`); return; }
    for (let n = 0; n < 400; n++) {
      checks++;
      let it;
      try { it = generate(id, li, n * 7919 + li); } catch (e) { fail(`${id} L${li} seed ${n}: threw ${e.message}`); break; }
      const tag = `${id} L${li} seed ${n} "${String(it.prompt).slice(0, 60)}"`;
      if (bad(it.prompt)) fail(`${tag}: bad prompt`);
      if (!Array.isArray(it.hints) || it.hints.length !== 3 || it.hints.some(bad)) fail(`${tag}: hints ${JSON.stringify(it.hints)}`);
      const a = it.answer;
      if (a.type === 'choice') {
        const texts = a.choices.map((c) => c.text);
        if (texts.length < 2) fail(`${tag}: <2 choices`);
        if (new Set(texts).size !== texts.length) fail(`${tag}: duplicate choices ${texts}`);
        if (!(a.correct >= 0 && a.correct < texts.length)) fail(`${tag}: correct index ${a.correct}`);
        if (texts.some(bad)) fail(`${tag}: bad choice text ${texts}`);
      } else if (a.type === 'number') {
        if (!Number.isInteger(a.value) || a.value < 0) fail(`${tag}: bad number answer ${a.value}`);
      } else if (a.type === 'coins') {
        if (!(a.value > 0 && a.value < 1000)) fail(`${tag}: bad coin value ${a.value}`);
      } else fail(`${tag}: unknown answer type ${a.type}`);
      const v = it.visual;
      if (v && v.type === 'numberline' && !(v.max > v.min)) fail(`${tag}: numberline ${JSON.stringify(v)}`);
      if (v && v.type === 'clock' && !(v.h >= 1 && v.h <= 12 && v.m >= 0 && v.m < 60)) fail(`${tag}: clock ${JSON.stringify(v)}`);
    }
  });
}

// banks: right answer never repeated among wrongs
for (const [skill, levels] of Object.entries(BANKS)) levels.forEach((list, li) => {
  if (!list) return;
  for (const it of list) {
    checks++;
    if (it.w.includes(it.a)) fail(`${skill} L${li}: answer is also a wrong answer: ${it.q}`);
    if (new Set(it.w).size !== it.w.length) fail(`${skill} L${li}: duplicate wrong answers: ${it.q}`);
    if (bad(it.why)) fail(`${skill} L${li}: missing why: ${it.q}`);
  }
});
for (const p of PASSAGES) {
  checks++;
  const words = p.text.split(/\s+/).length;
  if (words < 60 || words > 170) fail(`passage ${p.id}: ${words} words`);
  for (const q of p.qs) if (q.w.includes(q.a) || q.w.length !== 3) fail(`passage ${p.id}: bad question ${q.q}`);
}

// engine: placement + mastery behave
{
  const L = new Learner({ id: 't', grade: 2 });
  const id = 'm.addsub';
  const start = L.sk(id).lvl;
  for (let i = 0; i < 3; i++) { const it = L.next(id); L.record(it, { firstTry: true, hints: 0, attempts: 1, ms: 3000 }); }
  checks++;
  if (L.sk(id).lvl !== Math.min(start + 3, SKILLS[id].levels.length - 1)) fail(`fast placement: expected ${start + 3}, got ${L.sk(id).lvl}`);
  for (let i = 0; i < 4; i++) { const it = L.next(id); it.review = false; it.level = L.sk(id).lvl; L.record(it, { firstTry: false, hints: 1, attempts: 2, ms: 9000 }); }
  checks++;
  if (L.sk(id).lvl !== start + 1) fail(`step down after misses: expected ${start + 1}, got ${L.sk(id).lvl}`);
  checks++;
  if (!(L.s.xp.math > 0)) fail('xp not awarded');
}

console.log(`${checks} checks, ${fails} failures`);
console.log('start levels for grade 2:', Object.keys(SKILLS).map((k) => `${k}:${startLevel(k, 2)}`).join(' '));
process.exit(fails ? 1 : 0);
