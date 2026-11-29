// Learning by doing, phase 2a: the rune doors (learn/do/runes.js) in Ingrid's archive.
//   1. every task kind (letters, starts-with, missing vowel, read-a-word, same sound, sight words, spelling,
//      syllables, compound words, prefixes/suffixes) solves itself and checks its own answer
//   2. Talia (5, kindergarten, pre-reader): The Sealed Archive from Ingrid, 4 doors by tapping, Skye says each
//      prompt out loud; one door missed three times (Ingrid reacts, Skye hints, Skye works it through)
//   3. the 8-year-old: The Word Weaver's rune step, spelling by tapping tiles into the slots
//   4. every new Skye prompt is in the voice-recording list
//   node tools/flow27-runes.mjs <outdir>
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
  await page.evaluate(() => { const g = game; g.profile.settings.studyMode = 'off'; g.profile.settings.voices = false; g.voice.stop(); setInterval(() => { if (g.sparkUI.cur?.type === 'story') { g.sparkUI.cur = null; g.sparkUI.close?.(); } }, 200); g.quests.state.first_steps = { status: 'done' }; g.guide.stopLeading(); });
  return page;
}
// answer the current door through its own tiles (right, or wrong on purpose)
async function answer(page, wrong = false) {
  const t = await page.evaluate(() => { const c = game.workshop.cur; return { key: c.task.key, ans: c.task.answer, spell: !!c.task.check, tiles: [...document.querySelectorAll('.rn-tile')].map((b) => b.textContent.trim()) }; });
  if (t.spell) {
    // tap tiles whose labels make up the answer, left to right (or a wrong one first)
    const used = new Set(); let rest = t.ans;
    if (wrong) { const i = t.tiles.findIndex((x) => !t.ans.startsWith(x)); used.add(i); await page.evaluate((i) => document.querySelectorAll('.rn-tile')[i].click(), i); rest = ''; }
    while (rest.length) { const i = t.tiles.findIndex((x, k) => !used.has(k) && x && rest.startsWith(x)); if (i < 0) break; used.add(i); rest = rest.slice(t.tiles[i].length); await page.evaluate((i) => document.querySelectorAll('.rn-tile')[i].click(), i); }
  } else {
    const i = wrong ? (t.ans + 1) % t.tiles.length : t.ans;
    await page.evaluate((i) => document.querySelectorAll('.rn-tile')[i].click(), i);
  }
  await page.evaluate(() => document.querySelector('.ws-go').click());
  await page.waitForTimeout(250);
  return t;
}
const enter = async (page, npc) => {
  await page.evaluate((id) => { const n = game.npcs.byId[id]; game.controller.teleport(n.pos.x + 1.5, n.pos.z + 1.5); }, npc);
  await page.waitForTimeout(600);
  await page.evaluate((id) => game.dialogue.open(game.npcs.byId[id]), npc);
  for (let i = 0; i < 6 && !(await page.evaluate(() => game.workshop.active)); i++) { await page.evaluate(() => document.querySelector('.opts button')?.click()); await page.waitForTimeout(350); }
};

// ---------- 1 + 4 (in Talia's page)
const talia = await open('age=5&grade=0&name=Talia');
const kinds = await talia.evaluate(async () => {
  const [{ RUNES }, { allSkyeLines }] = await Promise.all([import('/src/learn/do/runes.js'), import('/src/learn/data/skye-talk.js')]);
  const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:-3000px;width:900px'; document.body.appendChild(host);
  const res = { ok: 0, bad: [], seen: new Set() };
  for (const [skill, lvs] of Object.entries(RUNES.hands)) for (const level of lvs) for (let i = 0; i < 8; i++) {
    const t = RUNES.task({ skill, level });
    if (!t) { res.bad.push(`${skill} L${level}: none`); continue; }
    res.seen.add(t.key.split(':')[1]);
    const ui = t.mount(host, { g: game, sfx() {} });
    await new Promise((r) => ui.solve(r));
    const v = ui.value();
    if (t.check ? t.check(v) : v === t.answer) res.ok++; else res.bad.push(`${t.key}: ${JSON.stringify(v)} vs ${t.answer}`);
  }
  host.remove();
  const lines = new Set(allSkyeLines().map((x) => x[1]));
  const need = ['Find the letter B.', 'Which picture starts with Q?', 'Which letter is missing in cat?', 'Spell the word phone.', 'Find the word said.', 'Build the word that means not happy.'];
  return { ok: res.ok, bad: res.bad.slice(0, 5), seen: [...res.seen].sort(), missingLines: need.filter((l) => !lines.has(l)) };
});
ok(!kinds.bad.length && kinds.seen.length >= 9, 'every rune task kind solves and checks its own answer', JSON.stringify(kinds));
ok(!kinds.missingLines.length, 'every rune prompt is in the voice-recording list', JSON.stringify(kinds.missingLines));

