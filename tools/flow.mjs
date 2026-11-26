// Scripted playthrough: node tools/flow.mjs <outdir>
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) errs.push('[console] ' + m.text()); });
await page.goto('http://localhost:5199/?auto=1&fresh=1');
await page.waitForFunction(() => window.game && window.game.started, null, { timeout: 120000 });
const ev = (fn, arg) => page.evaluate(fn, arg);
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const wait = (ms) => page.waitForTimeout(ms);

// 1. talk to Wren, accept First Steps
await ev(() => { const g = game; const w = g.npcs.byId.wren; g.controller.teleport(w.pos.x + 1.5, w.pos.z + 1.5); g.dialogue.open(w); });
await wait(400); await shot('f1_dialogue');
const opts = await ev(() => [...document.querySelectorAll('#dialogue .opts button')].map((b) => b.textContent));
console.log('Wren options:', opts);
await ev(() => document.querySelector('#dialogue .opts button').click()); // quest offer
for (let i = 0; i < 4; i++) { await wait(150); await ev(() => document.querySelector('#dialogue .opts button').click()); }
await wait(200);
console.log('after accept:', await ev(() => ({ active: game.quests.active(), text: document.querySelector('#dialogue .text').textContent })));
await ev(() => game.dialogue.close());

// 2. chop 3 pines: teleport to nearest pine and start
for (let k = 0; k < 3; k++) {
  await ev(() => {
    const g = game, p = g.controller.pos;
    let best = null, bd = 1e9;
    for (const n of g.veg.nodes) if (n.alive && n.kind === 'tree' && n.type === 'pine') { const d = Math.hypot(n.x - p.x, n.z - p.z); if (d < bd) { bd = d; best = n; } }
    g.controller.teleport(best.x + 1.3, best.z + 0.3);
    g.gathering.startNode(best);
  });
  await wait(4500);
}
await shot('f2_chop');
console.log('logs:', await ev(() => game.player.count('logs_pine')), 'wc xp', await ev(() => game.player.skills.xp.woodcutting), 'quest step', await ev(() => game.quests.state.first_steps));
// 3. light a fire
await ev(() => game.crafting.lightFire('logs_pine'));
await wait(3500);
await shot('f3_fire');
console.log('fires', await ev(() => game.crafting.fires.length), 'step', await ev(() => game.quests.state.first_steps.step));
// 4. mine copper + tin near Provo
for (const ore of ['copper', 'tin']) {
  await ev((ore) => {
    const g = game, p = g.controller.pos;
    let best = null, bd = 1e9;
    for (const n of g.veg.nodes) if (n.alive && n.kind === 'rock' && n.type === ore) { const d = Math.hypot(n.x - p.x, n.z - p.z); if (d < bd) { bd = d; best = n; } }
    g.controller.teleport(best.x + 1.8, best.z + 0.4);
    g.gathering.startNode(best);
    window.__ore = Math.round(bd);
  }, ore);
  console.log(ore, 'rock distance', await ev(() => window.__ore));
  await wait(4000);
}
console.log('ores', await ev(() => [game.player.count('ore_copper'), game.player.count('ore_tin')]), 'step', await ev(() => game.quests.state.first_steps.step));
// 5. smelt at Provo furnace
await ev(() => {
  const g = game; const provo = g.towns || null;
  const st = g.crafting.stations.find((s) => s.town.name === 'Provo' && s.type === 'furnace');
  g.controller.teleport(st.x + 2, st.z + 1);
  g.ui.openCrafting('furnace', st);
});
await wait(300); await shot('f4_furnace');
await ev(() => document.querySelector('#modal button[data-i="0"]').click());
await wait(2500);
console.log('bars', await ev(() => game.player.count('bar_bronze')), 'step', await ev(() => game.quests.state.first_steps.step));
// 6. back to Wren for reward
await ev(() => { const g = game; const w = g.npcs.byId.wren; g.controller.teleport(w.pos.x + 1.5, w.pos.z + 1.5); g.dialogue.open(w); });
for (let i = 0; i < 6; i++) { await wait(150); await ev(() => document.querySelector('#dialogue .opts button')?.click()); }
await wait(500); await shot('f5_complete');
console.log('first_steps:', await ev(() => game.quests.state.first_steps), 'has rod', await ev(() => game.player.count('rod')));
await ev(() => game.dialogue.close());
// 7. open panels
await ev(() => game.ui.openPanel('pack')); await wait(200); await shot('f6_pack');
await ev(() => game.ui.openPanel('skills')); await wait(200); await shot('f7_skills');
await ev(() => game.ui.openPanel('quests')); await wait(200); await shot('f8_quests');
await ev(() => game.ui.closePanel());
// 8. combat: spawn a coyote in front and fight
await ev(() => { const g = game, p = g.controller.pos; window.__c = g.creatures.spawn('coyote', p.x + Math.sin(g.controller.facing) * 4, p.z + Math.cos(g.controller.facing) * 4); });
for (let i = 0; i < 14; i++) { await wait(700); await ev(() => game.combat.swing()); }
await shot('f9_combat');
console.log('coyote alive', await ev(() => window.__c.alive), 'hp', await ev(() => [game.player.hp, game.player.maxHp]), 'combat xp', await ev(() => game.player.skills.xp.combat));
// 9. fishing
await ev(() => { const g = game; const s = g.fishing.spots.find((s) => s.lake === 'utah'); const a = Math.atan2(s.z - 0, s.x - 0); g.controller.teleport(s.x, s.z); 
  // step toward land until not in water
  for (let i = 0; i < 40; i++) { const lv = g.terrain.waterLevelAt(g.controller.pos.x, g.controller.pos.z); if (lv === -Infinity || g.terrain.heightAt(g.controller.pos.x, g.controller.pos.z) > lv - 0.3) break; g.controller.teleport(g.controller.pos.x + (Math.random()-0.5)*6, g.controller.pos.z + (Math.random()-0.5)*6); }
  g.gathering.startFishing(s); });
await wait(9000); await shot('f10_fish');
console.log('fish', await ev(() => game.player.slots.filter(Boolean).map((s) => s.id + ':' + s.n).join(', ')));
console.log('ERRORS:\n' + (errs.join('\n') || 'none'));
await browser.close();
