// The play log: a kindergartner talks to Wren and walks away mid-line, taps while she talks, says "Not now", sits on a
// step, wanders off for a while, closes question cards early; the log catches each one and the parent dashboard shows
// them as trouble spots in plain words; tools/playlog.mjs's report reads the same.   node tools/flow45-playlog.mjs
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
let fails = 0; const errs = [];
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const page = await b.newPage({ viewport: { width: 1100, height: 760 } });
page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://localhost:5199/?auto=1&fresh=1&town=provo&offline=1&age=5&grade=0&name=Talia');
await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
await page.waitForTimeout(1500);
const r = await page.evaluate(async () => {
  const wait = (ms) => new Promise((res) => setTimeout(res, ms)), g = game, Q = g.quests;
  g.sparkUI?.showing && g.sparkUI.close();
  await wait(300);
  const w = g.npcs.list.find((n) => n.def.id === 'wren');
  g.controller.teleport(w.pos.x + 1.5, w.pos.z);
  // 1) open Wren, tap 4 times while she talks, walk away mid-line
  g.dialogue.open(w);
  for (let i = 0; i < 60 && g.voice.speaking !== 'wren'; i++) await wait(100);
  for (let i = 0; i < 4; i++) { document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await wait(80); }
  const speakingAtClose = g.voice.speaking;
  g.dialogue.close();
  await wait(300);
  // 2) Wren offers the first quest; "Not now"
  g.dialogue.open(w); g.dialogue.offer(Q.def('first_steps'));
  for (let i = 0; i < 120 && ![...document.querySelectorAll('#dialogue .opts button')].some((b2) => /Not now/.test(b2.textContent)); i++) await wait(250);
  [...document.querySelectorAll('#dialogue .opts button')].find((b2) => /Not now/.test(b2.textContent))?.click();
  await wait(200); g.dialogue.close();
  // 3) take it, then sit on step 1 (4 minutes of play, sped up)
  Q.start('first_steps'); await wait(1200);
  const s = g.playlog.steps.get('first_steps'); s.act = 239; g._lastInput = performance.now(); await wait(1300);
  // 4) away 3 minutes, then back
  g._lastInput = performance.now() - 200000; await wait(1200); g.playlog.awayAt = Date.now() - 3 * 60000; g._lastInput = performance.now(); await wait(1200);
  // 5) question cards closed early
  g.challenge.start({ items: g.world.itemsFor(['k.count'], 2), source: 'Hollis', sourceIcon: '💬' }); await wait(400); g.challenge.close(false);
  // 6) a quest step done
  g.player.add('logs_pine', 2); await wait(1500);
  g.save();
  const { playReport } = await import('/src/learn/playlog-report.js');
  const rep = playReport(g.learner.s, { name: 'Talia' });
  return { speakingAtClose, kinds: g.learner.s.diary.map((e) => e.k), rep: rep[0], saved: !!JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.includes('save') && localStorage.getItem(k).includes('diary')) || 'null')) };
});
console.log(r.kinds.join(' '));
const T = r.rep?.trouble || [];
T.forEach((t) => console.log('   ⚠ ' + t)); (r.rep?.good || []).forEach((t) => console.log('   ✔ ' + t));
ok(r.kinds[0] === 'start', 'session start logged');
ok(T.some((t) => /Walked away \d times?.*Wren/.test(t)), `walking away mid-line (Wren was speaking: ${r.speakingAtClose})`);
ok(T.some((t) => /Tapped [4-9] times/.test(t)), 'taps while Wren talked');
ok(T.some((t) => /cut off/.test(t)), 'the cut-off line');
ok(T.some((t) => /Not now/.test(t)), '"Not now" to the quest');
ok(T.some((t) => /Stuck 4 min on/.test(t)), 'stuck on a step');
ok(T.some((t) => /Stopped playing for 3 min/.test(t)), 'away for 3 minutes');
ok(T.some((t) => /Closed question cards from Hollis/.test(t)), 'question cards closed early');
ok(r.kinds.includes('step') && r.kinds.includes('yes'), 'quest taken and a step done');
ok(r.saved, 'the log is in the save (goes with the family backup)');
// the parent dashboard shows it
await page.evaluate(async () => { const { renderDashboard } = await import('/src/ui/profiles.js'); const el = document.createElement('div'); el.id = 'testdash'; el.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#fff;overflow:auto;color:#222'; document.body.appendChild(el); const P = game.profiles || window.profiles; renderDashboard(el, P, { onClose() {}, onChanged() {} }); });
const dash = await page.evaluate(() => { const el = document.querySelector('#testdash .plog'); return el ? el.textContent : ''; });
ok(/trouble spot/.test(dash) && /Walked away/.test(dash), 'parent dashboard: Play log with trouble spots');
await page.evaluate(() => document.querySelector('#testdash .plog')?.scrollIntoView());
await page.screenshot({ path: '/tmp/claude-1000/-home-hetuu/3d982bf8-69cb-494d-811a-82d1700f7fa7/scratchpad/playlog-dash.png' });
console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no page errors');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
await b.close();
