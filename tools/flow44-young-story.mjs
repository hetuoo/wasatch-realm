// Age Rules, young players: the whole main story (chapters 2-6) plays through for a kindergartner with no fighting
// (glowing glass on the peaks instead of guardians), a 3-orange-rock net instead of silver bars, Skye's "Splash!" at
// Saltair; every young line is short; bandit camps leave them be; apples can be picked; fight quests are hidden.
//   node tools/flow44-young-story.mjs   (dev server on :5199)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
let fails = 0; const errs = [];
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const page = await b.newPage({ viewport: { width: 1100, height: 700 } });
page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://localhost:5199/?auto=1&fresh=1&town=provo&offline=1&age=5&grade=0&name=Talia');
await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
await page.evaluate(() => { game.sparkUI?.showing && game.sparkUI.close(); });

const r = await page.evaluate(async () => {
  const { emit } = await import('/src/game/events.js');
  const Q = game.quests, P = game.player, wait = (ms) => new Promise((res) => setTimeout(res, ms));
  const log = [], said = [];
  const g0 = game.guide.say.bind(game.guide); game.guide.say = (t, o) => { said.push(t); return g0(t, o); };
  // talk to someone until the current step is no longer theirs (clicking whatever button shows, like a child would)
  const talk = async (id, npc) => {
    const n = game.npcs.list.find((x) => x.def.id === npc);
    if (!n) return log.push(`no npc ${npc}`);
    const before = Q.state[id].step;
    game.controller.teleport(n.pos.x + 1.5, n.pos.z); await wait(200); game.dialogue.open(n);
    for (let i = 0; i < 80 && Q.state[id].step === before && Q.status(id) !== 'done'; i++) { await wait(400); document.querySelector('#dialogue .opts button')?.click(); }
    game.dialogue.close?.(); await wait(200);
  };
  const go = async (id, place) => { const pl = Q.place(place); game.controller.teleport(pl.x, pl.z); for (let i = 0; i < 40 && Q.pickups.size === 0 && Q.curStep(id)?.type === 'pickup'; i++) await wait(100); };
  const take = async (id) => { const before = Q.state[id].step; const m = [...Q.pickups.values()][0]; if (!m) return log.push(`${id}: no glow to pick up`);
    game.controller.teleport(m.position.x + 0.5, m.position.z); await wait(300);
    const c = []; Q.candidates(m.position.x + 0.5, m.position.z, c); c.sort((a, b2) => a.d - b2.d); c[0]?.run();   // what pressing E does
    await wait(300); if (Q.state[id].step === before) log.push(`${id}: pickup did not count`); };
  const out = {};
  for (const id of ['first_steps', 'mq1']) { Q.start(id); Q.complete(id); }
  // ch 2
  Q.start('mq2'); out.mq2 = Q.def('mq2').steps.map((s) => s.type).join(',');
  await talk('mq2', 'orrin'); await go('mq2', 'timp_summit'); await take('mq2'); await talk('mq2', 'orrin');
  out.mq2done = Q.status('mq2');
  // ch 3
  Q.start('mq3'); out.mq3 = Q.def('mq3').steps.map((s) => s.type).join(',');
  await talk('mq3', 'josiah'); P.add('ore_copper', 3); await wait(200); await talk('mq3', 'josiah'); out.lattice = P.count('silver_lattice'); await talk('mq3', 'orrin');
  out.mq3done = Q.status('mq3');
  // ch 4, 5
  Q.start('mq4'); await go('mq4', 'nebo_summit'); await take('mq4'); await talk('mq4', 'orrin'); out.mq4done = Q.status('mq4');
  Q.start('mq5'); await go('mq5', 'lone_summit'); await take('mq5'); await go('mq5', 'twin_summit'); await take('mq5'); await talk('mq5', 'ingrid'); out.mq5done = Q.status('mq5');
  // ch 6
  Q.start('mq6'); out.mq6 = Q.def('mq6').steps.map((s) => s.type).join(',');
  await talk('mq6', 'odessa'); const sl = Q.place('saltair'); game.controller.teleport(sl.x, sl.z); await wait(800);
  await talk('mq6', 'ingrid'); out.mq6done = Q.status('mq6'); out.title = P.title || P.flags?.title || null;
  out.splash = said.some((t) => /Splash!/.test(t));
  out.log = log;
  out.fightsAround = game.creatures.list.filter((c) => c.alive && c.tag).map((c) => c.def.name);
  // fight quests hidden, bandits calm, apples pickable
  out.hidden = ['teeth', 'cougar', 'moose', 'ledger', 'stage_inn', 'silver_king'].filter((id) => Q.all().some((q) => q.id === id));
  out.appleNeed = game.gathering.need({ forage: true, lvl: 5 });
  out.youngNow = Q.youngNow();
  return out;
});
console.log(JSON.stringify(r));
ok(r.mq2 === 'talk,pickup,talk' && r.mq2done === 'done', `ch 2: Orrin, glowing glass on Timpanogos, back to Orrin (${r.mq2} → ${r.mq2done})`);
ok(r.mq3 === 'talk,deliver,talk' && r.lattice >= 1 && r.mq3done === 'done', `ch 3: Josiah makes the net from 3 orange rocks (${r.mq3done}, net ${r.lattice})`);
ok(r.mq4done === 'done' && r.mq5done === 'done', `ch 4-5: glass on Nebo, Lone Peak and Twin Peaks (${r.mq4done}, ${r.mq5done})`);
ok(r.mq6 === 'talk,visit,talk' && r.mq6done === 'done' && r.splash, `ch 6: Odessa, Saltair "Splash!", Ingrid (${r.mq6done}, splash ${r.splash})`);
ok(!r.fightsAround.length, `no quest monsters spawned (${r.fightsAround.join(', ')})`);
ok(!r.hidden.length, `fight / smelting quests hidden (${r.hidden.join(', ') || 'none shown'})`);
ok(r.appleNeed === 1, 'apples can be picked at any level');
ok(!r.log.length, `no stuck steps ${r.log.join(' | ')}`);
console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no page errors');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
await b.close();
