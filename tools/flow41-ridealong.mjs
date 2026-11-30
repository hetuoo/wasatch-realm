// Riding together online (net/mp.js + server/mp.mjs): the driver's truck looks smooth on the passenger's screen even
// over a bumpy connection, it tilts/steers like the driver's own, it stays in the world when the driver gets out, and
// its radio can be heard outside it. Needs the dev server on :5199 and the AI/MP server on :8787 (restarted after
// server edits).   node tools/flow41-ridealong.mjs [outdir]
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const out = process.argv[2] || 'flow41'; fs.mkdirSync(out, { recursive: true });
const errs = []; let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
async function player(q, br = browser) {
  const ctx = await br.newContext({ viewport: { width: 800, height: 450 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errs.push(q + ': ' + e.message); console.log('PAGEERR', q, e.stack?.split('\n').slice(0, 4).join(' | ')); });
  await page.goto(`http://localhost:${process.env.PORT || 5199}/?auto=1&fresh=1&hour=13&season=off&${q}`);
  await page.waitForFunction(() => window.game?.started && game.net.online, null, { timeout: 120000 });
  return page;
}
const dad = await player('parent=1');
const pal = await player('name=Pal&age=18');
// (other players may be online on this server too: always pick each other by name)
await dad.waitForFunction(() => [...game.net.remotes.values()].some((r) => r.name === 'Pal'), null, { timeout: 15000 });
await pal.waitForFunction(() => [...game.net.remotes.values()].some((r) => r.name === 'Tester Parent'), null, { timeout: 15000 });
// (other test runs may be online too, maybe with the same names: from here on, by id)
const dadId = await dad.evaluate(() => game.net.me.id), palId = await pal.evaluate(() => game.net.me.id);
await dad.evaluate((id) => { window.other = () => game.net.remotes.get(id); }, palId);
await pal.evaluate((id) => { window.other = () => game.net.remotes.get(id); }, dadId);

// a bumpy connection on the passenger's side: updates arrive late and in bunches (like through the tunnel)
await pal.evaluate(() => {
  const ws = game.net.ws, h = ws.onmessage, q = [];
  const flush = () => { while (q.length) h(q.shift()); setTimeout(flush, 20 + Math.random() * 160); };
  ws.onmessage = (ev) => q.push(ev);
  flush();
});

// dad gets the truck out and the passenger walks up to it
await dad.evaluate(() => { const a = game.TOWNS.find((t) => t.name === 'Alpine'); game.controller.teleport(a.x + 30, a.z + 30); });   // open ground (flow32 drives here too)
await dad.waitForTimeout(500);
const at = await dad.evaluate(() => { const g = game; g.garage.summon('tacoma', true); const r = g.garage.cur; return r ? { x: r.pos.x, z: r.pos.z, yaw: r.yaw } : null; });
ok(!!at, 'dad is in the Tacoma');
await pal.waitForFunction(() => other()?.ride, null, { timeout: 5000 });
await pal.evaluate(({ x, z, yaw }) => game.controller.teleport(x - Math.cos(yaw) * 3, z + Math.sin(yaw) * 3), at);
await pal.waitForTimeout(1500);
const board = await pal.evaluate(() => {
  const g = game, r = [...g.net.remotes.values()][0];
  const out = []; g.net.candidates(g.controller.pos.x, g.controller.pos.z, out);
  const c = out.find((o) => /Ride with/.test(o.label)); c?.run();
  return { label: c?.label, on: !!g.passenger, d: Math.hypot(r.pos.x - g.controller.pos.x, r.pos.z - g.controller.pos.z).toFixed(1), speed: r.speed.toFixed(2), n: out.length };
});
ok(board.on, 'pal hops on', JSON.stringify(board));
console.log('DBG dad', await dad.evaluate(() => ({ id: game.net.me.id, p: [game.garage.cur.pos.x, game.garage.cur.pos.z] })));
console.log('DBG pal', await pal.evaluate(() => { const r = other(); return { id: r?.id, pos: [r?.pos.x, r?.pos.z], last: r?.buf.at(-1), n: r?.buf.length, st: r?.state.slice(4, 10), off: r?.off, late: r?.late, pass: game.passenger, ids: [...game.net.remotes.keys()] }; }));
await dad.waitForTimeout(500);

// drive fast (boost) with some steering, and watch the truck from the passenger's seat, frame by frame
console.log('dad', await dad.evaluate(() => ({ cur: !!game.garage.cur, en: game.controller.enabled, modal: game.ui?.modalOpen })));
await dad.evaluate(() => { const k = game.controller.keys; k.add('KeyW'); k.add('ShiftLeft'); setTimeout(() => k.add('KeyD'), 2500); setTimeout(() => k.delete('KeyD'), 3300); });
const rec = (pg) => pg.evaluate(() => new Promise((res) => {
  const g = game, pts = [], cam = [];
  const r = g.garage.cur || other().cars.ride;
  const v = new g.camera.position.constructor();
  const t0 = performance.now();
  const f = () => {
    r.m.root.getWorldPosition(v); pts.push([performance.now(), v.x, v.z]);
    cam.push([g.camera.position.x - v.x, g.camera.position.z - v.z]);
    if (performance.now() - t0 < 5000) requestAnimationFrame(f); else res({ pts, cam, body: [r.m.body.rotation.x, r.m.body.rotation.z] });
  };
  requestAnimationFrame(f);
  setTimeout(() => res({ pts, cam, stalled: true }), 12000);   // a page that stopped drawing
}));
const [A, B] = await Promise.all([rec(dad), rec(pal)]);
await dad.evaluate(() => { const k = game.controller.keys; k.delete('KeyW'); k.delete('ShiftLeft'); });
// smoothness: frame-to-frame change in speed, relative to the speed (a stuttering truck jumps back and forth)
const jerk = ({ pts }) => {
  const sp = []; for (let i = 1; i < pts.length; i++) { const dt = (pts[i][0] - pts[i - 1][0]) / 1000; if (dt > 0) sp.push(Math.hypot(pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]) / dt); }
  const mid = sp.slice(sp.length / 3), mean = mid.reduce((a, b) => a + b, 0) / mid.length;
  let d = 0; for (let i = 1; i < mid.length; i++) d += Math.abs(mid[i] - mid[i - 1]); return { mean: +mean.toFixed(1), jerk: +(d / (mid.length - 1) / mean).toFixed(3), frames: pts.length };
};
const camShake = ({ cam }) => { let d = 0; for (let i = 1; i < cam.length; i++) d += Math.hypot(cam[i][0] - cam[i - 1][0], cam[i][1] - cam[i - 1][1]); return +(d / cam.length).toFixed(3); };
const jA = jerk(A), jB = jerk(B);
console.log('stalled?', A.stalled, B.stalled, 'frames', A.pts.length, B.pts.length);
console.log('driver   ', jA, 'cam', camShake(A));
console.log('passenger', jB, 'cam', camShake(B));
ok(jB.mean > 30, 'truck is going fast on the passenger’s screen', jB.mean);
ok(jB.jerk < Math.max(0.12, jA.jerk * 3), 'smooth on the passenger’s screen over a bumpy connection', `${jB.jerk} vs driver ${jA.jerk}`);
ok(camShake(B) < 0.6, 'passenger camera rides with the truck (no shake)', camShake(B));
await dad.screenshot({ path: `${out}/driver.png` }); await pal.screenshot({ path: `${out}/passenger.png` });

