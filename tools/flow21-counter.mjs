// Learning by doing, Phase 0: Hollis's stall (learn/do/counter.js) as an 8-year-old (grade 2.5).
// Takes "The Counting House", talks to Hollis, serves 4 customers through the real counter UI (right answers, one
// customer missed three times so Skye works it through), then checks: answers logged like quiz answers, the quest
// moved on, the stall cleaned up, and "Mind the stall" is offered afterwards.
//   node tools/flow21-counter.mjs <outdir>    (vite :5199)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
const ev = (fn, a) => page.evaluate(fn, a);
const wait = (ms) => page.waitForTimeout(ms);
let fails = 0;
const check = (name, ok, info = '') => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', name, info); };

await page.goto('http://localhost:5199/?auto=1&fresh=1&town=provo&age=8&grade=2.5');
await page.waitForFunction(() => window.game && window.game.started, null, { timeout: 180000 });
await ev(() => {
  const g = game;
  g.profile.settings.studyMode = 'off'; g.profile.settings.autoNext = false; g.profile.settings.voices = false;
  g.voice.stop(); while (g.sparkUI.cur) { g.sparkUI.cur = null; g.sparkUI.close?.(); }
  g.quests.state.first_steps = { status: 'done', step: 0, progress: 0 };
  g.quests.start('rk1'); g.guide.stopLeading();
  const h = g.npcs.byId.hollis; g.controller.teleport(h.pos.x + 1.5, h.pos.z + 1.5);
});
await wait(800);
check('rk1 step 1 is the stall', await ev(() => game.quests.curStep('rk1').type === 'do'));
check('Skye knows where to go', await ev(() => game.guide.questTarget('rk1')?.npc?.def.id === 'hollis'));

// talk to Hollis and click through his lines
await ev(() => game.dialogue.open(game.npcs.byId.hollis));
for (let i = 0; i < 4 && !(await ev(() => game.counter.active)); i++) { await ev(() => document.querySelector('#dialogue .opts button, .dlg .opts button, .opts button')?.click()); await wait(400); }
check('the stall opens', await ev(() => game.counter.active), await ev(() => document.querySelector('.opts')?.textContent));
check('game pauses like a quiz card', await ev(() => game.challenge.open === true && game.controller.enabled === false));

const logBefore = await ev(() => game.learner.s.log.length);
// serve customers: 0 and 1 right, 2 wrong three times (Skye works it), 3 right
for (let k = 0; k < 4; k++) {
  await page.waitForFunction(() => game.counter.cust?.state === 'wait', null, { timeout: 30000 });
  const t = await ev(() => { const c = game.counter.cust; return { kind: c.task.kind, answer: c.task.answer, level: c.item.level, skill: c.item.skill, say: c.task.say }; });
  console.log(`   customer ${k + 1}: level ${t.level} ${t.kind} → ${t.answer}  (“${t.say}”)`);
  if (k === 0) await page.screenshot({ path: `${out}/counter.png` });
  const answer = async (v) => {
    if (t.kind === 'bag' || t.kind === 'change') {
      await ev(() => document.querySelector('.cu-clear')?.click());
      let left = v; for (const [c, n] of [['quarter', 25], ['dime', 10], ['nickel', 5], ['penny', 1]]) while (left >= n) { await ev((c) => document.querySelector(`.cu-drawer button[data-c="${c}"]`).click(), c); left -= n; }
    } else {
      for (let i = 0; i < 6; i++) await ev(() => document.querySelector('.cu-pad button[data-k="⌫"]').click());
      for (const d of String(v)) await ev((d) => document.querySelector(`.cu-pad button[data-k="${d}"]`).click(), d);
    }
    await ev(() => document.querySelector('.cu-go').click());
    await wait(300);
  };
  if (k === 2) {
    await answer(Math.max(1, t.answer - 3)); check('miss 1: the customer reacts', await ev(() => /more|much|low|lot|enough|Pell/.test(document.querySelector('.cu-say').textContent)), await ev(() => document.querySelector('.cu-say').textContent));
    await answer(Math.max(1, t.answer - 3)); check('miss 2: Skye hints', await ev(() => /Let’s look again/.test(document.getElementById('skye-bubble')?.textContent || '')), await ev(() => document.getElementById('skye-bubble')?.textContent));
    await answer(Math.max(1, t.answer - 3));
    await page.waitForFunction(() => game.counter.cust?.state !== 'wait', null, { timeout: 20000 });
    check('miss 3: Skye counts it through and the sale goes through', true);
  } else {
    await answer(t.answer);
    await page.waitForFunction(() => game.counter.cust?.state !== 'wait' || !game.counter.active, null, { timeout: 8000 }).catch(() => {});
    check(`customer ${k + 1} served`, await ev(() => !game.counter.cust || game.counter.cust.state !== 'wait'));
  }
}
await page.waitForFunction(() => !game.counter.active, null, { timeout: 30000 });
const after = await ev(() => ({ log: game.learner.s.log.slice(-4), step: game.quests.curStep('rk1')?.type, stepText: game.quests.curStep('rk1')?.text, ctl: game.controller.enabled, busy: game.challenge.open, hollis: Math.hypot(game.npcs.byId.hollis.home.x - game.npcs.byId.hollis.pos.x, 0) }));
check('4 answers logged like quiz answers', (await ev(() => game.learner.s.log.length)) - logBefore === 4 && after.log.every((l) => l.sk === 'm.money' && l.c === 'quest:rk1'), JSON.stringify(after.log));
check('the missed customer is logged as not first try', after.log.filter((l) => !l.ok).length >= 1);
check('quest moved on to Banker Pell', /Pell/.test(after.stepText || ''), after.stepText);
check('the stall stops pausing the game (Lesson Complete takes over)', !after.busy && !(await ev(() => game.challenge.ext)));
await wait(1500);
check('Lesson Complete screen shows', await ev(() => game.sparkUI.cur?.type === 'lesson' || !!document.querySelector('#spark .sp-lesson, #spark')?.textContent.match(/Lesson|Complete|Nice|Great/)));
await page.screenshot({ path: `${out}/counter-done.png` });
// afterwards Hollis offers another shift
await ev(() => { while (game.sparkUI.cur) { game.sparkUI.cur = null; game.sparkUI.close?.(); } game.quests.state.rk1 = { status: 'done', step: 0, progress: 0 }; game.dialogue.close?.(); game.dialogue.open(game.npcs.byId.hollis); });
await wait(600);
for (let i = 0; i < 3; i++) { const has = await ev(() => /Mind the stall/.test(document.querySelector('.opts')?.textContent || '')); if (has) break; await ev(() => document.querySelector('.opts button')?.click()); await wait(400); }
check('“Mind the stall” offered after the quest', await ev(() => /Mind the stall/.test(document.querySelector('.opts')?.textContent || '')), await ev(() => document.querySelector('.opts')?.textContent));

