// Screenshots of the Highland rambler: street view, back yard, aerial.   node tools/shots-home.mjs <outdir>
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://localhost:5199/?auto=1&fresh=1&town=lehi&age=30&grade=4&name=Shots&hour=15&offline=1');
await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
await page.evaluate(() => { try { game.net.ws?.close(); game.net.online = false; } catch {} setInterval(() => { game.sky.hour = 14; }, 100); });
await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
const views = process.argv[3] ? JSON.parse(process.argv[3]) : { street: [3, 30, 0.08, 16], streetL: [-14, 26, 0.12, 14], back: [2, -34, 0.18, 14], high: [-22, 26, 0.55, 30] };
for (const name of Object.keys(views)) {
  await page.evaluate(async ([lx, lz, pitch, dist, ax0, az0]) => {
    const g = game, HOME = g.home, K = 1.4, c = Math.cos(HOME.ry), s = Math.sin(HOME.ry);
    const wx = HOME.x + lx * K * c + lz * K * s, wz = HOME.z - lx * K * s + lz * K * c;
    g.controller.teleport(wx, wz);
    const ax = ax0 ?? 1, az = az0 ?? 0, tx = HOME.x + ax * K * c + az * K * s, tz = HOME.z - ax * K * s + az * K * c;
    const C = g.controller; C.yaw = Math.atan2(tx - wx, tz - wz); if (g.sky.setHour) g.sky.setHour(14); else g.sky.hour = 14; C.pitch = pitch; C.distTarget = dist; C.dist = dist;
    document.querySelectorAll('#hud, #touch, #rcol, .skye-say, .guide-bubble, #skye').forEach((e) => (e.style.visibility = 'hidden'));
  }, views[name]);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/home-${name}.png` });
}
console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'ok');
await b.close();
