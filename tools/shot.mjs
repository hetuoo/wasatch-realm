// Headless screenshot helper: node tools/shot.mjs "<query>" out.png [waitMs] [js-to-eval-after-load]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');

const [, , query = 'auto=1', out = 'shot.png', wait = '6000', script = ''] = process.argv;
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
const t0 = Date.now();
await page.goto(`http://localhost:5199/?${query}`);
await page.waitForFunction(() => window.game, null, { timeout: 120000 });
const loadMs = Date.now() - t0;
if (script) await page.evaluate(script);
await page.waitForTimeout(+wait);
await page.screenshot({ path: out });
const fps = await page.evaluate(() => window.__fps);
console.log('load ms', loadMs, 'fps', fps && fps.toFixed(1));
console.log(logs.filter((l) => !l.includes('GPU stall')).slice(0, 30).join('\n'));
await browser.close();
