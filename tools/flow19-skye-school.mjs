// Skye in school time: leads by herself (no N), N = 1-minute break, calls you back, never talks over herself. node tools/flow19-skye-school.mjs
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
const ev = (f, a) => page.evaluate(f, a);
const wait = (ms) => page.waitForTimeout(ms);
await page.goto('http://localhost:5199/?auto=1&fresh=1&age=8&grade=2&name=Kid&world=solo&hour=12');
await page.waitForFunction(() => window.game?.started, null, { timeout: 120000 });
// a returning kid: tutorial done, story intro seen, nothing open
await ev(() => { const g = game; g.quests.state.first_steps = { status: 'done' }; g.spark.S.welcome = true; g.spark.S.story = g.spark.S.story || {}; g.sparkUI.close?.(); g.guide.stopLeading(); g.guide.cool = 999; g.guide.hide(); });
await wait(500);
ok(await ev(() => game.guide.study().active), 'school time is on for a kid with lessons left');
// 1. she leads by herself
const t0 = Date.now();
await page.waitForFunction(() => game.guide.target && game.guide.target.why !== 'fun', null, { timeout: 15000 }).catch(() => {});
const led = await ev(() => ({ t: game.guide.target?.text, why: game.guide.target?.why, bubble: document.getElementById('skye-bubble').textContent }));
ok(!!led.t, `without pressing N, she starts leading (${((Date.now() - t0) / 1000).toFixed(1)} s)`, JSON.stringify(led));
// her first words may be the greeting ("School first, then adventure!"); the lesson count comes with the lead line
const said2 = led.bubble + ' ' + (await page.waitForFunction(() => /more lesson|free adventure/.test(document.getElementById('skye-bubble').textContent), null, { timeout: 12000 }).then(() => ev(() => document.getElementById('skye-bubble').textContent)).catch(() => ''));
ok(/more lesson|free adventure|School first, then adventure/.test(said2), 'and says school comes first / how many lessons are left', said2.slice(0, 160));
// 2. N = a short break, then she comes back by herself
await ev(() => game.guide.dismiss());
await wait(1500);
const brk = await ev(() => ({ target: !!game.guide.target, wait: game.guide.schoolAt - game.guide.t, bubble: document.getElementById('skye-bubble').textContent }));
ok(!brk.target && brk.wait > 40 && brk.wait < 65, 'N during school: a one-minute break', JSON.stringify(brk));
await ev(() => { game.guide.schoolAt = game.guide.t; });
await page.waitForFunction(() => !!game.guide.target, null, { timeout: 12000 }).catch(() => {});
ok(await ev(() => !!game.guide.target), 'after the break she leads again without being asked');
// 3. walking the other way: she calls you back and keeps leading
const back = await ev(async () => {
  const g = game, G = g.guide, c = g.controller, tp = G.targetPos();
  const out = [];
  for (let i = 0; i < 2; i++) {
    G.minD = 10; const dx = c.pos.x - tp.x, dz = c.pos.z - tp.z, l = Math.hypot(dx, dz) || 1;
    c.teleport(tp.x + (dx / l) * 60, tp.z + (dz / l) * 60); c.vel.set((dx / l) * 8, 0, (dz / l) * 8);
    await new Promise((r) => setTimeout(r, 400));
    out.push({ target: !!G.target, cb: G.callbacks, bubble: document.getElementById('skye-bubble').textContent.slice(0, 60) });
  }
  return out;
});
ok(back[0].target && back[0].cb === 1 && /this way|lesson|first/i.test(back[0].bubble), 'walking off: she calls you back and keeps leading', JSON.stringify(back));
// 4. she doesn't talk over herself: a town remark is skipped, a normal line waits its turn
const q = await ev(async () => {
  const g = game, G = g.guide, V = g.voice;
  // quiet everything else she'd say on her own (school-time leading keeps her talking), so only these two lines count
  g.profile.settings.studyMode = 'off'; G.stopLeading(); G.cool = 999; G.schoolAt = 1e9; G.sayQ = []; G.pend = null;
  G.hide();
  V.speaking = 'skye';                       // pretend she's in the middle of a line
  G.say('Welcome to Orem!', { spot: true });
  const p = G.say('We made it! Press E to start.');
  const during = document.getElementById('skye-bubble').textContent;
  await new Promise((r) => setTimeout(r, 300));
  const still = document.getElementById('skye-bubble').textContent;
  V.speaking = null;                         // she finishes
  await new Promise((r) => setTimeout(r, 400));
  return { during, still, after: document.getElementById('skye-bubble').textContent, queued: (G.sayQ || []).length };
});
ok(!/Orem/.test(q.during + q.after), 'a town remark never cuts in while she talks (skipped)', JSON.stringify(q));
ok(!/made it/.test(q.still) && /made it/.test(q.after), 'a normal line waits until she has finished, then plays', JSON.stringify(q));
const urgent = await ev(() => { const g = game, G = g.guide; g.voice.speaking = 'skye'; G.say('Watch out!', { now: true }); const b = document.getElementById('skye-bubble').textContent; g.voice.stop(); return b; });
ok(/Watch out/.test(urgent), 'warnings and answers still speak right away');
console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no page errors');
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
await browser.close();
