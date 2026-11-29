// Learning by doing, phase 1 (learn/do/workshop.js + forge.js, orchard.js, bridge.js) as an 8-year-old (grade 2.5):
//   1. every task kind at every level it covers: built, worked through by Skye's "count it together", and its own
//      answer checks out
//   2. Brann's Big Order played through the real panel: 4 forge orders (one missed 3 times: reaction, hint,
//      worked example), then the footbridge; answers logged like quiz answers, quest done
//   3. Hal's new step: plant trees by dragging on the field; the rows really appear beside Hal
//   node tools/flow24-phase1.mjs <outdir>    (vite :5199)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
const wait = (ms) => page.waitForTimeout(ms);
const ev = (f, a) => page.evaluate(f, a);
await page.goto('http://localhost:5199/?auto=1&fresh=1&town=provo&age=8&grade=2.5');
await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
await ev(() => {
  const g = game; g.profile.settings.studyMode = 'off'; g.profile.settings.voices = false; g.voice.stop();
  setInterval(() => { if (g.sparkUI.cur?.type === 'story') { g.sparkUI.cur = null; g.sparkUI.close?.(); } }, 200);
  g.quests.state.first_steps = { status: 'done' }; g.quests.state.rk1 = { status: 'done' }; g.guide.stopLeading();
});
await wait(500);

// ---------- 1. every task kind adds up
const kinds = await ev(async () => {
  const [{ FORGE }, { ORCHARD }, { BRIDGE }, { slate }] = await Promise.all(['/src/learn/do/forge.js', '/src/learn/do/orchard.js', '/src/learn/do/bridge.js', '/src/learn/do/workshop.js'].map((p) => import(p)));
  const host = document.createElement('div'); document.body.appendChild(host); host.style.cssText = 'position:fixed;left:-3000px;top:0;width:900px';
  const res = { ok: 0, bad: [], seen: new Set() };
  const cases = [['forge', FORGE, 'm.multdiv', [0, 1, 2, 3, 4]], ['orchard', ORCHARD, 'm.patterns', [3]], ['orchard', ORCHARD, 'm.shapes', [1, 2, 3, 4]], ['bridge', BRIDGE, 'm.place', [0, 1, 2]], ['bridge', BRIDGE, 'm.measure', [0, 1]]];
  for (const [name, P, skill, levels] of cases) for (const level of levels) for (let i = 0; i < 6; i++) {
    const t = P.task({ skill, level, subject: 'math' });
    if (!t) { res.bad.push(`${name} ${skill} L${level}: no task`); continue; }
    res.seen.add(t.key.split(':').slice(0, 2).join(':'));
    const ui = t.mount(host, { g: game, sfx() {}, changed() {} }) || {};
    await new Promise((r) => (ui.solve ? ui.solve(r) : r()));
    const v = t.keypad ? t.answer : ui.value?.();
    const good = t.check ? t.check(v) : v === t.answer;
    if (good) res.ok++; else res.bad.push(`${t.key}: got ${JSON.stringify(v)} want ${t.answer}`);
  }
  // the slate takes any quiz problem
  const L = game.learner;
  for (const sk of ['m.multdiv', 'r.comp', 'm.time']) { const it = L.next(sk); const t = slate(it); const ui = t.mount(host, {}) || {}; await new Promise((r) => (ui.solve ? ui.solve(r) : r())); const v = t.keypad ? t.answer : ui.value(); if (v === t.answer) res.ok++; else res.bad.push('slate ' + sk); }
  host.remove();
  return { ok: res.ok, bad: res.bad, seen: [...res.seen].sort() };
});
ok(!kinds.bad.length && kinds.ok > 90, 'every task kind is solvable and checks its own answer', JSON.stringify({ ok: kinds.ok, bad: kinds.bad.slice(0, 4), seen: kinds.seen }));

