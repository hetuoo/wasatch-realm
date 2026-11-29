// Bigfoot boss fight: telegraphs, dodge, jump the shockwave, charge into a boulder (dazed), phases, yield, quest, rematch. node tools/flow18-bigfoot.mjs (dev server :5199)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
const wait = (ms) => page.waitForTimeout(ms);
const ev = (f, a) => page.evaluate(f, a);
await page.goto('http://localhost:5199/?auto=1&fresh=1&age=18&name=BF&world=solo&hour=13');
await page.waitForFunction(() => window.game?.started, null, { timeout: 120000 });
await wait(1500);
// set up: tutorial done, school done (no holds), quest chain at the boss step, standing near the lair
const setup = await ev(() => {
  const g = game, Q = g.quests;
  for (const id of ['first_steps', 'bf_tracks', 'bf_bait']) Q.state[id] = { status: 'done' };
  const d = g.learner.day(); for (const s of ['math', 'reading', 'science', 'social']) d.c[s] = 10;
  g.player.add('sword_bronze', 1); g.player.equip.weapon = 'sword_bronze';
  Q.start('bf_face');
  const pl = Q.place('bf_lair');
  g.controller.teleport(pl.x + 30, pl.z);
  return { lair: pl, offered: Q.def('bf_face').title };
});
await wait(2500);
const sp = await ev(() => { const c = game.creatures.list.find((c) => c.defId === 'bigfoot'); return c ? { hp: c.hp, x: c.pos.x, z: c.pos.z } : null; });
ok(!!sp, 'Bigfoot appears in his clearing when you come near', JSON.stringify(sp));
// walk in
await ev(() => { const g = game, c = g.creatures.list.find((c) => c.defId === 'bigfoot'); g.controller.teleport(c.pos.x + 10, c.pos.z); });
await wait(1500);
const eng = await ev(() => { const c = game.creatures.list.find((c) => c.defId === 'bigfoot'); return { st: c.bf?.st, engaged: c.bf?.engaged, bar: document.getElementById('bossbar').classList.contains('on'), hpMax: c.hpMax, banner: document.querySelector('#cine .cb-title').textContent + document.getElementById('banner').textContent }; });
ok(eng.engaged && eng.bar && /BIGFOOT|Bigfoot/.test(eng.banner), 'walking up starts the fight: title card + boss bar', JSON.stringify(eng));
await wait(3500);   // the movie entrance
ok(eng.hpMax >= 120 && eng.hpMax <= 1400, 'his health is scaled to your damage', eng.hpMax);
await wait(2500);
await page.screenshot({ path: '/tmp/bf-1-intro.png' });
// helper to force an attack and watch it
const force = (k, dist) => ev(([k, dist]) => {
  const g = game, c = g.creatures.list.find((c) => c.defId === 'bigfoot'), B = g.bosses;
  const a = Math.random() * 6.28;
  g.controller.teleport(c.pos.x + Math.cos(a) * dist, c.pos.z + Math.sin(a) * dist);
  c.facing = Math.atan2(g.controller.pos.x - c.pos.x, g.controller.pos.z - c.pos.z);
  B.ai(c).st = 'chase'; B.ai(c).cool = 0; B.ai(c).last = null; B.ai(c).last2 = null;
  // choose() picks by distance; nudge until we get the one we want
  for (let i = 0; i < 40; i++) { B.ai(c).st = 'chase'; B.choose(c, dist); if (B.ai(c).st === k) break; if (B.ai(c).tel) { B.drop(B.ai(c).tel); B.ai(c).tel = null; } }
  g.player.hp = g.player.maxHp;
  return B.ai(c).st;
}, [k, dist]);
const hp = () => ev(() => game.player.hp);
// 1. swipe: standing still in the cone hurts
let st = await force('swipe', 3);
await wait(250);
await page.screenshot({ path: '/tmp/bf-2-swipe-telegraph.png' });
let h0 = await hp(); await wait(1400); let h1 = await hp();
ok(st === 'swipe' && h1 < h0, 'swipe: standing in the red cone hurts', `${h0} -> ${h1}`);
// 2. swipe again, but dodge just before it lands
st = await force('swipe', 3);
h0 = await hp();
await page.waitForFunction(() => { const c = game.creatures.list.find((c) => c.defId === 'bigfoot'); return c.bf.t > 0.5; }, null, { timeout: 5000 });
console.log('DODGE', await ev(() => { const c = game.controller; c.stamina = 1; c.dodgeCool = 0; const pre = { en: c.enabled, dT: c.dodgeT, sw: c.swimming, room: c.room, st: c.stamina, paused: game.paused(), dead: game.dead }; c.dodge(); return JSON.stringify({ pre, after: c.dodgeT }); }));
await wait(1200); h1 = await hp();
ok(h1 === h0, 'swipe: a dodge roll at the right moment takes no damage', `${h0} -> ${h1}`);
// 3. pound: shockwave hits you on the ground, not in the air
st = await force('pound', 9);
await wait(700);
await page.screenshot({ path: '/tmp/bf-3-pound.png' });
h0 = await hp();
await wait(1600); h1 = await hp();
ok(st === 'pound' && h1 < h0, 'pound: the shockwave hits you if you stay on the ground', `${h0} -> ${h1}`);
st = await force('pound', 15);
h0 = await hp();
// a player who watches the ring and jumps as it arrives (checked every frame in the page)
await ev(() => { const tick = () => { const B = game.bosses, f = B.fx.find((x) => x.kind === 'wave' && x.t >= 0 && !x.jumped); const c = game.controller, p = c.pos;
  if (f && Math.abs(Math.hypot(p.x - f.x, p.z - f.z) - f.r) < 2.0 && c.grounded) { f.jumped = true; c.keys.add('Space'); setTimeout(() => c.keys.delete('Space'), 120); }
  if (!window.__stopJump) requestAnimationFrame(tick); }; tick(); });
