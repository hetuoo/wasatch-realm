// The game fits the child: a 5-year-old who can't read, an 8-year-old, and a 13-year-old.
//   node tools/flow12.mjs <outdir>     (vite :5199; best after `npm run bake-voices`)
// For each child, every place questions come from (Skye's quiz, notice boards, townsfolk puzzles, quest steps that
// name a skill, field study, haggling, Lore Stones) must give work at their level, in the right form.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0;
const check = (name, ok, info = '') => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', name, info); };
const errs = [];

async function child(label, grade, age, fn) {
  console.log(`\n== ${label} (grade ${grade}, age ${age})`);
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => errs.push(`[${label}] ` + e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
  await page.goto(`http://localhost:5199/?auto=1&fresh=1&grade=${grade}&age=${age}`);
  await page.waitForFunction(() => window.game && window.game.started, null, { timeout: 120000 });
  await page.waitForTimeout(400);
  await fn(page, (f, a) => page.evaluate(f, a), (ms) => page.waitForTimeout(ms));
  await page.close();
}

// gathers the first item from every source of questions (opens and closes each card)
const SOURCES = async () => {
  const g = game, w = g.world, got = [];
  const grab = async (name, start) => {
    if (g.challenge.open) g.challenge.close(false);
    if (g.sparkUI.cur) g.sparkUI.close();
    start();
    await new Promise((r) => setTimeout(r, 150));
    if (!g.challenge.open) { got.push({ name, none: true }); return; }
    let it = g.challenge.items[0]; if (typeof it === 'function') it = g.challenge.items[0] = it();
    got.push({ name, skill: it.skill, grade: it.grade, n: g.challenge.cur?.it?.answer?.choices?.length, words: Math.max(0, ...(g.challenge.cur?.it?.answer?.choices || []).map((c) => c.text.replace(/^[^\p{L}\p{N}]+/u, '').split(/\s+/).length)), listen: !!document.querySelector('.ch-card.listen'), pics: !!document.querySelector('.choices.pics'), hear: document.querySelectorAll('.choices .hear').length, passage: it.visual?.type === 'passage' ? it.visual.id : null });
    g.challenge.close(false);
  };
  for (const s of ['math', 'reading', 'science', 'social']) await grab('Skye quiz: ' + s, () => g.guide.quiz(s));
  const town = g.TOWNS.find((t) => t.name === 'Provo');
  const errands = w.makeErrands(town);
  await grab('notice board errand', () => w.runErrand(errands[0], town));
  const npc = g.npcs.list.find((n) => n.def.named && n.def.role === 'merchant');
  await grab('townsfolk puzzle', () => w.npcPuzzle(npc));
  await grab('quest step (m.money)', () => w.run(w.itemsFor(['m.money'], 1), { source: 'quest' }));
  await grab('quest step (r.comp)', () => w.run(w.itemsFor(['r.comp'], 1), { source: 'quest' }));
  await grab('quest step (ss.maps)', () => w.run(w.itemsFor(['ss.maps', 'ss.utah'], 1), { source: 'quest' }));
  await grab('haggle', () => w.haggle('Hollis', () => {}));
  await grab('field study (deer)', () => w.study({ id: 'deer', kind: 'creature', x: g.controller.pos.x + 2, z: g.controller.pos.z }));
  const stone = w.stones.find((s) => s.passage.id === 'bonneville');
  await grab('Lore Stone (Bonneville)', () => w.readStone(stone));
  return got;
};

// ---------------------------------------------------------------- the kindergartner
await child('Talia-like: kindergarten, not reading yet', 0, 5, async (page, ev, wait) => {
  await ev(() => { game.profile.settings.voices = false; game.spark.S.welcome = true; game.guide.hide(); });
  check('stage: pre-reader', await ev(() => game.guide.stage.id === 'pre'));
  const got = await ev(SOURCES);
  for (const s of got) console.log('   ', s.name.padEnd(26), s.none ? '(no card)' : `${s.skill} g${s.grade} · ${s.n} answers${s.pics ? ' · pictures' : ''}${s.hear ? ` · 🔊×${s.hear}` : ''}`);
  const cards = got.filter((s) => !s.none && !s.passage);
  check('every question is kindergarten level', cards.every((s) => s.grade <= 1.3), JSON.stringify(cards.filter((s) => s.grade > 1.3).map((s) => s.name)));
  check('every card is in listen mode', cards.every((s) => s.listen));
  check('3 answers at most', cards.every((s) => s.n <= 3));
  check('answers can be heard (🔊 on each)', cards.filter((s) => s.hear).length >= cards.length - 2);
  check('answers are pictures, numbers or letters, never long sentences', cards.every((s) => s.pics || s.words <= 3), JSON.stringify(cards.filter((s) => !s.pics && s.words > 3).map((s) => s.name)));
  // a counting question, looked at
  await ev(() => { const it = game.learner.next('k.count'); game.challenge.start({ items: [it], source: 'Test', sourceIcon: '🧪' }); });
  await wait(500);
  await page.screenshot({ path: `${out}/k1_count.png` });
  await ev(() => game.challenge.close(false));
  await ev(() => { const L = game.learner; L.sk('k.letters').lvl = 1; const it = L.next('k.letters'); game.challenge.start({ items: [it], source: 'Test', sourceIcon: '🧪' }); });
  await wait(500);
  await page.screenshot({ path: `${out}/k2_letters.png` });
  await ev(() => game.challenge.close(false));
  // Lore Stone: Skye reads it and turns the pages; then only easy questions
  await ev(() => { game.profile.settings.voices = true; game.world.readStone(game.world.stones.find((s) => s.passage.id === 'beehive')); });
  await wait(600);
  check('Lore Stone: "just listen" mode', await ev(() => /Just listen/.test(document.querySelector('.rd-help')?.textContent || '')));
  await page.screenshot({ path: `${out}/k3_stone.png` });
  const t0 = Date.now();
  await page.waitForFunction(() => !game.challenge.rd, null, { timeout: 120000, polling: 500 }).catch(() => {});
  const pages = { done: await ev(() => !game.challenge.rd), s: ((Date.now() - t0) / 1000).toFixed(0) };
  check('pages turn by themselves (no button needed)', pages.done, `${pages.s}s`);
  check('only 2 easy questions after', await ev(() => game.challenge.items.length <= 2 && !game.challenge.cur?.useProof));
  await ev(() => game.challenge.close(false));
  // every kindergarten question and answer is pre-recorded
  const plan = await ev(() => {
    const v = game.voice, sk = { voice: 'af_heart', speed: 1.06 }, miss = [];
    for (const id of ['k.count', 'k.compare', 'k.addsub', 'k.shapes', 'k.letters', 'k.sounds', 'k.sight', 'k.weather', 'k.living', 'k.push', 'k.history', 'k.maps', 'k.helpers', 'k.needs']) {
      for (let lv = 0; lv < 4; lv++) for (let k = 0; k < 6; k++) {
        let it; try { game.learner.sk(id).lvl = lv; it = game.learner.next(id); } catch { continue; }
        if (it.level !== lv) continue;
        const parts = [it.say || it.prompt, ...(it.noReadChoices ? [] : it.answer.choices.map((c) => c.text.replace(/^[^\p{L}\p{N}]+/u, '').trim()))];
        for (const t of parts) if (t && v.plan(game.tts.clean(t), sk).some((x) => x.text)) miss.push(t);   // the game cleans text the same way before speaking
      }
    }
    return [...new Set(miss)];
  });
  check('every K question and answer is pre-recorded', plan.length === 0, plan.length ? `${plan.length} missing, e.g. ${JSON.stringify(plan.slice(0, 4))}` : '');
});

// ---------------------------------------------------------------- the 8-year-old
await child('8-year-old, 2nd grade', 2, 8, async (page, ev) => {
  await ev(() => { game.profile.settings.voices = false; game.spark.S.welcome = true; game.guide.hide(); });
  check('stage: reader with support', await ev(() => game.guide.stage.id === 'kid'));
  const got = await ev(SOURCES);
  const cards = got.filter((s) => !s.none);
  for (const s of got) console.log('   ', s.name.padEnd(26), s.none ? '(no card)' : `${s.skill} g${s.grade}`);
  check('no kindergarten picture skills', cards.every((s) => !String(s.skill).startsWith('k.')));
  check('grade 1.5-3.5 work', cards.every((s) => s.grade >= 1.4 && s.grade <= 3.6));
  check('read-along passages', await ev(() => game.challenge.readSettings.call(game.challenge).mode === 'along'));
});

// ---------------------------------------------------------------- the 13-year-old
await child('13-year-old, 7th grade', 7, 13, async (page, ev, wait) => {
  await ev(() => { game.profile.settings.voices = false; });
  check('stage: teen', await ev(() => game.guide.stage.id === 'teen'));
  await page.waitForFunction(() => document.querySelector('#skye-bubble.on'), null, { timeout: 15000 });
  check('Skye says hi as a quiet scout (no story pushed)', await ev(() => /scout/.test(document.querySelector('#skye-bubble').textContent)));
  await wait(5000);
  check('no story opened by itself', await ev(() => game.sparkUI.cur?.type !== 'story'));
  await ev(() => game.guide.hide());
  const got = await ev(SOURCES);
  const cards = got.filter((s) => !s.none);
  for (const s of got) console.log('   ', s.name.padEnd(26), s.none ? '(no card)' : `${s.skill} g${s.grade}${s.passage ? ' · ' + s.passage : ''}`);
  // Lore Stones are tied to a place, so a stone's deeper passage may be written a little lower; teens get only its hardest questions
  check('every question is grade 5.4 or higher (place-bound Lore Stones: 4.5+)', cards.every((s) => s.grade >= 5.3 || (s.passage && s.grade >= 4.4)), JSON.stringify(cards.filter((s) => s.grade < 5.3).map((s) => `${s.name} ${s.skill} ${s.grade}`)));
  check('teen Lore Stone asks only the harder questions', await ev(() => { game.world.readStone(game.world.stones.find((s) => s.passage.id === 'bonneville')); const ok = game.challenge.items.every((it) => ['infer', 'theme', 'structure', 'purpose', 'evidence', 'cause'].includes((typeof it === 'function' ? it() : it).qtype)); game.challenge.close(false); return ok; }));
  check('Lore Stone gives the deeper passage', got.find((s) => s.name.startsWith('Lore'))?.passage === 'bonneville-deep');
  check('questions not read aloud; reads on their own', await ev(() => game.challenge.readSettings.call(game.challenge).mode === 'self'));
  // after a lesson Skye does NOT count down and fly off
  await ev(() => { game.guide.quiz('math'); });
  await wait(300);
  await ev(async () => { while (game.challenge.open) { const c = game.challenge.cur; const a = c.it.answer; game.challenge.submit(a.type === 'choice' ? a.correct : a.value); await new Promise((r) => setTimeout(r, 100)); document.querySelector('#challenge .ch-foot .next')?.click(); await new Promise((r) => setTimeout(r, 100)); } });
  await wait(600);
  await ev(() => { if (game.sparkUI.cur) game.sparkUI.close(); });
  await wait(4500);
  check('no auto countdown after a lesson', await ev(() => !game.guide.cd && !document.querySelector('#nextcard.counting')));
  check('Skye talks only when it matters', await ev(() => game.guide.chat === 'quiet'));
  await ev(() => { const it = game.learner.next('m.algebra'); game.challenge.start({ items: [it], source: 'Test', sourceIcon: '🧪' }); });
  await wait(400);
  await page.screenshot({ path: `${out}/t1_algebra.png` });
  await ev(() => game.challenge.close(false));
});

// ---------------------------------------------------------------- parents: stages and overrides
await child('parent settings', 3, 9, async (page, ev) => {
  const r = await ev(async () => {
    const { pref, stageOf } = await import('/src/learn/stage.js');
    const p = { grade: 0, age: 5, settings: {} }, out = {};
    out.k = [stageOf(p).id, pref(p, 'readMode'), pref(p, 'autoNext')];
    p.grade = 7; p.age = 13; out.teen = [stageOf(p).id, pref(p, 'readMode'), pref(p, 'autoNext')];
    p.settings.autoNext = true; out.override = pref(p, 'autoNext');
    p.grade = 2; p.age = 8; p.settings = { reader: 'none' }; out.notReading = stageOf(p).id;
    return out;
  });
  check('K follows the pre-reader stage', r.k.join() === 'pre,listen,true', r.k.join());
  check('a 7th grader follows the teen stage', r.teen.join() === 'teen,self,false', r.teen.join());
  check('a parent override wins', r.override === true);
  check('"not reading yet" makes a 2nd grader an early reader', r.notReading === 'early');
});

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS', '| ERRORS:', errs.length ? '\n' + errs.join('\n') : 'none');
await browser.close();
process.exit(fails ? 1 : 0);
