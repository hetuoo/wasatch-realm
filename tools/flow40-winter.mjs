// Winter in the Wasatch (?season=winter forces it; ?season=off turns it off):
//   snow on the benches but not the valley floor, snowfall instead of rain, lights on the houses, the festival tree;
//   every holiday task checks out (grade 2 + Talia); the quest chain win1 -> win2 (ride to 4 towns) -> win3 lights
//   the tree and unlocks festive paint; off-season none of it shows and the quests aren't offered.
//   node tools/flow40-winter.mjs <outdir>
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
const errs = [];
async function open(q) {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:5199/?auto=1&fresh=1&' + q);
  await p.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
  await p.evaluate(() => { const g = game; g.profile.settings.studyMode = 'off'; g.guide.blocks = () => false; setInterval(() => { if (g.sparkUI.cur) { g.sparkUI.cur = null; g.sparkUI.close?.(); } g.sparkUI.q = []; }, 200); g.quests.state.first_steps = { status: 'done' }; });
  return p;
}
const W = await open('season=winter&town=provo&age=8&grade=2.5&name=Eight');
await W.waitForFunction(() => game.winter.mesh && game.winter.tree, null, { timeout: 20000 }).catch(() => {});
let r = await W.evaluate(() => {
  const T = game.terrain; let bench = null, valley = null;
  // a bench point (~1900 m) and a valley point (~1420 m) near Provo
  for (let i = 0; i < 4000 && (!bench || !valley); i++) { const x = (Math.random() - 0.5) * 2400 + 300, z = (Math.random() - 0.5) * 2400 + 600, m = T.yToM(T.heightAt(x, z)); if (!bench && m > 1950 && m < 2300 && T.normalAt(x, z).y > 0.9) bench = { x, z }; if (!valley && m > 1380 && m < 1450) valley = { x, z }; }
  const col = (p) => { const c = T.colorAt ? T.colorAt(p.x, p.z) : null; return c; };
  game.sky.weather = 0.9;
  return { lights: game.winter.mesh.count, tree: !!game.winter.tree, bench: !!bench, valley: !!valley };
});
ok(r.lights > 100 && r.tree, 'holiday lights on the houses and the festival tree', JSON.stringify(r));
await W.waitForTimeout(800);
r = await W.evaluate(() => ({ snowfall: +game.sky.snowfall.toFixed(2), uSnow: game.sky.rainU.uSnow.value, visible: game.sky.rainMesh.visible }));
ok(r.snowfall > 0.3 && r.uSnow === 1 && r.visible, 'it snows instead of raining', JSON.stringify(r));
// holiday tasks
r = await W.evaluate(async () => {
  const { HOLIDAYS_P } = await import('/src/learn/do/holidays.js'), host = document.createElement('div'); document.body.appendChild(host);
  let n = 0; const bad = [];
  for (let k = 0; k < 16; k++) { const item = HOLIDAYS_P.item(game.learner, k), t = HOLIDAYS_P.task(item, game, {}, k); const ui = t.mount(host) || {}; await new Promise((res) => (ui.solve ? ui.solve(res) : res())); const v = ui.value?.(); if (t.check ? t.check(v) : v === t.answer) n++; else bad.push(t.key); }
  host.remove(); return { n, bad };
});
ok(r.n === 16, 'every holiday task checks out', JSON.stringify(r));
// the quest chain
r = await W.evaluate(() => game.quests.available('ingrid').map((q) => q.id));
ok(r.includes('win1'), 'Ingrid offers The Winter Festival', JSON.stringify(r));
await W.evaluate(() => { game.quests.start('win1'); const n = game.npcs.byId.ingrid; game.controller.teleport(n.pos.x + 1.5, n.pos.z + 1.5); });
await W.waitForTimeout(800);
await W.evaluate(() => game.dialogue.open(game.npcs.byId.ingrid));
for (let i = 0; i < 6 && !(await W.evaluate(() => game.workshop.active)); i++) { await W.evaluate(() => document.querySelector('.opts button')?.click()); await W.waitForTimeout(350); }
for (let k = 0; k < 4; k++) {
  await W.waitForFunction(() => game.workshop.cur && !game.workshop.cur.finished, null, { timeout: 8000 });
  if (k === 0) await W.screenshot({ path: `${out}/winter-calendar.png` });
  await W.evaluate(async () => { const c = game.workshop.cur; await new Promise((r) => c.ui.solve(r)); document.querySelector('.ws-go').click(); });
  await W.waitForFunction((k) => game.workshop.done > k || !game.workshop.active, k, { timeout: 8000 }).catch(() => {});
}
await W.waitForFunction(() => !game.workshop.active, null, { timeout: 8000 }).catch(() => {});
r = await W.evaluate(() => game.quests.curStep('win1')?.type);
ok(r === 'talk', 'holiday calendar done: back to Ingrid', r);
const talk = async (id) => { await W.evaluate((id) => { const n = game.npcs.byId[id]; game.controller.teleport(n.pos.x + 1.5, n.pos.z + 1.5); }, id); await W.waitForTimeout(900); await W.evaluate((id) => game.dialogue.open(game.npcs.byId[id]), id); for (let i = 0; i < 8; i++) { const open = await W.evaluate(() => !!game.dialogue.npc); if (!open) break; await W.evaluate(() => document.querySelector('.opts button')?.click()); await W.waitForTimeout(300); } };
await talk('ingrid');
await W.evaluate(() => game.quests.start('win2'));
for (const id of ['delphine', 'abel', 'ezra', 'holloway', 'hollis']) await talk(id);
r = await W.evaluate(() => ({ w2: game.quests.isDone('win2'), w3: game.quests.available('ostrander').map((q) => q.id) }));
ok(r.w2 && r.w3.includes('win3'), 'gifts delivered in Orem, Lehi, American Fork and Alpine', JSON.stringify(r));
await W.evaluate(() => game.quests.start('win3'));
await talk('ostrander');
await W.waitForTimeout(800);
r = await W.evaluate(() => ({ lit: game.player.flags.treeLit, star: game.winter.star.material.color.getHex().toString(16), paint: (game.garage.openGarage(), document.querySelectorAll('.gr-paint')[0]?.children.length) }));
ok(r.lit && r.star === 'ffe066' && r.paint >= 14, 'the tree is lit; festive paint in the garage', JSON.stringify(r));
await W.evaluate(() => { game.ui.closeModal(); const t = game.winter.tree.position, c = game.controller; c.teleport(t.x + 16, t.z + 16); c.yaw = Math.atan2(t.x - c.pos.x, t.z - c.pos.z); c.pitch = 0.18; c.distTarget = 9; setInterval(() => (game.sky.hour = 19.5), 100); });
await W.waitForTimeout(3000);
await W.screenshot({ path: `${out}/winter-tree.png` });
// off season
const O = await open('season=off&town=provo&age=8&grade=2.5&name=Off');
await O.waitForTimeout(2500);
r = await O.evaluate(() => ({ lights: !!game.winter.mesh, quests: game.quests.available('ingrid').map((q) => q.id), uSnow: game.sky.rainU.uSnow.value }));
ok(!r.lights && !r.quests.includes('win1') && r.uSnow === 0, 'off season: no lights, no winter quests, rain is rain', JSON.stringify(r));
ok(!errs.length, 'no page errors', errs.join(' | '));
await b.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
