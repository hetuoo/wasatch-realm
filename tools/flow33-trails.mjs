// Trail runs: courses lay out on drivable ground; driving through the start arch starts the clock; each ring
// advances; the finish pays rider XP and saves a best time; the garage lists them.
//   node tools/flow33-trails.mjs <outdir>
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errs = []; let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://localhost:5199/?auto=1&fresh=1&town=alpine&age=10&grade=4&name=Ten');
await page.waitForFunction(() => window.game?.started && game.trails?.built, null, { timeout: 180000 });
const ev = (f, a) => page.evaluate(f, a);
await ev(() => { const g = game; g.profile.settings.studyMode = 'off'; g.guide.blocks = () => false; setInterval(() => { if (g.sparkUI.cur) { g.sparkUI.cur = null; g.sparkUI.close?.(); } g.sparkUI.q = []; }, 200); });
let r = await ev(() => game.trails.courses.map((c) => ({ id: c.id, n: c.pts.length, len: Math.round(c.len), wet: c.pts.some((p) => game.terrain.waterLevelAt(p.x, p.z) > game.terrain.heightAt(p.x, p.z) + 0.05) })));
ok(r.length >= 4 && r.every((c) => c.n >= 5 && !c.wet), 'trail courses laid out on dry land', JSON.stringify(r));
// run the Alpine course: drive through the arch, then hop the ride to each ring
await ev(() => { const c = game.trails.courses[0], s = c.pts[0], n = c.pts[1]; game.controller.teleport(s.x - (n.x - s.x) * 0.2, s.z - (n.z - s.z) * 0.2); });
await page.waitForTimeout(600);
await ev(() => { game.garage.summon('scooter', true); const c = game.trails.courses[0], s = c.pts[0]; game.garage.cur.place(s.x, s.z, 0); });
await page.waitForTimeout(500);
const lobby = await ev(() => document.getElementById('trailrun').textContent);
ok(/Waiting for racers|racers|GO/.test(lobby), 'online: a race countdown at the arch', lobby);
await page.waitForFunction(() => game.trails.run, null, { timeout: 10000 }).catch(() => {});
r = await ev(() => ({ run: !!game.trails.run, hud: document.getElementById('trailrun').textContent }));
ok(r.run && /Checkpoint 1/.test(r.hud), 'GO: the run starts after the countdown', r.hud);
await page.screenshot({ path: `${out}/trail-start.png` });
const n = await ev(() => game.trails.courses[0].pts.length);
for (let i = 1; i < n; i++) { await ev((i) => { const p = game.trails.courses[0].pts[i]; game.garage.cur.place(p.x, p.z, 0); }, i); await page.waitForTimeout(500); }
r = await ev(() => ({ run: !!game.trails.run, best: game.garage.rider().best?.alpine, xp: game.garage.rider().xp }));
ok(!r.run && r.best && r.xp >= 40, 'finish: best time saved, rider XP paid', JSON.stringify(r));
await ev(() => { game.garage.cur.v.set(0, 0, 0); game.garage.exit(true); game.garage.openGarage(); });
r = await ev(() => document.querySelectorAll('.gr-trail').length);
ok(r >= 4, 'garage lists the trail runs', r);
await ev(() => document.querySelector('[data-trail="eagle"]').click());
r = await ev(() => game.guide.target?.text || game.guide.lead?.text || '');
ok(/Eagle Mountain/.test(r), '"Show me" sends Skye to the start', r);
ok(!errs.length, 'no page errors', errs.join('\n'));
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
