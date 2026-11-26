// "Lead me" + Study Time + Whisper push-to-talk:  node tools/flow7.mjs <outdir> <fake-mic.wav>
// needs vite :5199 and `NPC_MOCK=1 node server/ai-proxy.mjs --voices` (Kokoro + Whisper)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.', mic = process.argv[3];
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required',
    '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', ...(mic ? [`--use-file-for-fake-audio-capture=${mic}`] : [])],
});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 }, permissions: ['microphone'] });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
const ev = (fn, arg) => page.evaluate(fn, arg);
const wait = (ms) => page.waitForTimeout(ms);
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const next = () => ev(() => document.querySelector('#nextcard')?.innerText.replace(/\s+/g, ' '));
await page.goto('http://localhost:5199/?auto=1&fresh=1');
await page.waitForFunction(() => window.game && window.game.started, null, { timeout: 120000 });
await wait(5000);
console.log('1 fresh player, Next card:', await next());
console.log('  greeting:', await ev(() => document.querySelector('#skye-bubble').innerText.replace(/\s+/g, ' ')));
await shot('n1_fresh');
await page.keyboard.press('KeyN');
await wait(1200);
console.log('2 pressed N -> leading to:', await ev(() => game.guide.target?.text), '| tracker:', await ev(() => document.querySelector('#tracker')?.innerText.replace(/\s+/g, ' ')));
// finish the tutorial instantly
await ev(() => { game.quests.state.first_steps = { status: 'done', step: 99, progress: 0 }; game.guide.stopLeading(); game.guide.nextT = 0; });
await wait(3600);
console.log('3 after tutorial, Next card:', await next());
for (let i = 0; i < 3; i++) {
  await ev((k) => game.guide.leadNext(k === 2 ? { other: true } : {}), i);
  await wait(400);
  console.log(`  lead ${i}:`, await ev(() => { const t = game.guide.target; return t ? `${t.kind} | ${t.text} | ${Math.round(Math.hypot(t.x - game.controller.pos.x, t.z - game.controller.pos.z))}u` : 'no target (quiz/tip): ' + document.querySelector('#skye-bubble').innerText; }));
  if (await ev(() => game.challenge.open)) await ev(() => game.challenge.close(false));
}
await ev(() => { game.controller.distTarget = 10; game.controller.pitch = 0.3; });
await wait(1500); await shot('n2_leading');
// questTarget coverage: every quest's first step resolves to something
console.log('4 quest step targets:', await ev(() => {
  const Q = game.quests, bad = [];
  let checked = 0;
  for (const q of Q.all()) q.steps.forEach((st, i) => {
    const saved = Q.state[q.id];
    Q.state[q.id] = { status: 'active', step: i, progress: 0 };
    checked++;
    const t = game.guide.questTarget(q.id);
    if (!t) bad.push(`${q.id}#${i}:${st.type}`);
    if (saved) Q.state[q.id] = saved; else delete Q.state[q.id];
  });
  return { checked, unresolved: bad };
}));
// voice: hold V with the fake microphone
if (mic) {
  await ev(() => game.guide.stopLeading());
  await page.keyboard.down('KeyV');
  await wait(400);
  console.log('5 listening?', await ev(() => game.ears.listening), 'whisper?', await ev(() => game.ears.whisper));
  await wait(3200);
  await page.keyboard.up('KeyV');
  await page.waitForFunction(() => !game.ears.listening, null, { timeout: 20000 }).catch(() => {});
  await wait(800);
  console.log('  heard:', await ev(() => game.guide.hist.filter((h) => h.role === 'kid').slice(-1)[0]?.text), '| leading:', await ev(() => game.guide.target?.text || null));
}
// Study Time
await ev(() => {
  Object.assign(game.profile.settings, { studyMode: 'daily', unlockTrail: true, unlockMinutes: 0 });
  game.guide.stopLeading(); game.guide.cool = 0; game.learner.day().unlocked = false;
});
await wait(1500);
console.log('6 Study Time on:', await ev(() => game.guide.study()), '\n  bar:', await ev(() => document.querySelector('#studybar').innerText.replace(/\s+/g, ' ')));
console.log('  auto-leading to:', await ev(() => game.guide.target?.text || document.querySelector('#skye-bubble').innerText));
await shot('n3_study');
console.log('  gather blocked?', await ev(() => { game.guide.stopLeading(); return game.guide.blocks('gather'); }), '| Skye says:', await ev(() => document.querySelector('#skye-bubble').innerText.split('\n')[0]));
console.log('  "can I go play?" ->', await ev(() => game.guide.localAnswer('can I go play now?').reply));
// meet the goals -> unlock
await ev(() => { const d = game.learner.day(); for (const s of ['math', 'reading', 'science', 'social']) d.c[s] = 99; });
await wait(2500);
console.log('7 after Trail:', await ev(() => game.guide.study()), '| bar:', await ev(() => document.querySelector('#studybar').innerText.replace(/\s+/g, ' ')));
console.log('  gather blocked now?', await ev(() => game.guide.blocks('gather')), '| Skye:', await ev(() => document.querySelector('#skye-bubble').innerText.split('\n')[0]));
await shot('n4_unlocked');
console.log('ERRORS:\n' + (errs.join('\n') || 'none'));
await browser.close();
