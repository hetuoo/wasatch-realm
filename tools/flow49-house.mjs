// House fixes: the porch is a floor you stand on (and the flower beds are solid), Thalia's room (bed, TV, gaming PC
// with Star Catcher, closet = wardrobe, toy box, story shelf, party lights), first-person view on the couch with
// scroll zoom, and the house TV is the same for everyone online (on for one = on for all).
//   node tools/flow49-house.mjs [outdir]   (:5199 + :8787)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0; const errs = []; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function player(q, online) {
  const ctx = await b.newContext({ viewport: { width: 1100, height: 680 } }); const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://localhost:5199/?auto=1&fresh=1&town=lehi&hour=15&${online ? '' : 'offline=1&'}${q}`);
  await page.waitForFunction((o) => window.game?.started && (!o || game.net.online), online, { timeout: 180000 });
  await page.evaluate(() => {
    game.sparkUI?.showing && game.sparkUI.close(); game.guide.say = () => Promise.resolve();
    const H = game.home, K = 1.4;
    window.hw = (lx, lz) => { const c = Math.cos(H.ry), s = Math.sin(H.ry); return { x: H.x + lx * K * c + lz * K * s, z: H.z - lx * K * s + lz * K * c }; };
    window.tp = (lx, lz) => { const p = hw(lx, lz); game.controller.teleport(p.x, p.z); };
    window.prompts = () => { const o = [], p = game.controller.pos; game.interiors.candidates(p.x, p.z, o); return o; };
    window.press = (re) => { const c = prompts().find((x) => (typeof re === 'string' ? x.label === re : re.test(x.label))); if (!c) return null; c.run(); return c.label; };
    window.inRoom = (which, lx, lz) => { const I = game.interiors, h = game.home[which], p = I.dw(h, lx, lz); game.controller.teleport(p.x, p.z); };
  });
  return page;
}
const K = await player('age=5&grade=0&name=Thalia');
// porch: stand on it; flower bed: can't walk into it
const porch = await K.evaluate(async () => {
  const H = game.home, c = game.controller; tp(2.5, 6 + 1.0); await new Promise((r) => setTimeout(r, 600));
  const onPorch = c.pos.y - H.y;
  tp(-2.2, 6 + 3.0); c.keys.add('KeyW'); c.yaw = H.ry + Math.PI; await new Promise((r) => setTimeout(r, 1500)); c.keys.delete('KeyW');
  const p = c.pos, bed = hw(-2.2, 6.7); return { onPorch: +onPorch.toFixed(2), bedDist: +Math.hypot(p.x - bed.x, p.z - bed.z).toFixed(2) };
});
ok(porch.onPorch > 0.3, `standing ON the porch (${porch.onPorch} above the yard)`);
ok(porch.bedDist > 0.8, `the flower bed stops you (${porch.bedDist} from its middle)`);
// Thalia's room
await K.evaluate(async () => { tp(-1.2, -7 - 1.2); await new Promise((r) => setTimeout(r, 300)); press('Go into the basement'); });
await wait(1200);
await K.evaluate(() => inRoom('basement', -7.75 + 0.9, 0.8)); await wait(300);
const door = await K.evaluate(() => press(/Thalia/)); await wait(1200);
const room = await K.evaluate(() => ({ isBed: game.interiors.cur?.h === game.home.bed, uses: game.interiors.cur?.uses.map((u) => (typeof u.label === 'string' ? u.label : u.label)) }));
ok(door && room.isBed, `the basement door: "${door}" -> Thalia's room`);
ok(['Lie in bed', 'computer', 'closet', 'toy box', 'Read a story', 'Lights', 'beanbag', 'fish', 'dollhouse', 'Paint', 'piano', 'karaoke', 'Claw', 'egg chair', 'teepee', 'fridge', 'popcorn', 'Makeover', 'hamster', 'Movie night'].every((w) => room.uses.some((l) => l.includes(w))), `things to do: ${room.uses.length} (${room.uses.slice(0, 8).join(' | ')}…)`);
await K.screenshot({ path: `${out}/room-1.png` });
const pc = await K.evaluate(async () => { const h = game.home.bed; inRoom('bed', 2.6, -2.8); await new Promise((r) => setTimeout(r, 200)); const l = press(/computer/); await new Promise((r) => setTimeout(r, 800)); return { l, game: !!document.getElementById('minigame'), seat: !!game.controller.seat }; });
ok(pc.l && pc.game && pc.seat, `gaming PC: sits in the chair and Star Catcher opens`);
await K.screenshot({ path: `${out}/room-game.png` });
await K.evaluate(() => document.querySelector('#minigame .mg-x')?.click()); await wait(300);
const closet = await K.evaluate(async () => { game.controller.standUp(); inRoom('bed', -2.6, 3.3); await new Promise((r) => setTimeout(r, 200)); press(/closet/); await new Promise((r) => setTimeout(r, 500)); const o = game.wardrobeUI.open; game.wardrobeUI.close(); return o; });
ok(closet, 'the closet opens her wardrobe');
// first person on the beanbag, scroll zoom
const fp = await K.evaluate(async () => { inRoom('bed', 0.5, -1.3); await new Promise((r) => setTimeout(r, 200)); press(/beanbag/); await new Promise((r) => setTimeout(r, 300)); press(/First-person/); await new Promise((r) => setTimeout(r, 400)); const c = game.controller, f0 = c.fpFov; document.querySelector('canvas').dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true })); document.querySelector('canvas').dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true })); return { fp: c.fp, hidden: !game.character.root.visible, f0, f1: c.fpFov }; });
ok(fp.fp && fp.hidden && fp.f1 < fp.f0, `first person on the beanbag; scroll zooms (fov ${fp.f0} -> ${fp.f1?.toFixed(1)})`);
await K.screenshot({ path: `${out}/room-fp.png` });
const up = await K.evaluate(async () => { const c = game.controller; for (let i = 0; i < 6 && game.sparkUI?.showing; i++) { game.sparkUI.close(); await new Promise((r) => setTimeout(r, 300)); } c.keys.add('KeyW'); await new Promise((r) => setTimeout(r, 400)); c.keys.delete('KeyW'); return { fp: c.fp, vis: game.character.root.visible, dbg: window.__dbg, seat: !!c.seat }; }); console.log(JSON.stringify(up));
ok(!up.fp && up.vis, 'getting up goes back to the normal view');
// lying in bed: first person on the TV; the smart TV: YouTube tiles, search, play, full screen; people in front of it
const bed = await K.evaluate(async () => { const w = (ms) => new Promise((r) => setTimeout(r, ms)); for (let i = 0; i < 6 && game.sparkUI?.showing; i++) { game.sparkUI.close(); await w(200); }
  inRoom('bed', -5.5 + 1.35 + 1.6, -0.3); await w(200); press(/Lie in bed/); await w(400); const c = game.controller; return { fp: c.fp, seat: !!c.seat, fov: c.fpFov }; });
