// Smarter Skye + the stuck Bigfoot snack (2026-11-29 bug report):
//   - "A Snack for a Giant" needs 10 serviceberries then 3 apples: what's in your pack counts (bought, picked or
//     already there), the quest moves on by itself, and Skye goes on to the next thing
//   - several things at one shop = one trip ("Buy 10 serviceberries and 3 apples at the Bakery")
//   - the shop highlights what Skye wants, counting down as you buy
//   - stuck at a spot with nothing changing: Skye says so and tries another way
//   - "why?" in chat explains where she's going
//   - every lore stone is on dry ground and readable (From Egg to Frog was in Utah Lake); grown-ups can read them too
//   node tools/flow25-skye-smart.mjs <outdir>
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errs = []; let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
async function open(q) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://localhost:5199/?auto=1&fresh=1&' + q);
  await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
  await page.evaluate(() => { const g = game; g.profile.settings.studyMode = 'off'; g.profile.settings.voices = false; g.voice.stop(); setInterval(() => { if (g.sparkUI.cur?.type === 'story') { g.sparkUI.cur = null; g.sparkUI.close?.(); } }, 200); });
  return page;
}
const page = await open('town=kamas&age=10&grade=4.5');
const ev = (f, a) => page.evaluate(f, a);
const wait = (ms) => page.waitForTimeout(ms);
await ev(() => { const g = game, Q = g.quests; for (const id of ['first_steps', 'bf_tracks']) Q.state[id] = { status: 'done' }; g.player.coins = 200; Q.start('bf_bait'); Q.tracked = 'bf_bait'; g.guide.stopLeading(); });
await wait(600);
// 1. one trip for both
let t = await ev(() => { const n = game.guide.questTarget('bf_bait'); return { key: n.key, text: n.text, steps: n.steps?.map((x) => x.t) }; });
ok(t.key === 'shop:berries+apple' && /10 serviceberries and 3 apple/.test(t.text), 'berries AND apples: one shopping trip', JSON.stringify(t));
// 2. the shop highlights what Skye wants, and counts down
await ev(() => { const g = game; g.guide.go({ ...g.guide.questTarget('bf_bait'), why: 'quest' }); const tw = g.TOWNS.find((x) => x.name === 'Kamas'); g.ui.openShop(tw, 'Baker', ['bread', 'scone', 'apple', 'berries']); });
await wait(300);
let hl = await ev(() => [...document.querySelectorAll('.recipe.skyewant')].map((r) => r.textContent.replace(/\s+/g, ' ').trim()));
ok(hl.length === 2 && hl.some((x) => /get 10/.test(x)) && hl.some((x) => /get 3/.test(x)), 'the shop highlights the berries and apples Skye wants', JSON.stringify(hl));
await page.screenshot({ path: `${out}/smart-shop.png` });
// buy the berries with the real button: the berry step is done, the highlight now only wants apples
await ev(() => { const rows = [...document.querySelectorAll('#modal .recipe, .modal .recipe, .recipe')]; const r = rows.find((x) => /Serviceberries/.test(x.textContent)); for (let i = 0; i < 10; i++) r.querySelector('button[data-n="1"]').click(); });
await wait(1500);
const after1 = await ev(() => ({ step: game.quests.curStep('bf_bait')?.text, hl: [...document.querySelectorAll('.recipe.skyewant')].map((r) => r.textContent.replace(/\s+/g, ' ').trim()) }));
ok(/apple/i.test(after1.step), 'bought berries count: the quest moved on to the apples by itself', after1.step);
// 3. the apples were already in the pack: the step finishes on its own and Skye heads for the clearing
await ev(() => { game.ui.closeModal(); game.player.add('apple', 3); });
await wait(2500);
const after2 = await ev(() => ({ step: game.quests.curStep('bf_bait')?.type, target: game.guide.questTarget('bf_bait')?.kind, objective: game.quests.objective()?.text }));
ok(after2.step === 'visit' && after2.target === 'place', 'apples already in the pack count too: on to the clearing', JSON.stringify(after2));
// 4. "why?"
await ev(() => game.guide.go({ ...game.guide.questTarget('bf_bait'), why: 'quest' }));
const why = await ev(() => game.guide.localAnswer('why are we going here'));
ok(/Snack for a Giant/.test(why.reply), '“why?” explains where she’s going', why.reply);
// 5. stuck: arrived, nothing changes -> she tries another way
await ev(() => { const g = game, P = g.player; for (const s of P.slots) if (s && (s.id === 'berries' || s.id === 'apple')) s.n = 0; P.slots = P.slots.map((s) => (s && s.n > 0 ? s : null)); g.quests.state.bf_bait = { status: 'active', step: 0, progress: 0, stepStart: 0 }; g.guide.stopLeading(); g.guide.go({ ...g.guide.questTarget('bf_bait'), why: 'quest' }); });
await wait(600);
const k0 = await ev(() => game.guide.target?.key);
await ev(() => { const gd = game.guide; gd.arrived = true; gd.stuckAt = gd.t - 70; });
await page.waitForFunction(() => /another way/.test(document.getElementById('skye-bubble')?.textContent || ''), null, { timeout: 6000 }).catch(() => {});
const said = await ev(() => document.getElementById('skye-bubble')?.textContent);
await wait(2500);
const k1 = await ev(() => ({ key: game.guide.target?.key, text: game.guide.target?.text, avoid: [...(game.guide.plan.avoid || [])] }));
ok(/another way/.test(said || '') && k1.key !== k0 && !/^shop:/.test(k1.key) && k1.avoid.includes(k0), 'stuck with nothing changing: Skye says so and tries a really different way', JSON.stringify({ k0, said, ...k1 }));
// 6. every lore stone on dry ground and readable
const stones = await ev(async () => {
  const g = game, T = g.terrain, bad = [];
  for (const s of g.world.stones) {
    if (T.waterLevelAt(s.x, s.z) > T.heightAt(s.x, s.z)) { bad.push(s.passage.title + ' (in water)'); continue; }
    let stood = false;
    for (let a = 0; a < 6.28 && !stood; a += 0.4) { const x = s.x + Math.sin(a) * 1.8, z = s.z + Math.cos(a) * 1.8; if (T.waterLevelAt(x, z) > T.heightAt(x, z) - 0.3) continue; const out = []; g.world.candidates(x, z, out); if (out.some((o) => /Read/.test(o.label))) stood = true; }
    if (!stood) bad.push(s.passage.title + ' (can’t reach)');
  }
  return { n: g.world.stones.length, bad, frog: (() => { const s = g.world.stones.find((x) => /Frog/.test(x.passage.title)); return s && !(T.waterLevelAt(s.x, s.z) > T.heightAt(s.x, s.z)); })() };
});
ok(!stones.bad.length && stones.frog, 'every lore stone is on dry ground and readable (From Egg to Frog too)', JSON.stringify(stones));
await page.close();
// 7. grown-ups can read the stones (the story, no questions)
const adult = await open('town=vineyard&age=18&name=Dad');
const read = await adult.evaluate(async () => {
  const g = game, s = g.world.stones.find((x) => /Marta/.test(x.passage.title)) || g.world.stones[0];
  const out = []; g.world.candidates(s.x + 1.5, s.z, out);
  const c = out.find((o) => /^Read:/.test(o.label)); c?.run();
  await new Promise((r) => setTimeout(r, 300));
  return { label: c?.label, shown: document.querySelector('#dialogue')?.textContent?.slice(0, 120) || document.body.innerText.includes(s.passage.title), quiz: g.challenge.open };
});
ok(!!read.label && read.shown && !read.quiz, 'a grown-up reads the stone’s story (no quiz)', JSON.stringify(read));
ok(!errs.length, 'no page errors', errs.join('\n'));
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
