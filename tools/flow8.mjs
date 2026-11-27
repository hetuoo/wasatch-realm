// Skye chat as a proper menu (no pause menu behind it):  node tools/flow8.mjs <outdir>   (vite :5199)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
const errs = [];
page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message));
const ev = (fn) => page.evaluate(fn);
const wait = (ms) => page.waitForTimeout(ms);
const state = () => ev(() => ({ chat: game.guide.chatOpen, pause: game.paused(), focus: document.activeElement?.tagName }));
const unlock = () => ev(() => document.dispatchEvent(new Event('pointerlockchange')));   // what the browser fires when the mouse is freed
let fails = 0;
const check = (name, got, want) => { const ok = Object.entries(want).every(([k, v]) => got[k] === v); if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(got)); };
await page.goto('http://localhost:5199/?auto=1&fresh=1&menus=1');
await page.waitForFunction(() => window.game && window.game.started, null, { timeout: 120000 });
await wait(4500);
await ev(() => { game.guide.hide(); game.spark.S.welcome = true; game.spark.S.story.ch = 0; game.sparkUI.q.length = 0; if (game.sparkUI.cur) game.sparkUI.close(); });   // start past the story hook (flow10 covers it)
await page.mouse.move(640, 300);
await page.keyboard.press('KeyH'); await unlock(); await wait(250);
check('H opens chat, no pause menu', await state(), { chat: true, pause: false, focus: 'INPUT' });
await page.screenshot({ path: `${out}/c1_chat.png` });
await page.keyboard.type('how do I fish?'); await page.keyboard.press('Enter'); await wait(900);
check('typing "how…" keeps chat open, answer shown, box refocused', { ...(await state()), ans: await ev(() => game.guide.hist.at(-1).text.slice(0, 30)) }, { chat: true, pause: false, focus: 'INPUT' });
await page.keyboard.press('Escape'); await wait(250);
check('Esc closes chat, no pause menu', await state(), { chat: false, pause: false });
await page.keyboard.press('KeyH'); await wait(200);
await page.click('#skye-chat .x'); await wait(250);
check('✕ closes chat', await state(), { chat: false, pause: false });
await page.keyboard.press('KeyH'); await wait(200);
await page.mouse.click(900, 450); await wait(250);
check('clicking the world closes chat', await state(), { chat: false, pause: false });
await page.keyboard.press('KeyH'); await wait(200);
await page.click('#skye-chat .quick .big'); await wait(800);
check('"Take me to the next thing" closes chat and leads', { ...(await state()), leading: !!(await ev(() => game.guide.target)) }, { chat: false, pause: false, leading: true });
await ev(() => game.ui.openPanel('pack')); await wait(100);
await page.keyboard.press('KeyH'); await wait(200);
check('H from the pack swaps to chat', { ...(await state()), pack: await ev(() => game.ui.panelOpen) }, { chat: true, pack: false });
await page.keyboard.press('Escape'); await wait(200);
await ev(() => document.exitPointerLock()); await unlock(); await wait(250);   // a real "mouse freed" with nothing open = player paused
check('pause menu still works normally', await state(), { chat: false, pause: true });
await page.keyboard.press('KeyH'); await wait(200);
check('H does nothing on the pause menu', await state(), { chat: false, pause: true });
await page.click('#play'); await wait(400);
check('Resume', await state(), { pause: false });
console.log(fails ? `${fails} FAILED` : 'ALL PASS', '| ERRORS:', errs.join('\n') || 'none');
await browser.close();