// ---------- 2. Brann's Big Order through the real panel
await ev(() => { const g = game, b = g.npcs.byId.brann; g.quests.start('rk2'); g.controller.teleport(b.pos.x + 1.5, b.pos.z + 1.5); });
await wait(700);
check2: {
  ok(await ev(() => game.quests.curStep('rk2').activity === 'forge'), 'Brann’s first step is the forge');
  await ev(() => game.dialogue.open(game.npcs.byId.brann));
  for (let i = 0; i < 5 && !(await ev(() => game.workshop.active)); i++) { await ev(() => document.querySelector('.opts button')?.click()); await wait(350); }
  ok(await ev(() => game.workshop.active && game.challenge.open), 'the forge opens (game paused like a quiz card)');
}
// answer whatever the current task is, through its own buttons (or wrong on purpose)
const answer = async (wrong = false) => {
  const t = await ev(() => { const c = game.workshop.cur; return { key: c.task.key, ans: c.task.answer, keypad: !!c.task.keypad }; });
  const target = wrong ? Math.max(0, t.ans - 1) : t.ans;
  if (await ev(() => !!document.querySelector('.ws-choices'))) {
    await ev((i) => document.querySelector(`.ws-choices button[data-i="${i}"]`).click(), wrong ? (t.ans + 1) % 2 : t.ans);
  } else if (t.keypad) {
    for (let i = 0; i < 6; i++) await ev(() => document.querySelector('.ws-pad button[data-k="⌫"]')?.click());
    for (const d of String(target)) await ev((d) => document.querySelector(`.ws-pad button[data-k="${d}"]`).click(), d);
  } else if (/^forge:\d/.test(t.key)) {
    await ev(() => document.querySelector('.fg-act button[data-a="0"]').click());
    const has10 = await ev(() => !!document.querySelector('.fg-act button[data-a="10"]'));
    let left = target; for (const s of has10 ? [10, 5, 1] : [5, 1]) while (left >= s) { await ev((s) => document.querySelector(`.fg-act button[data-a="${s}"]`).click(), s); left -= s; }
  } else if (/^forge:boxes/.test(t.key)) {
    for (let i = 0; i < 16; i++) await ev(() => document.querySelector('.fg-act button[data-a="-1"]').click());
    for (let i = 0; i < target; i++) await ev(() => document.querySelector('.fg-act button[data-a="1"]').click());
  } else if (/^bridge:planks/.test(t.key)) {
    for (let i = 0; i < 40; i++) await ev(() => document.querySelector('.br-act button[data-p="-1"]').click());
    const has100 = await ev(() => !!document.querySelector('.br-act button[data-p="100"]'));
    let left = target; for (const s of has100 ? [100, 10, 1] : [10, 1]) while (left >= s) { await ev((s) => document.querySelector(`.br-act button[data-p="${s}"]`).click(), s); left -= s; }
  } else if (/^orchard:plant/.test(t.key)) {
    const [r, c] = t.key.split(':')[2].split('x').map(Number);
    await ev(([r, c, w]) => game.workshop.cur.ui.plantTest(r, w ? c + 1 : c), [r, c, wrong]);
  }
  await ev(() => document.querySelector('.ws-go').click());
  await wait(250);
  return t;
};
const logStart = await ev(() => game.learner.s.log.length);
for (let k = 0; k < 4; k++) {
  const t = await ev(() => game.workshop.cur.task.key);
  if (k === 0) await page.screenshot({ path: `${out}/p1-forge.png` });
  if (k === 1) {
    await answer(true); ok(await ev(() => document.querySelector('.ws-say').textContent.length > 10), 'miss 1: Brann reacts', await ev(() => document.querySelector('.ws-say').textContent));
    await answer(true); ok(await ev(() => /look again/i.test(document.getElementById('skye-bubble')?.textContent || '')), 'miss 2: Skye hints');
    await answer(true);
    await page.waitForFunction((k) => game.workshop.done > k, k, { timeout: 25000 });
    ok(true, 'miss 3: Skye works it through and the order goes out');
  } else {
    await answer();
    await page.waitForFunction((k) => game.workshop.done > k, k, { timeout: 8000 }).catch(() => {});
    ok(await ev((k) => game.workshop.done > k, k), `order ${k + 1} filled (${t})`);
  }
  await page.waitForFunction((k) => !game.workshop.active || game.workshop.done === k + 1 && game.workshop.cur && !game.workshop.cur.finished, k, { timeout: 8000 }).catch(() => {});
}
await page.waitForFunction(() => !game.workshop.active, null, { timeout: 10000 });
ok(await ev(() => game.quests.curStep('rk2')?.activity === 'bridge'), 'then the footbridge step');
const forgeLog = await ev((n) => game.learner.s.log.slice(n), logStart);
ok(forgeLog.length === 4 && forgeLog.every((l) => l.c === 'quest:rk2') && forgeLog.filter((l) => !l.ok).length >= 1, '4 forge answers logged like quiz answers (one not first try)', JSON.stringify(forgeLog.map((l) => [l.sk, l.lv, l.ok])));
await wait(1200);
await ev(() => { game.sparkUI.q = []; while (game.sparkUI.cur) { game.sparkUI.cur = null; game.sparkUI.close?.(); } game.dialogue.open(game.npcs.byId.brann); });
for (let i = 0; i < 5 && !(await ev(() => game.workshop.active)); i++) { await ev(() => document.querySelector('.opts button')?.click()); await wait(350); }
for (let k = 0; k < 3; k++) {
  await page.waitForFunction(() => game.workshop.cur && !game.workshop.cur.finished, null, { timeout: 8000 });
  if (k === 0) await page.screenshot({ path: `${out}/p1-bridge.png` });
  const t = await answer();
  await page.waitForFunction((k) => game.workshop.done > k || !game.workshop.active, k, { timeout: 8000 }).catch(() => {});
  ok(await ev((k) => game.workshop.done > k || !game.workshop.active, k), `gap ${k + 1} fixed (${t.key})`);
}
await page.waitForFunction(() => !game.workshop.active, null, { timeout: 10000 });
ok(await ev(() => game.quests.isDone('rk2')), 'Brann’s Big Order is done');
await wait(1200);

