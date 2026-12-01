// Talia's 11-30 play log: her own play (piano keys, claw, snacks, hover-to-hear) was logged as Skye talking at her, and
// "Go back to Wren" from home meant "touch the waystone, pick the town on the map". Young players: Skye flies them;
// piano keys/claw button aren't read out on hover; one "Yum!" per 4 s; short lines after a tap are logged as the kid's
// own play (not long talk).   PORT=5199 node tools/flow50-young-chatter.mjs
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
let fails = 0; const errs = [];
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const page = await b.newPage({ viewport: { width: 1100, height: 760 } });
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(`http://localhost:${process.env.PORT || 5199}/?auto=1&fresh=1&town=alpine&offline=1&age=5&grade=0&name=Talia`);
await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
await page.waitForTimeout(1500);
const r = await page.evaluate(async () => {
  const wait = (ms) => new Promise((res) => setTimeout(res, ms)), g = game, out = {};
  g.sparkUI?.showing && g.sparkUI.close(); await wait(300);
  // 1) far trip: Alpine -> Wren outside Provo, young = Skye flies you there
  const w = g.npcs.list.find((n) => n.def.id === 'wren'), p = g.controller.pos;
  out.farBefore = Math.round(Math.hypot(w.pos.x - p.x, w.pos.z - p.z));
  g.guide.go({ kind: 'npc', npc: w, x: w.pos.x, z: w.pos.z, text: 'Go back to Wren', say: 'Let’s find Wren!' }, { now: true });
  for (let i = 0; i < 60 && Math.hypot(w.pos.x - g.controller.pos.x, w.pos.z - g.controller.pos.z) > 500; i++) await wait(200);
  await wait(1800);
  out.farAfter = Math.round(Math.hypot(w.pos.x - g.controller.pos.x, w.pos.z - g.controller.pos.z));
  out.guideTarget = g.guide.target?.text || null;
  // 2) play log: a hover line is the kid's own; a short line right after a tap too; a long line is still talk
  const D = g.learner.s.diary, n0 = D.length;
  g.voice.say('Cookies', 'skye', { hover: true }); await wait(200);
  dispatchEvent(new PointerEvent('pointerdown')); g.voice.say('Yum!', 'skye'); await wait(200);
  g.guide.say('Welcome back friend, school first and then a big adventure today', { now: true }); await wait(200);
  out.tags = D.slice(n0).filter((e) => e.k === 'say').map((e) => [e.x, !!e.r]);
  // 3) piano keys and the claw button: no hover speech
  const { piano } = await import('/src/ui/roomfun.js');
  const close = piano(g); await wait(300);
  const key = document.querySelector('.rf-keys button'), n1 = D.length;
  g.voice.stop(); key.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); await wait(900);
  out.pianoSaid = D.slice(n1).filter((e) => e.k === 'say' && e.r).map((e) => e.x);
  out.flies = D.filter((e) => e.k === 'say' && /Let’s fly!$/.test(e.x)).length;
  close?.(); await wait(200);
  return out;
});
console.log(JSON.stringify(r));
ok(r.farBefore > 700, `start far from Wren (${r.farBefore})`);
ok(r.farAfter < 500, `Skye flew a young player near Wren (${r.farAfter} m left)`);
ok(r.guideTarget !== 'Travel by waystone to Provo', 'no "touch the waystone, pick the town" step for K');
ok(r.tags.find(([x]) => x === 'Cookies')?.[1], 'hover line logged as the kid’s own play');
ok(r.tags.find(([x]) => x === 'Yum!')?.[1], 'short line after a tap logged as the kid’s own play');
ok(r.tags.some(([x, k]) => /Welcome back/.test(x) && !k), 'long line is still talk');
ok(!r.pianoSaid.length, `piano keys not read out (${r.pianoSaid.join(', ')})`);
ok(r.flies === 1, `"Let's fly!" said once (${r.flies})`);
ok(!errs.length, 'no page errors ' + errs.slice(0, 3).join(' | '));
await b.close();
process.exit(fails ? 1 : 0);
