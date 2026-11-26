import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
const errs = [];
page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
const ev = (fn, arg) => page.evaluate(fn, arg);
const wait = (ms) => page.waitForTimeout(ms);
await page.goto('http://localhost:5199/?auto=1&fresh=1');
await page.waitForFunction(() => window.game && window.game.started, null, { timeout: 120000 });
await wait(1500);
console.log('AI enabled', await ev(() => game.ai.enabled));
// delivery errand
await ev(() => {
  const P = game.towns.find((t) => t.name === 'Provo');
  const errs2 = game.world.makeErrands(P);
  const dest = game.npcs.byId.marta;
  const e = { ...errs2[0], dest, id: 'test1' };
  game.world.takeDelivery(e, P);
});
console.log('quest', await ev(() => game.quests.objective()?.text));
await ev(() => { const m = game.npcs.byId.marta; game.controller.teleport(m.pos.x + 1.4, m.pos.z + 1.2); game.dialogue.open(m); });
await wait(300);
console.log('dialogue says:', await ev(() => document.querySelector('#dialogue .text')?.textContent || '(none)'));
await ev(() => document.querySelector('#dialogue .opts button')?.click());
await wait(400);
console.log('challenge open', await ev(() => game.challenge.open), 'source', await ev(() => document.querySelector('.ch-head .src')?.textContent));
// two wrong answers -> AI tutor bubble
const wrong = () => ev(() => { const a = game.challenge.cur.it.answer; if (a.type === 'choice') [...document.querySelectorAll('.choices button')].find((b) => !b.disabled && +b.dataset.k !== a.correct).click(); else if (a.type === 'number') { for (const d of String(a.value + 1)) document.querySelector(`.pad button[data-k="${d}"]`).click(); document.querySelector('.pad button.ok').click(); } else { document.querySelector('.coinbtns button[data-c="penny"]').click(); document.querySelector('.coinact .ok').click(); } });
await wrong(); await wait(200); await wrong(); await wait(1500);
console.log('feedback after 2 wrong:', await ev(() => document.querySelector('.feedback').textContent));
await page.screenshot({ path: `${out}/l9_tutor.png` });
const right = () => ev(() => { const a = game.challenge.cur.it.answer; if (a.type === 'choice') document.querySelector(`.choices button[data-k="${a.correct}"]`).click(); else if (a.type === 'number') { for (const d of String(a.value)) document.querySelector(`.pad button[data-k="${d}"]`).click(); document.querySelector('.pad button.ok').click(); } else { let v = a.value; for (const [c, n] of [['quarter', 25], ['dime', 10], ['nickel', 5], ['penny', 1]]) while (v >= n) { document.querySelector(`.coinbtns button[data-c="${c}"]`).click(); v -= n; } document.querySelector('.coinact .ok').click(); } });
for (let i = 0; i < 4 && (await ev(() => game.challenge.open)); i++) { await right(); await wait(200); await ev(() => document.querySelector('.ch-foot .next')?.click()); await wait(250); }
console.log('errand quest state', await ev(() => game.quests.state.errand_test1), 'coins', await ev(() => game.player.coins));
// kid-safe AI chat prompt shape
console.log('kid info sent:', await ev(() => JSON.stringify(game.ai.kid())));
console.log('ERRORS:\n' + (errs.join('\n') || 'none'));
await browser.close();
