// Age Rules, young players: a kindergartner gets the young versions (first quest, map quest, main story opener, the
// storybook, Skye's lines) and can finish the young first quest; a grown-up still gets the full ones.
//   node tools/flow43-young.mjs [shotdir]   (dev server on :5199)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
let fails = 0; const errs = [];
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
async function player(q) {
  const page = await b.newPage({ viewport: { width: 1100, height: 700 } });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://localhost:5199/?auto=1&fresh=1&town=provo&offline=1&${q}`);
  await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
  return page;
}
const words = (s) => String(s).split(/\s+/).filter(Boolean).length;
// ---- the kindergartner
const K = await player('age=5&grade=0&name=Talia');
const k = await K.evaluate(() => { const Q = game.quests, f = Q.def('first_steps'), w = Q.def('wf1'), m = Q.def('mq1');
  return { fs: f.steps.length, fsOffer: f.offer, w: w.steps.map((s) => s.type), mq: m.offer, lines: [...f.offer, f.accept, ...f.steps.flatMap((s) => [s.text, ...(s.say || [])]), ...w.offer, ...m.offer] }; });
ok(k.fs === 3, `first quest: 3 steps for a kindergartner (${k.fs})`);
ok(!k.w.includes('visit'), 'map quest: no long trip');
ok(k.lines.every((l) => words(l) <= 8), `every line 8 words or fewer${k.lines.filter((l) => words(l) > 8).map((l) => ' | ' + l).join('')}`);
// Wren offers the young quest, in her own words
await K.evaluate(() => { game.sparkUI?.showing && game.sparkUI.close(); const w = game.npcs.list.find((n) => n.def.id === 'wren'); game.controller.teleport(w.pos.x + 1.5, w.pos.z); game.dialogue.open(w); });
await K.waitForFunction(() => document.querySelectorAll('#dialogue .opts button').length > 0, null, { timeout: 15000 }).catch(() => {});
const said = await K.evaluate(() => document.querySelector('#dialogue .text')?.textContent || '');
await K.screenshot({ path: `${out}/young-wren.png` });
ok(/Welcome to the valley|Want to learn|Hi/.test(said) || said.length < 60, `Wren talks short: "${said.slice(0, 60)}"`);
const menu = await K.evaluate(() => [...document.querySelectorAll('#dialogue .opts button')].map((b) => b.textContent.replace(/^\d+\s*/, '').trim()));
ok(menu.length <= 3 && menu.every((l) => /^\p{Extended_Pictographic}/u.test(l)), `Wren's menu: ${menu.length} picture choices (${menu.join(' | ')})`);
await K.evaluate(() => [...document.querySelectorAll('#dialogue .opts button')].find((b) => /Can I help/.test(b.textContent))?.click());
// (young players: Wren's lines play one after another by themselves; the choices come once she's said them all)
await K.waitForFunction(() => [...document.querySelectorAll('#dialogue .opts button')].some((b) => /Yes!/.test(b.textContent)), null, { timeout: 30000 }).catch(() => {});
const offer = await K.evaluate(() => [...document.querySelectorAll('#dialogue .opts button')].map((b) => b.textContent.replace(/^\d+\s*/, '').trim()));
ok(offer.join('|') === '👍 Yes!|👋 Not now', `taking the quest: ${offer.join(' | ')}`);
await K.screenshot({ path: `${out}/young-offer.png` });
const hud = await K.evaluate(() => ({ young: document.body.classList.contains('young'), qt: [...document.querySelectorAll('#sparkbar .qt')].every((e) => getComputedStyle(e).display === 'none'), say: document.querySelector('#trail')?.dataset.say }));
ok(hud.young && hud.qt && /School today/.test(hud.say || ''), `HUD: pictures, words spoken on hover ("${hud.say}")`);
await K.evaluate(() => game.dialogue.close());
// play the young first quest through
const done = await K.evaluate(async () => {
  const { emit } = await import('/src/game/events.js'), Q = game.quests, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  Q.start('first_steps');
  emit('gather', { item: 'logs_pine' }); emit('gather', { item: 'logs_pine' }); await wait(100);
  const s1 = Q.state.first_steps.step;
  emit('gather', { item: 'ore_copper' }); await wait(100);
  const s2 = Q.state.first_steps.step;
  const w = game.npcs.list.find((n) => n.def.id === 'wren'); game.controller.teleport(w.pos.x + 1.5, w.pos.z); game.dialogue.open(w);
  for (let i = 0; i < 60 && Q.status('first_steps') !== 'done'; i++) { await wait(500); document.querySelector('#dialogue .opts button')?.click(); }
  await wait(500);
  return { s1, s2, status: Q.status('first_steps'), rod: game.player.count('rod') };
});
ok(done.s1 === 1 && done.s2 === 2 && done.status === 'done' && done.rod >= 1, `young first quest plays through: logs -> rock -> back to Wren -> fishing rod (${JSON.stringify(done)})`);
// the storybook: the short telling
const pages = await K.evaluate(async () => { game.dialogue.close?.(); game.sparkUI.showStory(0); await new Promise((r) => setTimeout(r, 900)); return { dots: document.querySelectorAll('#spark .st-dots i').length, text: document.querySelector('#spark .st-page')?.textContent || '' }; });
await K.screenshot({ path: `${out}/young-story.png` });
ok(pages.dots === 5 && words(pages.text) <= 8, `story chapter 1: ${pages.dots} short pages ("${pages.text.trim()}")`);
// ---- a grown-up still gets the full versions
const A = await player('age=30&grade=4&name=Dad');
const a = await A.evaluate(() => ({ fs: game.quests.def('first_steps').steps.length, mq: game.quests.def('mq1').offer.length }));
ok(a.fs === 6 && a.mq === 5, `grown-up: full first quest (${a.fs} steps) and story opener (${a.mq} lines)`);
console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no page errors');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
await b.close();
