// Driving test: parent player + Tacoma. node tools/flow13.mjs <outdir>   (dev server on :5199)
//   parked truck, get in, accelerate, top speed, drift (handbrake), boost, jump/land, crash, get out,
//   save/reload keeps the truck, kid player has no truck and sees the garage ladder, dashboard unlock.
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || 'flow13';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/GPU stall|favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });
const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) process.exitCode = 1; };
const st = () => page.evaluate(() => { const G = game.garage; return { driving: G.driving, x: G.pos.x, z: G.pos.z, y: G.pos.y, yaw: G.yaw, sp: Math.hypot(G.v.x, G.v.z), vR: G.v.x * -Math.cos(G.yaw) + G.v.z * Math.sin(G.yaw), boost: G.boost, grounded: G.grounded, mph: +G.hud.speed.textContent, gear: G.hud.gear.textContent, fps: window.__fps }; });
const wait = (ms) => page.waitForTimeout(ms);
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });

await page.goto('http://localhost:5199/?auto=1&fresh=1&parent=1&hour=11');
await page.waitForFunction(() => window.game?.started && game.garage, null, { timeout: 120000 });
await wait(2500);
let s = await page.evaluate(() => ({ role: game.profile.role, has: game.garage.has('tacoma'), truck: !!game.garage.truck, scale: game.character.outfit.scale, d: Math.hypot(game.garage.pos.x - game.controller.pos.x, game.garage.pos.z - game.controller.pos.z) }));
ok(s.role === 'parent' && s.has && s.truck, `parent player starts with a parked Tacoma (${s.d.toFixed(1)} away, grown-up scale ${s.scale})`);
// look at the truck from a nice angle
await page.evaluate(() => { const c = game.controller, G = game.garage; c.yaw = Math.atan2(G.pos.x - c.pos.x, G.pos.z - c.pos.z) + 0.25; c.pitch = 0.2; c.distTarget = 6; });
await wait(800); await shot('01-parked');
// walk up and press E
await page.evaluate(() => { const G = game.garage, p = G.doorPoint(); game.controller.teleport(p.x, p.z); });
await wait(300);
const prompt = await page.evaluate(() => document.getElementById('prompt').textContent);
ok(/Tacoma/.test(prompt), `prompt near the truck: "${prompt.trim()}"`);
await page.keyboard.press('e'); await wait(400);
s = await st(); ok(s.driving, 'E gets in');
await shot('02-in-cab');
// move to an open, dry straight (no colliders or water for 400 units) to test speed
const open = await page.evaluate(() => {
  const T = game.terrain, col = game.colliders, G = game.garage;
  for (let tries = 0; tries < 4000; tries++) {
    const x = (Math.random() - 0.5) * T.W * 0.6, z = (Math.random() - 0.5) * T.D * 0.6, yaw = Math.random() * 6.28;
    let good = true, h0 = T.heightAt(x, z);
    for (let d = 0; d < 320 && good; d += 3) {
      const px = x + Math.sin(yaw) * d, pz = z + Math.cos(yaw) * d;
      if (T.waterLevelAt(px, pz) > -1e9 || Math.abs(T.heightAt(px, pz) - h0) > 40) good = false;
      for (const c of col.near(px, pz)) if (!c.off && Math.hypot(c.x - px, c.z - pz) < 7) good = false;
    }
    if (good) { G.place(x, z, yaw); game.controller.yaw = yaw; return { x, z, yaw }; }
  }
  return null;
});
ok(!!open, 'found an open straight for the speed test');
await wait(500);
// accelerate
const s0 = await st();
await page.keyboard.down('w'); await wait(1500);
let s1 = await st(); ok(s1.sp > 15, `accelerates: ${s1.mph} mph after 1.5 s, gear ${s1.gear}`);
await wait(2500);
s1 = await st(); ok(s1.sp > 30, `top end: ${s1.mph} mph (${s1.sp.toFixed(1)} u/s), gear ${s1.gear}, moved ${Math.hypot(s1.x - s0.x, s1.z - s0.z).toFixed(0)} u, fps ${s1.fps?.toFixed(0)}`);
await shot('03-speed');
// drift: steer + handbrake
await page.keyboard.down('d'); await page.keyboard.down(' ');
await wait(700);
let sd = await st(); ok(Math.abs(sd.vR) > 3, `handbrake turn slides: lateral ${sd.vR.toFixed(1)} u/s at ${sd.mph} mph, yaw change ${(sd.yaw - s1.yaw).toFixed(2)}`);
await shot('04-drift');
await page.keyboard.up(' '); await page.keyboard.up('d');
await wait(800);
// boost
const b0 = (await st()).boost;
await page.keyboard.down('Shift'); await wait(1200);
const sb = await st(); ok(sb.boost < b0 && sb.sp > s1.sp * 0.9, `boost burns (${b0.toFixed(2)} -> ${sb.boost.toFixed(2)}), ${sb.mph} mph`);
await shot('05-boost');
await page.keyboard.up('Shift');
// a jump: drop the truck from height at speed and check it lands
await page.evaluate(() => { const G = game.garage; G.grounded = false; G.vy = 6; G.pos.y += 4; });
await wait(250); const sa = await st(); ok(!sa.grounded, 'airborne');
await shot('06-air');
await wait(1500); const sl = await st(); ok(sl.grounded, 'lands');
// brake to stop and look at mph/gear
await page.keyboard.up('w'); await page.keyboard.down('s'); await wait(2500); await page.keyboard.up('s');
let sst = await st(); ok(sst.gear === 'R' || sst.sp < 6, `brakes then reverses (${sst.sp.toFixed(1)} u/s, gear ${sst.gear})`);
// crash into a building: aim at the nearest house in Provo
const crash = await page.evaluate(async () => {
  const G = game.garage, col = game.colliders, t = game.TOWNS.find((x) => x.name === 'Provo');
  let best = null;
  for (let a = 0; a < 6.28; a += 0.2) for (let r = 8; r < t.r; r += 3) {
    const x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r;
    for (const c of col.near(x, z)) if (c.type === 1 && c.hw > 2 && !best) best = c;
  }
  if (!best) return null;
  const yaw = 0.3, sx = best.x - Math.sin(yaw) * 25, sz = best.z - Math.cos(yaw) * 25;
  G.place(sx, sz, Math.atan2(best.x - sx, best.z - sz));
  G.v.set(Math.sin(G.yaw) * 30, 0, Math.cos(G.yaw) * 30);
  await new Promise((r) => setTimeout(r, 1600));
  const inside = (() => { const [lx, lz] = col.toLocal(best, G.pos.x, G.pos.z); return Math.abs(lx) < best.hw && Math.abs(lz) < best.hd; })();
  return { inside, sp: Math.hypot(G.v.x, G.v.z) };
});
ok(crash && !crash.inside, `crashing into a house stops the truck outside it (${JSON.stringify(crash)})`);
await shot('07-crash');
// get out
await page.evaluate(() => { game.garage.v.set(0, 0, 0); });
await wait(200);
await page.keyboard.press('e'); await wait(400);
s = await st(); ok(!s.driving, 'E gets out');
const pd = await page.evaluate(() => Math.hypot(game.controller.pos.x - game.garage.pos.x, game.controller.pos.z - game.garage.pos.z));
ok(pd > 1.5 && pd < 4, `standing by the driver door (${pd.toFixed(1)})`);
// R calls it back from far away
await page.evaluate(() => { const c = game.controller; c.teleport(c.pos.x + 60, c.pos.z + 40); });
await wait(300); await page.keyboard.press('r'); await wait(500);
const rd = await page.evaluate(() => Math.hypot(game.controller.pos.x - game.garage.pos.x, game.controller.pos.z - game.garage.pos.z));
ok(rd < 8, `R calls the truck (${rd.toFixed(1)} away)`);
// save + reload keeps it
const before = await page.evaluate(() => { game.save(); return { x: game.garage.pos.x, z: game.garage.pos.z }; });
await page.goto('http://localhost:5199/?auto=1&parent=1&hour=11');
await page.waitForFunction(() => window.game?.started && game.garage, null, { timeout: 120000 });
await wait(800);
const after = await page.evaluate(() => game.garage.truck ? { x: game.garage.pos.x, z: game.garage.pos.z } : null);
ok(after && Math.hypot(after.x - before.x, after.z - before.z) < 0.5, 'truck is where it was parked after reload');
// night drive
await page.evaluate(() => { game.sky.hour = 21.5; const G = game.garage, p = G.doorPoint(); game.controller.teleport(p.x, p.z); });
await wait(300); await page.keyboard.press('e'); await page.keyboard.down('w'); await wait(2500);
await shot('08-night'); await page.keyboard.up('w');

