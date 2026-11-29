// Co-op teams (game/team.js + server/mp.mjs): two kids online (8 and 10).
//   - the 8-year-old asks the 10-year-old to team up (T menu); a Yes/No card; then both are on a team
//   - each sees the other on the team card with what they're doing (quest + step, from ids only), gold on the
//     minimap and over their head
//   - a shared step: both on "Travel north to Orem"; the 10-year-old gets there, it counts for the 8-year-old nearby
//   - a learning step is NOT shared (each kid does their own school work)
//   - team spirit: a right answer with a teammate close by gives a bonus coin
//   - leaving the team
// Needs vite :5199 and the AI/MP server on :8787.   node tools/flow29-team.mjs <outdir>
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errs = []; let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
async function player(q) {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 640 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(q + ': ' + e.message));
  await page.goto(`http://localhost:5199/?auto=1&fresh=1&hour=13&town=provo&${q}`);
  await page.waitForFunction(() => window.game?.started && game.net.online, null, { timeout: 180000 });
  await page.evaluate(() => { const g = game; g.profile.settings.studyMode = 'off'; g.profile.settings.voices = false; g.voice.stop(); setInterval(() => { if (g.sparkUI.cur) { g.sparkUI.cur = null; g.sparkUI.close?.(); } g.sparkUI.q = []; }, 200); g.quests.state.first_steps = { status: 'done' }; g.guide.stopLeading(); });
  return page;
}
const a = await player('name=Eight&age=8&grade=2.5');
const b = await player('name=Ten&age=10&grade=4.5');
await a.waitForFunction(() => game.net.remotes.size >= 1, null, { timeout: 15000 });
const ids = { a: await a.evaluate(() => game.net.me.id), b: await b.evaluate(() => game.net.me.id) };
const nick = { a: await a.evaluate(() => game.net.me.name), b: await b.evaluate(() => game.net.me.name) };
// 1. invite through the T menu
await a.evaluate(() => game.controller.teleport(game.controller.pos.x, game.controller.pos.z));
await a.keyboard.press('KeyT'); await a.waitForTimeout(400);
const btn = await a.evaluate((id) => !!document.querySelector(`[data-team="${id}"]`), ids.b);
ok(btn, 'T menu has “🤝 Team up” for the other player');
await a.evaluate((id) => document.querySelector(`[data-team="${id}"]`).click(), ids.b);
await b.waitForFunction(() => document.getElementById('teamask').className === 'on', null, { timeout: 5000 }).catch(() => {});
ok(await b.evaluate((n) => document.getElementById('teamask').textContent.includes(n + ' wants to team up'), nick.a), 'the other kid gets “… wants to team up!” with Yes / No');
await b.screenshot({ path: `${out}/team-ask.png` });
await b.evaluate(() => document.querySelector('.ta-yes').click());
await a.waitForFunction((id) => game.net.team.has(id), ids.b, { timeout: 5000 }).catch(() => {});
await b.waitForFunction((id) => game.net.team.has(id), ids.a, { timeout: 5000 }).catch(() => {});
ok(await a.evaluate((id) => game.net.team.has(id), ids.b) && await b.evaluate((id) => game.net.team.has(id), ids.a), 'both are on the team');
// 2. both on wf1's "Travel NORTH to Orem"; the card shows it
const setStep = (p) => p.evaluate(() => { const Q = game.quests; Q.start('wf1'); Q.state.wf1.step = Q.def('wf1').steps.findIndex((s) => s.type === 'visit'); Q.tracked = 'wf1'; game.net.tagT = 0; });
await setStep(a); await setStep(b);
await a.waitForTimeout(3500);
const card = await a.evaluate(() => ({ on: document.getElementById('teamcard').classList.contains('on'), text: document.getElementById('teamcard').textContent, tag: [...document.querySelectorAll('.mp-tag.team')].length }));
ok(card.on && card.text.includes(nick.b) && /Orem/.test(card.text), 'team card: the teammate and what they’re doing', card.text.replace(/\s+/g, ' ').slice(0, 140));
ok(card.tag >= 1, 'the teammate’s name tag is gold with 🤝');
await a.screenshot({ path: `${out}/team-card.png` });
// stand together near Orem: B walks into town, A is 90 steps behind
const orem = await a.evaluate(() => game.quests.place('town_orem'));
await a.evaluate((o) => game.controller.teleport(o.x + 95, o.z), orem);
await b.evaluate((o) => game.controller.teleport(o.x + 60, o.z), orem);
await a.waitForTimeout(1500);
const aBefore = await a.evaluate(() => game.quests.state.wf1.step);
await b.evaluate((o) => game.controller.teleport(o.x + 2, o.z), orem);
await a.waitForTimeout(2500);
const after = { a: await a.evaluate(() => game.quests.state.wf1.step), b: await b.evaluate(() => game.quests.state.wf1.step), chat: await a.evaluate(() => document.getElementById('chat').textContent) };
ok(after.b > aBefore && after.a > aBefore && /did that for the team/.test(after.chat), 'the teammate reaches Orem: it counts for the whole team nearby', JSON.stringify({ aBefore, a: after.a, b: after.b }));
// 3. a learning step is not shared
await b.evaluate(() => { const Q = game.quests; Q.state.lo1 = { status: 'active', step: 0, progress: 0, stepStart: 0 }; });
await a.evaluate(() => { const Q = game.quests; Q.state.lo1 = { status: 'active', step: 0, progress: 0, stepStart: 0 }; });
await b.evaluate(() => game.quests.advance('lo1'));
await a.waitForTimeout(1200);
ok(await a.evaluate(() => game.quests.state.lo1.step === 0), 'a learning step stays each kid’s own work');
// 4. team spirit
await a.evaluate((o) => game.controller.teleport(o.x + 3, o.z + 3), orem);
await a.waitForTimeout(1200);
const coins = await a.evaluate(async () => { const c0 = game.player.coins; const it = game.learner.next('m.addsub'); game.learner.record(it, { firstTry: true, attempts: 1, hints: 0, ms: 4000, ctx: 'test' }); await new Promise((r) => setTimeout(r, 200)); return game.player.coins - c0; });
ok(coins === 1, 'a right answer with a teammate close by: +1 team spirit coin', coins);
// 5. leave
await a.evaluate(() => document.querySelector('.tc-leave').click());
await b.waitForFunction(() => game.net.team.size === 0, null, { timeout: 5000 }).catch(() => {});
ok(await a.evaluate(() => game.net.team.size === 0) && await b.evaluate(() => game.net.team.size === 0), 'leaving: the team splits up for both');
ok(!errs.length, 'no page errors', errs.join('\n'));
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
