// The age check: reads every quest and every character's lines and lists what breaks each stage's rules
// (src/learn/stage.js RULES, the "Wasatch Realm: Age Rules" doc).   node tools/check-age.mjs [stage] [--all]
import { RULES } from '../src/learn/stage.js';
const { QUESTS } = await import('../src/data/quests.js');
const { NPCS } = await import('../src/data/npcs.js').catch(() => ({ NPCS: [] }));
const stage = process.argv.find((a) => RULES[a]) || 'pre', R = RULES[stage], all = process.argv.includes('--all');
const words = (s) => String(s || '').replace(/\[[^\]]*\]/g, '').split(/\s+/).filter(Boolean).length;
const arr = (x) => (Array.isArray(x) ? x : x ? [x] : []);
const bad = [];
let fits = 0, hidden = 0;
const young = stage === 'pre' || stage === 'early';
for (const q0 of QUESTS) {
  const q = young && q0.young ? { ...q0, ...q0.young } : q0;   // what that player actually gets (game/quests.js fit())
  if (q.hide) { hidden++; continue; }
  const why = [];
  const offer = arr(q.offer);
  if (offer.length > R.lines) why.push(`${offer.length} lines before acting (max ${R.lines})`);
  const steps = q.steps || [];
  if (steps.length > R.steps) why.push(`${steps.length} steps (max ${R.steps})`);
  for (const st of steps) {
    if (st.type === 'craft' && !R.craft) why.push('crafting step');
    if (st.type === 'kill' && !R.combat) why.push('fighting step');
    if ((st.count || 1) > R.collect && ['gather', 'kill', 'have', 'deliver'].includes(st.type)) why.push(`collect ${st.count} (max ${R.collect})`);
  }
  const lines = [...offer, q.accept, ...steps.flatMap((st) => [...arr(st.say), st.after, st.intro, st.text])].filter(Boolean);
  const long = lines.filter((l) => words(l) > R.lineWords);
  if (long.length) why.push(`${long.length} line${long.length > 1 ? 's' : ''} over ${R.lineWords} words (longest ${Math.max(...long.map(words))})`);
  if (why.length) bad.push({ id: q.id, title: q.title, main: !!q.main, giver: q.giver, why: [...new Set(why)] }); else fits++;
}
let npcLong = 0, npcLines = 0;
for (const n of NPCS || []) for (const l of arr(n.lines)) { npcLines++; if (words(l) > R.lineWords) npcLong++; }
console.log(`Stage ${stage}: ${fits} of ${QUESTS.length} quests fit the rules; ${bad.length} don't${hidden ? `; ${hidden} hidden until they're older` : ''}. (${QUESTS.filter((q) => q.young).length} have a young version.)`);
console.log(`Characters' chat lines: ${npcLong} of ${npcLines} are over ${R.lineWords} words.${young ? ' (K/1st hear short hellos instead: game/dialogue.js YOUNG_HI)' : ''}`);
const tally = {};
for (const b of bad) for (const w of b.why) { const k = w.replace(/\d+/g, 'N'); tally[k] = (tally[k] || 0) + 1; }
console.log('Most common problems:'); for (const [k, v] of Object.entries(tally).sort((a, b) => b[1] - a[1])) console.log(`  ${v} quests: ${k}`);
console.log(all ? 'All quests that break the rules:' : 'Main story and starting quests that break the rules (--all for every quest):');
for (const b of bad.filter((b) => all || b.main || !(QUESTS.find((q) => q.id === b.id).requires || []).length)) console.log(`  ${b.main ? '★' : ' '} ${b.id} (${b.title}): ${b.why.join('; ')}`);