// a kid: no truck, R shows the garage ladder; a parent unlocks the truck from the dashboard data
await page.goto('http://localhost:5199/?auto=1&fresh=1&hour=11');
await page.waitForFunction(() => window.game?.started && game.garage, null, { timeout: 120000 });
await wait(800);
const kid = await page.evaluate(() => ({ truck: !!game.garage.truck, usable: game.garage.usable().length }));
ok(!kid.truck && !kid.usable, 'kid starts with no rides');
await page.keyboard.press('r'); await wait(400);
const modal = await page.evaluate(() => document.getElementById('modal').innerText);
ok(/Garage/.test(modal) && /training wheels/.test(modal), 'R opens the garage with the real-life ladder');
await shot('09-garage');
await page.evaluate(() => { game.ui.closeModal(); game.profile.unlocks.tacoma = Date.now(); game.profiles.update(game.profile); });
await page.keyboard.press('r'); await wait(500);
ok(await page.evaluate(() => !!game.garage.truck), 'after a parent confirms, R calls the truck for the kid');
// dashboard shows the rides section with unlock buttons
await page.evaluate(() => document.getElementById('parents').click());
await wait(300);
await page.fill('#pin-in', '1234'); await page.click('#pin-ok'); await wait(400);
await page.evaluate(() => [...document.querySelectorAll('.dtabs button[data-id]')].find((b) => b.textContent.trim() === 'Tester')?.click()); await wait(300);
const dash = await page.evaluate(() => document.getElementById('parentbox').innerText);
ok(/Rides: unlocked in real life/.test(dash) && /They did it for real/.test(dash) && /Parent player/.test(dash), 'dashboard: rides section + add parent player');
await shot('10-dashboard');
ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 5).join(' | ') : ''));
await browser.close();
