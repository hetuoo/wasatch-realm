// The reward loop + Skye's momentum, end to end, as a brand-new player.  node tools/flow10.mjs <outdir>   (vite :5199)
//   first minute: hook -> Chapter 1 -> welcome chest -> hat on Skye -> feather piece -> Skye counts down and leads on by herself
//   lessons: combo, Lesson Complete (streak starts), daily quest chest; quest steps -> auto-continue
//   end of day: Trail -> Trail chest + Chapter 2 + day wrap; streak shields; Sticker Book; parent switch for auto-continue
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|api\/(tts|ai)|Failed to load resource/.test(m.text())) errs.push('[console] ' + m.text()); });
const ev = (fn, a) => page.evaluate(fn, a);
const wait = (ms) => page.waitForTimeout(ms);
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const until = (fn, a, ms = 20000) => page.waitForFunction(fn, a, { timeout: ms });
let fails = 0;
const check = (name, ok, info = '') => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', name, info); };
const ui = () => ev(() => game.sparkUI.cur?.type || null);

await page.goto('http://localhost:5199/?auto=1&fresh=1');
await until(() => window.game && window.game.started, null, 120000);
await ev(() => { game.profile.settings.voices = false; });   // fast test: no audio waits

// ---------- 1. the first minute
await until(() => document.querySelector('#skye-bubble.on button'), null, 15000);
check('Skye opens with a secret (hook)', await ev(() => /secret/i.test(document.querySelector('#skye-bubble').textContent)));
await ev(() => document.querySelector('#skye-bubble button').click());
await until(() => game.sparkUI.cur?.type === 'story');
check('Chapter 1 opens', await ev(() => document.querySelector('.st-t').textContent.includes('Lake Glowed')));
await shot('s1_story');
let pages = 0;
while (await ev(() => game.sparkUI.cur?.type === 'story' && !document.querySelector('.st-end'))) {
  await until(() => !document.querySelector('#spark .sp-go').disabled, null, 15000);
  await page.keyboard.press('Space'); pages++; await wait(120);
}
check('read all pages with Space', pages === 8, `${pages} pages`);
await shot('s2_tobecontinued');
check('ends on "to be continued" with a feather hunt', await ev(() => /feather/i.test(document.querySelector('.st-end .sp-go').textContent)));
await ev(() => document.querySelector('.st-end .sp-go').click());
await until(() => game.sparkUI.cur?.type === 'chest');
check('welcome chest follows', await ev(() => game.sparkUI.cur.kind === 'welcome'));
await ev(() => document.querySelector('.chestbox').click());
await until(() => getComputedStyle(document.querySelector('#spark .sp-go')).visibility === 'visible', null, 8000);
await shot('s3_chest');
const loot = await ev(() => [...document.querySelectorAll('.loot .lt b')].map((b) => b.textContent));
check('welcome chest: coins, hat, sticker, shield', loot.length >= 4, JSON.stringify(loot));
await ev(() => document.querySelector('.loot .wear')?.click());
check('Skye wears the party hat', await ev(() => game.spark.S.hats.on === 'party' && !!game.guide.bird.hat));
await page.keyboard.press('Enter'); await wait(400);
check('Skye leads to the feather piece', await ev(() => game.guide.target?.why === 'clue'), await ev(() => game.guide.target?.text));
check('feather beacon is in the world', await ev(() => !!game.spark.beacon));
// walk "into" the feather
await ev(() => { const c = game.spark.beacon.clue; game.controller.teleport(c.x, c.z); });
await until(() => game.sparkUI.cur?.type === 'piece', null, 8000);
check('piece found -> celebration', await ev(() => game.spark.S.story.found.includes(1) && !!game.spark.S.stickers.feather1));
check('tells how to unlock Chapter 2', await ev(() => /Trail/.test(document.querySelector('#spark').textContent)));
await shot('s4_piece');
await page.keyboard.press('Space');

// ---------- 2. MOMENTUM: Skye counts down and moves on by herself
await until(() => document.querySelector('#nextcard.counting'), null, 8000);
check('Next card counts down 3-2-1', true, await ev(() => document.querySelector('#nextcard .nt').textContent));
await shot('s5_countdown');
await until(() => !document.querySelector('#nextcard.counting') && game.guide.target, null, 8000);
check('…then Skye leads on (tutorial: Wren)', await ev(() => game.guide.target?.why === 'tutorial'), await ev(() => game.guide.target?.text));

