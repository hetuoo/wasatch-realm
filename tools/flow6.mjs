// Skye + voices: node tools/flow6.mjs <outdir>   (needs vite :5199, ai server :8787 and voices :8788)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
const errs = [], tts = [];
page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
page.on('request', (r) => { if (r.url().includes('/api/tts') || r.url().includes('/voices/v')) tts.push(r.url().replace(/.*\//, '')); });
const ev = (fn, arg) => page.evaluate(fn, arg);
const wait = (ms) => page.waitForTimeout(ms);
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
await page.goto('http://localhost:5199/?auto=1&fresh=1');
await page.waitForFunction(() => window.game && window.game.started, null, { timeout: 120000 });
await wait(2500);
console.log('server: ai', await ev(() => game.ai.enabled), 'voices live', await ev(() => game.voice.live));
await wait(2500);
console.log('greeting:', await ev(() => document.querySelector('#skye-bubble').textContent));
await shot('s1_greet');
// "Show me the way"
await ev(() => document.querySelector('#skye-bubble .bb button')?.click());
await wait(1500);
console.log('target:', await ev(() => game.guide.target && { kind: game.guide.target.kind, text: game.guide.target.text }), 'objective:', await ev(() => game.quests.objective()?.title + ' / ' + game.quests.objective()?.text));
await ev(() => { game.controller.distTarget = 9; game.controller.pitch = 0.25; });
await wait(1500); await shot('s2_lead');
console.log('bird ahead of player by', await ev(() => game.guide.pos.distanceTo(game.controller.pos).toFixed(1)));
// walk there instantly and check arrival line
await ev(() => { const t = game.guide.targetPos(); if (t) game.controller.teleport(t.x + 2, t.z + 2); });
await wait(1500);
console.log('arrival:', await ev(() => document.querySelector('#skye-bubble').textContent));
// chat
await ev(() => game.guide.toggleChat(true));
await wait(300);
for (const q of ['How am I doing today?', 'how do I catch fish?', 'tell me a joke about bees']) {
  await page.fill('#skye-chat input', q); await page.press('#skye-chat input', 'Enter');
  await wait(1200);
  console.log(`Q: ${q}\n   A: ${await ev(() => game.guide.hist[game.guide.hist.length - 1].text)}`);
}
await shot('s3_chat');
await wait(2000);
console.log('quiz opened by AI action?', await ev(() => game.challenge.open), await ev(() => document.querySelector('.ch-head .src')?.textContent));
// after-challenge suggestion
if (await ev(() => game.challenge.open)) {
  for (let i = 0; i < 3; i++) {
    await ev(() => { const a = game.challenge.cur.it.answer; if (a.type === 'choice') document.querySelector(`.choices button[data-k="${a.correct}"]`).click(); else if (a.type === 'number') { for (const d of String(a.value)) document.querySelector(`.pad button[data-k="${d}"]`).click(); document.querySelector('.pad button.ok').click(); } else { let v = a.value; for (const [c, n] of [['quarter', 25], ['dime', 10], ['nickel', 5], ['penny', 1]]) while (v >= n) { document.querySelector(`.coinbtns button[data-c="${c}"]`).click(); v -= n; } document.querySelector('.coinact .ok').click(); } });
    await wait(300); await ev(() => document.querySelector('.ch-foot .next')?.click()); await wait(300);
  }
}
await wait(2200);
console.log('after quiz Skye says:', await ev(() => document.querySelector('#skye-bubble').textContent));
await shot('s4_after');
// NPC voice
await ev(() => { const w = game.npcs.byId.ingrid; game.controller.teleport(w.pos.x + 1.4, w.pos.z + 1.2); game.dialogue.open(w); });
await wait(4000);
console.log('ingrid speaking?', await ev(() => game.voice.speaking), '| tts requests so far:', tts.length, tts.slice(0, 6));
console.log('ERRORS:\n' + (errs.join('\n') || 'none'));
await browser.close();
