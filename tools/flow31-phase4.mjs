// Weather station, museum, town council, map challenges, and the parent dashboard's "Learning by doing" table.
//   1. every task kind of weather / museum / council solves itself and checks its own answer (8-year-old + Talia)
//   2. the 8-year-old plays The Weather Station, The Archive Museum and The Town Council through the panel
//   3. Off the Map: three direction challenges, no marker; walking to the right town solves each
//   4. the dashboard lists the hands-on activities with how they went
//   node tools/flow31-phase4.mjs <outdir>
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errs = []; let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
async function open(q) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => errs.push(e.message + '\n' + (e.stack || '').split('\n').slice(0, 2).join('\n')));
  await page.goto('http://localhost:5199/?auto=1&fresh=1&' + q);
  await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
  await page.evaluate(() => { const g = game; g.profile.settings.studyMode = 'off'; g.profile.settings.voices = false; g.voice.stop(); setInterval(() => { if (g.sparkUI.cur) { g.sparkUI.cur = null; g.sparkUI.close?.(); } g.sparkUI.q = []; }, 200); g.quests.state.first_steps = { status: 'done' }; g.guide.stopLeading(); });
  return page;
}
const unit = (page) => page.evaluate(async () => {
  const [{ WEATHER }, { MUSEUM, COUNCIL }] = await Promise.all([import('/src/learn/do/weather.js'), import('/src/learn/do/civics.js')]);
  const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:-3000px;width:900px'; document.body.appendChild(host);
  const L = game.learner, bad = [], seen = new Set(); let n = 0;
  for (const P of [WEATHER, MUSEUM, COUNCIL]) for (let rep = 0; rep < 6; rep++) for (let i = 0; i < 4; i++) {
    const item = P.item(L, i), t = P.task(item, game, {}, i);
    if (!t) { bad.push(P.id + ' none'); continue; }
    seen.add(P.id + ':' + t.key.split(':')[1]);
    const ui = t.mount(host, { g: game, sfx() {} }) || {};
    await new Promise((r) => (ui.solve ? ui.solve(r) : r()));
    const v = t.keypad ? t.answer : ui.value?.();
    if (t.check ? t.check(v) : v === t.answer) n++; else bad.push(`${t.key}: ${JSON.stringify(v)} vs ${t.answer}`);
  }
  host.remove();
  return { n, bad: bad.slice(0, 5), seen: [...seen].sort() };
});
const kid = await open('town=santaquin&age=8&grade=2.5&name=Eight');
const ev = (f, a) => kid.evaluate(f, a);
let u = await unit(kid);
ok(!u.bad.length && u.n > 60, '8-year-old: every weather / museum / council task checks out', JSON.stringify(u));
const talia = await open('town=provo&age=5&grade=0&name=Talia');
u = await unit(talia);
ok(!u.bad.length && u.seen.some((s) => s.startsWith('weather:sky')) && u.seen.some((s) => s === 'council:sort'), 'Talia: kindergarten versions (name the weather, count suns, needs and wants)', JSON.stringify(u));
await talia.close();
// ---------- 2. through the panel: answer by letting each task show its answer, then pressing the green button
const play = async (quest, npc, n) => {
  await ev(([q, id]) => { const g = game, p = g.npcs.byId[id]; g.quests.start(q); g.controller.teleport(p.pos.x + 1.5, p.pos.z + 1.5); }, [quest, npc]);
  await kid.waitForTimeout(800);
  await ev((id) => game.dialogue.open(game.npcs.byId[id]), npc);
  for (let i = 0; i < 6 && !(await ev(() => game.workshop.active)); i++) { await ev(() => document.querySelector('.opts button')?.click()); await kid.waitForTimeout(350); }
  for (let k = 0; k < n; k++) {
    await kid.waitForFunction(() => game.workshop.cur && !game.workshop.cur.finished, null, { timeout: 8000 });
    if (k === 1) await kid.screenshot({ path: `${out}/p4-${quest}.png` });
    await ev(async () => { const c = game.workshop.cur; if (c.task.keypad) { c.entry = String(c.task.answer); } else await new Promise((r) => c.ui.solve(r)); document.querySelector('.ws-go').click(); });
    await kid.waitForFunction((k) => game.workshop.done > k || !game.workshop.active, k, { timeout: 8000 }).catch(() => {});
  }
  await kid.waitForFunction(() => !game.workshop.active, null, { timeout: 8000 }).catch(() => {});
  return ev((q) => ({ step: game.quests.curStep(q)?.type || (game.quests.isDone(q) ? 'done' : '?'), log: game.learner.s.log.slice(-3).map((l) => [l.d, l.sk, l.ok]) }), quest);
};
let r = await play('weather1', 'hal', 4);
ok(r.step === 'talk' && r.log.every((l) => l[0] === 'weather' && l[2] === 1), 'The Weather Station: thermometer, graph and questions, all logged', JSON.stringify(r));
ok(await ev(() => !!game._wxStation), 'Hal’s weather station stands in Santaquin');
await ev(() => { game.quests.state.weather1 = { status: 'done' }; });
await ev(() => game.controller.teleport(game.npcs.byId.ingrid.pos.x, game.npcs.byId.ingrid.pos.z));
await kid.waitForTimeout(1500);
r = await play('mu1', 'ingrid', 3);
ok(r.step === 'done' && r.log.every((l) => l[0] === 'museum' && l[2] === 1), 'The Archive Museum: three exhibits in order', JSON.stringify(r));
r = await play('civ1', 'ostrander', 3);
ok(r.step === 'done' && r.log.every((l) => l[0] === 'council' && l[2] === 1), 'The Town Council: needs and wants, the budget, the vote', JSON.stringify(r));
// ---------- 3. Off the Map
await ev(() => { game.quests.state.wf1 = { status: 'done' }; game.quests.start('wf3'); });
await kid.waitForTimeout(1200);
for (let k = 0; k < 3; k++) {
  const c = await ev(() => { const a = game.notes.activeClue(); return a && { text: a.n.text, town: a.n.target?.town, marker: game.quests.objective()?.pos || null, lead: game.guide.questTarget('wf3')?.kind }; });
  ok(c && c.town && !c.marker && c.lead === 'tip', `directions ${k + 1}: no marker, no leading`, c && c.text);
  await ev(() => game.notes.hide());
  await ev((t) => { const tw = game.TOWNS.find((x) => x.name === t); game.controller.teleport(tw.x + 3, tw.z + 3); }, c.town);
  await kid.waitForTimeout(1500);
}
ok(await ev(() => game.quests.curStep('wf3')?.type === 'talk'), 'Off the Map: all three found');
// ---------- 4. the dashboard
const dash = await ev(async () => { const { doingHTML } = await import('/src/ui/profiles.js'); const d = document.createElement('div'); d.innerHTML = doingHTML(game.learner); return d.textContent.replace(/\s+/g, ' '); });
ok(/Learning by doing/.test(dash) && /Weather station/.test(dash) && /Museum timeline/.test(dash) && /Town council/.test(dash) && /Map challenges/.test(dash), 'the parent dashboard lists each hands-on activity', dash.slice(0, 200));
ok(!errs.length, 'no page errors', errs.join('\n'));
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
