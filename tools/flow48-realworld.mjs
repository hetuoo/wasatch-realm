// A world you can touch: real Utah time + weather, playgrounds (swing, slide, seesaw, merry-go-round, spring rider,
// sandbox, wishing well), nature (smell flowers, flip rocks for bugs, puddles), toys (bubbles, ball) and the Nature
// Book. Needs :5199 and :8787 (for /api/weather).   node tools/flow48-realworld.mjs [outdir]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
let fails = 0; const errs = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const page = await b.newPage({ viewport: { width: 1200, height: 720 } });
page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://localhost:5199/?auto=1&fresh=1&town=provo&offline=1&age=5&grade=0&name=Talia');
await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
await page.evaluate(() => { game.sparkUI?.showing && game.sparkUI.close(); });
// real time + weather
await page.waitForFunction(() => game.realWx?.data, null, { timeout: 30000 }).catch(() => {});
const wx = await page.evaluate(() => {
  const s = game.sky, real = game.realWx.utahHour(), utc = new Date(), den = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).format(utc);
  return { on: game.realWx.on, clock: s.clockText(), den, sky: s.hour.toFixed(2), real: real.toFixed(2), data: game.realWx.data, cover: s.realWx?.cover, chip: document.getElementById('wxchip')?.textContent };
});
ok(wx.on && wx.data?.ok && /°F/.test(wx.chip || ''), `real weather: ${wx.chip} (cover ${wx.cover?.toFixed(2)})`);
ok(Math.abs(parseFloat(wx.real) - (+wx.den.split(':')[0] + +wx.den.split(':')[1] / 60)) < 0.05, `real Utah clock: ${wx.clock} (Denver ${wx.den}), sky hour ${wx.sky}`);
// playgrounds
const pk = await page.evaluate(async () => { for (let i = 0; i < 40 && !game.play.parks.length; i++) await new Promise((r) => setTimeout(r, 250)); return { n: game.play.parks.length, towns: game.play.parks.map((p) => p.town).slice(0, 8) }; });
ok(pk.n >= 6, `playgrounds in ${pk.n} towns (${pk.towns.join(', ')}…)`);
const R = await page.evaluate(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), g = game, P = g.play.parks.find((p) => p.town === 'Provo') || g.play.parks[0], c = g.controller;
  const at = (lx, lz) => { const w = P.W(lx, lz); c.teleport(w.x, w.z); };
  const E = (re) => { const o = []; g.play.candidates(c.pos.x, c.pos.z, o); const x = o.filter((q) => re.test(q.label)).sort((a, b2) => a.d - b2.d)[0]; x?.run(); return x?.label || null; };
  const res = {};
  at(P.swings[0].lx, P.swings[0].lz); res.swing = E(/Swing/); const y0 = c.seat?.y; await wait(4500); res.swingMoved = Math.abs((c.seat?.y ?? y0) - y0) > 0.05 || P.swings[0].amp > 0.3; res.swingAmp = P.swings[0].amp.toFixed(2); c.standUp();
  at(P.slide.start.x, P.slide.start.z); res.slide = E(/slide/); await wait(2600); res.slideEnd = !c.seat;
  at(P.seesaw.lx, P.seesaw.lz + 1.95); res.seesaw = E(/seesaw/); await wait(4800); res.tilt = Math.abs(P.seesaw.tilt) > 0.01 || P.seesaw.piv.rotation.x !== 0; c.standUp();
  at(P.merry.lx + 1.2, P.merry.lz); res.merry = E(/merry/); const m0 = [c.pos.x, c.pos.z]; await wait(1500); res.merryMoved = Math.hypot(c.pos.x - m0[0], c.pos.z - m0[1]) > 0.2; c.standUp();
  at(P.riders[0].lx, P.riders[0].lz); res.rider = E(/Ride/); await wait(800); c.standUp();
  at(P.sand.lx, P.sand.lz); for (let i = 0; i < 3; i++) { E(/sand/); await wait(100); }
  const c0 = g.player.coins; at(P.well.lx + 1.5, P.well.lz); res.wish = E(/wish/); res.paid = c0 - g.player.coins;
  await wait(500);
  res.nature = Object.keys(g.player.flags.nature || {});
  return res;
});
ok(R.swing && R.swingMoved, `swing: "${R.swing}", it swings (amp ${R.swingAmp})`);
ok(R.slide && R.slideEnd, `slide: climbed up and slid down`);
ok(R.seesaw && R.tilt, `seesaw: Skye sits on the other end and it goes up and down`);
ok(R.merry && R.merryMoved, `merry-go-round carries you round`);
ok(!!R.rider && !!R.wish, `spring rider "${R.rider}", wishing well "${R.wish}"`);
ok(['moments:swing', 'moments:slide', 'moments:seesaw', 'moments:wish'].every((k) => R.nature.includes(k)), `Nature Book moments: ${R.nature.join(', ')}`);
await page.screenshot({ path: `${out}/rw-park.png` });
// nature around you: smell a flower, flip a rock
const N = await page.evaluate(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), g = game, c = g.controller, res = {};
  for (let k = 0; k < 20 && g.play.cells.size < 10; k++) await wait(200);
  const all = [...g.play.cells.values()].flatMap((cl) => cl.things);
  res.kinds = [...new Set(all.map((t) => t.kind))];
  const E = (t, re) => { c.teleport(t.x + 0.8, t.z); const o = []; g.play.candidates(c.pos.x, c.pos.z, o); const x = o.find((q) => re.test(q.label)); x?.run(); return x?.label; };
  const fl = all.find((t) => t.kind === 'flower'); if (fl) res.flower = E(fl, /Smell/);
  const rk = all.find((t) => t.kind === 'rock'); if (rk) { res.rock = E(rk, /Flip/); res.bug = rk.bug; }
  await wait(300);
  res.book = Object.keys(g.player.flags.nature || {}).filter((k) => /bugs|flowers/.test(k));
  return res;
});
ok(N.kinds.length >= 4, `nature around you: ${N.kinds.join(', ')}`);
ok(N.flower && N.rock && N.book.length >= 2, `smelled a flower, flipped a rock (a ${N.bug}): ${N.book.join(', ')}`);
// toys
const T = await page.evaluate(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), g = game, W = g.player.wardrobe, c = g.controller, res = {};
  W.owned.toy_bubbles = 2; W.wear('toy_bubbles'); g.toys.use(); res.bubbles = g.toys.bubbles.length;
  await wait(600); const bb = g.toys.bubbles[0]; c.teleport(bb.b.position.x, bb.b.position.z); c.pos.y = bb.b.position.y - 1; await wait(300); res.popped = g.toys.popped || 0;
  W.owned.toy_ball = 1; W.wear('toy_ball'); g.toys.use(); res.ball = g.toys.balls.size;
  const ball = [...g.toys.balls.values()][0]; await wait(800); c.teleport(ball.p.x - 0.5, ball.p.z); c.vel.set(6, 0, 0); await wait(200); res.kicked = ball.v.length().toFixed(1);
  return res;
});
ok(T.bubbles === 12 && T.popped >= 1, `bubble wand: ${T.bubbles} bubbles, popped ${T.popped}`);
ok(T.ball === 1 && +T.kicked > 1, `kickball: out and kicked (speed ${T.kicked})`);
// the Nature Book
await page.evaluate(() => game.nature.open()); await page.waitForTimeout(400);
const nb = await page.evaluate(() => ({ on: !!document.querySelector('#naturebook.on'), got: document.querySelectorAll('.nbk-it.got').length, tabs: document.querySelectorAll('.nbk-tabs button').length }));
ok(nb.on && nb.tabs === 5 && nb.got >= 1, `Nature Book opens: 5 pages, ${nb.got} found on this page`);
await page.evaluate(() => document.querySelector('.nbk-tabs [data-p="moments"]').click()); await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/rw-book.png` });
console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no page errors');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
await b.close();
