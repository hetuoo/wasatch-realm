// Close reading at a Lore Stone: read-first, think, prove it, look back.  node tools/flow9.mjs <outdir>
// needs vite :5199 (+ optional `NPC_MOCK=1 node server/ai-proxy.mjs` with a Kokoro server for live voices)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
const ev = (fn, a) => page.evaluate(fn, a);
const wait = (ms) => page.waitForTimeout(ms);
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
let fails = 0;
const check = (name, ok, info = '') => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', name, info); };

await page.goto('http://localhost:5199/?auto=1&fresh=1');
await page.waitForFunction(() => window.game && window.game.started, null, { timeout: 120000 });
await wait(2500);
await ev(() => { game.guide.hide(); game.guide.cool = 9999; game.profile.settings.readMode = 'along'; });
console.log('voice: live', await ev(() => game.voice.live), '| baked lines', await ev(() => Object.keys(game.voice.manifest).length));

// ---------- 1. READ FIRST
await ev(() => game.world.readStone(game.world.stones.find((s) => s.passage.id === 'beehive')));
await wait(400);
check('opens on the passage, no question yet', await ev(() => !!document.querySelector('.ch-card.reading') && !document.querySelector('.choices')));
check('page can not be turned yet', await ev(() => document.querySelector('.turn').disabled));
await page.keyboard.press('Enter'); await wait(200);
check('Enter does not skip ahead', await ev(() => game.challenge.rd?.page === 0));
let lit = 0;
const t0 = Date.now();
for (let i = 0; i < 160 && (await ev(() => document.querySelector('.turn')?.disabled)); i++) {
  if (await ev(() => !!document.querySelector('.rd-page .w.on'))) { lit++; if (lit === 3) await shot('r1_read_along'); }
  await wait(250);
}
check('words light up while read aloud', lit > 3, `(${lit} samples)`);
check('page unlocks after it was read', await ev(() => !document.querySelector('.turn').disabled), `${((Date.now() - t0) / 1000).toFixed(1)}s`);
// remaining pages: switch to "read myself" to test the timer gate
await ev(() => { game.challenge.rd.mode = 'self'; });
while (await ev(() => !!game.challenge.rd)) {
  await ev(() => game.challenge.turnPage());
  await wait(150);
  if (!(await ev(() => !!game.challenge.rd))) break;
  const ms = await ev(() => parseFloat(getComputedStyle(document.querySelector('.turn')).getPropertyValue('--t')) || 0);
  const ts = Date.now();
  await page.waitForFunction(() => !document.querySelector('.turn')?.disabled, null, { timeout: 60000 });
  console.log(`  self-read page gate: ${((Date.now() - ts) / 1000).toFixed(1)}s (expected ${(ms / 1000).toFixed(1)}s)`);
}

// ---------- 2. THINK
check('question shown, answers hidden while it is read', await ev(() => !!document.querySelector('.answer.thinking .think')));
await shot('r2_think');
await page.waitForFunction(() => game.challenge.cur?.revealed, null, { timeout: 40000 });
check('answers appear after the question', await ev(() => !document.querySelector('.answer.thinking')));

// ---------- 3. a rushed wrong guess + a sentence that isn't proof -> look back
const info = await ev(() => { const c = game.challenge.cur; return { right: c.it.answer.correct, n: c.it.answer.choices.length, ev: c.ev?.sentences, q: c.it.prompt }; });
console.log('  Q:', info.q, '| proof sentences', info.ev);
const wrongK = (info.right + 1) % info.n;
await page.keyboard.press(String(wrongK + 1)); await wait(200);
check('choosing asks for proof first (no right/wrong yet)', await ev(() => document.querySelector('.ch-visual').classList.contains('proving') && !document.querySelector('.choices .wrong')));
await shot('r3_prove');
const notEv = await ev(() => game.challenge.cur.st.sentences.find((s) => !game.challenge.cur.ev.sentences.includes(s.i) && s.p !== game.challenge.cur.ev.para).i);
await ev((i) => document.querySelector(`.ch-visual .s[data-s="${i}"]`).click(), notEv); await wait(300);
check('wrong answer -> look back: the right part glows, answers locked', await ev(() => !!document.querySelector('.s.look') && document.querySelector('.answer.locked') && document.querySelector('.choices .wrong')));
check('flagged as rushed', await ev(() => game.challenge.cur.rushed === true));
await shot('r4_lookback');
await page.waitForFunction(() => !game.challenge.cur.locked, null, { timeout: 60000 });
// ---------- right answer, wrong proof, then the real proof
await ev((k) => game.challenge.submit(k), info.right); await wait(150);
await ev((i) => document.querySelector(`.ch-visual .s[data-s="${i}"]`).click(), notEv); await wait(300);
check('right answer + wrong proof -> asks again, not solved', await ev(() => !game.challenge.cur.solved && document.querySelector('.feedback').textContent.includes('doesn’t prove')));
await ev((i) => document.querySelector(`.ch-visual .s[data-s="${i}"]`).click(), info.ev[0]); await wait(300);
check('real proof -> solved', await ev(() => game.challenge.cur.solved));
const log1 = await ev(() => game.learner.s.log.at(-1));
check('log: rushed, proof needed help', log1.r === 1 && log1.pf === 0, JSON.stringify(log1));

