// What each skill level lets you do, RuneScape-style: read from the real tables (trees, rocks, fish, recipes, tools,
// weapons, armour), so it's always true. unlocksAt(skill, level) -> [{ icon, text }]; nextUnlock(skill, level).
import { TREES, ROCKS, FISH } from './gathering.js';
import { RECIPES } from './crafting.js';
import { ITEMS, item } from './items.js';
import { SPECIES } from '../world/vegetation.js';

const name = (id) => item(id).name;
let TABLE = null;
function build() {
  const T = {};
  const add = (skill, lvl, icon, text) => ((T[skill] ||= {})[lvl] ||= []).push({ icon, text });
  for (const [k, t] of Object.entries(TREES)) add(t.forage ? 'foraging' : 'woodcutting', t.lvl, item(t.item).icon, t.forage ? `Pick ${name(t.item).toLowerCase()}s` : `Chop ${(SPECIES?.[k]?.name || k).toLowerCase().replace(/ trees?$/, '')} trees`);
  for (const [k, r] of Object.entries(ROCKS)) add('mining', r.lvl, item(r.item).icon, `Mine ${name(r.item).toLowerCase()}`);
  for (const lake of Object.values(FISH)) for (const f of lake) add('fishing', f.lvl, item(f.item).icon, `Catch ${name(f.item).replace(/^Raw /, '').toLowerCase()}`);
  for (const r of RECIPES) add(r.skill, r.lvl, item(r.id).icon, `${r.skill === 'cooking' ? 'Cook' : r.skill === 'smithing' ? 'Make' : 'Craft'} ${name(r.id).replace(/^Cooked /, '').toLowerCase()}`);
  for (const [id, it] of Object.entries(ITEMS)) {
    if (it.tool) add(it.tool.kind === 'axe' ? 'woodcutting' : it.tool.kind === 'pick' ? 'mining' : 'fishing', it.tool.lvl, it.icon, `Use the ${it.name.toLowerCase()}`);
    if (it.weapon) add('combat', it.weapon.lvl, it.icon, `Use the ${it.name.toLowerCase()}`);
    if (it.armor) add('combat', it.armor.lvl, it.icon, `Wear ${it.name.toLowerCase()}`);
  }
  for (const s of Object.values(T)) for (const l of Object.keys(s)) s[l] = s[l].filter((x, i, a) => a.findIndex((y) => y.text === x.text) === i);
  return T;
}
export function unlocksAt(skill, level) { TABLE ||= build(); return (TABLE[skill]?.[level] || []).filter(() => level > 1); }
export function nextUnlock(skill, level) {
  TABLE ||= build();
  const ls = Object.keys(TABLE[skill] || {}).map(Number).filter((l) => l > level).sort((a, b) => a - b);
  return ls.length ? { level: ls[0], list: TABLE[skill][ls[0]] } : null;
}