// quest step finishes -> she moves on without being asked
await ev(() => { game.quests.start('first_steps'); });
await wait(300);
await ev(() => { game.guide.stopLeading(); game.guide.go(game.guide.next()); });
const t1 = await ev(() => game.guide.target?.text);
await ev(() => { for (let i = 0; i < 3; i++) { game.player.add('logs_pine', 1); game.events.dispatchEvent(new CustomEvent('gather', { detail: { skill: 'woodcutting', item: 'logs_pine', type: 'pine' } })); } });
check('daily quest "Chop 3 logs" done', await ev(() => game.spark.S.dq.list.find((q) => q.id === 'logs')?.done));
// the quest chest comes first; Skye waits behind it
await until(() => game.sparkUI.cur?.type === 'chest', null, 5000).catch(() => {});
check('quest chest shows, Skye waits', (await ui()) === 'chest' && await ev(() => !game.guide.cd));
await ev(() => document.querySelector('.chestbox').click()); await wait(1800); await page.keyboard.press('Enter');
// next step is a how-to tip (light a fire from the pack): she just says it
await until(() => /fire/i.test(document.querySelector('#skye-bubble.on')?.textContent || ''), null, 8000).catch(() => {});
check('step done -> Skye moves on to the next step by herself', await ev(() => /fire/i.test(document.querySelector('#skye-bubble').textContent)), t1);
// light the fire -> next step (mine copper) is a place -> countdown -> she flies there
await ev(() => game.events.dispatchEvent(new CustomEvent('craft', { detail: { item: 'fire', skill: 'firemaking', count: 1 } })));
await until(() => document.querySelector('#nextcard.counting'), null, 8000).catch(() => {});
const counting = await ev(() => !!document.querySelector('#nextcard.counting'));
await until(() => !document.querySelector('#nextcard.counting'), null, 8000).catch(() => {});
const t2 = await ev(() => game.guide.target?.text);
check('fire lit -> countdown -> leads to copper', counting && /copper/i.test(t2 || ''), t2);

// "Not now" pauses her
await ev(() => { game.guide.stopLeading(); game.guide.momentum(0.1); });
await until(() => document.querySelector('#nextcard .later'), null, 5000);
await ev(() => document.querySelector('#nextcard .later').click());
await wait(4500);
check('"Not now" stops the countdown', await ev(() => !game.guide.target && !game.guide.cd));

// ---------- 3. a lesson: combo, Lesson Complete, streak starts, daily quest chest
async function answerAll() {
  while (await ev(() => game.challenge.open)) {
    await until(() => !game.challenge.cur || game.challenge.cur.revealed !== false, null, 15000).catch(() => {});
    await ev(() => { const c = game.challenge.cur; if (c && !c.solved) { const a = c.it.answer; game.challenge.submit(a.type === 'choice' ? a.correct : a.value); } });
    await wait(150);
    if (await ev(() => game.challenge.cur?.useProof && !game.challenge.cur.solved)) await ev(() => document.querySelector(`.ch-visual .s[data-s="${game.challenge.cur.ev.sentences[0]}"]`)?.click());
    await wait(150);
    await ev(() => document.querySelector('#challenge .ch-foot .next')?.click());
    await wait(150);
  }
}
await ev(() => game.guide.quiz('math'));
await until(() => game.challenge.open);
await until(() => game.challenge.cur.revealed !== false, null, 15000).catch(() => {});
await ev(() => { const a = game.challenge.cur.it.answer; game.challenge.submit(a.type === 'choice' ? a.correct : a.value); });
await wait(200); await ev(() => document.querySelector('#challenge .ch-foot .next')?.click()); await wait(200);
await until(() => game.challenge.cur.revealed !== false, null, 15000).catch(() => {});
await ev(() => { const a = game.challenge.cur.it.answer; game.challenge.submit(a.type === 'choice' ? a.correct : a.value); });
await wait(250);
check('combo badge in the card at 2 in a row', await ev(() => document.querySelector('.ch-head .combo.on')?.textContent.includes('2')));
await shot('s6_combo');
await answerAll();
await until(() => game.sparkUI.cur?.type === 'lesson', null, 8000);
await wait(2600);
await shot('s7_lesson');
check('Lesson Complete shows XP, accuracy, combo, coins', await ev(() => document.querySelectorAll('.lc-tiles .tile').length === 4 && +document.querySelector('.tile.xp b').textContent > 0));
check('first lesson of the day starts the streak', await ev(() => game.spark.S.streak.n === 1 && !!document.querySelector('.lc-streak')));
check('combo 3 paid a bonus', await ev(() => game.spark.S.bestCombo >= 3));
await page.keyboard.press('Space');
await wait(400);
// a second quiz finishes "Get 5 right" -> quest chest after the lesson screen
await ev(() => game.guide.quiz('math')); await until(() => game.challenge.open); await answerAll();
await until(() => game.sparkUI.cur?.type === 'lesson', null, 8000);
check('no second streak tick today', await ev(() => !document.querySelector('.lc-streak') && game.spark.S.streak.n === 1));
await page.keyboard.press('Space');
await until(() => game.sparkUI.cur?.type === 'chest', null, 6000).catch(() => {});
check('"Get 5 right" quest chest', await ev(() => game.sparkUI.cur?.type === 'chest' && game.spark.S.dq.list.find((q) => q.id === 'right').done));
if (await ui() === 'chest') { await ev(() => document.querySelector('.chestbox').click()); await wait(1800); await page.keyboard.press('Enter'); }
await wait(400);
check('HUD bar shows streak + quests', await ev(() => document.querySelector('#sparkbar .flame.lit b')?.textContent === '1' && document.querySelectorAll('#sparkbar .q').length === 3));