await page.waitForFunction(() => { const c = game.creatures.list.find((c) => c.defId === 'bigfoot'); return c.bf.st !== 'pound' && !game.bosses.fx.some((x) => x.kind === 'wave'); }, null, { timeout: 8000 });
h1 = await hp(); await ev(() => (window.__stopJump = true));
await page.screenshot({ path: '/tmp/bf-3b-after.png' });
ok(h1 === h0, 'pound: jumping over the shockwave takes no damage', `${h0} -> ${h1}`);
// 4. boulders: telegraph circles, a boulder stays on the ground
st = await force('boulder', 12);
await wait(1300);
await page.screenshot({ path: '/tmp/bf-4-boulders.png' });
await wait(1500);
const rocks = await ev(() => game.bosses.rocks.length);
ok(st === 'boulder' && rocks >= 1, 'boulders: thrown, then lying on the ground', rocks);
// 5. charge into a boulder: dazed, double damage
const stun = await ev(async () => {
  const g = game, c = g.creatures.list.find((c) => c.defId === 'bigfoot'), B = g.bosses, A = B.ai(c);
  // put a boulder between him and the player
  const yaw = 0.7; c.facing = yaw;
  const px = c.pos.x + Math.sin(yaw) * 14, pz = c.pos.z + Math.cos(yaw) * 14;
  g.controller.teleport(px, pz);
  const rx = c.pos.x + Math.sin(yaw) * 7, rz = c.pos.z + Math.cos(yaw) * 7;
  const m = new (c.root.constructor)(); g.scene.add(m);
  B.rocks.push({ m, x: rx, z: rz, r: 1.0, until: performance.now() / 1000 + 20 });
  A.st = 'charge'; A.t = 0; A.yaw = yaw; A.tel = null;
  return true;
});
await wait(300);
await page.screenshot({ path: '/tmp/bf-5-charge.png' });
await page.waitForFunction(() => game.creatures.list.find((c) => c.defId === 'bigfoot').bf.st === 'stunned', null, { timeout: 8000 }).catch(() => {});
const dz = await ev(() => { const c = game.creatures.list.find((c) => c.defId === 'bigfoot'); return { st: c.bf.st, banner: document.getElementById('banner').textContent, bar: document.getElementById('bossbar').className }; });
ok(dz.st === 'stunned', 'charge: running into a boulder leaves him dazed', JSON.stringify(dz));
await page.screenshot({ path: '/tmp/bf-6-dazed.png' });
const dbl = await ev(() => { const c = game.creatures.list.find((c) => c.defId === 'bigfoot'); return [game.bosses.adjust(c, 5), (c.bf.st = 'chase', game.bosses.adjust(c, 5))]; });
ok(dbl[0] === 10 && dbl[1] === 5, 'dazed: your hits do double damage', JSON.stringify(dbl));
// 6. phases
const ph = await ev(() => { const g = game, c = g.creatures.list.find((c) => c.defId === 'bigfoot'), B = g.bosses; c.hp = Math.round(c.hpMax * 0.6); B.afterHit(c); const p2 = [c.bf.phase, c.bf.st, document.getElementById('banner').textContent]; c.hp = Math.round(c.hpMax * 0.3); c.bf.st = 'chase'; B.afterHit(c); return { p2, p3: [c.bf.phase, c.bf.st], eyes: c.parts.eyeMat.color.getHexString(), roarDmg: B.adjust(c, 7) }; });
ok(ph.p2[0] === 2 && ph.p2[1] === 'roar' && ph.p3[0] === 3 && ph.eyes === 'ff3020' && ph.roarDmg === 0, 'he roars into phase 2 and 3 (red eyes, can’t be hurt mid-roar)', JSON.stringify(ph));
await wait(2500);
await page.screenshot({ path: '/tmp/bf-7-furious.png' });
// 7. finish him with real sword swings
const fin = await ev(async () => {
  const g = game, c = g.creatures.list.find((c) => c.defId === 'bigfoot');
  c.hp = 3; c.bf.st = 'stunned'; c.bf.t = 0;
  g.controller.teleport(c.pos.x + Math.sin(c.facing) * 2.5, c.pos.z + Math.cos(c.facing) * 2.5);
  for (let i = 0; i < 30 && c.alive; i++) { g.controller.facing = Math.atan2(c.pos.x - g.controller.pos.x, c.pos.z - g.controller.pos.z); g.combat.cooldown = 0; g.combat.swing(); await new Promise((r) => setTimeout(r, 260)); c.bf.st = 'stunned'; c.bf.t = 0; }
  return { alive: c.alive, step: g.quests.state.bf_face?.step, wins: g.player.flags.bigfootWins };
});
ok(!fin.alive && fin.step === 1 && fin.wins === 1, 'beating him advances the quest (talk to Bertie)', JSON.stringify(fin));
await wait(3500);
await page.screenshot({ path: '/tmp/bf-8-yield.png' });
await wait(9000);
const gone = await ev(() => !game.creatures.list.some((c) => c.defId === 'bigfoot') && !document.getElementById('bossbar').classList.contains('on'));
ok(gone, 'he sits, bows, then walks off into the trees and is gone');
// 8. talk to Bertie: reward + title, then the rematch stump
const rw = await ev(() => { const g = game; g.quests.runTalkStep('bf_face'); return { done: g.quests.isDone('bf_face'), braid: g.player.has('bf_braid', 1), title: g.player.flags.title }; });
ok(rw.done && rw.braid && rw.title === 'Friend of Bigfoot', 'Bertie gives Bigfoot’s braid and the title “Friend of Bigfoot”', JSON.stringify(rw));
const re = await ev(() => { const g = game, pl = g.quests.place('bf_lair'); g.controller.teleport(pl.x + 1, pl.z); const out = []; g.bosses.candidates(g.controller.pos.x, g.controller.pos.z, out); const lab = out[0]?.label; out[0]?.run(); const c = g.creatures.list.find((c) => c.defId === 'bigfoot' && c.alive); return { lab, spawned: !!c }; });
ok(/rematch 2/.test(re.lab || '') && re.spawned, 'the stump calls him back for a rematch', re.lab);
await wait(3000);
const re2 = await ev(() => { const c = game.creatures.list.find((c) => c.defId === 'bigfoot' && c.alive); return { hpMax: c.hpMax, rage: c.rage }; });
ok(re2.rage > 1, 'rematches are tougher', JSON.stringify(re2));
console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no page errors');
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
await browser.close();
