// Rides test: parent's Tacoma + kid's bike / trail bike / scooter. node tools/flow13.mjs <outdir>   (dev server on :5199)
//   truck: parked, get in, speed, drift, boost, air, crash, get out, R, save/reload, night.
//   kid: nothing at first, garage ladder, parent unlocks bike -> R rides it, pedal speed, sprint, hop, 360 trick,
//   bell, hop off; scooter + trail bike; the dashboard unlock buttons.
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
const st = () => page.evaluate(() => {
  const G = game.garage, R = G.cur || G.ride('tacoma') || G.ride(G.last);
  return { driving: G.driving, id: R?.id, x: R.pos.x, z: R.pos.z, y: R.pos.y, yaw: R.yaw, sp: Math.hypot(R.v.x, R.v.z), vR: R.v.x * -Math.cos(R.yaw) + R.v.z * Math.sin(R.yaw), boost: R.boost, grounded: R.grounded, mph: +G.hud.speed.textContent, gear: G.hud.gear.textContent, fps: window.__fps, pop: G.hud.pop.textContent };
});
const wait = (ms) => page.waitForTimeout(ms);
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
// put the current ride on an open, dry straight (no colliders or water for 320 units)
const openRoad = () => page.evaluate(() => {
  const T = game.terrain, col = game.colliders, R = game.garage.cur;
  for (let tries = 0; tries < 4000; tries++) {
    const x = (Math.random() - 0.5) * T.W * 0.6, z = (Math.random() - 0.5) * T.D * 0.6, yaw = Math.random() * 6.28;
    let good = true; const h0 = T.heightAt(x, z);
    for (let d = 0; d < 320 && good; d += 3) {
      const px = x + Math.sin(yaw) * d, pz = z + Math.cos(yaw) * d;
      if (T.waterLevelAt(px, pz) > -1e9 || Math.abs(T.heightAt(px, pz) - h0) > 12) good = false;
      for (const c of col.near(px, pz)) if (!c.off && Math.hypot(c.x - px, c.z - pz) < 7) good = false;
    }
    if (good) { R.place(x, z, yaw); game.controller.yaw = yaw; return true; }
  }
  return false;
});

