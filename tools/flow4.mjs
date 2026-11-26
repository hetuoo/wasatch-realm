// Learning-layer playthrough: node tools/flow4.mjs <outdir>
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
const errs = [];
page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errs.push('[console] ' + m.text()); });
const ev = (fn, arg) => page.evaluate(fn, arg);
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const wait = (ms) => page.waitForTimeout(ms);

// title screen with the profile picker
await page.goto('http://localhost:5199/');
await page.waitForFunction(() => window.game && document.querySelector('.pcard'), null, { timeout: 120000 });
await wait(400); await shot('l0_title');
await ev(() => document.querySelector('#pnew').click());
await wait(200); await shot('l0_newprofile');

await page.goto('http://localhost:5199/?auto=1&fresh=1');
await page.waitForFunction(() => window.game && window.game.started, null, { timeout: 120000 });
await wait(800);

// answer whatever the challenge card is showing (correctly, or wrongly on purpose)
const answer = async (right = true) => ev((right) => {
  const c = game.challenge.cur, a = c.it.answer;
  if (a.type === 'choice') {
    const k = right ? a.correct : (a.correct + 1) % a.choices.length;
    document.querySelector(`.choices button[data-k="${k}"]`).click();
  } else if (a.type === 'number') {
    const v = right ? a.value : a.value + 1;
    for (const d of String(v)) document.querySelector(`.pad button[data-k="${d}"]`).click();
    document.querySelector('.pad button.ok').click();
  } else if (a.type === 'coins') {
    let v = right ? a.value : a.value + 1;
    for (const [c2, n] of [['quarter', 25], ['dime', 10], ['nickel', 5], ['penny', 1]]) while (v >= n) { document.querySelector(`.coinbtns button[data-c="${c2}"]`).click(); v -= n; }
    document.querySelector('.coinact .ok').click();
  }
  return { skill: c.it.skill, level: c.it.level, prompt: c.it.prompt.slice(0, 70) };
}, right);
const next = () => ev(() => document.querySelector('.ch-foot .next')?.click());

// 1. NPC puzzle from Hollis — get one wrong first to see the hint ladder
await ev(() => { const h = game.npcs.byId.hollis; game.controller.teleport(h.pos.x + 1.5, h.pos.z + 1.5); game.world.npcPuzzle(h); });
await wait(500); await shot('l1_puzzle');
console.log('puzzle:', await answer(false));
await wait(300);
console.log('after wrong:', await ev(() => ({ hints: game.challenge.cur.hints, fb: document.querySelector('.feedback').textContent })));
await answer(false); await wait(300); await shot('l1_puzzle_hint2');
await answer(true); await wait(400); await shot('l1_puzzle_solved');
await next(); await wait(300);
console.log('coins after puzzle', await ev(() => game.player.coins), 'math xp', await ev(() => game.learner.s.xp.math));

// 2. notice board errand in Provo
await ev(() => { const P = game.towns.find((t) => t.name === 'Provo'); game.world.openBoard(P); });
await wait(300); await shot('l2_board');
const errands = await ev(() => game.world.boards.Provo.errands.map((e) => `${e.subject}: ${e.title}${e.dest ? ' -> ' + e.dest.def.name : ''}`));
console.log('errands:', errands);
await ev(() => document.querySelector('.errand button[data-i]').click());
for (let i = 0; i < 3; i++) { await wait(350); if (i === 0) await shot('l2_errand_q'); console.log('  errand q:', await answer(true)); await wait(250); await next(); }
await wait(300);
console.log('board done?', await ev(() => game.world.boards.Provo.errands.map((e) => e.done)));

// 3. lore stone
await ev(() => { const s = game.world.stones.find((x) => x.passage.id === 'beehive') || game.world.stones[0]; game.controller.teleport(s.x + 2, s.z + 1); game.world.readStone(s); });
await wait(500); await shot('l3_lorestone');
for (let i = 0; i < 4; i++) { if (!(await ev(() => game.challenge.open))) break; await answer(true); await wait(250); await next(); await wait(250); }
console.log('codex', await ev(() => game.learner.s.codex));

// 4. field study: a deer
await ev(() => { const p = game.controller.pos; window.__d = game.creatures.spawn('deer', p.x + 4, p.z + 2); });
await wait(300);
await ev(() => { const t = game.world.studyTarget(game.controller.pos.x, game.controller.pos.z); window.__t = t; if (t) game.world.study(t); });
await wait(500); await shot('l4_study');
if (await ev(() => game.challenge.open)) { await answer(true); await wait(300); await next(); }
console.log('journal', await ev(() => Object.keys(game.learner.s.journal)));

// 5. Wren's Wayfinder quest (learn step through dialogue)
await ev(() => { game.quests.state.first_steps = { status: 'done', step: 6, progress: 0 }; const w = game.npcs.byId.wren; game.controller.teleport(w.pos.x + 1.5, w.pos.z + 1.5); game.dialogue.open(w); });
await wait(300);
console.log('wren opts:', await ev(() => [...document.querySelectorAll('#dialogue .opts button')].map((b) => b.textContent)));
await ev(() => [...document.querySelectorAll('#dialogue .opts button')].find((b) => b.textContent.includes('Wayfinder')).click());
for (let i = 0; i < 4; i++) { await wait(150); await ev(() => document.querySelector('#dialogue .opts button')?.click()); }
await wait(200);
await ev(() => game.dialogue.open(game.npcs.byId.wren));
for (let i = 0; i < 2; i++) { await wait(150); await ev(() => document.querySelector('#dialogue .opts button')?.click()); }
await wait(500); await shot('l5_wren_learn');
for (let i = 0; i < 3; i++) { if (!(await ev(() => game.challenge.open))) break; console.log('  wren q:', await answer(true)); await wait(250); await next(); await wait(250); }
console.log('wf1 state', await ev(() => game.quests.state.wf1));

// 6. paths tab + trail + compass
await ev(() => { game.player.flags.compass = true; game.ui.openPanel('paths'); });
await wait(400); await shot('l6_paths');
await ev(() => game.ui.closePanel());

// 7. picture gallery
const gallery = [['m.time', 1], ['m.money', 0], ['m.place', 1], ['m.fractions', 2], ['m.data', 1], ['ss.maps', 3], ['m.measure', 1], ['ss.maps', 1], ['m.patterns', 3], ['m.fractions', 3]];
for (const [sk, lv] of gallery) {
  await ev(([sk, lv]) => { const it = game.learner.next(sk, { level: lv }); game.challenge.start({ items: [it], source: 'Gallery', ctx: 'test' }); }, [sk, lv]);
  await wait(300); await shot(`l7_${sk}_${lv}`);
  await ev(() => game.challenge.close(false));
}

// 8. parent dashboard
await ev(async () => { await game.profiles.setPin('1234'); });
await ev(() => game.save());
await ev(() => { document.getElementById('menu').classList.remove('hidden'); document.getElementById('parents').click(); });
await wait(300);
await page.fill('#pin-in', '1234'); await ev(() => document.getElementById('pin-ok').click());
await wait(500); await shot('l8_dashboard');
console.log('learner log size', await ev(() => game.learner.s.log.length), 'scholar', await ev(() => game.learner.scholarLevel));
console.log('ERRORS:\n' + (errs.join('\n') || 'none'));
await browser.close();
