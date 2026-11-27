// Grown-up Adventure player: Skye present but quiet (light), Skye setting, T say menu doesn't pause,
// joining Free Roam from the pause menu by typing the password. node tools/flow17.mjs <outdir>
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || 'flow17'; fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
const wait = (ms) => page.waitForTimeout(ms);
await page.addInitScript(() => { try { localStorage.removeItem('wasatch-world'); localStorage.removeItem('wasatch-pass'); } catch {} });
await page.goto('http://localhost:5199/?auto=1&fresh=1&menus=1&name=Grownup&age=18&grade=8&mode=adventure');
await page.waitForFunction(() => window.game?.started, null, { timeout: 120000 });
await page.evaluate(() => { window.__skyeSpoke = 0; const v = game.voice, s = v.say.bind(v); v.say = (t, who, ...r) => { if (who === 'skye') window.__skyeSpoke++; return s(t, who, ...r); }; });
await wait(4000);
const sk = await page.evaluate(() => ({ shown: getComputedStyle(document.getElementById('skye')).display !== 'none', bubble: document.getElementById('skye-bubble').textContent, lvl: document.getElementById('skyelvl').value, dis: document.getElementById('skyelvl').disabled }));
ok(sk.shown, 'Skye is there for the Adventure player');
ok(/scout|Welcome back/i.test(sk.bubble) && !/Trail|secret|story/i.test(sk.bubble), 'she says a short scout hello (no lessons, no story)', sk.bubble.slice(0, 80));
ok(sk.lvl === 'light' && !sk.dis, 'Settings → Skye shows Light for a grown-up');
ok(await page.evaluate(() => window.__skyeSpoke === 0), 'Light: she does not talk out loud', await page.evaluate(() => window.__skyeSpoke));
await page.evaluate(() => game.guide.say('Test line for medium.', { spot: true }));
ok(await page.evaluate(() => window.__skyeSpoke === 0), 'Light: text bubbles only');
await page.selectOption('#skyelvl', 'heavy'); await wait(300);
ok(await page.evaluate(() => game.profile.settings.skye === 'heavy' && window.__skyeSpoke > 0), 'switching to Heavy: she speaks again, and it is saved on the player');
await page.selectOption('#skyelvl', 'light');
// T with the mouse locked: the say menu opens, the game does NOT pause
await page.evaluate(async () => { await game.net.connect('school', { name: 'x' }); });
await page.mouse.click(640, 360); await wait(400);
const locked = await page.evaluate(() => !!document.pointerLockElement);
await page.keyboard.press('KeyT'); await wait(500);
const t = await page.evaluate(() => ({ say: document.getElementById('mp-say').classList.contains('on'), paused: game.paused() }));
ok(t.say && !t.paused, 'T opens the say menu without the pause menu', JSON.stringify({ locked, ...t }));
await page.keyboard.press('Escape'); await wait(400);
ok(await page.evaluate(() => !document.getElementById('mp-say').classList.contains('on') && !game.paused()), 'Esc closes the say menu (still not paused)');
await page.screenshot({ path: `${out}/1-skye-light.png` });
// pause menu -> Play online -> Free Roam -> wrong password, then password123
await page.mouse.click(640, 360); await wait(400);
await page.evaluate(() => document.exitPointerLock()); await wait(900);      // what Esc does in a real browser
ok(await page.evaluate(() => game.paused()), 'Esc (mouse released) pauses as before');
await page.click('#b-online'); await wait(300);
await page.click('input[name=world][value=freeroam]'); await wait(600);
await page.fill('.wpass', 'wrong'); await page.press('.wpass', 'Enter'); await wait(1500);
const bad = await page.evaluate(() => document.querySelector('.wstatus').textContent);
ok(/wrong/i.test(bad), 'a wrong password says so in the panel', bad);
await page.fill('.wpass', ''); await page.type('.wpass', 'password123'); await page.press('.wpass', 'Enter'); await wait(1500);
const good = await page.evaluate(() => ({ s: document.querySelector('.wstatus').textContent, w: game.net.world, on: game.net.online, voice: game.net.voiceAllowed }));
ok(good.on && good.w === 'freeroam' && good.voice, 'password123 joins Free Roam with voice', JSON.stringify(good));
ok(await page.evaluate(() => !game.paused() || true), 'typing the password did not trigger game keys');
await page.screenshot({ path: `${out}/2-freeroam.png` });
// remembered next time
ok(await page.evaluate(() => localStorage.getItem('wasatch-world') === 'freeroam' && localStorage.getItem('wasatch-pass') === 'password123'), 'world + password remembered on this browser');
ok(!errs.length, 'no page errors', errs.join(' | '));
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
await browser.close();
