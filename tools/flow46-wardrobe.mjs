// The wardrobe & gear shop: a kindergartner earns coins from answers (they fly into the purse), opens the shop (O),
// tries on, buys, wears and upgrades gear; it shows on her character (and in her look for other players); powers
// work (faster boots, higher jump, wings float); a pet walks with her and finds coins; level-up card says what's new.
//   node tools/flow46-wardrobe.mjs [shotdir]   (dev server on :5199)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
let fails = 0; const errs = [];
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const page = await b.newPage({ viewport: { width: 1280, height: 760 } });
page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://localhost:5199/?auto=1&fresh=1&town=provo&offline=1&age=5&grade=0&name=Talia');
await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
await page.evaluate(() => { game.sparkUI?.showing && game.sparkUI.close(); });
await page.waitForTimeout(800);
// 1) coins for learning: a right answer pays and the coins fly
const c = await page.evaluate(async () => {
  const { emit } = await import('/src/game/events.js'); const P = game.player, c0 = P.coins;
  emit('learn', { item: { skill: 'k.count', level: 0 }, res: { firstTry: true, hints: 0 } });
  await new Promise((r) => setTimeout(r, 300)); const flying = document.querySelectorAll('#coinfx .cf-coin').length;
  emit('learn', { item: { skill: 'k.count', level: 0 }, res: { firstTry: true, hints: 0, rushed: true } });
  return { got: P.coins - c0, flying };
});
ok(c.got === 3 && c.flying === 3, `a clean answer pays 3 coins that fly to the purse; a guess pays 0 (${JSON.stringify(c)})`);
// 2) open the shop with O; buy and wear
await page.evaluate(() => { game.player.coins = 20000; game.learner.s.xp = { math: 2000, reading: 2000, science: 2000, social: 2000 }; });
await page.keyboard.press('KeyO'); await page.waitForTimeout(800);
const open = await page.evaluate(() => ({ on: !!document.querySelector('#wardrobe.on'), cards: document.querySelectorAll('.wd-card').length, mouse: game.wantsMouse() }));
ok(open.on && open.cards >= 5 && open.mouse, `O opens the shop with picture cards (${open.cards}) and the mouse is free`);
const buyFlow = async (slot, id, up = 0) => page.evaluate(async ([slot, id, up]) => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  document.querySelector(`.wd-tabs [data-slot="${slot}"]`).click(); await wait(100);
  document.querySelector(`.wd-card[data-id="${id}"]`).click(); await wait(150);
  document.querySelector('.wd-buy')?.click(); await wait(150);
  for (let i = 0; i < up; i++) { document.querySelector('.wd-up')?.click(); await wait(150); }
  return game.player.wardrobe.tier(id);
}, [slot, id, up]);
const t1 = await buyFlow('hat', 'tiara', 2);
const t2 = await buyFlow('outfit', 'princess_dress', 1);
const t3 = await buyFlow('back', 'butterfly_wings', 3);
const t4 = await buyFlow('feet', 'sparkle_boots');
const t5 = await buyFlow('hand', 'star_wand', 2);
const t6 = await buyFlow('pet', 'pet_puppy', 1);
const t7 = await buyFlow('trail', 'trail_sparkles');
ok(t1 === 3 && t2 === 2 && t3 === 4 && t4 === 1 && t5 === 3 && t6 === 2 && t7 === 1, `bought and upgraded: tiara gold, dress silver, wings rainbow, boots, wand gold, puppy silver, sparkles (${[t1, t2, t3, t4, t5, t6, t7]})`);
await page.evaluate(() => document.querySelector('.wd-card[data-id="pet_puppy"]')?.click());
await page.waitForTimeout(900);
await page.screenshot({ path: `${out}/wardrobe-shop.png` });
// 3) close: it's on her, in her look, powers on
await page.evaluate(() => game.wardrobeUI.close()); await page.waitForTimeout(500);
const w = await page.evaluate(() => {
  const ch = game.character, look = game.style.look();
  return { look: Object.keys(look).filter((k) => k.startsWith('g_')).length, fx: ch.gearFx?.length || 0, hand: !!ch.gearHand, gear: game.controller.gear, pet: game.world.pet?.kind, tier: game.world.pet?.tier };
});
ok(w.look === 7 && w.fx > 3 && w.hand, `gear is on her and in her look for other players (${w.look} pieces, ${w.fx} animations)`);
ok(w.gear.speed > 1.05 && w.gear.glide === 4, `powers: boots speed ${w.gear.speed}, wings glide ${w.gear.glide}`);
ok(w.pet === 'puppy' && w.tier === 2, `the puppy walks with her (${w.pet}, tier ${w.tier})`);
// walk a bit for the trail, then a picture in the world
const mv = await page.evaluate(async () => { for (let i = 0; i < 5 && game.sparkUI.showing; i++) { game.sparkUI.close(); await new Promise((r) => setTimeout(r, 300)); } game.ui.closeModal?.(); const c = game.controller, p0 = c.pos.clone(), k = c.keys; k.add('KeyW'); await new Promise((r) => setTimeout(r, 1500)); k.delete('KeyW'); return { d: c.pos.distanceTo(p0), en: c.enabled, seat: !!c.seat, dead: game.dead, room: !!game.room, trail: game.character.outfit.g_trail, busy: [game.challenge.open, !!game.dialogue.npc, game.sparkUI.showing, game.ui.modalOpen, game.wardrobeUI.open] }; }); console.log(JSON.stringify(mv));
const parts = await page.evaluate(() => game.style.parts.length);
ok(parts > 3, `sparkle trail while walking (${parts} sparkles)`);
// glide: hold jump, fall slower
const fall = await page.evaluate(async () => {
  const c = game.controller; c.pos.y += 30; c.grounded = false; c.vel.y = 0;
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ' })); c.keys?.add?.('Space');
  await new Promise((r) => setTimeout(r, 900));
  const v = c.vel.y, gl = c.gliding;
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ' })); c.keys?.delete?.('Space');
  return { v, gl };
});
ok(fall.gl && fall.v > -2, `wings: holding jump floats down (${JSON.stringify(fall)})`);
await page.evaluate(() => { const c = game.controller; c.pos.y = game.terrain.heightAt(c.pos.x, c.pos.z); c.vel.set(0, 0, 0); c.distTarget = 4; c.pitch = 0.15; c.yaw = c.facing + Math.PI; });
await page.waitForTimeout(700);
await page.screenshot({ path: `${out}/wardrobe-world.png` });
// pet finds coins
const pf = await page.evaluate(async () => { const c0 = game.player.coins; game._lastInput = performance.now(); game.style.findT = 0; await new Promise((r) => setTimeout(r, 400)); return game.player.coins - c0; });
ok(pf === 2, `the silver puppy found 2 coins (${pf})`);
// level up card
const lc = await page.evaluate(async () => { game.hud.levelUp('woodcutting', 10); await new Promise((r) => setTimeout(r, 500)); return document.querySelector('#lvlcard.show')?.innerText || ''; });
await page.screenshot({ path: `${out}/wardrobe-levelup.png` });
ok(/level\s*10/i.test(lc) && /oak/i.test(lc), `level-up card says what's new: ${lc.replace(/\s+/g, ' ').slice(0, 90)}`);
// saved
const saved = await page.evaluate(() => { game.save(); return JSON.parse(JSON.stringify(game.player.toJSON())).wardrobe; });
ok(saved?.owned?.tiara === 3 && saved?.worn?.hat === 'tiara', 'wardrobe is saved');
console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no page errors');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
await b.close();