// ---------- 4. the rest: careful answers with proof
const coins0 = await ev(() => game.player.coins);
while (await ev(() => game.challenge.open)) {
  await ev(() => document.querySelector('.ch-foot .next')?.click());
  await wait(200);
  if (!(await ev(() => game.challenge.open))) break;
  await page.waitForFunction(() => game.challenge.cur?.revealed, null, { timeout: 40000 });
  await wait(1700);   // a real think
  const c = await ev(() => ({ right: game.challenge.cur.it.answer.correct, ev: game.challenge.cur.ev?.sentences, proof: game.challenge.cur.useProof, q: game.challenge.cur.it.prompt }));
  await ev((k) => game.challenge.submit(k), c.right); await wait(150);
  if (c.proof) { await ev((i) => document.querySelector(`.ch-visual .s[data-s="${i}"]`).click(), c.ev[0]); await wait(250); }
  console.log('  ', c.q, '->', await ev(() => document.querySelector('.feedback b')?.textContent), (await ev(() => game.learner.s.log.at(-1))).pf ?? '(whole-text question)');
  if (c.proof) await shot('r5_proved');
}
check('proof bonus coins paid', (await ev(() => game.player.coins)) > coins0, `+${(await ev(() => game.player.coins)) - coins0}`);
check('no Careful Reader star (first question needed help)', await ev(() => !(game.learner.s.careful || []).includes('beehive')));
check('Codex page added', await ev(() => game.learner.s.codex.includes('beehive')));

// ---------- Careful Reader on a second stone, all proved first tap; "Skip" offered on a re-read
await ev(() => game.world.readStone(game.world.stones.find((s) => s.passage.id === 'beehive')));
await wait(300);
check('already-read passage offers Skip', await ev(() => !!document.querySelector('.rd-foot .skip')));
await ev(() => game.challenge.close(false));
const stone2 = await ev(() => game.world.stones.find((s) => s.passage.id === 'compass') ? 'compass' : game.world.stones.find((s) => s.passage.id !== 'beehive').passage.id);
await ev((id) => { game.profile.settings.readMode = 'self'; game.world.readStone(game.world.stones.find((s) => s.passage.id === id)); }, stone2);
await wait(200);
while (await ev(() => !!game.challenge.rd)) { await page.waitForFunction(() => !document.querySelector('.turn')?.disabled, null, { timeout: 60000 }); await ev(() => game.challenge.turnPage()); await wait(150); }
while (await ev(() => game.challenge.open)) {
  await page.waitForFunction(() => game.challenge.cur?.revealed || game.challenge.cur?.solved, null, { timeout: 40000 });
  if (!(await ev(() => game.challenge.cur.solved))) {
    await wait(1700);
    const c = await ev(() => ({ right: game.challenge.cur.it.answer.correct, ev: game.challenge.cur.ev?.sentences, proof: game.challenge.cur.useProof }));
    await ev((k) => game.challenge.submit(k), c.right); await wait(150);
    if (c.proof) { await ev((i) => document.querySelector(`.ch-visual .s[data-s="${i}"]`).click(), c.ev[0]); await wait(250); }
  }
  await ev(() => document.querySelector('.ch-foot .next')?.click()); await wait(200);
}
check(`Careful Reader star on "${stone2}"`, await ev((id) => (game.learner.s.careful || []).includes(id), stone2));
console.log(fails ? `${fails} FAILED` : 'ALL PASS', '| ERRORS:', errs.join('\n') || 'none');
await browser.close();
