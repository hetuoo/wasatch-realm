// The ride ladder: earned by riding.
//   1. a new kid has the scooter (tier 1, free) and nothing else; the garage shows the ladder with locks
//   2. riding earns XP (off-road double); level 2 frees the bike; level 6 makes the dirt bike buyable for coins
//   3. every new ride (dirt bike, ATV, side-by-side, rock crawler) and the Tacoma builds, drives forward on real
//      terrain, climbs, and doesn't fall through the ground
//   4. upgrades: locked until enough time on the ride, then cost coins and make it faster
//   5. seats: the 4-wheelers have passenger seats for friends online
//   node tools/flow32-rides.mjs <outdir>
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errs = []; let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => errs.push(e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
await page.goto('http://localhost:5199/?auto=1&fresh=1&town=alpine&age=10&grade=4&name=Ten');
await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
const ev = (f, a) => page.evaluate(f, a);
await ev(() => { const g = game; g.profile.settings.studyMode = 'off'; g.profile.settings.voices = false; g.voice.stop(); setInterval(() => { if (g.sparkUI.cur) { g.sparkUI.cur = null; g.sparkUI.close?.(); } g.sparkUI.q = []; }, 200); g.quests.state.first_steps = { status: 'done' }; g.guide.stopLeading(); g.guide.blocks = () => false; });
// 1
let r = await ev(() => ({ has: ['scooter', 'bike', 'dirtbike', 'tacoma'].map((id) => game.garage.has(id)), lv: game.garage.level() }));
ok(r.has.join() === 'true,false,false,false' && r.lv === 1, 'new kid: the scooter only, rider level 1', JSON.stringify(r));
await ev(() => game.garage.openGarage());
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/rides-garage-new.png` });
r = await ev(() => ({ rows: document.querySelectorAll('.gr-row').length, locks: document.querySelectorAll('.gr-row .lock').length, lv: document.querySelector('.gr-lv b')?.textContent }));
ok(r.rows === 8 && r.locks === 7 && /level 1/.test(r.lv), 'garage shows 8 tiers, 7 locked', JSON.stringify(r));
await ev(() => game.ui.closeModal());
// 2: ride the scooter for real (holding W) and earn XP
await ev(() => game.garage.summon('scooter', true));
await page.keyboard.down('KeyW'); await page.waitForTimeout(6000); await page.keyboard.up('KeyW');
r = await ev(() => ({ xp: game.garage.rider().xp, t: game.garage.rider().t.scooter }));
ok(r.xp >= 3 && r.t > 3, 'riding earns rider XP and ride time', JSON.stringify(r));
await ev(() => { game.garage.addXP(130); });
r = await ev(() => ({ lv: game.garage.level(), bike: game.garage.has('bike'), banner: document.querySelector('.banner, #banner')?.textContent || '' }));
ok(r.lv === 2 && r.bike, 'rider level 2: the bike is earned', JSON.stringify(r));
await ev(() => { game.garage.exit(true); game.garage.rider().xp = 1600; game.player.coins = 300; game.garage.openGarage(); });
await page.waitForTimeout(300);
r = await ev(() => ({ trailBuy: !!document.querySelector('[data-buy="trail"]'), dirtBuy: document.querySelector('[data-buy="dirtbike"]')?.disabled, atvLock: !!document.querySelector('.gr-row:nth-child(7) .lock') }));
ok(r.trailBuy && r.dirtBuy === true, 'level 6: trail bike + dirt bike buyable (dirt bike greyed: not enough coins)', JSON.stringify(r));
await ev(() => { game.player.coins = 600; game.garage.openGarage(); document.querySelector('[data-buy="dirtbike"]').click(); });
r = await ev(() => ({ has: game.garage.has('dirtbike'), coins: game.player.coins }));
ok(r.has && r.coins === 200, 'bought the dirt bike for 400 coins', JSON.stringify(r));
await ev(() => game.ui.closeModal());
// 3: every ride drives
await ev(() => { for (const id of ['atv', 'utv', 'crawler', 'tacoma', 'trail']) game.profile.unlocks[id] = Date.now(); });
for (const id of ['dirtbike', 'atv', 'utv', 'crawler', 'tacoma']) {
  await ev(() => { const a = game.TOWNS.find((t) => t.name === 'Alpine'); game.controller.teleport(a.x + 30, a.z + 30); });
  await page.waitForTimeout(500);
  await ev((id) => { game.garage.cur?.v.set(0, 0, 0); game.garage.exit(true); game.garage.summon(id, true); }, id);
  const p0 = await ev(() => ({ x: game.controller.pos.x, z: game.controller.pos.z }));
  await page.keyboard.down('KeyW'); await page.keyboard.down('ShiftLeft');
  await page.waitForTimeout(3500);
  if (id === 'atv') await page.screenshot({ path: `${out}/rides-atv.png` });
  if (id === 'crawler') await page.screenshot({ path: `${out}/rides-crawler.png` });
  await page.keyboard.up('ShiftLeft'); await page.keyboard.up('KeyW');
  r = await ev(({ id, p0 }) => { const c = game.garage.cur, g = game.terrain.heightAt(c.pos.x, c.pos.z); return { on: c?.id, d: Math.round(Math.hypot(c.pos.x - p0.x, c.pos.z - p0.z)), above: +(c.pos.y - g).toFixed(2), mph: +document.querySelector('.dr-speed b').textContent }; }, { id, p0 });
  ok(r.on === id && r.d > 15 && r.above > -0.3, `${id}: drives (${r.d} units in 3.5 s), stays on the ground`, JSON.stringify(r));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/rides-${id}-stop.png` });
}
// 4: upgrades
await ev(() => { game.garage.cur?.v.set(0, 0, 0); game.garage.exit(true); game.player.coins = 5000; game.garage.openGarage(); });
r = await ev(() => ({ locked: /more min on it/.test([...document.querySelectorAll('.gr-row')].find((x) => /ATV quad/.test(x.textContent))?.textContent || '') }));
ok(r.locked, 'ATV upgrade waits until you have ridden it enough', JSON.stringify(r));
const top0 = await ev(() => game.garage.ensure('atv').spec.tune.top);
await ev(() => { game.garage.rider().t.atv = 700; game.garage.openGarage(); document.querySelector('[data-up="atv"]').click(); });
r = await ev(() => ({ st: game.garage.stage('atv'), top: game.garage.ensure('atv').spec.tune.top, coins: game.player.coins }));
ok(r.st === 1 && r.top > top0 && r.coins < 5000, 'ATV Tuned upgrade: faster, cost coins', JSON.stringify({ ...r, top0 }));
await ev(() => game.ui.closeModal());
// 5: seats
r = await ev(async () => { const { SPECS } = await import('/src/game/vehicles.js'); return Object.fromEntries(['atv', 'utv', 'crawler', 'tacoma', 'dirtbike'].map((id) => [id, (SPECS[id].seats || []).length])); });
ok(r.atv === 1 && r.utv === 1 && r.crawler === 3 && r.tacoma === 4 && !r.dirtbike, 'passenger seats for friends', JSON.stringify(r));
// the dashboard panel
r = await ev(async () => { const s = await import('/src/ui/profiles.js'); return typeof s.renderDashboard; });
ok(r === 'function', 'dashboard module loads');
ok(!errs.length, 'no page errors', errs.join('\n'));
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
