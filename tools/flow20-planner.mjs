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
const fishing = card.some((x) => /Catch carp/.test(x));   // fish or hunt, whichever is closer (depends on what's spawned)
check('checklist: now-step first, then cook, then return', card.length >= 3 && card.some((x) => /^now:▸(Catch carp|Hunt .* raw meat) 0\/\d/.test(x)) && card.some((x) => /Cook 3 meals/.test(x)) && /Delphine/.test(card[card.length - 1]), card.join(' | '));
await ev((id) => game.player.add(id, 2), fishing ? 'raw_carp' : 'raw_meat');
await wait(1000);
card = await ev(() => [...document.querySelectorAll('.tsteps li')].map((li) => li.textContent));
check('count ticks up while gathering', card.some((x) => /(Catch carp|raw meat) 2\/\d/.test(x)) || card.some((x) => /ready/.test(x)), card.join(' | '));
await page.screenshot({ path: `${out}/planner-card.png` });
await ev(() => { game.player.remove('raw_carp', 2); game.player.remove('raw_meat', 2); });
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

// 7. FOOD: a real fight with no food -> Skye packs food first (with a "Fight anyway" choice)
await ev(() => { const g = game; g.guide.stopLeading(); g.player.slots = g.player.slots.map(() => null); g.player.coins = 40; g.player.bank = {};
  const q = g.quests.def('mq2'), i = q.steps.findIndex((x) => x.type === 'kill');
  g.quests.state.mq2 = { status: 'active', step: i, progress: 0, stepStart: performance.now() / 1000 }; g.quests.tracked = 'mq2'; });
let f = await ev(() => { const n = game.guide.questTarget('mq2'); return n && { key: n.key, food: n.food, say: n.say, steps: n.steps?.map((x) => x.t), btn: n.buttons?.map((b) => b.label) }; });
console.log('   boss fight, no food:', JSON.stringify(f));
check('no food -> food before the fight', f?.food && /Before we fight/.test(f.say), f?.say);
check('checklist ends with the fight', f?.steps?.some((x) => /Defeat the guardian/.test(x)) && f.steps.some((x) => /Food in your pack 0\//.test(x)), JSON.stringify(f?.steps));
check('"Fight anyway" choice', f?.btn?.includes('Fight anyway'));
await ev(() => game.guide.go({ ...game.guide.questTarget('mq2'), why: 'quest' }));
await ev(() => game.player.add('bread', 10));
await wait(1200);
f = await ev(() => { const n = game.guide.target; return n && { key: n.key, food: !!n.food, text: n.text }; });
console.log('   after getting bread:', JSON.stringify(f));
check('with enough food she moves on to the fight', f && !f.food && /guardian|Timpanogos|waystone/i.test(f.text), JSON.stringify(f));
// "Fight anyway" skips the food step for that quest
await ev(() => { game.player.remove('bread', 10); game.guide.stopLeading(); game.guide.foodSkip.add('mq2'); });
f = await ev(() => { const n = game.guide.questTarget('mq2'); return n && { food: !!n.food, text: n.text }; });
check('"Fight anyway" respected', f && !f.food, JSON.stringify(f));
// 8. hurt with no food: Skye says so and offers to take you to food
await ev(() => { const g = game; g.ui.closeModal(); while (g.sparkUI.cur) { g.sparkUI.cur = null; g.sparkUI.close?.(); } g.guide.stopLeading(); g.guide.hide(); g.voice.stop(); g.guide.spotted.clear(); g.guide.spotT = 0; g.player.hp = Math.floor(g.player.maxHp * 0.3); });
await page.waitForFunction(() => /any food/.test(document.querySelector('#skye-bubble')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
const bub = await ev(() => ({ txt: document.querySelector('#skye-bubble')?.textContent || '', btns: [...document.querySelectorAll('#skye-bubble button')].map((b) => b.textContent) }));
check('hurt + no food -> warns and offers food', /any food/.test(bub.txt) && bub.btns.some((b) => /Get food/.test(b)), JSON.stringify(bub));
await page.screenshot({ path: `${out}/food-warning.png` });
await ev(() => [...document.querySelectorAll('#skye-bubble button')].find((b) => /Get food/.test(b.textContent))?.click());
await wait(300);
f = await ev(() => { const n = game.guide.target; return n && { key: n.key, food: !!n.food, text: n.text }; });
check('Get food leads to food', f?.food, JSON.stringify(f));
await ev(() => game.player.add('bread', 10));
await wait(1200);
check('food run ends once there is enough', await ev(() => !game.guide.target), '');
const chat = await ev(() => { game.player.remove('bread', 10); return game.guide.localAnswer('I need food'); });
check('chat "I need food" plans a food run', chat.action === 'lead', chat.reply);

check('no page errors', !errs.length, errs.join('\n'));
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
