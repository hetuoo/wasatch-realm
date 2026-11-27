// Makes public/og.png (the picture shown when the game's link is shared) from the live title screen,
// and a phone-size shot of the creator for checking. node tools/og.mjs [outdir-for-phone-shot]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto('http://localhost:5199/');
await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('wasatch-profiles') || k.startsWith('wasatch-realm-save')) localStorage.removeItem(k); });
await page.reload();
await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 });
await page.addStyleTag({ content: '.t-bar, .t-who, #profiles { display: none !important; } .t-col { transform: translateY(-20px); }' });
await page.waitForTimeout(6000);
await page.screenshot({ path: 'public/og.png' });
if (process.argv[2]) {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.reload();
  await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 });
  await page.click('#pnew'); await page.fill('.cr-name', 'Talia'); await page.click('[data-tab=hair]'); await page.waitForTimeout(1200);
  await page.screenshot({ path: `${process.argv[2]}/phone-creator.png` });
}
await browser.close();
