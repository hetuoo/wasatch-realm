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
await page.waitForTimeout(1500);
const ev = (fn, arg) => page.evaluate(fn, arg);
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const wait = (ms) => page.waitForTimeout(ms);
console.log('AI enabled:', await ev(() => game.ai.enabled));

// fishing: stand on land within 4 of a Utah Lake spot
await ev(() => {
  const g = game; g.player.add('rod', 1);
  for (const s of g.fishing.spots.filter((s) => s.lake === 'utah')) {
    for (let a = 0; a < 16; a++) for (const r of [2.5, 3.5, 4.5]) {
      const x = s.x + Math.cos(a / 16 * 6.283) * r, z = s.z + Math.sin(a / 16 * 6.283) * r;
      const lv = g.terrain.waterLevelAt(x, z);
      if (lv === -Infinity || g.terrain.heightAt(x, z) > lv) { g.controller.teleport(x, z); g.controller.yaw = Math.atan2(s.x - x, s.z - z) + 0.5; g.gathering.startFishing(s); window.__spot = s; return; }
    }
  }
});
await wait(2000); await shot('g1_fishing');
await wait(12000);
console.log('fishing busy', await ev(() => game.actions.busy), 'fish xp', await ev(() => game.player.skills.xp.fishing), 'pack', await ev(() => game.player.slots.filter(Boolean).map((s) => s.id + ':' + s.n).join(', ')));
await ev(() => game.actions.cancel(true));

// AI chat with Marta (mock)
await ev(() => { const g = game, m = g.npcs.byId.marta; g.controller.teleport(m.pos.x + 1.4, m.pos.z + 1.2); g.dialogue.open(m); });
await wait(400);
console.log('Marta options:', await ev(() => [...document.querySelectorAll('#dialogue .opts button')].map((b) => b.textContent)));
await ev(() => [...document.querySelectorAll('#dialogue .opts button')].find((b) => b.textContent.includes('Say something')).click());
await wait(300);
await page.fill('#dialogue .say input', 'Got any work for me?');
await page.press('#dialogue .say input', 'Enter');
await wait(1500); await shot('g2_aichat');
console.log('after AI:', await ev(() => ({ text: document.querySelector('#dialogue .text').textContent, opts: [...document.querySelectorAll('#dialogue .opts button')].map((b) => b.textContent) })));
await ev(() => [...document.querySelectorAll('#dialogue .opts button')].find((b) => b.textContent.includes('Accept'))?.click());
await wait(300);
console.log('dynamic quests:', await ev(() => Object.values(game.quests.dynamic).map((q) => q.title + ' / ' + q.steps.map((s) => s.text).join(' > '))));
await ev(() => game.dialogue.close());

// shop at Vineyard
await ev(() => { const g = game; g.player.add('coins', 200); g.ui.openShop(g.npcs.byId.marta.town, 'Marta Fenn'); });
await wait(300); await shot('g3_shop');
await ev(() => document.querySelector('#modal button[data-b="0"]').click());
console.log('bread after buy', await ev(() => game.player.count('bread')), 'coins', await ev(() => game.player.coins));
await ev(() => game.ui.closeModal());

// waystones: attune Vineyard, then travel to Provo
await ev(() => { const g = game; const st = g.crafting.stations.find((s) => s.town.name === 'Vineyard' && s.type === 'waystone'); g.controller.teleport(st.x + 2, st.z); g.travel.useWaystone(st); });
await wait(500); await shot('g4_attune');
await ev(() => { const g = game; const st = g.crafting.stations.find((s) => s.town.name === 'Vineyard' && s.type === 'waystone'); g.travel.useWaystone(st); });
await wait(500); await shot('g5_travelmap');
await ev(() => game.travel.go(game.towns ? null : window.game.npcs.byId.ingrid.town));
await wait(1500);
console.log('after travel region', await ev(() => game.hud.lastRegion));
// night in town with lamps
await ev(() => { game.sky.hour = 21.5; const i = game.npcs.byId.ingrid; game.controller.teleport(i.pos.x + 3, i.pos.z + 3); game.controller.distTarget = 14; });
await wait(2500); await shot('g6_night');
console.log('ERRORS:\n' + (errs.join('\n') || 'none'));
await browser.close();
