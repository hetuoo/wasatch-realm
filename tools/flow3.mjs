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
const perf = async (label) => {
  await wait(1500);
  console.log(label, await ev(() => { const gl = game.renderer.getContext(); const s = performance.now(); for (let i = 0; i < 20; i++) { game.renderer.render(game.scene, game.camera); gl.finish(); } return { ms: ((performance.now() - s) / 20).toFixed(2), calls: game.renderer.info.render.calls, tris: game.renderer.info.render.triangles }; }));
};
// perf: Salt Lake City plaza, zoomed out
await ev(() => { const t = game.npcs.byId.tomas; game.controller.teleport(t.pos.x + 2, t.pos.z + 2); game.controller.distTarget = 18; game.controller.pitch = 0.4; });
await perf('SLC render');
await shot('h1_slc');
// main quest: jump to MQ2 step 2 (kill the wraith on Timpanogos)
await ev(() => {
  const g = game; g.quests.state.mq1 = { status: 'done', step: 3, progress: 0 }; g.quests.start('mq2'); g.quests.advance('mq2');
  const pl = g.quests.place('timp_summit'); g.controller.teleport(pl.x + 14, pl.z + 6);
  g.player.skills.xp.combat = 200000; g.player.skills.xp.vitality = 200000; g.player.hp = g.player.maxHp; g.player.equip.weapon = 'sword_steel';
  g.controller.yaw = Math.atan2(pl.x - g.controller.pos.x, pl.z - g.controller.pos.z) + Math.PI; g.controller.distTarget = 10;
});
await wait(2500);
console.log('wraith spawned', await ev(() => !!game.quests.spawned.get('mq2')));
await shot('h2_summit');
for (let i = 0; i < 40; i++) {
  await ev(() => { const g = game, c = g.quests.spawned.get('mq2'); if (c && c.alive) { g.controller.facing = Math.atan2(c.pos.x - g.controller.pos.x, c.pos.z - g.controller.pos.z); } g.combat.swing(); });
  await wait(650);
  if (await ev(() => game.quests.state.mq2.step >= 2)) break;
}
await shot('h3_fight');
console.log('mq2 step', await ev(() => game.quests.state.mq2.step), 'shards', await ev(() => game.player.count('shard')), 'hp', await ev(() => game.player.hp));
// death + respawn
await ev(() => { const g = game; g.profile.settings.gentle = false; g.player.skills.xp.vitality = 1154; g.player.hp = 2; const p = g.controller.pos; window.__b = g.creatures.spawn('cougar', p.x + 3, p.z + 2); });
await wait(5000);
await shot('h4_ko');
console.log('dead?', await ev(() => game.dead));
await page.waitForFunction(() => game.dead, null, { timeout: 30000 });
const t0 = Date.now();
await page.waitForFunction(() => !game.dead, null, { timeout: 15000 });
console.log('respawned after', Date.now() - t0, 'ms');
console.log('after respawn', await ev(() => ({ dead: game.dead, hp: game.player.hp, region: game.hud.lastRegion })));
// map
await ev(() => game.hud.toggleMap(true));
await wait(300); await shot('h5_map');
console.log('ERRORS:\n' + (errs.join('\n') || 'none'));
await browser.close();
