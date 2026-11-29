// Science by doing (phase 3): Lost and Found (learn/do/rescue.js) and the Sun and Shade Garden (learn/do/garden.js).
//   1. every baby animal has a real home on the map (the nearest right place really is that kind of place)
//   2. the 8-year-old takes a lost baby home: it follows; letting it go in town doesn't work; hints, then Skye leads;
//      at home it runs off and the quest moves on (one science answer logged)
//   3. the garden: plant + guess (not graded), the seedlings appear in Juniper's beds and grow with real time,
//      the wait step finishes when they're grown, then measure both with the ruler and explain (3 answers logged)
//   4. Talia gets the kindergarten versions
//   node tools/flow30-science.mjs <outdir>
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
// ---------- 1. homes exist
const homes = await ev(async () => {
  const { HOMES } = await import('/src/learn/do/rescue.js'), R = game.rescue, outp = {};
  for (const k of Object.keys(HOMES)) { const s = R.findHome(k); outp[k] = s ? { d: Math.round(Math.hypot(s.x - game.controller.pos.x, s.z - game.controller.pos.z)), ok: R.habitat(s.x, s.z) === HOMES[k].home } : null; }
  return outp;
});
ok(Object.values(homes).every((h) => h && h.ok), 'every baby animal has a real home on the map', JSON.stringify(homes));
// ---------- 2. Lost and Found
await ev(() => game.quests.start('nc_rescue'));
await kid.waitForTimeout(1500);
const baby = await ev(() => { const c = game.rescue.baby; return c && { kind: c.defId, follow: c.follow }; });
ok(baby?.follow, 'a lost baby animal is following you', JSON.stringify(baby));
await ev(() => game.controller.teleport(game.controller.pos.x + 20, game.controller.pos.z));
await kid.waitForTimeout(4000);
ok(await ev(() => Math.hypot(game.rescue.baby.pos.x - game.controller.pos.x, game.rescue.baby.pos.z - game.controller.pos.z) < 6), 'it keeps up with you');
const tryRelease = () => ev(() => { const p = game.controller.pos, out = []; game.rescue.candidates(p.x, p.z, out); const c = out.find((o) => /Let the/.test(o.label)); c?.run(); return !!c; });
await tryRelease();
await kid.waitForTimeout(300);
ok(await ev(() => /isn't its home/.test(document.getElementById('chat').textContent) && game.quests.curStep('nc_rescue')?.type === 'rescue'), 'letting it go in town: “this isn’t its home”');
// hints
for (let i = 0; i < 3; i++) { await ev(() => { const p = game.controller.pos, out = []; game.rescue.candidates(p.x, p.z, out); out.find((o) => /Where does/.test(o.label))?.run(); }); await kid.waitForTimeout(400); }
const led = await ev(() => ({ target: game.guide.target?.text, x: game.guide.target?.x, z: game.guide.target?.z }));
ok(/Take the/.test(led.target || ''), 'third hint: Skye leads to its home', led.target);
await ev((t) => game.controller.teleport(t.x, t.z), led);
await kid.waitForTimeout(3500);
await kid.screenshot({ path: `${out}/rescue-home.png` });
await tryRelease();
await kid.waitForTimeout(800);
ok(await ev(() => game.quests.curStep('nc_rescue')?.type === 'talk'), 'let go at home: it runs to its family, the quest moves on');
const rl = await ev(() => game.learner.s.log.at(-1));
ok(rl.sk === 's.living' && rl.ok === 0 && rl.h === 3, 'logged as a science answer (with help)', JSON.stringify(rl));
// ---------- 3. the garden
await ev(() => { const j = game.npcs.byId.juniper; game.quests.state.nc_rescue = { status: 'done' }; game.quests.start('nc_garden'); game.controller.teleport(j.pos.x + 1.5, j.pos.z + 1.5); });
await kid.waitForTimeout(800);
await ev(() => game.dialogue.open(game.npcs.byId.juniper));
for (let i = 0; i < 6 && !(await ev(() => game.workshop.active)); i++) { await ev(() => document.querySelector('.opts button')?.click()); await kid.waitForTimeout(350); }
ok(await ev(() => game.workshop.active && game.workshop.P.id === 'garden'), 'Juniper’s garden opens');
const logN = await ev(() => game.learner.s.log.length);
await ev(() => { document.querySelector('.gd-bed.sun').click(); document.querySelector('.gd-bed.shade').click(); document.querySelector('[data-g="sun"]').click(); });
await kid.screenshot({ path: `${out}/garden-plant.png` });
await ev(() => document.querySelector('.ws-go').click());
await kid.waitForFunction(() => !game.workshop.active, null, { timeout: 8000 });
const g1 = await ev(() => ({ flags: game.player.flags.garden, step: game.quests.curStep('nc_garden')?.type, beds: !!game.gardenBeds.grp, logged: game.learner.s.log.length }));
ok(g1.flags && g1.step === 'wait' && g1.beds, 'planted: the beds by Juniper have seedlings, now we wait', JSON.stringify({ step: g1.step, beds: g1.beds }));
ok(g1.logged === logN, 'the guess isn’t graded');
// time passes (15 minutes)
const growth = await ev(async () => { const G = game.player.flags.garden; const s0 = game.gardenBeds.sprouts.sun.scale.y; G.t -= 15 * 60 * 1000; G.ready = Date.now() - 1; await new Promise((r) => setTimeout(r, 1500)); return { s0, s1: game.gardenBeds.sprouts.sun.scale.y, shade: game.gardenBeds.sprouts.shade.scale.y, step: game.quests.curStep('nc_garden')?.type }; });
ok(growth.s1 > growth.s0 * 3 && growth.s1 > growth.shade && growth.step === 'do', 'they grow with real time (the sunny one taller), and the wait is over', JSON.stringify(growth));
await ev(() => game.dialogue.open(game.npcs.byId.juniper));
for (let i = 0; i < 6 && !(await ev(() => game.workshop.active)); i++) { await ev(() => document.querySelector('.opts button')?.click()); await kid.waitForTimeout(350); }
for (let k = 0; k < 3; k++) {
  await kid.waitForFunction(() => game.workshop.cur && !game.workshop.cur.finished, null, { timeout: 8000 });
  const t = await ev(() => ({ key: game.workshop.cur.task.key, ans: game.workshop.cur.task.answer, keypad: !!game.workshop.cur.task.keypad }));
  if (k === 0) await kid.screenshot({ path: `${out}/garden-measure.png` });
  if (t.keypad) for (const d of String(t.ans)) await ev((d) => document.querySelector(`.ws-pad button[data-k="${d}"]`).click(), d);
  else await ev((i) => document.querySelector(`.ws-choices [data-i="${i}"]`).click(), t.ans);
  await ev(() => document.querySelector('.ws-go').click());
  await kid.waitForFunction((k) => game.workshop.done > k || !game.workshop.active, k, { timeout: 8000 }).catch(() => {});
  ok(await ev((k) => game.workshop.done > k || !game.workshop.active, k), `garden step ${k + 1} (${t.key})`);
}
await kid.waitForFunction(() => !game.workshop.active, null, { timeout: 8000 });
const g2 = await ev((n) => ({ step: game.quests.curStep('nc_garden')?.type, log: game.learner.s.log.slice(n).map((l) => [l.sk, l.ok]) }), logN);
ok(g2.step === 'talk' && g2.log.length === 3 && g2.log.every((l) => l[0] === 's.life' && l[1] === 1), 'measured and explained: 3 science answers, then back to Juniper', JSON.stringify(g2));
await kid.close();
// ---------- 4. Talia
const talia = await open('age=5&grade=0&name=Talia');
const tk = await talia.evaluate(async () => {
  const g = game; g.quests.start('nc_rescue'); await new Promise((r) => setTimeout(r, 400));
  const r = g.quests.state.nc_rescue.rescue;
  const { GARDEN } = await import('/src/learn/do/garden.js');
  return { animal: r.kind, skill: r.skill, garden: GARDEN.item(g.learner).skill };
});
ok(['rabbit', 'deer'].includes(tk.animal) && tk.skill === 'k.living' && tk.garden === 'k.weather', 'Talia: a bunny or fawn (kindergarten “where animals live”), garden as “sun and shade”', JSON.stringify(tk));
ok(!errs.length, 'no page errors', errs.join('\n'));
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
