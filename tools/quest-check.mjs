// node tools/quest-check.mjs : every quest reference (givers, NPCs, items, places, creatures, learning skills, requires) exists
// static checks on every quest: givers, npcs, items, creatures, places, skills, requires, rewards
const root = new URL('../src/', import.meta.url).href;
const { QUESTS, PLACES } = await import(root + 'data/quests.js');
const { NPCS } = await import(root + 'data/npcs.js');
const { ITEMS } = await import(root + 'game/items.js');
const { SKILLS } = await import(root + 'learn/curriculum.js');
const C = await import(root + 'game/creatures.js').then((m) => m.CREATURES).catch(() => null);
const { RECIPES } = await import(root + 'game/crafting.js').catch(() => ({}));
const { TOWNS, PEAKS } = await import(root + 'world/towns.js');
const npc = new Set(NPCS.map((n) => n.id)), ids = new Set(QUESTS.map((q) => q.id));
const errs = []; const e = (q, m) => errs.push(`${q.id}: ${m}`);
const seen = new Set();
for (const q of QUESTS) {
  if (seen.has(q.id)) e(q, 'duplicate id'); seen.add(q.id);
  if (!npc.has(q.giver)) e(q, 'giver ' + q.giver);
  for (const r of q.requires || []) if (!ids.has(r)) e(q, 'requires ' + r);
  for (const it of Object.keys(q.rewards?.items || {})) if (!ITEMS[it]) e(q, 'reward item ' + it);
  for (const st of q.steps) {
    if (st.npc && !npc.has(st.npc)) e(q, 'npc ' + st.npc);
    if (st.item && st.item !== 'fire' && !ITEMS[st.item]) e(q, 'item ' + st.item);
    for (const it of st.items || []) if (!ITEMS[it]) e(q, 'item ' + it);
    for (const it of Object.keys(typeof st.give === 'object' ? st.give : {})) if (!ITEMS[it]) e(q, 'give ' + it);
    if (st.place && !PLACES[st.place]) e(q, 'place ' + st.place);
    for (const c of st.creatures || (st.creature ? [st.creature] : [])) if (C && !C[c]) e(q, 'creature ' + c);
    for (const s of st.skills || []) if (!SKILLS[s]) e(q, 'skill ' + s);
  }
}
for (const [id, p] of Object.entries(PLACES)) {
  if (p.kind === 'town' && !TOWNS.find((t) => t.name === p.name)) errs.push('place ' + id + ': town ' + p.name);
  if (p.kind === 'peak' && !PEAKS.find((t) => t.name === p.name)) errs.push('place ' + id + ': peak ' + p.name);
}
console.log(QUESTS.length, 'quests;', errs.length ? 'PROBLEMS:\n' + errs.join('\n') : 'all references OK');