ok(bed.fp && bed.seat && bed.fov <= 32, `lying in bed: first person on the TV (fov ${bed.fov})`);
const yt = await K.evaluate(async () => { const w = (ms) => new Promise((r) => setTimeout(r, ms)), t = game.tv;
  press(/Turn on the TV|Smart TV/); await w(1500); t.tab = 'yt'; t.drawRemote();
  const tiles = document.querySelectorAll('#tvremote .tvr-tiles button').length, search = !!document.querySelector('#tvremote .tvr-search');
  document.querySelector('#tvremote .tvr-tiles button').click();
  for (let i = 0; i < 60 && !t.results.length; i++) await w(500);
  const n = t.results.length; document.querySelector('#tvremote .tvr-res button')?.click(); await w(800);
  const playing = { app: t.app, id: t.yt?.id, src: (t.frame.getAttribute('src') || '').slice(0, 40), hole: !!t.hole };
  t.act('full'); await w(300); const full = t.full && getComputedStyle(t.box).position === 'fixed'; t.fullscreen(false);
  return { tiles, search, n, playing, full }; });
ok(yt.tiles >= 10 && !yt.search, `YouTube for a kindergartner: ${yt.tiles} picture tiles, no free search`);
ok(yt.n > 3 && yt.playing.app === 'yt' && /youtube-nocookie/.test(yt.playing.src), `tile -> ${yt.n} results -> playing ${yt.playing.id} on the TV`);
ok(yt.full && yt.playing.hole, 'full screen works; the picture is in the wall (people walk in front of it)');
await K.screenshot({ path: `${out}/room-yt.png` });
await K.evaluate(() => { game.tv.power(false); game.controller.standUp(); });
// scroll all the way in: first person while walking; scroll out: back behind
const sc = await K.evaluate(async () => { const w = (ms) => new Promise((r) => setTimeout(r, ms)), c = game.controller, cv = document.querySelector('canvas'); c.distTarget = 2.6;
  for (let i = 0; i < 3; i++) { cv.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true })); await w(50); } const inFp = c.fp && !c.seat;
  c.keys.add('KeyW'); await w(500); c.keys.delete('KeyW'); const stillFp = c.fp;
  for (let i = 0; i < 12 && c.fp; i++) { cv.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true })); await w(30); } return { inFp, stillFp, out: !c.fp && game.character.root.visible }; });