// ===================== the parent's truck
await page.goto('http://localhost:5199/?auto=1&fresh=1&parent=1&hour=11');
await page.waitForFunction(() => window.game?.started && game.garage, null, { timeout: 120000 });
await wait(2500);
let s = await page.evaluate(() => { const T = game.garage.ride('tacoma'); return { role: game.profile.role, has: game.garage.has('tacoma'), truck: !!T, size: game.character.size, d: T ? Math.hypot(T.pos.x - game.controller.pos.x, T.pos.z - game.controller.pos.z) : -1 }; });
ok(s.role === 'parent' && s.has && s.truck, `parent player starts with a parked Tacoma (${s.d.toFixed(1)} away, grown-up size ${s.size.toFixed(2)})`);
await page.evaluate(() => { const c = game.controller, T = game.garage.ride('tacoma'); c.yaw = Math.atan2(T.pos.x - c.pos.x, T.pos.z - c.pos.z) + 0.25; c.pitch = 0.2; c.distTarget = 6; });
await wait(800); await shot('01-parked');
await page.evaluate(() => { const p = game.garage.ride('tacoma').doorPoint(); game.controller.teleport(p.x, p.z); });
await wait(300);
const prompt = await page.evaluate(() => document.getElementById('prompt').textContent);
ok(/Tacoma/.test(prompt), `prompt near the truck: "${prompt.trim()}"`);
await page.keyboard.press('e'); await wait(400);
s = await st(); ok(s.driving && s.id === 'tacoma', 'E gets in');
await shot('02-in-cab');
ok(await openRoad(), 'found an open straight for the speed test');
await wait(400);
const s0 = await st();
await page.keyboard.down('w'); await wait(1500);
let s1 = await st(); ok(s1.sp > 18, `accelerates: ${s1.mph} mph after 1.5 s, gear ${s1.gear}`);
await wait(5000);
s1 = await st(); ok(s1.mph >= 100, `drives fast: ${s1.mph} mph, gear ${s1.gear}, moved ${Math.hypot(s1.x - s0.x, s1.z - s0.z).toFixed(0)} u, fps ${s1.fps?.toFixed(0)}`);
await shot('03-speed');
await page.keyboard.down('Shift'); await wait(1300);
const sb = await st(); ok(sb.boost < 0.95 || sb.mph > s1.mph + 10, `boost: ${sb.mph} mph, meter ${sb.boost.toFixed(2)}`);
ok(await page.evaluate(() => +getComputedStyle(document.getElementById('speedlines')).opacity > 0.1), 'speed lines on at full boost');
await shot('04-boost');
await page.keyboard.up('Shift');
await openRoad(); await page.evaluate(() => { const R = game.garage.cur; R.v.set(Math.sin(R.yaw) * 45, 0, Math.cos(R.yaw) * 45); });
await page.keyboard.down('d'); await page.keyboard.down(' ');
await wait(700);
const sd = await st(); ok(Math.abs(sd.vR) > 3, `handbrake slide: lateral ${sd.vR.toFixed(1)} u/s at ${sd.mph} mph`);
await shot('05-drift');
await page.keyboard.up(' '); await page.keyboard.up('d');
await page.evaluate(() => { const R = game.garage.cur; R.grounded = false; R.vy = 6; R.pos.y += 4; });
await wait(250); ok(!(await st()).grounded, 'airborne');
await page.waitForFunction(() => game.garage.cur.grounded, null, { timeout: 5000 }).catch(() => {}); ok((await st()).grounded, 'lands');
await page.keyboard.up('w'); await page.keyboard.down('s'); await wait(3000); await page.keyboard.up('s');
const sst = await st(); ok(sst.gear === 'R' || sst.sp < 6, `brakes then reverses (${sst.sp.toFixed(1)} u/s, gear ${sst.gear})`);
const crash = await page.evaluate(async () => {
  const R = game.garage.cur, col = game.colliders, t = game.TOWNS.find((x) => x.name === 'Provo');
  let best = null;
  for (let a = 0; a < 6.28; a += 0.2) for (let r = 8; r < t.r; r += 3) { const x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r; for (const c of col.near(x, z)) if (c.type === 1 && c.hw > 2 && !best) best = c; }
  if (!best) return null;
  const sx = best.x - Math.sin(0.3) * 25, sz = best.z - Math.cos(0.3) * 25;
  R.place(sx, sz, Math.atan2(best.x - sx, best.z - sz));
  R.v.set(Math.sin(R.yaw) * 30, 0, Math.cos(R.yaw) * 30);
  await new Promise((r) => setTimeout(r, 1600));
  const [lx, lz] = col.toLocal(best, R.pos.x, R.pos.z);
  return { inside: Math.abs(lx) < best.hw && Math.abs(lz) < best.hd };
});
ok(crash && !crash.inside, 'crashing into a house stops the truck outside it');
await page.evaluate(() => game.garage.cur.v.set(0, 0, 0)); await wait(200);
await page.keyboard.press('e'); await wait(400);
s = await st(); ok(!s.driving, 'E gets out');
await page.evaluate(() => { const c = game.controller; c.teleport(c.pos.x + 60, c.pos.z + 40); });
await wait(300); await page.keyboard.press('r'); await wait(600);
s = await st(); ok(s.driving && s.id === 'tacoma', 'R calls the truck and gets you in');
await page.evaluate(() => game.garage.cur.v.set(0, 0, 0)); await page.keyboard.press('e'); await wait(300);
const before = await page.evaluate(() => { game.save(); const T = game.garage.ride('tacoma'); return { x: T.pos.x, z: T.pos.z }; });
await page.goto('http://localhost:5199/?auto=1&parent=1&hour=21.5');
await page.waitForFunction(() => window.game?.started && game.garage, null, { timeout: 120000 });
await wait(800);
const after = await page.evaluate(() => { const T = game.garage.ride('tacoma'); return T ? { x: T.pos.x, z: T.pos.z } : null; });
ok(after && Math.hypot(after.x - before.x, after.z - before.z) < 0.5, 'truck is where it was parked after reload');
await page.keyboard.press('r'); await page.keyboard.down('w'); await wait(2500);
await shot('06-night'); await page.keyboard.up('w');

