// Skye as a real guide: talks from the first second, opens the story by herself (mouse freed, then recaptured),
// leads AROUND walls (path + sparkles), points things out, and the whole game works with a controller.
//   node tools/flow11.mjs <outdir>    (vite :5199; run after `npm run bake-voices`)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
// a fake controller the test can press
await page.addInitScript(() => {
  const mk = () => ({ connected: true, id: 'Test pad', index: 0, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
  window.__pad = null;
  navigator.getGamepads = () => [window.__pad];
  window.__plug = () => { window.__pad = mk(); dispatchEvent(new Event('gamepadconnected')); };
  window.__btn = (i, v) => { window.__pad.buttons[i] = { pressed: v, value: v ? 1 : 0 }; };
  window.__axes = (a) => { window.__pad.axes = a; };
});
const errs = [];
page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
const ev = (fn, a) => page.evaluate(fn, a);
const wait = (ms) => page.waitForTimeout(ms);
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const until = (fn, a, ms = 20000) => page.waitForFunction(fn, a, { timeout: ms });
let fails = 0;
const check = (name, ok, info = '') => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', name, info); };
const tap = async (i) => { await ev((i) => window.__btn(i, true), i); await wait(120); await ev((i) => window.__btn(i, false), i); await wait(120); };

await page.goto('http://localhost:5199/?auto=1&fresh=1&menus=1');
await until(() => window.game && window.game.started, null, 120000);
await page.evaluate(() => { game.profile.settings.studyMode = 'off'; });   // this test covers Skye outside school time (school time: flow19)
await wait(300);
await page.mouse.click(640, 400); await wait(300);
check('mouse captured for looking around', await ev(() => !!document.pointerLockElement));

// ---------- 1. Skye talks from the first second, and every word is pre-recorded
await until(() => document.querySelector('#skye-bubble.on'), null, 15000);
const heard = await ev(() => game.voice.speaking);
check('Skye speaks the greeting out loud', heard === 'skye', heard);
const plan = await ev(() => { const { T } = game.guideTalk; return game.voice.plan(`${T.hi} ${T.iAmSkye} Something amazing happened last night. Want to hear my secret?`.replace(/\s+/g, ' '), { voice: 'af_heart', speed: 1.06 }); });
check('greeting is all recorded audio', plan.every((x) => x.file), JSON.stringify(plan));
// ---------- 2. the story opens by itself, the mouse is freed (no pause menu), and comes back after
await until(() => game.sparkUI.cur?.type === 'story', null, 40000);
check('story opened without a click', true);
check('mouse freed for the story', await ev(() => !document.pointerLockElement && document.getElementById('menu').classList.contains('hidden')));
await ev(() => { game.voice.stop(); game.profile.settings.voices = false; });
while (await ev(() => game.sparkUI.cur?.type === 'story' && !document.querySelector('.st-end'))) { await until(() => !document.querySelector('#spark .sp-go').disabled, null, 15000); await page.keyboard.press('Space'); await wait(100); }
await page.keyboard.press('Escape'); await wait(400);           // "Later" on the feather hunt
await until(() => game.sparkUI.cur?.type === 'chest', null, 5000);
await page.keyboard.press('Space'); await wait(1600); await page.keyboard.press('Enter'); await wait(500);
check('mouse recaptured after the last screen closes', await ev(() => !!document.pointerLockElement));

// ---------- 3. leading AROUND walls: from outside Provo's wall to the middle of town
await ev(() => { game.spark.S.story.found.push(1); game.spark.refreshBeacon(); game.profile.settings.autoNext = false; game.guide.stopLeading(); game.guide.hide(); });
const setup = await ev(() => {
  const tw = game.TOWNS.find((t) => t.name === 'Provo'), nav = game.guide.nav;
  // stand just outside the wall on the side away from the gate road
  let start = null;
  for (let a = 0; a < 6.28 && !start; a += 0.2) {
    const x = tw.x + Math.cos(a) * (tw.r + 6), z = tw.z + Math.sin(a) * (tw.r + 6);
    if (nav.free(x, z) && !nav.clear({ x, z }, { x: tw.x, z: tw.z })) start = { x, z };
  }
  game.controller.teleport(start.x, start.z);
  game.guide.go({ kind: 'place', why: 'test', x: tw.x, z: tw.z, text: 'Middle of Provo', say: 'Follow me!' });
  // (the middle of Provo is inside the keep: Skye leads to the nearest open spot, so walk to where SHE is going)
  const t = game.guide.target;
  return { start, tw: { x: t.x, z: t.z }, straightBlocked: !nav.clear(start, { x: tw.x, z: tw.z }) };
});
check('a wall is in the way of the straight line', setup.straightBlocked);
await wait(600);
const P = await ev(() => { const p = game.guide.path; return p && { n: p.pts.length, clear: p.pts.slice(1, -1).every((q, i) => game.guide.nav.clear(p.pts[i], q)) /* the last hop ends at the fountain itself */ }; });
check('Skye found a path around it', P && P.n > 2 && P.clear, JSON.stringify(P));
check('no line on the ground (you just follow Skye)', await ev(() => !game.guide.dots));
await shot('n1_path');
// walk the way Skye leads (steer toward her lead point every 100 ms)
const walk = await ev(async (T) => {
  const c = game.controller, gd = game.guide, t0 = performance.now();
  let stuck = 0, last = { x: c.pos.x, z: c.pos.z };
  while (performance.now() - t0 < 60000) {
    const d = Math.hypot(T.x - c.pos.x, T.z - c.pos.z);
    if (d < 6) return { ok: true, s: ((performance.now() - t0) / 1000).toFixed(1) };
    const lp = gd.leadPoint(c.pos, T, d);
    c.yaw = Math.atan2(lp.x - c.pos.x, lp.z - c.pos.z);
    c.padMove = { x: 0, y: -1, mag: 1 };
    await new Promise((r) => setTimeout(r, 100));
    if (Math.hypot(c.pos.x - last.x, c.pos.z - last.z) < 0.15) stuck++; else stuck = 0;
    last = { x: c.pos.x, z: c.pos.z };
    if (stuck > 30) return { ok: false, stuck: true, d };
  }
  return { ok: false, d: Math.hypot(T.x - c.pos.x, T.z - c.pos.z) };
}, setup.tw);
await ev(() => { game.controller.padMove = null; });
check('following Skye gets you there (no walking into walls)', walk.ok, JSON.stringify(walk));
// and the straight line really is blocked
const straight = await ev(async ({ s, T }) => {
  const c = game.controller; c.teleport(s.x, s.z); c.yaw = Math.atan2(T.x - s.x, T.z - s.z); c.padMove = { x: 0, y: -1, mag: 1 };
  await new Promise((r) => setTimeout(r, 6000)); c.padMove = null;
  return Math.hypot(T.x - c.pos.x, T.z - c.pos.z);
}, { s: setup.start, T: setup.tw });
check('(walking straight at it gets stuck at the wall)', straight > 15, straight.toFixed(1) + ' m left');
await ev(() => game.guide.stopLeading());

// ---------- 4. the spotter: Skye points things out
await ev(() => { game.profile.settings.voices = true; game.voice.stop(); game.guide.hide(); game.guide.pointing = null; });
const stone = await ev(() => { const s = game.world.stones.find((x) => !game.learner.s.codex.includes(x.passage.id)); game.controller.teleport(s.x + 9, s.z + 9); game.guide.region = game.hud.regionAt(s.x, s.z, 0)?.name; game.guide.lastTalk = -99; game.guide.spotted.clear(); return { x: s.x, z: s.z }; });
await until(() => /Lore Stone|history marker|ranger/.test(document.querySelector('#skye-bubble.on')?.textContent || ''), null, 12000).catch(() => {});
await wait(300);
const sp = await ev(() => ({ text: document.querySelector('#skye-bubble').textContent, ring: game.guide.ring.visible, pointing: !!game.guide.pointing, tgt: game.guide.target?.kind, spot: [...game.guide.spotted.keys()].join(), t: game.guide.t, until: game.guide.pointing?.until }));
check('points out a Lore Stone (bubble + glowing ring + flies to it)', /press E/i.test(sp.text) && sp.ring && sp.pointing, JSON.stringify(sp));
const spokenPlan = await ev(() => game.voice.plan(document.querySelector('#skye-bubble .txt').textContent, { voice: 'af_heart', speed: 1.06 }));
check('…and says it from a recording', spokenPlan.every((x) => x.file), JSON.stringify(spokenPlan));
await shot('n2_point');
await wait(5000);
await ev(() => { game.voice.stop(); game.guide.hide(); game.guide.lastTalk = -99; const o = game.TOWNS.find((t) => t.name === 'Orem'); game.controller.teleport(o.x, o.z); });
await until(() => /Welcome to Orem/.test(document.querySelector('#skye-bubble.on')?.textContent || ''), null, 8000).catch(() => {});
check('welcomes you to a new town', await ev(() => /Welcome to Orem/.test(document.querySelector('#skye-bubble').textContent)));
// every line Skye might lead with right now is recorded
const cover = await ev(() => {
  const gd = game.guide, miss = [];
  for (const s of ['math', 'reading', 'science', 'social']) { const n = gd.suggest(s); if (n?.say) { const p = game.voice.plan(n.say, { voice: 'af_heart', speed: 1.06 }); if (p.some((x) => x.text)) miss.push(n.say); } }
  const n = gd.next(); if (n?.say && game.voice.plan(n.say, { voice: 'af_heart', speed: 1.06 }).some((x) => x.text)) miss.push(n.say);
  return miss;
});
check('her leading lines are all recorded', cover.length === 0, JSON.stringify(cover));

// ---------- 5. controller
await ev(() => { game.voice.stop(); game.guide.hide(); game.profile.settings.voices = false; window.__plug(); });
await wait(300);
check('controller detected (pad hints shown)', await ev(() => document.body.classList.contains('padmode')));
const p0 = await ev(() => ({ x: game.controller.pos.x, z: game.controller.pos.z, yaw: game.controller.yaw }));
await ev(() => window.__axes([0, -1, 0.8, 0])); await wait(1200); await ev(() => window.__axes([0, 0, 0, 0])); await wait(200);
const p1 = await ev(() => ({ x: game.controller.pos.x, z: game.controller.pos.z, yaw: game.controller.yaw }));
check('left stick walks, right stick turns', Math.hypot(p1.x - p0.x, p1.z - p0.z) > 3 && Math.abs(p1.yaw - p0.yaw) > 0.5, `${Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(1)} m`);
await tap(4); await wait(300);
check('LB opens the Sticker Book', await ev(() => game.sparkUI.cur?.type === 'book'));
check('…with a highlighted button', await ev(() => !!document.querySelector('#spark .padfocus')));
const f0 = await ev(() => document.querySelector('.padfocus')?.textContent);
await tap(15); await wait(150);
const f1 = await ev(() => document.querySelector('.padfocus')?.textContent);
check('D-pad moves the highlight', f0 !== f1, `${f0?.trim().slice(0, 20)} -> ${f1?.trim().slice(0, 20)}`);
await shot('n3_padbook');
await tap(1); await wait(300);
check('B closes it', await ev(() => !game.sparkUI.cur));
// a question card with the controller
await ev(() => game.guide.quiz('math')); await until(() => game.challenge.open); await wait(400);
await until(() => game.challenge.cur.revealed !== false, null, 15000).catch(() => {});
const solved = await ev(async () => {
  const a = game.challenge.cur.it.answer;
  return { type: a.type, right: a.type === 'choice' ? a.correct : a.value };
});
if (solved.type === 'choice') {
  // move the highlight to the right choice, press A
  for (let k = 0; k < 8; k++) {
    const on = await ev((r) => document.querySelector('.padfocus')?.dataset?.k == r, solved.right);
    if (on) break;
    await tap(13); await wait(80);
    if (!(await ev((r) => document.querySelector('.padfocus')?.dataset?.k == r, solved.right))) { await tap(12); await tap(12); await tap(15); }
  }
  await tap(0); await wait(300);
  check('answer a question with the controller', await ev(() => game.challenge.cur.solved));
} else console.log('  (question type', solved.type, '- skipped pad answer check)');
await ev(() => game.challenge.close(false)); await wait(300);
// Y: lead me
await ev(() => { game.guide.stopLeading(); game.guide.hide(); });
await tap(3); await wait(500);
check('Y = "Skye, lead me"', await ev(() => !!game.guide.target || game.sparkUI.cur?.type === 'story'));
// Start: pause menu without a mouse
await ev(() => { game.guide.stopLeading(); if (game.sparkUI.cur) game.sparkUI.close(); document.exitPointerLock(); }); await wait(300);
await tap(9); await wait(300);
check('Menu/Start opens the pause menu', await ev(() => !document.getElementById('menu').classList.contains('hidden')));
await tap(9); await wait(300);
check('…and Start again resumes', await ev(() => document.getElementById('menu').classList.contains('hidden')));

console.log(fails ? `${fails} FAILED` : 'ALL PASS', '| ERRORS:', errs.length ? '\n' + errs.join('\n') : 'none');
await browser.close();
process.exit(fails ? 1 : 0);
