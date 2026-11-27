// Multiplayer: two players see each other in the School World (nicknames, phrases only), Free Roam needs the password,
// free text + voice work there (fake mic). node tools/flow16.mjs <outdir> [password]
import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || 'flow16'; fs.mkdirSync(out, { recursive: true });
const PASS = process.argv[3] || fs.readFileSync(os.homedir() + '/.config/wasatch/freeroam.pass', 'utf8').trim();
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
const errs = [];
async function player(q, name) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, permissions: ['microphone'] });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(name + ': ' + e.message));
  await page.goto(`http://localhost:5199/?auto=1&fresh=1&name=${name}&${q}`);
  await page.waitForFunction(() => window.game?.started, null, { timeout: 120000 });
  return page;
}
const A = await player('world=school', 'Ann');
await A.waitForFunction(() => game.net.online, null, { timeout: 20000 });
const B = await player('world=school', 'Ben');
await B.waitForFunction(() => game.net.online && game.net.remotes.size === 1, null, { timeout: 20000 });
await A.waitForFunction(() => game.net.remotes.size === 1, null, { timeout: 10000 });
const names = await A.evaluate(() => [...game.net.remotes.values()].map((r) => r.name));
ok(names.length === 1 && !/Ben|Tester/.test(names[0]), 'school world: the other player shows as a nickname, not their name', names.join());
// B walks; A sees them move
const b0 = await A.evaluate(() => { const r = [...game.net.remotes.values()][0]; return [r.pos.x, r.pos.z]; });
await B.evaluate(() => game.controller.teleport(game.controller.pos.x + 6, game.controller.pos.z + 4));
await A.waitForTimeout(1200);
const b1 = await A.evaluate(() => { const r = [...game.net.remotes.values()][0]; return [r.pos.x, r.pos.z]; });
ok(Math.hypot(b1[0] - b0[0], b1[1] - b0[1]) > 4, 'movement shows up for the other player', JSON.stringify([b0, b1]));
await B.evaluate(() => game.net.sayPhrase(0));
await B.evaluate(() => game.net.sayText('my address is 123 Main St'));
await A.waitForTimeout(600);
const heard = await A.evaluate(() => [...document.querySelectorAll('#chat .msg')].map((m) => m.textContent).join(' | '));
ok(/Hi!/.test(heard), 'preset phrase arrives', heard.slice(-120));
ok(!/Main St/.test(heard), 'free text is NOT allowed in the school world');
ok(await A.evaluate(() => !game.net.voiceAllowed), 'no voice in the school world');
await B.keyboard.press('KeyT'); await B.waitForTimeout(300);
ok(await B.evaluate(() => document.getElementById('mp-say').classList.contains('on') && !document.querySelector('#mp-say input')), 'T opens the say menu (phrases only)');
await B.screenshot({ path: `${out}/school-say.png` });
await B.keyboard.press('Escape');
// free roam
const bad = await A.evaluate(async () => (await game.net.connect('freeroam', { pass: 'nope', name: 'Ann' })));
ok(!bad.ok, 'free roam refuses a wrong password', bad.why);
const goodA = await A.evaluate(async (p) => (await game.net.connect('freeroam', { pass: p, name: 'Ann' })), PASS);
const goodB = await B.evaluate(async (p) => (await game.net.connect('freeroam', { pass: p, name: 'Ben' })), PASS);
ok(goodA.ok && goodB.ok, 'free roam lets the password in');
await A.waitForFunction(() => game.net.remotes.size === 1, null, { timeout: 10000 });
ok(await A.evaluate(() => [...game.net.remotes.values()][0].name === 'Ben'), 'free roam shows real names');
await B.evaluate(() => game.net.sayText('hi Ann!'));
await A.waitForTimeout(600);
ok(/hi Ann!/.test(await A.evaluate(() => document.getElementById('chat').textContent)), 'free roam: typed chat works');
// voice: both turn mics on, a peer connection comes up
await A.evaluate(() => game.net.setVoice(true)); await B.evaluate(() => game.net.setVoice(true));
let st = '';
for (let i = 0; i < 20 && st !== 'connected'; i++) { await A.waitForTimeout(500); st = await A.evaluate(() => [...game.net.peers.values()][0]?.pc.connectionState || 'none'); }
ok(st === 'connected', 'proximity voice: the two players are connected', st);
ok(await A.evaluate(() => !![...game.net.peers.values()][0]?.panner), 'their voice is placed in 3D (panner)');
await A.screenshot({ path: `${out}/freeroam.png` });
ok(!errs.length, 'no page errors', errs.join(' | '));
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
await browser.close();
