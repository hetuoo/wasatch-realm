// Family home life: sit until you move (deck chair, couches), hetu tv on the basement TV (tunes the live channel,
// channel up/down, off when you leave), and the kitchen (every recipe, every kind of step, the dish in your pack).
//   node tools/flow41-home-life.mjs [shotdir]   (dev server on :5199 and the API server on :8787)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage({ viewport: { width: 1200, height: 760 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://localhost:5199/?auto=1&fresh=1&town=lehi&age=6&grade=0&name=Kid&hour=15&offline=1');
await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
await page.evaluate(() => { try { game.net.ws?.close(); game.net.online = false; } catch {} document.querySelectorAll('.skye-say, .guide-bubble').forEach((e) => e.remove()); });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const wait = (ms) => page.waitForTimeout(ms);
await page.evaluate(() => {
  const H = game.home, K = 1.4;
  window.hw = (lx, lz) => { const c = Math.cos(H.ry), s = Math.sin(H.ry); return { x: H.x + lx * K * c + lz * K * s, z: H.z - lx * K * s + lz * K * c }; };
  window.tp = (lx, lz) => { const p = hw(lx, lz); game.controller.teleport(p.x, p.z); };
  window.prompts = () => { const o = [], p = game.controller.pos; game.interiors.candidates(p.x, p.z, o); return o; };
  window.press = (label) => { const c = prompts().find((x) => x.label === label); if (!c) return false; c.run(); return true; };
  window.inRoom = (which, lx, lz) => { const I = game.interiors, h = game.home[which], p = I.dw(h, lx, lz); game.controller.teleport(p.x, p.z); };
});

// 1. deck chair: still sitting after 12 s, gets up when you move
await page.evaluate(() => tp(2.2, -9.8)); await wait(300);
ok(await page.evaluate(() => press('Sit and relax')), 'deck: Sit and relax');
await wait(12000);
let s = await page.evaluate(() => ({ seat: !!game.controller.seat, emote: game.character.emoteName }));
ok(s.seat && s.emote === 'sit', `still sitting in the chair after 12 s (${s.emote})`);
await page.screenshot({ path: `${out}/life-chair.png` });
await page.evaluate(() => { if (game.sparkUI?.showing) game.sparkUI.close(); });   // (a kids' story card pauses moving: close it like a kid would)
await wait(400);
await page.evaluate(() => game.controller.keys.add('KeyW')); await wait(600); await page.evaluate(() => game.controller.keys.delete('KeyW')); await wait(400);
s = await page.evaluate(() => ({ seat: !!game.controller.seat, emote: game.character.emoteName, en: game.controller.enabled, spark: !!game.sparkUI?.showing, ext: game.challenge.ext, busy: !!game.character.action }));
console.log(JSON.stringify(s));
ok(!s.seat && s.emote !== 'sit', 'moving gets you up');

// 2. basement couch + hetu tv
await page.evaluate(() => tp(-1.2, -8.3)); await wait(200);
await page.evaluate(() => press('Go into the basement')); await wait(1000);
await page.evaluate(() => inRoom('basement', -3.5, 1.6)); await wait(300);
ok(await page.evaluate(() => press('Sit on the couch')), 'basement: Sit on the couch');
await wait(500);
let labels = await page.evaluate(() => prompts().map((p) => p.label));
ok(labels.includes('Turn on the TV') && !labels.includes('Sit on the couch'), 'on the couch: Turn on the TV');
await page.evaluate(() => press('Turn on the TV'));
await page.waitForFunction(() => game.tv.on && game.tv.guide, null, { timeout: 30000 }).catch(() => {});
await page.waitForFunction(() => game.tv.video.currentTime > 5, null, { timeout: 45000 }).catch(() => {});   // archive.org can be slow to start
await wait(1000);
let tv = await page.evaluate(() => { const v = game.tv.video, now = game.tv.at(game.tv.ch); return { on: game.tv.on, ch: game.tv.ch, src: v.currentSrc.slice(0, 80), t: v.currentTime, want: now.seg.from + now.off, paused: v.paused, ready: v.readyState, remote: game.tv.remoteOpen, vis: getComputedStyle(game.tv.box).visibility, tf: game.tv.box.style.transform.slice(0, 30) }; });
console.log(JSON.stringify(tv));
ok(tv.on && tv.src.includes('archive.org'), 'TV is on, tuned to a hetu tv show');
ok(Math.abs(tv.t - tv.want) < 30, `playing at the live point in the loop (${tv.t.toFixed(0)}s vs ${tv.want.toFixed(0)}s)`);
ok(tv.remote, 'the remote opens');
ok(tv.vis === 'visible' && tv.tf.startsWith('matrix3d'), 'the picture is on the in-room screen');
await page.screenshot({ path: `${out}/life-tv-remote.png` });
await page.keyboard.press('ArrowUp'); await wait(1500);
const ch2 = await page.evaluate(() => ({ ch: game.tv.ch, src: game.tv.video.currentSrc.slice(0, 80) }));
ok(ch2.ch === tv.ch + 1, `channel up (${tv.ch + 2} -> ${ch2.ch + 2})`);
await page.keyboard.press('Escape'); await wait(300);
s = await page.evaluate(() => ({ remote: game.tv.remoteOpen, seat: !!game.controller.seat }));
ok(!s.remote && s.seat, 'Esc closes the remote, still on the couch');
await wait(5000);
await page.screenshot({ path: `${out}/life-tv-watch.png` });
await page.evaluate(() => game.interiors.exit()); await wait(900);
ok(await page.evaluate(() => !game.tv.on), 'leaving the room turns the TV off');

