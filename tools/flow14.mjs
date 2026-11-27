// Title screen + character creator test. node tools/flow14.mjs <outdir>   (dev server on :5199)
//   title flyover renders, creator tabs all work, dice, name required, created player appears in game
//   with their look, the card shows a portrait, edit-look saves, pause menu shows Resume.
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || 'flow14';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/GPU stall|favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });
const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) process.exitCode = 1; };
const wait = (ms) => page.waitForTimeout(ms);

// start from nothing
await page.goto('http://localhost:5199/');
await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('wasatch-profiles') || k.startsWith('wasatch-realm-save')) localStorage.removeItem(k); });
await page.reload();
await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 });
await wait(1500);
await page.screenshot({ path: `${out}/01-title.png` });
const cam1 = await page.evaluate(() => game.camera.position.toArray());
await wait(1000);
const cam2 = await page.evaluate(() => game.camera.position.toArray());
ok(Math.hypot(cam1[0] - cam2[0], cam1[2] - cam2[2]) > 0.5, 'title camera is flying');
ok(await page.evaluate(() => document.querySelectorAll('.pcard').length === 1), 'fresh start: only the New player card');

await page.click('#pnew'); await wait(500);
ok(await page.evaluate(() => document.getElementById('creator').classList.contains('on')), 'creator opens');
await page.click('.cr-next'); await wait(300);
ok(await page.evaluate(() => document.querySelector('.cr-name')?.classList.contains('shake')), 'name is required');
await page.fill('.cr-name', 'Talia');
await page.click('.cr-chips[data-age] button:has-text("5")'); await wait(200);
ok(await page.evaluate(() => document.querySelector('.cr-grade').value === '0'), 'age 5 sets kindergarten');
const tabs = ['body', 'face', 'hair', 'outfit', 'extras'];
for (const t of tabs) {
  await page.click(`[data-tab=${t}]`); await wait(250);
  const n = await page.evaluate(() => document.querySelectorAll('.cr-body button, .cr-body input').length);
  ok(n > 3, `${t} tab has ${n} choices`);
}
// pick specific things
await page.click('[data-tab=hair]'); await page.click('.cr-body button[data-v="pigtails"]'); await page.click('.cr-sw[data-k=hair] button:nth-child(8)');
await page.click('[data-tab=face]'); await page.click('.cr-chips[data-k=glasses] button[data-v=round]'); await page.click('[data-tog=freckles]');
await page.click('[data-tab=outfit]'); await page.click('.cr-chips[data-k=top] button[data-v=overalls]'); await page.click('.cr-sw[data-k=tunic] button:nth-child(6)');
await page.click('[data-tab=extras]'); await page.click('.cr-hats button[data-v=flowers]'); await page.click('.cr-sw[data-k=scarf] button:nth-child(4)');
await wait(1500);
await page.screenshot({ path: `${out}/02-creator.png` });
await page.click('.cr-canvas', { position: { x: 300, y: 300 } });
await page.mouse.move(300, 300); await page.mouse.down(); await page.mouse.move(500, 300, { steps: 6 }); await page.mouse.up();
await page.mouse.wheel(0, -800); await wait(800);
await page.screenshot({ path: `${out}/03-zoom.png` });
await page.click('.cr-next'); await wait(4000);
const me = await page.evaluate(() => ({ started: game.started, name: game.profile?.name, hs: game.character.outfit.hairStyle, top: game.character.outfit.top, hat: game.character.outfit.hat, glasses: game.character.outfit.glasses, size: game.character.size, grade: game.profile.grade }));
ok(me.started && me.name === 'Talia' && me.hs === 'pigtails' && me.top === 'overalls' && me.hat === 'flowers' && me.glasses === 'round', `in game with the chosen look ${JSON.stringify(me)}`);
ok(me.size < 0.9, `a 5-year-old is shorter (${me.size.toFixed(2)})`);
await page.evaluate(() => { const c = game.controller; c.yaw += Math.PI; c.distTarget = 4; c.pitch = 0.15; });
await wait(800);
await page.screenshot({ path: `${out}/04-ingame.png` });
// pause menu
await page.evaluate(() => document.exitPointerLock()); await page.keyboard.press('Escape'); await wait(500);   // a real browser drops the mouse lock on Esc
ok(await page.evaluate(() => { const m = document.getElementById('menu'); return !m.classList.contains('hidden') && m.classList.contains('paused') && getComputedStyle(document.getElementById('play')).display !== 'none'; }), 'Esc shows the pause menu with Resume');
await page.screenshot({ path: `${out}/05-pause.png` });
await page.click('#play'); await wait(300);
ok(await page.evaluate(() => document.getElementById('menu').classList.contains('hidden')), 'Resume closes it');
await page.evaluate(() => game.save());
// back on the title: the card has a portrait; edit look
await page.goto('http://localhost:5199/');
await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 });
await wait(800);
const img = await page.evaluate(() => document.querySelector('.pcard .pav img')?.src || '');
ok(img.startsWith('data:image/png') && img.length > 3000, 'player card shows a 3D portrait');
await page.hover('.pcard[data-id]'); await wait(200);
await page.screenshot({ path: `${out}/06-title-cards.png` });
await page.click('.pc-edit'); await wait(500);
await page.click('[data-tab=hair]'); await page.click('.cr-body button[data-v="afro"]');
await page.click('.cr-next'); await wait(800);
const hs = await page.evaluate(() => JSON.parse(localStorage.getItem('wasatch-profiles-v2'))[0].outfit.hairStyle);
ok(hs === 'afro', 'edit look saves');
// how to play drawer
await page.click('#b-how'); await wait(400);
ok(await page.evaluate(() => document.getElementById('d-how').classList.contains('on')), 'How to play drawer opens');
await page.screenshot({ path: `${out}/07-howto.png` });
// phone-size title
await page.setViewportSize({ width: 390, height: 780 }); await wait(600);
await page.click('.t-drawer.on [data-close]'); await wait(300);
await page.screenshot({ path: `${out}/08-phone-title.png` });
ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 5).join(' | ') : ''));
await browser.close();