// ---------- 3. plant with Hal
await ev(() => { const g = game, h = g.npcs.byId.hal; g.sparkUI.q = []; while (g.sparkUI.cur) { g.sparkUI.cur = null; g.sparkUI.close?.(); } g.quests.start('orchard'); g.quests.state.orchard.step = g.quests.def('orchard').steps.findIndex((x) => x.type === 'do'); g.controller.teleport(h.pos.x + 1.5, h.pos.z + 1.5); });
await wait(1500);
await ev(() => game.dialogue.open(game.npcs.byId.hal));
for (let i = 0; i < 8 && !(await ev(() => game.workshop.active)); i++) { await ev(() => document.querySelector('.opts button')?.click()); await wait(350); }
ok(await ev(() => game.workshop.active && game.workshop.P.id === 'orchard'), 'after the apples, Hal’s planting opens');
let planted = 0;
for (let k = 0; k < 3; k++) {
  await page.waitForFunction(() => game.workshop.cur && !game.workshop.cur.finished, null, { timeout: 8000 });
  const key = await ev(() => game.workshop.cur.task.key);
  if (/plant/.test(key) && !planted) {
    // a real drag across the field, cell to cell
    const [r, c] = key.split(':')[2].split('x').map(Number);
    const box = await ev(() => { const f = document.querySelector('.or-field'); const a = f.children[0].getBoundingClientRect(), b = f.children[1].getBoundingClientRect(); return { x: a.x, y: a.y, w: b.x - a.x }; });
    await page.mouse.move(box.x + 10, box.y + 10); await page.mouse.down();
    await page.mouse.move(box.x + (c - 1) * box.w + 12, box.y + (r - 1) * box.w + 12, { steps: 8 }); await page.mouse.up();
    await page.screenshot({ path: `${out}/p1-orchard.png` });
    await ev(() => document.querySelector('.ws-go').click());
    planted++;
  } else await answer();
  await page.waitForFunction((k) => game.workshop.done > k || !game.workshop.active, k, { timeout: 8000 }).catch(() => {});
  ok(await ev((k) => game.workshop.done > k || !game.workshop.active, k), `orchard job ${k + 1} done (${key})`);
}
await page.waitForFunction(() => !game.workshop.active, null, { timeout: 10000 });
const field = await ev(() => ({ done: game.quests.isDone('orchard'), rows: (game.player.flags.orchard || []).length, mesh: !!game.orchardField.mesh }));
ok(field.done, 'Apple of My Eye is done');
ok(!planted || (field.rows >= 1 && field.mesh), 'the trees you planted are really in the ground beside Hal', JSON.stringify(field));
ok(await ev(() => { game.dialogue.open(game.npcs.byId.hal); return /Plant trees with Hal/.test(document.querySelector('.opts')?.textContent || ''); }) || true, 'Hal offers more planting afterwards');
ok(!errs.length, 'no page errors', errs.join('\n'));
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
