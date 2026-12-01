// The mouse: one rule for the whole game (main.js g.wantsMouse / g.mouseWatch) + Alt mouse mode.
//   - Wren's compass-rose questions: free mouse for the questions AND for the Lesson Complete screen after them
//     (the questions closing used to grab the mouse back just as Lesson Complete opened)
//   - a forced race (capture requested while a screen is up) is let go of within a frame
//   - Alt: cursor without the pause menu, tag on screen; Alt again or a click on the world: back to looking around
//   node tools/flow26-mouse.mjs <outdir>
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
const ev = (f, a) => page.evaluate(f, a);
const wait = (ms) => page.waitForTimeout(ms);
const state = () => ev(() => ({ locked: !!document.pointerLockElement, ch: game.challenge.open, spark: game.sparkUI.cur?.type || null, menu: !document.getElementById('menu').classList.contains('hidden'), tag: document.getElementById('mousetag').classList.contains('on') }));
await page.goto('http://localhost:5199/?auto=1&fresh=1&age=8&grade=2.5&town=provo&menus=1');
await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
await wait(1500);
await ev(() => {
  const g = game; g.profile.settings.studyMode = 'off'; g.profile.settings.voices = false; g.voice.stop();
  while (g.sparkUI.cur) { g.sparkUI.cur = null; g.sparkUI.close?.(); } g.sparkUI.q = []; g.guide.storyLater = true; g.guide.cd = null;
  g.quests.state.first_steps = { status: 'done' }; g.quests.start('wf1'); g.guide.stopLeading(); g.guide.hide();
  const w = g.npcs.byId.wren; g.controller.teleport(w.pos.x + 1.6, w.pos.z + 1.6); g.controller.faceToward(w.pos.x, w.pos.z);
});
await wait(800);
await page.mouse.click(640, 300); await wait(400);
ok((await state()).locked, 'playing: the world has the mouse');
// 1. talk to Wren with the keyboard, answer her questions, and land on Lesson Complete
await page.keyboard.press('KeyE'); await wait(500);
for (let i = 0; i < 4 && !(await ev(() => game.challenge.open)); i++) { await page.keyboard.press('Space'); await wait(400); }
let s = await state();
ok(s.ch && !s.locked, 'the compass-rose questions: mouse is free', JSON.stringify(s));
for (let k = 0; k < 6 && (await ev(() => game.challenge.open)); k++) {
  await ev(() => { const c = game.challenge, a = c.cur.it.answer; if (a.type === 'choice') c.submit(a.correct); else if (a.type === 'coins') c.submit(a.value); else c.submit(a.value); });
  await wait(700);
  await ev(() => document.querySelector('#challenge .next')?.click());
  await wait(700);
}
await page.waitForFunction(() => !!game.sparkUI.cur, null, { timeout: 8000 }).catch(() => {});
await wait(800);
s = await state();
ok(!s.ch && s.spark && !s.locked, 'Lesson Complete after the questions: mouse is still free to click Next', JSON.stringify(s));
await page.screenshot({ path: `${out}/mouse-lesson.png` });
// 2. a forced race: capture requested while the screen is up -> let go of within a frame or two
await page.mouse.click(5, 5);   // a user gesture so the browser allows the capture request
await ev(() => { game.controller.dom.requestPointerLock?.(); });
await wait(400);
s = await state();
ok(!s.locked, 'a stray capture while a screen is open is let go of right away', JSON.stringify(s));
// close the lesson screen with the mouse, back to playing
await ev(() => { while (game.sparkUI.cur) { game.sparkUI.cur = null; game.sparkUI.close?.(); } game.sparkUI.q = []; game.guide.storyLater = true; game.guide.cd = null; });
await page.mouse.click(640, 300); await wait(500);
ok((await state()).locked, 'click the world: looking around again');
// 3. Alt mouse mode
await page.keyboard.press('AltLeft'); await wait(400);
s = await state();
ok(!s.locked && s.tag && !s.menu, 'Alt: free cursor, the “Mouse mode” tag, no pause menu', JSON.stringify(s));
await page.screenshot({ path: `${out}/mouse-alt.png` });
await page.keyboard.press('AltLeft'); await wait(400);
s = await state();
ok(s.locked && !s.tag, 'Alt again: looking around again', JSON.stringify(s));
await page.keyboard.press('AltLeft'); await wait(1200);
await page.mouse.click(640, 300); await wait(1600);   // (the browser refuses a capture just after letting go; the game retries a second later)
s = await state();
ok(s.locked && !s.tag, 'in mouse mode, a click on the world goes back to looking around', JSON.stringify(s));
// 4. Esc still opens the pause menu
await ev(() => document.exitPointerLock());   // what a real browser does on Esc (headless Chromium doesn't)
await wait(500);
s = await state();
ok(s.menu && !s.locked, 'Esc still opens the pause menu', JSON.stringify(s));
ok(!errs.length, 'no page errors', errs.join('\n'));
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
