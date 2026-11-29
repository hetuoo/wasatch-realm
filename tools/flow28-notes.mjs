// Reading you DO (learn/do/notes.js): notes you act on and clue hunts.
//   1. every kind of note at every level points at something real (a person in Provo, a spot in Provo, real items)
//   2. the 8-year-old does Hollis's Market Deliveries: reads each note, does what it says (one wrong person first:
//      they say it isn't for them); Skye never gives it away, until the third hint, then she leads there
//   3. Talia's notes are about community helpers and Skye reads them out
//   4. Wren's treasure hunt: three riddles about real places, the chest at the end
//   node tools/flow28-notes.mjs <outdir>
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errs = []; let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
async function open(q) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => errs.push(e.message + '\n' + (e.stack || '').split('\n').slice(0, 2).join('\n')));
  await page.goto('http://localhost:5199/?auto=1&fresh=1&town=provo&' + q);
  await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
  await page.evaluate(() => { const g = game; g.profile.settings.studyMode = 'off'; g.profile.settings.voices = false; g.voice.stop(); setInterval(() => { if (g.sparkUI.cur) { g.sparkUI.cur = null; g.sparkUI.close?.(); } g.sparkUI.q = []; }, 200); g.quests.state.first_steps = { status: 'done' }; g.guide.stopLeading(); });
  return page;
}
const kid = await open('age=8&grade=2.5&name=Eight');
const ev = (f, a) => kid.evaluate(f, a);
// ---------- 1. every note points at something real
const writes = await ev(() => {
  const g = game, N = g.notes, L = g.learner, bad = [], kinds = new Set();
  for (let lv = 0; lv <= 4; lv++) for (let i = 0; i < 20; i++) {
    L.sk('r.comp').lvl = lv;
    const n = N.write({ type: 'note' }, 'notes1'); kinds.add(`${lv}:${n.kind}`);
    if (n.kind === 'place') { if (!g.crafting.stations.some((s) => s.type === n.target && s.town.name === n.town)) bad.push('no station ' + n.target); }
    else if (!g.npcs.byId[n.target]) bad.push('no npc ' + n.target);
    if (n.items) for (const it of n.items) if (!g.player.constructor || !it) bad.push('item');
    if (!/–/.test(n.text)) bad.push('unsigned');
  }
  L.sk('r.comp').lvl = 1;
  return { bad: [...new Set(bad)], kinds: [...kinds].sort() };
});
ok(!writes.bad.length && writes.kinds.length >= 7, 'every note points at a real person, place or thing', JSON.stringify(writes));
// ---------- 2. Market Deliveries
await ev(() => game.quests.start('notes1'));
await kid.waitForTimeout(1200);
ok(await ev(() => game.notes.open && /A note from Hollis/.test(document.getElementById('note').textContent)), 'Hollis hands over the first note');
await kid.screenshot({ path: `${out}/note.png` });
ok(await ev(() => { const t = game.guide.questTarget('notes1'); return t.kind === 'tip' && /note/.test(t.say); }), 'Skye won’t give it away: “What does the note say?”');
await ev(() => game.notes.hide());
// do whatever a note says (wrongPerson: first hand it to someone else in Provo)
const doNote = async (wrongPerson = false) => {
  const n = await ev(() => { const a = game.notes.activeNote(); return a && { ...a.n, id: a.id, giver: game.quests.def(a.id).giver }; });
  if (!n) return null;
  if (n.items) await ev((n) => game.player.add(n.items[0], n.n), n);
  if (n.kind === 'place') {
    await ev((n) => { const st = game.crafting.stations.find((s) => s.type === n.target && s.town.name === n.town); game.controller.teleport(st.x + 1.5, st.z + 1); }, n);
    await kid.waitForTimeout(300);
    await ev(() => { const p = game.controller.pos, out = []; game.notes.candidates(p.x, p.z, out); out.find((o) => /Leave the parcel/.test(o.label))?.run(); });
  } else {
    const giveTo = async (id) => {
      await ev((id) => { const n = game.npcs.byId[id]; game.controller.teleport(n.pos.x + 1.4, n.pos.z + 1.4); }, id);
      await kid.waitForTimeout(300);
      await ev((id) => game.dialogue.open(game.npcs.byId[id]), id);
      for (let i = 0; i < 5; i++) { const b = await ev(() => [...document.querySelectorAll('.opts button')].find((x) => /📜 Give/.test(x.textContent))?.textContent); if (b) break; await ev(() => document.querySelector('.opts button')?.click()); await kid.waitForTimeout(300); }
      await ev(() => [...document.querySelectorAll('.opts button')].find((x) => /📜 Give/.test(x.textContent))?.click());
      await kid.waitForTimeout(400);
      const said = await ev(() => document.querySelector('#dialogue')?.textContent || '');
      await ev(() => game.dialogue.close());
      return said;
    };
    if (wrongPerson && n.kind !== 'bring') {
      const other = ['ostrander', 'pell', 'juniper', 'brann'].find((x) => x !== n.target && x !== n.giver);
      const said = await giveTo(other);
      ok(/not for me|isn’t for me|don’t think this is for me/.test(said), 'the wrong person: “I don’t think this is for me”', said.slice(0, 120));
    }
    await giveTo(n.target);
  }
  await kid.waitForTimeout(600);
  return n;
};
const logStart = await ev(() => game.learner.s.log.length);
let missTried = false;
for (let k = 0; k < 3; k++) {
  const before = await ev(() => game.quests.state.notes1.step);
  const n = await doNote(!missTried && k < 2);
  if (n && n.kind !== 'bring' && !missTried) missTried = true;
  await ev(() => game.notes.hide());
  ok(await ev((b) => game.quests.state.notes1.step > b || game.quests.isDone('notes1'), before), `note ${k + 1} done (${n?.kind} → ${n?.target})`, n?.text);
}
const log = await ev((n) => game.learner.s.log.slice(n).map((l) => [l.sk, l.lv, l.ok]), logStart);
ok(log.length === 3 && log.every((l) => l[0] === 'r.comp') && (!missTried || log.some((l) => !l[2])), 'three reading answers logged (the one handed to the wrong person not first try)', JSON.stringify(log));
ok(await ev(() => game.quests.curStep('notes1')?.type === 'talk'), 'then back to Hollis');
// hints: the third one makes Skye lead
await ev(() => { game.quests.state.notes1 = { status: 'active', step: 0, progress: 0, stepStart: 0 }; game.quests.onStepStart('notes1'); });
await kid.waitForTimeout(1000);
await ev(() => { document.querySelector('.nt-hint').click(); document.querySelector('.nt-hint').click(); });
const h2 = await ev(() => document.getElementById('skye-bubble')?.textContent);
await ev(() => document.querySelector('.nt-hint').click());
await kid.waitForTimeout(400);
const led = await ev(() => ({ target: game.guide.target?.kind, open: game.notes.open }));
ok(!!h2 && led.target && !led.open, 'hint 2 narrows it down; hint 3: Skye leads you there', JSON.stringify({ h2, ...led }));
// L key re-reads
await kid.keyboard.press('KeyL'); await kid.waitForTimeout(300);
ok(await ev(() => game.notes.open), 'L reads the note again');
await kid.keyboard.press('KeyL');
// ---------- 4. the treasure hunt
await ev(() => { game.quests.state.notes1 = { status: 'done' }; game.quests.start('hunt1'); });
await kid.waitForTimeout(1200);
ok(await ev(() => game.notes.open && /A clue/.test(document.getElementById('note').textContent)), 'Wren’s first riddle');
await kid.screenshot({ path: `${out}/clue.png` });
const coins0 = await ev(() => game.player.coins);
for (let k = 0; k < 3; k++) {
  const c = await ev(() => { const a = game.notes.activeClue(); return a && { place: a.n.place, name: a.n.name }; });
  await ev(() => game.notes.hide());
  await ev((place) => { const N = game.notes; import('/src/learn/do/notes.js').then(({ RIDDLES }) => { const w = N.where(RIDDLES.find((r) => r.place === place)); game.controller.teleport(w.x + 2, w.z + 2); }); }, c.place);
  await kid.waitForTimeout(1500);
  ok(await ev((k) => game.quests.state.hunt1.step > k || game.quests.isDone('hunt1'), k), `riddle ${k + 1} solved: ${c.name}`);
}
ok(await ev(() => game.quests.curStep('hunt1')?.type === 'talk'), 'then back to Wren');
ok((await ev(() => game.player.coins)) - coins0 >= 120, 'the treasure chest pays out');
await kid.close();
// ---------- 3. Talia
const talia = await open('age=5&grade=0&name=Talia');
await talia.evaluate(() => game.quests.start('notes1'));
await talia.waitForTimeout(1600);
const tn = await talia.evaluate(() => ({ n: game.notes.activeNote()?.n, said: document.getElementById('skye-bubble')?.textContent }));
ok(tn.n?.kind === 'person' && tn.n.skill === 'k.helpers' && /helper/.test(tn.said || ''), 'Talia: a note about a community helper, read out by Skye', JSON.stringify({ text: tn.n?.text, said: tn.said }));
ok(!errs.length, 'no page errors', errs.join('\n'));
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