// ---------- 4. end of the day: Trail -> treasure, Chapter 2, day wrap
await ev(() => { const d = game.learner.day(); for (const s of ['math', 'reading', 'science', 'social']) d.c[s] = game.learner.dailyGoal(); game.world.checkTrail(); });
const seen = [];
for (let i = 0; i < 6; i++) {
  await until(() => game.sparkUI.cur, null, 4000).catch(() => {});
  const t = await ui(); if (!t) break;
  seen.push(t);
  if (t === 'chest') { await ev(() => document.querySelector('.chestbox').click()); await wait(1800); if (seen.filter((x) => x === 'chest').length === 1) await shot('s8_trailchest'); await page.keyboard.press('Enter'); }
  else if (t === 'chapter') { await shot('s9_chapter'); await ev(() => document.querySelector('#spark .sp-esc').click()); }
  else if (t === 'dayDone') { await wait(500); await shot('s10_daydone'); await page.keyboard.press('Enter'); }
  else await page.keyboard.press('Enter');
  await wait(400);
}
check('Trail -> chest, Chapter 2, day wrap (in that order)', seen.join(',') === 'chest,chapter,dayDone', seen.join(','));
check('Chapter 2 unlocked, only one per day', await ev(() => game.spark.S.story.ch === 2 && game.spark.maybeUnlock() === false));
check('Skye offers Chapter 2 next', await ev(() => game.guide.next().kind === 'story'));

// ---------- 5. streak rules
const st = await ev(() => {
  const sp = game.spark, S = sp.S.streak, k = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const save = { ...S };
  const r = {};
  Object.assign(S, { n: 5, last: k(2), shields: 1 }); r.shield = sp.tickStreak();
  Object.assign(S, { n: 5, last: k(3), shields: 1 }); r.lost = sp.tickStreak();
  Object.assign(S, { n: 2, last: k(1), shields: 0 }); r.gift = sp.tickStreak();
  Object.assign(S, save);
  return r;
});
check('missed 1 day + shield -> streak kept', st.shield.n === 6 && st.shield.used === 1);
check('missed 2 days, 1 shield -> starts over gently', st.lost.n === 1 && st.lost.lost === 5);
check('3-day streak -> flower crown for Skye', st.gift.n === 3 && st.gift.gifts.some((g) => g.id === 'flower'));

// ---------- 6. Sticker Book
await page.keyboard.press('KeyB'); await wait(300);
check('B opens the Sticker Book', (await ui()) === 'book');
await ev(() => document.querySelector('.stk[data-s]')?.click()); await wait(200);
check('tapping a sticker shows its fact', await ev(() => document.querySelector('.bk-fact.on')?.textContent.length > 20));
await shot('s11_book');
await ev(() => document.querySelector('.bk-tabs button[data-t="hats"]').click()); await wait(200);
await shot('s12_hats');
await ev(() => document.querySelector('.bk-tabs button[data-t="story"]').click()); await wait(200);
check('story tab: chapter 2 is new', await ev(() => /NEW/.test(document.querySelector('.chap[data-c="1"]')?.textContent || '')));
await ev(() => document.querySelector('.bk-tabs button[data-t="quests"]').click()); await wait(200);
await shot('s13_quests');
await page.keyboard.press('Escape'); await wait(300);
check('Esc closes it', !(await ui()));

// ---------- 7. parents can turn auto-continue off
await ev(() => { game.profile.settings.autoNext = false; game.guide.stopLeading(); game.guide.momentum(0.1); });
await wait(1500);
check('auto-continue off -> no countdown', await ev(() => !game.guide.cd && !document.querySelector('#nextcard.counting')));

console.log(fails ? `${fails} FAILED` : 'ALL PASS', '| ERRORS:', errs.length ? '\n' + errs.join('\n') : 'none');
await browser.close();
process.exit(fails ? 1 : 0);
