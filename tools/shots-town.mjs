// Screenshots around a town: node tools/shots-town.mjs <outdir> <Town name> [hour] [n views]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const [out, name = 'Alpine', hour = '14', nv = '4'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto(`http://localhost:5199/?auto=1&fresh=1&town=lehi&age=30&grade=4&name=Shots&hour=${hour}&offline=1`);
await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
await page.evaluate((h) => { try { game.net.ws?.close(); game.net.online = false; } catch {} setInterval(() => { game.sky.hour = +h; }, 100); }, hour);
for (let v = 0; v < +nv; v++) {
  await page.evaluate(([name, v, nv]) => {
    const t = game.towns.find((t) => t.name === name), a = (v / nv) * Math.PI * 2, r = t.r * 0.55;
    const x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r; game.controller.teleport(x, z);
    const C = game.controller; C.yaw = Math.atan2(t.x - x, t.z - z) + 0.35; C.pitch = 0.22; C.distTarget = C.dist = 13;
    document.querySelectorAll('#hud, #touch, #rcol, .skye-say, .guide-bubble, #skye, #dialogue').forEach((e) => (e.style.visibility = 'hidden'));
  }, [name, v, +nv]);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/town-${name}-${hour}-${v}.png` });
}
console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'ok');
await b.close();
