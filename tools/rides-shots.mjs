// Side-on beauty shots of every ride with a rider (for checking the models). node tools/rides-shots.mjs <outdir>
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || 'rides';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto('http://localhost:5199/?auto=1&fresh=1&hour=10.5&age=8');
await page.waitForFunction(() => window.game?.started && game.garage, null, { timeout: 120000 });
await page.evaluate(() => {
  game.sparkUI.queue = () => {}; while (game.sparkUI.showing) game.sparkUI.close();
  document.getElementById('hud').style.display = 'none'; document.getElementById('overlay').style.display = 'none';
  for (const id of ['bike', 'trail', 'scooter']) game.profile.unlocks[id] = Date.now();
  // an open, flat, dry spot with no grass tufts to hide the wheels
  const T = game.terrain;
  for (let i = 0; i < 5000; i++) {
    const x = (Math.random() - 0.5) * T.W * 0.5, z = (Math.random() - 0.5) * T.D * 0.5;
    const k = T.idx(Math.round(T.gx(x)), Math.round(T.gz(z)));
    if (!T.road[k] || T.waterLevelAt(x, z) > -1e9 || T.normalAt(x, z).y < 0.995) continue;
    if (game.colliders.near(x, z).some((c) => !c.off && Math.hypot(c.x - x, c.z - z) < 12)) continue;
    game.controller.teleport(x, z); break;
  }
});
for (const [id, ride] of [['bike', true], ['trail', true], ['scooter', true], ['bike', false]]) {
  await page.evaluate(([id, ride]) => {
    const G = game.garage; if (G.cur) { G.cur.v.set(0, 0, 0); G.exit(true); }
    const c = game.controller;
    if (ride) G.summon(id, true); else { G.summon(id, true); G.exit(true); }
    window.__shotRide = id;
  }, [id, ride]);
  await page.waitForTimeout(500);
  // freeze a nice side camera after the game sets its own
  await page.evaluate(() => {
    const R = game.garage.cur || game.garage.ride(window.__shotRide);
    const cam = game.camera, side = { x: Math.cos(R.yaw), z: -Math.sin(R.yaw) };
    window.__cam = () => { cam.position.set(R.pos.x + side.x * 3.6 + Math.sin(R.yaw) * 1.2, R.pos.y + 1.5, R.pos.z + side.z * 3.6 + Math.cos(R.yaw) * 1.2); cam.lookAt(R.pos.x, R.pos.y + 1.0, R.pos.z); };
    if (!window.__hooked) { window.__hooked = true; const r = game.renderer.render.bind(game.renderer); game.renderer.render = (s, c) => { window.__cam?.(); r(s, c); }; }
  });
  if (ride) { await page.keyboard.down('w'); await page.waitForTimeout(700); await page.keyboard.up('w'); }
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${id}${ride ? '' : '-parked'}.png` });
}
await browser.close();