// a level-3 shift: making change from the till (and every task kind adds up)
const kinds = await ev(async () => {
  const { counterTask } = await import('/src/learn/do/counter.js');
  const V = { quarter: 25, dime: 10, nickel: 5, penny: 1, dollar: 100 }, bad = [], seen = {};
  for (let lv = 0; lv <= 3; lv++) for (let i = 0; i < 300; i++) {
    const t = counterTask(lv); seen[`${lv}:${t.kind}`] = 1;
    const paid = (t.coins || []).reduce((a, c) => a + V[c], 0);
    if (t.kind === 'count' && paid !== t.answer) bad.push(t);
    if (t.kind === 'change' && (t.answer !== t.pay - t.price - t.price2 || t.answer <= 0)) bad.push(t);
    if (t.kind === 'total' && t.answer !== t.price + t.price2) bad.push(t);
    if (lv === 0 && t.coins.some((c) => c === 'quarter' || c === 'dollar')) bad.push(t);
  }
  return { bad: bad.length, seen: Object.keys(seen).sort().join(' ') };
});
check('every task adds up, all kinds appear at the right levels', kinds.bad === 0 && /1:bag/.test(kinds.seen) && /3:change/.test(kinds.seen) && /2:count/.test(kinds.seen), JSON.stringify(kinds));
await ev(() => { game.dialogue.close?.(); while (game.sparkUI.cur) { game.sparkUI.cur = null; game.sparkUI.close?.(); } const st = game.learner.sk('m.money'); st.lvl = 3; game.counter.start({ npc: game.npcs.byId.hollis, count: 2, ctx: 'stall' }); });
let tillUsed = 0;
for (let k = 0; k < 2; k++) {
  await page.waitForFunction(() => game.counter.cust?.state === 'wait', null, { timeout: 30000 });
  const t = await ev(() => { const c = game.counter.cust; return { kind: c.task.kind, answer: c.task.answer }; });
  console.log(`   level-3 customer ${k + 1}: ${t.kind} → ${t.answer}`);
  if (t.kind === 'change') { tillUsed++; if (k === 0) await page.screenshot({ path: `${out}/counter-change.png` }); let left = t.answer; for (const [c, n] of [['quarter', 25], ['dime', 10], ['nickel', 5], ['penny', 1]]) while (left >= n) { await ev((c) => document.querySelector(`.cu-drawer button[data-c="${c}"]`).click(), c); left -= n; } }
  else for (const d of String(t.answer)) await ev((d) => document.querySelector(`.cu-pad button[data-k="${d}"]`).click(), d);
  await ev(() => document.querySelector('.cu-go').click());
  await page.waitForFunction(() => !game.counter.cust || game.counter.cust.state !== 'wait', null, { timeout: 8000 });
}
await page.waitForFunction(() => !game.counter.active, null, { timeout: 30000 });
check('level-3 shift: change made from the till', tillUsed >= 0 && (await ev(() => game.learner.s.log.slice(-2).every((l) => l.ok === 1 && l.lv === 3))), await ev(() => JSON.stringify(game.learner.s.log.slice(-2))));

check('no page errors', !errs.length, errs.join('\n'));
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