ok(sc.inFp && sc.stillFp && sc.out, `scroll all the way in = first person while walking; scroll out = back (${JSON.stringify(sc)})`);
// beanbag from the front, the fridge, a channel, music + cinematic lights
const more = await K.evaluate(async () => { const w = (ms) => new Promise((r) => setTimeout(r, ms)), res = {};
  inRoom('bed', 1.4 + 1.0, -1.3); await w(200); res.bean = !!press(/beanbag/); game.controller.standUp(); await w(200);
  inRoom('bed', 5.75 - 0.45, -4.5 + 1.2); await w(200); press(/mini fridge/); await w(600); res.fridge = document.querySelectorAll('#rffridge .rf-snack').length;
  document.querySelector('#rffridge .rf-snack[data-id="dr_pepper"] .take')?.click(); res.drpepper = game.player.count('dr_pepper'); document.querySelector('#rffridge .rf-x')?.click();
  const t = game.tv; if (!t.on) await t.power(true); await t.playChannel(0); await w(800); res.chan = { app: t.app, chan: t.chan, id: t.yt?.id, n: t.results.length };
  t.playMusic(7); await w(1500); res.music = { app: t.app, viz: getComputedStyle(t.box.querySelector('.viz')).display };
  game.home.bed._mode = 'cinema'; await w(500); res.amb = t.ambient(1); res.dim = game.sky.roomDim;
  return res; });
ok(more.bean, 'beanbag: sit from the front');
ok(more.fridge >= 10 && more.drpepper >= 1, `mini fridge: ${more.fridge} snacks and drinks; a Dr Pepper in the pack`);
ok(more.chan.app === 'yt' && more.chan.chan === 0 && more.chan.n > 2, `📡 Music Videos channel plays (${more.chan.id}, ${more.chan.n} in the queue)`);
ok(more.music.app === 'music' && more.music.viz === 'block', 'music app: the visualizer is on the TV');
ok(more.dim < 0.1 && more.amb.lvl >= 0, `cinematic lights: dark room, lights follow the TV (level ${more.amb.lvl?.toFixed?.(2)}${more.amb.real ? ', real audio' : ''})`);
await K.screenshot({ path: `${out}/room-cinema.png` });
await K.evaluate(() => game.tv.power(false));
// the TV is the same for everyone
const Dad = await player('age=35&name=Dad', true), Kid = await player('age=5&grade=0&name=Thalia', true);
for (const p of [Dad, Kid]) await p.evaluate(async () => { tp(-1.2, -7 - 1.2); await new Promise((r) => setTimeout(r, 300)); press('Go into the basement'); });
await wait(1500);
const dl = await Dad.evaluate(async () => { inRoom('basement', -3.5, -4.9); await new Promise((r) => setTimeout(r, 300)); const l = press(/Turn on the TV/); await new Promise((r) => setTimeout(r, 1500)); game.tv.closeRemote?.(); return { l, on: game.tv.on, key: game.tv.key, kidKey: null, prompts: prompts().map((x) => x.label) }; }); console.log(JSON.stringify(dl), JSON.stringify(await Kid.evaluate(() => ({ key: game.tv.key, sh: game.tv.shared, room: game.interiors.cur?.h?.seed }))));
await Kid.waitForFunction(() => game.tv.on, null, { timeout: 15000 }).catch(() => {});
const tv1 = await Kid.evaluate(() => ({ on: game.tv.on, ch: game.tv.ch }));
ok(tv1.on, `Dad turns the basement TV on: it's on for Thalia too (${JSON.stringify(tv1)})`);
await Dad.evaluate(() => game.tv.tune(game.tv.ch + 1)); await wait(1500);
const ch = await Promise.all([Dad, Kid].map((p) => p.evaluate(() => game.tv.ch)));
ok(ch[0] === ch[1], `same channel on both (${ch})`);
const vid = await Dad.evaluate(async () => { const t = game.tv; t.tab = 'yt'; await t.search('peppa pig'); t.playYT(t.results[0]); return t.yt?.id; });
await Kid.waitForFunction((id) => game.tv.yt?.id === id, vid, { timeout: 8000 }).catch(() => {});
ok(await Kid.evaluate((id) => game.tv.app === 'yt' && game.tv.yt?.id === id, vid), `Dad puts on a YouTube video: the same one plays for Thalia (${vid})`);
await Kid.evaluate(() => game.tv.power(false)); await wait(1500);
ok(!(await Dad.evaluate(() => game.tv.on)), 'Thalia turns it off: off for Dad too');
console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no page errors');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
await b.close();
