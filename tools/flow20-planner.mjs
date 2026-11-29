// Skye's planner: "Cook 3 meals" with nothing to cook -> she works out what you need and where to get it,
// and once you have it she takes you to the range by herself.
//   node tools/flow20-planner.mjs <outdir>    (vite :5199)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 3).join('\n')));
const ev = (fn, a) => page.evaluate(fn, a);
const wait = (ms) => page.waitForTimeout(ms);
let fails = 0;
const check = (name, ok, info = '') => { if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', name, info); };

await page.goto('http://localhost:5199/?auto=1&fresh=1&town=orem');
await page.waitForFunction(() => window.game && window.game.started, null, { timeout: 120000 });
await ev(() => {
  const g = game;
  g.profile.settings.studyMode = 'off'; g.profile.settings.autoNext = false; g.profile.settings.voices = false;
  g.voice.stop();
  g.sparkUI?.close?.();
  for (const id of ['first_steps']) if (!g.quests.isDone(id)) { g.quests.state[id] = { status: 'done', step: 0, progress: 0 }; }
  // empty pack, a few coins, then take "A Hearty Supper"
  g.player.slots = g.player.slots.map(() => null); g.player.coins = 0; g.player.bank = {};
  g.quests.start('hearty');
  g.guide.stopLeading();
});
await wait(500);
const step = await ev(() => game.quests.curStep('hearty'));
check('quest step is "cook 3 meals"', step?.type === 'craft', step?.text);

// 1. empty pack, no rod: she should NOT send us to the range; she should go for a rod or meat first
let t = await ev(() => { const n = game.guide.questTarget('hearty'); return n && { kind: n.kind, key: n.key, text: n.text, say: n.say }; });
console.log('   plan (empty, no coins):', JSON.stringify(t));
check('empty pack -> not the range', t && !/^station:range/.test(t.key || ''), t?.key);
check('says there is nothing to cook', /anything to cook/.test(t?.say || ''), t?.say);

// 2. with a rod: go fishing (or hunting, whichever is closer)
await ev(() => game.player.add('rod', 1, true));
t = await ev(() => { const n = game.guide.questTarget('hearty'); return n && { kind: n.kind, key: n.key, text: n.text }; });
console.log('   plan (with rod):', JSON.stringify(t));
check('with a rod -> fish or hunt', /^(fish:|hunt:)/.test(t?.key || ''), t?.key);
check('asks for spares because food can burn', /spare/.test(t?.text || '') && /\b[4-9]\b/.test(t?.text || ''), t?.text);

// 2b. the trail card shows the plan as a checklist, and the count ticks up as you catch fish
await ev(() => game.guide.go({ ...game.guide.questTarget('hearty'), why: 'quest' }));
await wait(500);
let card = await ev(() => [...document.querySelectorAll('.tsteps li')].map((li) => li.className + ':' + li.textContent));
console.log('   card:', JSON.stringify(card));
check('checklist: rod done, catch is now, then cook, then return', card.length >= 4 && /done:✔Fishing rod/.test(card[0]) && /^now:▸Catch carp 0\/5/.test(card[1]) && /Cook 3 meals/.test(card[2]) && /Delphine/.test(card[3]), card.join(' | '));
await ev(() => game.player.add('raw_carp', 2));
await wait(1000);
card = await ev(() => [...document.querySelectorAll('.tsteps li')].map((li) => li.textContent));
check('count ticks up while fishing', card.some((x) => /Catch carp 2\/5/.test(x)), card.join(' | '));
await page.screenshot({ path: `${out}/planner-card.png` });
await ev(() => game.player.remove('raw_carp', 2));
await wait(600);

// 3. lead there, then catch enough fish: she re-plans to the cooking range by herself
await ev(() => game.guide.go({ ...game.guide.questTarget('hearty'), why: 'quest' }));
await wait(300);
check('leading', await ev(() => !!game.guide.target?.plan));
await ev(() => { for (let i = 0; i < 6; i++) game.player.add('raw_carp', 1); });
await wait(1200);
t = await ev(() => { const n = game.guide.target; return n && { kind: n.kind, key: n.key, text: n.text, say: n.say }; });
console.log('   after catching fish:', JSON.stringify(t));
check('re-planned to the cooking range by herself', t?.key === 'station:range' || t?.key === 'fire', t?.key);

// 4. crafting panel with nothing to make shows a Skye hint with a Show me button
await ev(() => { game.player.remove('raw_carp', 6); game.player.remove('rod', 1); game.player.coins = 50; });
await ev(() => { const s = game.crafting.stations.find((x) => x.type === 'range'); game.ui.openCrafting('range', s); });
await wait(300);
const hint = await ev(() => document.querySelector('.skyehint')?.textContent || '');
check('crafting panel shows Skye’s hint', /Skye/.test(hint), hint.trim());
await page.screenshot({ path: `${out}/planner-panel.png` });
await ev(() => document.querySelector('.skyehint .showme')?.click());
await wait(300);
t = await ev(() => { const n = game.guide.target; return n && { kind: n.kind, key: n.key, text: n.text }; });
console.log('   with 50 coins, no rod:', JSON.stringify(t));
check('Show me leads somewhere', !!t, JSON.stringify(t));

// 5. chat: "I have nothing to cook"
const a = await ev(() => game.guide.localAnswer('I have nothing to cook'));
check('chat understands "nothing to cook"', a.action === 'lead', a.reply);

// 6. every new Skye sentence is pre-recordable
const lines = await ev(async () => { const m = await import('/src/learn/data/skye-talk.js'); return m.allSkyeLines().length; });
check('voice line list builds', lines > 100, lines);

check('no page errors', !errs.length, errs.join('\n'));
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