// ---------- 2. Talia
await talia.evaluate(() => game.quests.start('lo_runes'));
await enter(talia, 'ingrid');
ok(await talia.evaluate(() => game.workshop.active && game.workshop.P.id === 'runes'), 'Talia: Ingrid’s rune doors open');
for (let k = 0; k < 4; k++) {
  await talia.waitForFunction(() => game.workshop.cur && !game.workshop.cur.finished, null, { timeout: 8000 });
  const info = await talia.evaluate(() => ({ key: game.workshop.cur.task.key, skill: game.workshop.cur.item.skill, skye: document.getElementById('skye-bubble')?.textContent }));
  if (k === 0) {
    await talia.waitForTimeout(500);
    const said = await talia.evaluate(() => document.getElementById('skye-bubble')?.textContent);
    ok(/Find|Which|Read|Spell/.test(said || ''), 'Skye reads the prompt out loud', said);
    ok(info.skill.startsWith('k.'), 'Talia gets kindergarten runes', `${info.skill} ${info.key}`);
    await talia.screenshot({ path: `${out}/runes-talia.png` });
  }
  if (k === 1) {
    await answer(talia, true); await answer(talia, true); await answer(talia, true);
    await talia.waitForFunction((k) => game.workshop.done > k, k, { timeout: 25000 });
    ok(true, 'a door missed 3 times: Skye works it through and it opens');
  } else {
    await answer(talia);
    await talia.waitForFunction((k) => game.workshop.done > k || !game.workshop.active, k, { timeout: 8000 }).catch(() => {});
    ok(await talia.evaluate((k) => game.workshop.done > k || !game.workshop.active, k), `door ${k + 1} opens (${info.key})`);
  }
}
await talia.waitForFunction(() => !game.workshop.active, null, { timeout: 10000 });
ok(await talia.evaluate(() => game.quests.isDone('lo_runes')), 'The Sealed Archive is done');
ok(await talia.evaluate(() => game.learner.s.log.slice(-4).every((l) => l.c === 'quest:lo_runes' && /^k\./.test(l.sk))), 'her 4 answers logged as kindergarten reading');
await talia.close();

// ---------- 3. the 8-year-old spells
const kid = await open('age=8&grade=2.5&name=Eight');
await kid.evaluate(() => { const Q = game.quests; Q.state.lo1 = { status: 'done' }; Q.start('lo2'); });
await enter(kid, 'ingrid');
let spelled = 0;
for (let k = 0; k < 4; k++) {
  await kid.waitForFunction(() => game.workshop.cur && !game.workshop.cur.finished, null, { timeout: 8000 });
  const t = await answer(kid);
  if (t.spell) spelled++;
  if (k === 0) await kid.screenshot({ path: `${out}/runes-spell.png` });
  await kid.waitForFunction((k) => game.workshop.done > k || !game.workshop.active, k, { timeout: 8000 }).catch(() => {});
  ok(await kid.evaluate((k) => game.workshop.done > k || !game.workshop.active, k), `8-year-old: door ${k + 1} opens (${t.key})`);
}
ok(spelled >= 2, 'the 8-year-old builds words with the tiles', spelled);
await kid.waitForFunction(() => !game.workshop.active, null, { timeout: 10000 });
ok(await kid.evaluate(() => game.quests.curStep('lo2')?.type === 'learn'), 'The Word Weaver moves on to its next step');
ok(!errs.length, 'no page errors', errs.join('\n'));
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
