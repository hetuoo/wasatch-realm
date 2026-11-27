// Fixed scenic camera shots for before/after comparisons of the world's look.
// node tools/views.mjs <outdir> [query]   e.g. query "gfx=high"
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || 'views';
const q = process.argv[3] || '';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto(`http://localhost:5199/?auto=1&fresh=1&${q}`);
await page.waitForFunction(() => window.game?.started, null, { timeout: 120000 });
await page.evaluate(() => {
  game.sparkUI.queue = () => {}; game.sparkUI.show = () => {}; while (game.sparkUI.showing) game.sparkUI.close();
  for (const id of ['hud', 'overlay']) document.getElementById(id).style.display = 'none';
  game.guide.bird.root.visible = false;
});
// name, town, hour, camera: angle around the town (rad), distance, height above ground; look target height
const VIEWS = [
  ['provo-day', 'provo', 11, 2.6, 70, 28, 2],
  ['provo-close', 'provo', 15, 0.7, 22, 7, 3],
  ['alpine-canyon', 'alpine', 10, 4.2, 160, 60, 20],
  ['lake-sunset', 'vineyard', 18.4, 1.6, 60, 12, 4],
  ['slc-night', 'saltlakecity', 21.5, 2.2, 75, 30, 3],
  ['forest', 'sundance', 13, 3.0, 40, 10, 6],
  ['sky-day', 'orem', 14, 1.0, 80, 4, 45],
  ['provo-night-street', 'provo', 22.5, 0.4, 24, 5, 3],
  ['town-street', 'springville', 10.5, 1.2, 26, 4, 3],
  ['foothill-trees', 'alpine', 15, 1.9, 60, 6, 8],
  ['sky-dusk', 'lehi', 19.0, 3.4, 80, 4, 35],
];
await page.evaluate(() => {
  const r = game.renderer.render.bind(game.renderer);
  game.renderer.render = (s, c) => { window.__cam?.(); r(s, c); };
});
for (const [name, town, hour, ang, dist, up, lookUp] of VIEWS) {
  const ok = await page.evaluate(([town, hour, ang, dist, up, lookUp]) => {
    const tw = game.TOWNS.find((t) => t.name.toLowerCase().replace(/\s/g, '') === town);
    if (!tw) return false;
    game.controller.teleport(tw.x + 2, tw.z + tw.r * 0.4);
    game.sky.hour = hour;
    const T = game.terrain, cx = tw.x + Math.cos(ang) * dist, cz = tw.z + Math.sin(ang) * dist;
    const cy = Math.max(T.heightAt(cx, cz), T.heightAt(tw.x, tw.z)) + up, ty = T.heightAt(tw.x, tw.z) + lookUp;
    window.__cam = () => { game.camera.position.set(cx, cy, cz); game.camera.lookAt(tw.x, ty, tw.z); };
    return true;
  }, [town, hour, ang, dist, up, lookUp]);
  if (!ok) { console.log('no town', town); continue; }
  await page.waitForTimeout(2500);
  await page.evaluate(() => { while (game.sparkUI.showing) game.sparkUI.close(); game.sky.hour = game.sky.hour; });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/${name}.png` });
}
console.log('fps', await page.evaluate(() => window.__fps?.toFixed(0)), 'draws', await page.evaluate(() => game.renderer.info.render.calls), 'tris', await page.evaluate(() => game.renderer.info.render.triangles));
await browser.close();
