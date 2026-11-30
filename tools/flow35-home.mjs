// The Highland rambler: stands at its real lat/lon facing south-west, the lot is levelled into a front terrace and a
// walk-out back terrace, you can't walk through the walls, the front door lets you in, no grass on the driveway.
//   node tools/flow35-home.mjs
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://localhost:5199/?auto=1&fresh=1&town=lehi&age=30&grade=4&name=Home');
await page.waitForFunction(() => window.game?.started && game.home, null, { timeout: 180000 });
const L = (lx, lz) => `(() => { const H = game.home, K = 1.4, c = Math.cos(H.ry), s = Math.sin(H.ry); return { x: H.x + ${lx} * K * c + ${lz} * K * s, z: H.z - ${lx} * K * s + ${lz} * K * c }; })()`;
let r = await page.evaluate(() => { const H = game.home, ll = game.terrain.worldToLatLon(H.x, H.z); return { lat: +ll.lat.toFixed(5), lon: +ll.lon.toFixed(5), ry: H.ry }; });
ok(Math.abs(r.lat - 40.42044) < 1e-4 && Math.abs(r.lon + 111.81506) < 1e-4, 'at its real spot', JSON.stringify(r));
r = await page.evaluate(`(() => { const T = game.terrain, f = ${L(-6, 14)}, bk = ${L(-6, -18)}; return { front: T.heightAt(f.x, f.z), back: T.heightAt(bk.x, bk.z), y: game.home.y }; })()`);
ok(Math.abs(r.front - r.y) < 0.15 && r.front - r.back > 3, 'front terrace at street grade, back yard a storey lower (walk-out)', JSON.stringify(r));
// walk from the street straight at the house: stopped by the wall
await page.evaluate(`(() => { const p = ${L(-4.2, 16)}, d = ${L(-4.2, -2)}; const c = game.controller; c.teleport(p.x, p.z); c.yaw = Math.atan2(d.x - p.x, d.z - p.z); })()`);
await page.waitForTimeout(600);
await page.keyboard.down('KeyW'); await page.waitForTimeout(4000); await page.keyboard.up('KeyW');
r = await page.evaluate(`(() => { const p = game.controller.pos, H = game.home, c = Math.cos(H.ry), s = Math.sin(H.ry), dx = p.x - H.x, dz = p.z - H.z; return { lz: +((dx * s + dz * c) / 1.4).toFixed(2) }; })()`);
ok(r.lz > 5.5, 'the front wall stops you (no walking through)', JSON.stringify(r));
// the front door
await page.evaluate(`(() => { const p = ${L(0, 7.4)}; game.controller.teleport(p.x, p.z); })()`);
await page.waitForTimeout(800);
r = await page.evaluate(() => { const p = game.controller.pos, out = []; game.interiors.candidates(p.x, p.z, out); return out.map((o) => o.label); });
ok(r.includes('Go inside'), 'front door: "Go inside"', JSON.stringify(r));
// grass: road map says paved on the driveway, not on the lawn
r = await page.evaluate(`(() => { const T = game.terrain, d = ${L(10, 16)}, l = ${L(-8, 16)}; return { drive: T.roadAt ? T.roadAt(d.x, d.z) : null, lawn: T.roadAt ? T.roadAt(l.x, l.z) : null }; })()`);
ok(r.drive !== false && r.lawn !== true, 'driveway is paved, lawn is lawn', JSON.stringify(r));
ok(!errs.length, 'no page errors', errs.join(' | '));
await b.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
