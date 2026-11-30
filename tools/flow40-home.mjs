// The family home: deck stairs + deck, sit and relax, slider into the kitchen, stairs to the basement and back,
// out onto the deck, the walk-out basement door, walking under the deck, the trampoline bounce, the play set ramps.
//   node tools/flow40-home.mjs [shotdir]   (needs the dev server on :5199)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await b.newPage({ viewport: { width: 1100, height: 700 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://localhost:5199/?auto=1&fresh=1&town=lehi&age=30&grade=4&name=Home&hour=15&offline=1');
await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
await page.evaluate(() => { try { game.net.ws?.close(); game.net.online = false; } catch {} document.querySelectorAll('.skye-say, .guide-bubble').forEach((e) => e.remove()); });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const wait = (ms) => page.waitForTimeout(ms);
// helpers in the page: house-local design units -> world, find + run an E prompt by label
await page.evaluate(() => {
  const H = game.home, K = 1.4;
  window.hw = (lx, lz) => { const c = Math.cos(H.ry), s = Math.sin(H.ry); return { x: H.x + lx * K * c + lz * K * s, z: H.z - lx * K * s + lz * K * c }; };
  window.tp = (lx, lz) => { const p = hw(lx, lz); game.controller.teleport(p.x, p.z); };
  window.prompts = () => { const o = [], p = game.controller.pos; game.interiors.candidates(p.x, p.z, o); return o; };
  window.press = (label) => { const c = prompts().find((x) => x.label === label); if (!c) return false; c.run(); return true; };
  window.walk = async (lx, lz, ms) => { const C = game.controller, t = hw(lx, lz); const dir = () => Math.atan2(t.x - C.pos.x, t.z - C.pos.z);
    C.keys.add('KeyW'); const t0 = performance.now(); while (performance.now() - t0 < ms) { C.yaw = dir(); await new Promise((r) => setTimeout(r, 30)); if (Math.hypot(t.x - C.pos.x, t.z - C.pos.z) < 0.6) break; } C.keys.delete('KeyW'); };
});
const H = await page.evaluate(() => ({ y: game.home.y, deck: game.home.deckTop, back: game.home.y - 2.45 * 1.4, lane: game.home.lane }));
console.log('front', H.y.toFixed(2), 'deck', H.deck.toFixed(2), 'back', H.back.toFixed(2), 'lane', H.lane);
ok(H.lane !== null, 'the driveway runs out to a trail (' + H.lane + ' units of dirt lane)');

// 1. up the deck stairs from the lawn
await page.evaluate(() => tp(10.6, -10.45)); await wait(400);
let y0 = await page.evaluate(() => game.controller.pos.y);
ok(Math.abs(y0 - H.back) < 0.6, `start on the lawn at the back grade (${y0.toFixed(2)})`);
await page.evaluate(() => walk(4.0, -10.45, 5000)); await wait(300);
let y1 = await page.evaluate(() => game.controller.pos.y);
ok(Math.abs(y1 - H.deck) < 0.15, `walked up the stairs onto the deck (y ${y1.toFixed(2)}, deck ${H.deck.toFixed(2)})`);
await page.evaluate(() => walk(2.0, -8.5, 2500)); await wait(200);
y1 = await page.evaluate(() => game.controller.pos.y);
ok(Math.abs(y1 - H.deck) < 0.15, 'walk around on the deck');
// railing holds you in
await page.evaluate(() => walk(2.0, -14, 1500)); await wait(200);
const rail = await page.evaluate(() => ({ y: game.controller.pos.y }));
ok(Math.abs(rail.y - H.deck) < 0.15, 'the railing keeps you on the deck');

// 2. sit and relax
await page.evaluate(() => { tp(2.2, -9.8); game.player.hp = 5; }); await wait(300);
ok(await page.evaluate(() => press('Sit and relax')), 'prompt: Sit and relax');
await wait(400);
const sat = await page.evaluate(() => ({ hp: game.player.hp, max: game.player.maxHp, emote: game.character.emoteName }));
ok(sat.hp === sat.max && sat.emote === 'sit', `sat down and rested (hp ${sat.hp}/${sat.max}, ${sat.emote})`);
await page.screenshot({ path: `${out}/home-relax.png` });

// 3. slider into the kitchen
await page.evaluate(() => tp(3.2, -8.0)); await wait(300);
ok(await page.evaluate(() => press('Go inside')), 'prompt on the deck: Go inside (the slider)');
await wait(900);
let r = await page.evaluate(() => ({ room: !!game.room, y: game.controller.pos.y, labels: prompts().map((p) => p.label) }));
ok(r.room && r.y > 2900, 'inside the main floor');
ok(r.labels.includes('Step out onto the deck'), 'by the slider: Step out onto the deck');
await page.screenshot({ path: `${out}/home-kitchen.png` });