// ===================== a kid and the bike
await page.goto('http://localhost:5199/?auto=1&fresh=1&hour=11');
await page.waitForFunction(() => window.game?.started && game.garage, null, { timeout: 120000 });
await wait(800);
ok(await page.evaluate(() => game.garage.usable().map((r) => r.id).join() === 'scooter' && !game.garage.rides.size), 'kid starts with just the scooter (tier 1)');
await page.evaluate(() => { game.sparkUI.queue = () => {}; while (game.sparkUI.showing) game.sparkUI.close(); });   // Skye's cards are tested elsewhere
await page.keyboard.down('Shift'); await page.keyboard.press('r'); await page.keyboard.up('Shift'); await wait(400);
const modal = await page.evaluate(() => document.getElementById('modal').innerText);
ok(/Garage/.test(modal) && /Rider level 1/.test(modal) && /Rock crawler/.test(modal), 'Shift+R opens the garage with the ride ladder');
await shot('07-garage-locked');
await page.evaluate(() => { game.ui.closeModal(); game.profile.unlocks.bike = Date.now(); game.profiles.update(game.profile); game.garage.summon('bike', true); });
await wait(600);
s = await st(); ok(s.driving && s.id === 'bike', 'a gifted bike: on it');
ok(await openRoad(), 'open straight for the bike');
await wait(300);
await page.keyboard.down('w'); await wait(3500);
const b1 = await st(); ok(b1.sp > 12 && b1.sp < 20, `pedals to ${b1.mph} mph (${b1.sp.toFixed(1)} u/s; running is 8.5)`);
await shot('08-bike');
await page.keyboard.down('Shift'); await wait(1500);
const b2 = await st(); ok(b2.sp > b1.sp + 1.5 && b2.boost < 0.95, `pedal hard: ${b2.mph} mph, legs ${b2.boost.toFixed(2)}`);
await page.keyboard.up('Shift');
await page.keyboard.press(' '); await wait(120);
ok(!(await st()).grounded, 'Space hops');
await wait(800);
// a 360: launch high and hold D
await openRoad();
await page.evaluate(() => { const R = game.garage.cur; R.v.set(Math.sin(R.yaw) * 14, 0, Math.cos(R.yaw) * 14); R.grounded = false; R._hop = true; R.vy = 14; R.pos.y += 0.3; R.spin = 0; });
await page.keyboard.down('d'); await wait(550); await shot('09-bike-trick');
await page.waitForFunction(() => Math.abs(game.garage.cur.spin) > 6.1 || game.garage.cur.grounded, null, { timeout: 3000 }).catch(() => {});
await page.keyboard.up('d');
await page.waitForFunction(() => game.garage.tricks > 0 || /360|720|FAKIE|Whoa/.test(game.garage.hud.pop.textContent), null, { timeout: 3000 }).catch(() => {});
const tr = await page.evaluate(() => ({ pop: game.garage.hud.pop.textContent, tricks: game.garage.tricks }));
if (!/360|720|FAKIE|Whoa/.test(tr.pop)) console.log('trick state', await page.evaluate(() => { const R = game.garage.cur; return JSON.stringify({ g: R.grounded, vy: R.vy, spin: R.spin, airT: R.airT, y: R.pos.y, ground: R.smoothGround(), v: R.v.toArray(), en: game.controller.enabled, dead: game.dead, modal: game.ui.modal, menu: document.getElementById('menu').className, chal: game.challenge.open, spark: !!game.sparkUI.cur, dlg: game.dialogue.npc?.name, chat: game.guide.chatOpen, panel: game.ui.panelOpen, map: game.hud.mapOpen, busy: game.actions.busy, pos: [game.controller.pos.x, game.controller.pos.z] }); }));
ok(/360|720|FAKIE|Whoa/.test(tr.pop), `air spin trick: "${tr.pop}" (tricks ${tr.tricks})`);
await page.keyboard.press('f');
await page.keyboard.up('w'); await page.keyboard.down('s'); await wait(1500); await page.keyboard.up('s');
await page.keyboard.press('e'); await wait(300);
s = await st(); if (s.driving) console.log('hop-off state', await page.evaluate(() => JSON.stringify({ modal: game.ui.modal, chal: game.challenge?.open, chalExt: game.challenge?.ext, spark: game.sparkUI?.showing, sparkTxt: document.querySelector('#spark, .spark')?.innerText?.slice(0, 80), dlg: game.dialogue?.npc?.name, v: game.garage.cur?.v.length(), started: game.started }))); ok(!s.driving, 'E hops off');
const parked = await page.evaluate(() => { const R = game.garage.ride('bike'); return { lean: R.susp.r, d: Math.hypot(R.pos.x - game.controller.pos.x, R.pos.z - game.controller.pos.z) }; });
ok(parked.lean < -0.05 && parked.d < 2, `bike stands on its kickstand next to you (lean ${parked.lean.toFixed(2)})`);
await page.evaluate(() => { const c = game.controller, R = game.garage.ride('bike'); c.yaw = Math.atan2(R.pos.x - c.pos.x, R.pos.z - c.pos.z) + 0.6; c.distTarget = 4; c.pitch = 0.2; });
await wait(600); await shot('10-bike-parked');
// scooter + trail bike
await page.evaluate(() => { game.profile.unlocks.scooter = Date.now(); game.profile.unlocks.trail = Date.now(); game.profiles.update(game.profile); game.sparkUI.queue = () => {}; while (game.sparkUI.showing) game.sparkUI.close(); });   // Skye's cards would sit on top of the garage
await page.keyboard.down('Shift'); await page.keyboard.press('r'); await page.keyboard.up('Shift'); await wait(400);
const g2 = await page.evaluate(() => document.querySelectorAll('#modal [data-call]').length);
if (!g2) console.log('state', await page.evaluate(() => JSON.stringify({ modal: game.ui.modal, spark: game.sparkUI.open, sparkShow: game.sparkUI.showing, menu: document.getElementById('menu').className, cur: game.garage.cur?.id, chal: game.challenge.open, dlg: !!game.dialogue.npc, act: document.activeElement?.tagName })));
ok(g2 === 3, `garage lists 3 rides to pick (${g2})`);
await page.click('#modal .gr-paint[data-ride="bike"] button:nth-child(2)'); await wait(300);
ok(await page.evaluate(() => game.profile.rideColors?.bike === 0xc8463a && !!document.querySelector('#modal .gr-paint[data-ride="bike"] button.on')), 'garage paints the bike');
await shot('11a-garage-paint');
await page.click('#modal [data-call="scooter"]'); await wait(500);
s = await st(); ok(s.driving && s.id === 'scooter', 'garage → scooter');
await openRoad(); await wait(200);
await page.keyboard.down('w'); await wait(2500);
const sc = await st(); ok(sc.sp > 7 && sc.sp < 14, `scooter kicks to ${sc.mph} mph`);
await shot('11-scooter');
await page.keyboard.up('w'); await page.keyboard.down('s'); await wait(1500); await page.keyboard.up('s');
await page.keyboard.down('Shift'); await page.keyboard.press('r'); await page.keyboard.up('Shift'); await wait(400);
await page.click('#modal [data-call="trail"]'); await wait(600);
s = await st(); ok(s.driving && s.id === 'trail', 'garage → trail bike (hops off the scooter first)');
// climbing: trail bike vs bike up the same slope
const climb = await page.evaluate(async () => {
  const T = game.terrain, G = game.garage;
  let spot = null;
  for (let i = 0; i < 6000 && !spot; i++) {
    const x = (Math.random() - 0.5) * T.W * 0.6, z = (Math.random() - 0.5) * T.D * 0.6;
    if (T.waterLevelAt(x, z) > -1e9) continue;
    const n = T.normalAt(x, z); if (n.y > 0.94 || n.y < 0.86) continue;
    const yaw = Math.atan2(-n.x, -n.z);   // straight uphill
    let clear = true; for (let d = 0; d < 40; d += 2) for (const c of game.colliders.near(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d)) if (!c.off && Math.hypot(c.x - x - Math.sin(yaw) * d, c.z - z - Math.cos(yaw) * d) < 3) clear = false;
    if (clear) spot = { x, z, yaw };
  }
  if (!spot) return null;
  const run = async () => { G.cur.place(spot.x, spot.z, spot.yaw); game.controller.keys.add('KeyW'); await new Promise((r) => setTimeout(r, 2500)); game.controller.keys.delete('KeyW'); return Math.hypot(G.cur.pos.x - spot.x, G.cur.pos.z - spot.z); };
  const trail = await run();
  G.cur.v.set(0, 0, 0); G.exit(true); G.summon('bike', true);
  const bike = await run();
  return { trail, bike };
});
ok(climb && climb.trail > climb.bike * 1.2, `trail bike climbs farther uphill (${climb && climb.trail.toFixed(1)} vs bike ${climb && climb.bike.toFixed(1)})`);
await page.evaluate(() => { game.garage.cur.v.set(0, 0, 0); game.garage.exit(true); });
// dashboard
await page.evaluate(() => document.getElementById('parents').click());
await wait(300);
await page.fill('#pin-in', '1234');
const hitPin = await page.evaluate(() => { const b = document.getElementById('pin-ok').getBoundingClientRect(); const el = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return el?.id || el?.className || el?.tagName; });
ok(hitPin === 'pin-ok', `PIN button is on top (${hitPin})`);
await page.press('#pin-in', 'Enter'); await wait(400);
await page.evaluate(() => [...document.querySelectorAll('.dtabs button[data-id]')].find((b) => b.textContent.trim() === 'Tester')?.click()); await wait(300);
const dash = await page.evaluate(() => document.getElementById('parentbox').innerText);
if (!/Undo/.test(dash)) console.log(dash.slice(0, 600));
ok(/Rides: earned by riding/.test(dash) && /Take back/.test(dash) && /Parent player/.test(dash), 'dashboard: rides section + add parent player');
await shot('12-dashboard');
ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 5).join(' | ') : ''));
await browser.close();