// 3. the kitchen: picker, then each recipe through all four steps (Skye works each one through)
await page.evaluate(() => tp(3.2, -8.0)); await wait(200);
await page.evaluate(() => { game.controller.teleport(...Object.values(hw(3.2, -8.0))); });
await page.evaluate(async () => { await game.interiors.enter(game.home.main); }); await wait(900);
await page.evaluate(() => inRoom('main', 6.6, -6.25 + 1.2)); await wait(300);
ok(await page.evaluate(() => press('Cook something')), 'kitchen: Cook something');
await wait(500);
ok(await page.evaluate(() => document.querySelectorAll('#modal .kt-card').length === 4), 'four recipes to pick from');
await page.screenshot({ path: `${out}/life-menu.png` });
for (const r of ['eggs', 'pancakes', 'grilled', 'cocoa']) {
  if (r !== 'eggs') { await page.evaluate(() => press('Cook something')); await wait(400); }
  await page.evaluate((r) => document.querySelector(`#modal .kt-card[data-r="${r}"]`).click(), r); await wait(800);
  const kinds = [];
  for (let step = 0; step < 4; step++) {
    await page.waitForFunction(() => game.workshop.cur && !game.workshop.cur.busy, null, { timeout: 15000 }).catch(() => {});
    kinds.push(await page.evaluate(() => game.workshop.cur.task.key.split(':').slice(0, 2).join(':')));
    if (r === 'eggs') await page.screenshot({ path: `${out}/life-cook-${step}.png` });
    await page.evaluate(() => game.workshop.workIt());
    await page.waitForFunction((n) => !game.workshop.active || game.workshop.done > n, step, { timeout: 30000 }).catch(() => {});
    await wait(1900);
  }
  const res = await page.evaluate((r) => ({ active: game.workshop.active, food: game.player.count?.({ eggs: 'scrambled_eggs', pancakes: 'pancakes', grilled: 'grilled_cheese', cocoa: 'hot_cocoa' }[r]) ?? game.player.inv?.[{ eggs: 'scrambled_eggs', pancakes: 'pancakes', grilled: 'grilled_cheese', cocoa: 'hot_cocoa' }[r]] }), r);
  ok(!res.active && res.food >= 2, `${r}: four steps (${kinds.join(', ')}), dish in the pack (${res.food})`);
}
// every kind of step mounts and solves, for every skill and level the kitchen covers
const all = await page.evaluate(async () => {
  const { KITCHEN, RECIPES } = await import('/src/learn/do/kitchen.js');
  const cases = [['gather', null], ['gather', 'k.count', 0], ['gather', 'k.count', 2], ['gather', 'k.count', 3], ['gather', 'k.addsub', 0], ['gather', 'k.addsub', 1], ['gather', 'm.multdiv', 1],
    ['mix', null], ['mix', 'k.count', 1], ['mix', 'm.fractions', 1], ['mix', 'm.fractions', 2], ['mix', 'm.fractions', 4], ['mix', 'm.measure', 4],
    ['cook', null], ['cook', 's.matter', 0], ['cook', 's.matter', 1], ['cook', 's.matter', 2],
    ['serve', null], ['serve', 'k.count', 1], ['serve', 'k.compare', 0], ['serve', 'k.compare', 1], ['serve', 'm.fractions', 0], ['serve', 'm.multdiv', 3]];
  const bad = [];
  for (const r of Object.values(RECIPES)) {
    KITCHEN.recipe = r;
    for (const [stage, skill, level] of cases) {
      try {
        const t = KITCHEN.task({ stage, skill, level });
        if (!t || !t.say || !t.hints?.length) { bad.push(`${r.id}/${stage}/${skill}:${level} no task`); continue; }
        const el = document.createElement('div'); document.body.appendChild(el);
        const ui = t.mount(el, { g: game, sfx: () => {}, changed: () => {} }) || {};
        if (ui.solve) await new Promise((res) => { const to = setTimeout(res, 15000); ui.solve(() => { clearTimeout(to); res(); }); });
        const v = t.keypad ? t.answer : ui.value?.();
        const right = t.check ? t.check(v) : v === t.answer;
        if (!t.keypad && !right) bad.push(`${r.id}/${stage}/${skill}:${level} solve gave ${v}, wanted ${t.answer}`);
        el.remove();
      } catch (e) { bad.push(`${r.id}/${stage}/${skill}:${level} ${e.message}`); }
    }
  }
  return bad;
});
ok(all.length === 0, `every step type x every recipe renders and its worked solution is right${all.length ? ': ' + all.slice(0, 6).join(' | ') : ''}`);
console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no page errors');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
await b.close();