// 4. stairs down, then up
await page.evaluate(() => { const h = game.home.main, I = game.interiors, p = I.dw(h, 15.5 / 2 - 0.7, 3.0); game.controller.teleport(p.x, p.z); }); await wait(300);
ok(await page.evaluate(() => press('Go downstairs')), 'prompt: Go downstairs');
await wait(900);
r = await page.evaluate(() => ({ y: game.controller.pos.y, base: game.interiors.cur?.h === game.home.basement, labels: prompts().map((p) => p.label) }));
ok(r.base && Math.abs(r.y - 2920) < 0.1, `in the basement (y ${r.y.toFixed(1)})`);
ok(r.labels.includes('Go upstairs'), 'at the bottom of the stairs: Go upstairs');
await page.evaluate(() => { const h = game.controller; h.pitch = 0.75; game.controller.distTarget = 9; }); await wait(800);
await page.screenshot({ path: `${out}/home-basement.png` });
ok(await page.evaluate(() => press('Go upstairs')), 'back upstairs');
await wait(900);
r = await page.evaluate(() => ({ main: game.interiors.cur?.h === game.home.main }));
ok(r.main, 'on the main floor again');
await page.evaluate(() => { game.controller.pitch = 0.8; game.controller.distTarget = 10; }); await wait(800);
await page.screenshot({ path: `${out}/home-main.png` });

// 5. out the slider onto the deck
await page.evaluate(() => { const h = game.home.main, p = game.interiors.dw(h, 3.0, -6.25 + 0.9); game.controller.teleport(p.x, p.z); }); await wait(300);
ok(await page.evaluate(() => press('Step out onto the deck')), 'prompt: Step out onto the deck');
await wait(900);
r = await page.evaluate(() => ({ room: !!game.room, y: game.controller.pos.y }));
ok(!r.room && Math.abs(r.y - H.deck) < 0.15, `out on the deck (y ${r.y.toFixed(2)})`);

// 6. the walk-out basement door from the back yard
await page.evaluate(() => tp(-1.2, -8.3)); await wait(300);
r = await page.evaluate(() => ({ y: game.controller.pos.y, labels: prompts().map((p) => p.label) }));
ok(r.labels.includes('Go into the basement'), 'at the walk-out door: Go into the basement');
await page.evaluate(() => press('Go into the basement')); await wait(900);
r = await page.evaluate(() => ({ base: game.interiors.cur?.h === game.home.basement }));
ok(r.base, 'in through the walk-out door');
await page.evaluate(() => game.interiors.exit()); await wait(900);
r = await page.evaluate(() => ({ room: !!game.room, y: game.controller.pos.y }));
ok(!r.room && Math.abs(r.y - H.back) < 0.6, `back out in the yard (y ${r.y.toFixed(2)})`);

// 7. walking under the deck doesn't lift you onto it
await page.evaluate(() => tp(-2.0, -9.0)); await wait(200);
await page.evaluate(() => walk(4.0, -9.0, 2500)); await wait(200);
r = await page.evaluate(() => ({ y: game.controller.pos.y }));
ok(Math.abs(r.y - H.back) < 0.6, `walked under the deck on the patio (y ${r.y.toFixed(2)})`);

// 8. the trampoline bounces
await page.evaluate(() => tp(-6, -18)); 
const bounce = await page.evaluate(async () => { let m = -1e9; const t0 = performance.now(); while (performance.now() - t0 < 2500) { m = Math.max(m, game.controller.pos.y); await new Promise((r) => setTimeout(r, 30)); } return m; });
ok(bounce > H.back + 3, `boing: up to ${(bounce - H.back).toFixed(1)} above the lawn`);
// can't walk onto it from the side
await page.evaluate(() => tp(-6, -23)); await wait(200);
await page.evaluate(() => walk(-6, -18, 1500)); await wait(200);
r = await page.evaluate(() => { const p = game.controller.pos, c = window.hw(-6, -18); return { d: Math.hypot(p.x - c.x, p.z - c.z), y: p.y }; });
ok(r.d > 3 && r.y < H.back + 0.7, 'walking into the trampoline from the side stops at the edge');

// 9. play set: the slide is a ramp from the fort floor down to the grass
const ramp = await page.evaluate(() => { const col = game.colliders, top = hw(-0.1, -19.5), mid = hw(-1.5, -19.5), low = hw(-2.6, -19.5); return [col.platformHeight(top.x, top.z), col.platformHeight(mid.x, mid.z), col.platformHeight(low.x, low.z)]; });
ok(ramp[0] > ramp[1] && ramp[1] > ramp[2] && ramp[2] > H.back, `slide slopes down (${ramp.map((v) => (v - H.back).toFixed(2)).join(' > ')})`);
await page.evaluate(() => tp(-3.3, -19.5)); await wait(200);
await page.evaluate(() => walk(1.2, -19.5, 3500)); await wait(200);
r = await page.evaluate(() => ({ y: game.controller.pos.y }));
ok(r.y > H.back + 1.8, `climbed up the slide into the fort (${(r.y - H.back).toFixed(2)} up)`);

console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no page errors');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
await b.close();