// the truck tilts on the hills on both screens (same springs), radio on, then dad stops and gets out
await dad.evaluate(() => { const k = game.controller.keys; k.add('KeyS'); });
await dad.waitForFunction(() => game.garage.cur.v.length() < 1, null, { timeout: 15000 });
await dad.evaluate(() => { game.controller.keys.delete('KeyS'); game.radio.ch = 7; });
await pal.waitForTimeout(800);
const inCab = await pal.evaluate(() => { const sp = game.radio.others.values().next().value; return sp ? { playing: sp.playing, gain: sp.web?.gain.gain.value } : null; });
ok(inCab?.playing === 7, 'the passenger hears the driver’s station in the cab', JSON.stringify(inCab));
await pal.evaluate(() => game.net.unboard());
const out1 = await dad.evaluate(() => { const ok = game.garage.exit(); game.controller.teleport(game.controller.pos.x + 30, game.controller.pos.z); return ok; });
ok(out1, 'dad gets out and walks off');
await pal.waitForTimeout(1500);
const seen = await pal.evaluate(() => {
  const r = other(), c = r.cars.park, p = game.controller.pos;
  const sp = game.radio.others.get(r.id);
  return { ride: !!r.ride, parked: c?.id, visible: c?.m.root.visible && !!c?.m.root.parent, d: c ? Math.hypot(c.pos.x - p.x, c.pos.z - p.z) : null, playing: sp?.playing ?? -1 };
});
ok(!seen.ride && seen.parked === 'tacoma' && seen.visible, 'the parked truck stays in the passenger’s world after dad gets out', JSON.stringify(seen));
ok(seen.playing === 7, 'its radio is still playing for the passenger standing next to it', JSON.stringify(seen));
// walk away: quieter, then silent (and the stream stops)
await pal.evaluate(() => { const c = other().cars.park; game.controller.teleport(c.pos.x + 90, c.pos.z); });
await pal.waitForTimeout(800);
ok(await pal.evaluate(() => game.radio.others.size === 0), 'far away: their radio stops streaming');
// and someone who joins later sees the parked truck too
await pal.close();   // (3 game pages in one headless browser stall: the late joiner gets its own)
const browser2 = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const late = await player('name=Late&age=18', browser2);
await late.waitForFunction((id) => game.net.remotes.get(id)?.cars.park?.id === 'tacoma', dadId, { timeout: 8000 }).then(() => true, () => false).then((v) => ok(v, 'a player who joins later sees the parked truck'));

ok(!errs.length, 'no page errors', errs.slice(0, 3).join(' | '));
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
await browser.close(); await browser2.close();
process.exit(fails ? 1 : 0);
