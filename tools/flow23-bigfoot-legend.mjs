// The Bigfoot hunt, made immersive (game/bigfoot-country.js + game/boss.js + ui/photo.js), as a 10-year-old:
// his forest closes in (fog, gloom), wood knocks get an answer and Skye points the way, a fresh footprint trail,
// the glimpse between the trees, the movie entrance (bars, camera, title), the drums, the golden boulder knocked back
// (dazed), the phase-3 vanish into the fog and the drop, then a photo with him. node tools/flow23-bigfoot-legend.mjs
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });
let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
const wait = (ms) => page.waitForTimeout(ms);
const ev = (f, a) => page.evaluate(f, a);
await page.goto('http://localhost:5199/?auto=1&fresh=1&age=10&grade=4.5&name=Hunter&world=solo&hour=14');
await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
await wait(1200);
await ev(() => {
  const g = game, Q = g.quests;
  g.profile.settings.voices = false; g.voice.stop(); while (g.sparkUI.cur) { g.sparkUI.cur = null; g.sparkUI.close?.(); }
  for (const id of ['first_steps', 'bf_tracks', 'bf_bait']) Q.state[id] = { status: 'done' };
  const d = g.learner.day(); for (const s of ['math', 'reading', 'science', 'social']) d.c[s] = 10;
  g.player.add('sword_bronze', 1); g.player.equip.weapon = 'sword_bronze';
  Q.start('bf_face'); g.guide.stopLeading();
  g.bigfootCountry.glimpsed = true;   // the glimpse is tested on its own below
  // a fresh player gets Skye's story chapter after a while: keep it closed so the screenshots show the hunt
  setInterval(() => { if (g.sparkUI.cur?.type === 'story') { g.sparkUI.cur = null; g.sparkUI.close?.(); } }, 200);
  const c = Q.place('bf_clearing'); g.controller.teleport(c.x + 4, c.z + 4);
});
await wait(5000);
// 1. his forest closes in
const mood = await ev(() => ({ k: game.bigfootCountry.k, fog: game.sky.fogMul, gloom: game.sky.gloom, far: Math.round(game.scene.fog.far) }));
ok(mood.k > 0.8 && mood.fog < 0.4 && mood.gloom > 0.25, 'in his forest: the fog closes in and the light goes gloomy', JSON.stringify(mood));
// 2. fresh footprints to the lair
const prints = await ev(() => game.bigfootCountry.trail?.count || 0);
ok(prints > 10, 'a trail of fresh giant footprints leads to his lair', prints);
// 3. knock on a tree, something knocks back, Skye points
const knock = await ev(() => {
  const g = game, p = g.controller.pos;
  let tree = null, bd = 1e9; for (const n of g.veg.nodes) if (n.kind === 'tree' && n.type !== 'bush' && n.alive) { const d = Math.hypot(n.x - p.x, n.z - p.z); if (d < bd) { bd = d; tree = n; } }
  g.controller.teleport(tree.x + 1.3, tree.z);
  const out = []; g.bigfootCountry.candidates(tree.x + 1.3, tree.z, out);
  const c = out.find((o) => /Knock/.test(o.label)); if (c) c.run();
  return c?.label || null;
});
ok(!!knock, 'by a tree: “Knock on the tree” is offered', knock);
await page.waitForFunction(() => /knocked back|that way|right here/i.test(document.getElementById('skye-bubble')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
const answer = await ev(() => ({ bubble: document.getElementById('skye-bubble')?.textContent, pointing: !!game.guide.pointing }));
ok(/knocked back|that way|right here/i.test(answer.bubble || '') && answer.pointing, '...something knocks back and Skye points the way', JSON.stringify(answer));
await page.screenshot({ path: `${out}/bf-forest.png` });
// 4. the glimpse
await ev(() => { const g = game, L = g.quests.place('bf_lair'); g.bigfootCountry.glimpsed = false; const a = 2.2; g.controller.teleport(L.x + Math.sin(a) * 70, L.z + Math.cos(a) * 70); });
await page.waitForFunction(() => !!game.bigfootCountry.gl, null, { timeout: 8000 }).catch(() => {});
ok(await ev(() => !!game.bigfootCountry.gl), 'on the way in: a glimpse of him between the trees');
await wait(1600);
await page.screenshot({ path: `${out}/bf-glimpse.png` });
await page.waitForFunction(() => !game.bigfootCountry.gl, null, { timeout: 12000 }).catch(() => {});
ok(await ev(() => !game.bigfootCountry.gl), '...and then he is gone');
// 5. the entrance
await ev(() => { const g = game, L = g.quests.place('bf_lair'); g.controller.teleport(L.x + 30, L.z); });
await page.waitForFunction(() => game.creatures.list.some((c) => c.defId === 'bigfoot'), null, { timeout: 10000 });
await ev(() => { const g = game, c = g.creatures.list.find((c) => c.defId === 'bigfoot'); g.controller.teleport(c.pos.x + 10, c.pos.z); });
await page.waitForFunction(() => document.body.classList.contains('cine-on'), null, { timeout: 8000 }).catch(() => {});
const cine = await ev(() => ({ on: document.body.classList.contains('cine-on'), locked: !game.controller.enabled }));
ok(cine.on && cine.locked, 'the fight opens like a movie: black bars, the camera taken', JSON.stringify(cine));
await wait(2000);
await page.screenshot({ path: `${out}/bf-entrance.png` });
ok(await ev(() => /BIGFOOT/.test(document.querySelector('#cine.title .cb-title')?.textContent || '')), 'the BIGFOOT title card');
await page.waitForFunction(() => !document.body.classList.contains('cine-on'), null, { timeout: 8000 }).catch(() => {});
const after = await ev(() => { const c = game.creatures.list.find((c) => c.defId === 'bigfoot'); return { on: document.body.classList.contains('cine-on'), ctl: game.controller.enabled, st: c.bf.st, music: !!game.bigfootCountry.music }; });
ok(!after.on && after.ctl && after.st !== 'intro', 'then the controls come back and the fight is on', JSON.stringify(after));
ok(after.music, 'boss drums are playing', after.music);
// 6. the golden boulder, knocked back with a swing
const gold = await ev(async () => {
  const g = game, c = g.creatures.list.find((c) => c.defId === 'bigfoot'), B = g.bosses, A = B.ai(c);
  while (g.sparkUI.cur) { g.sparkUI.cur = null; g.sparkUI.close?.(); }   // the "school's done" screen from the setup
  g.ui.closeModal?.();
  A.phase = 2; A.st = 'recover'; A.t = 0; A.rec = 99;   // hold him still
  g.controller.teleport(c.pos.x + 12, c.pos.z);
  const hp0 = c.hp;
  B.throwRock(c, g.controller.pos.x, g.controller.pos.z, 1.7, true);
  // swing when it's most of the way down (the hit lands 0.2 s after the swing)
  await new Promise((res) => { const tick = () => { const f = B.fx.find((x) => x.gold); if (!f) return res(); if (f.t / f.flight > 0.5) { g.combat.cooldown = 0; g.combat.swing(); return res(); } requestAnimationFrame(tick); }; tick(); });
  await new Promise((r) => setTimeout(r, 1300));
  return { st: A.st, hp0, hp: c.hp, banner: document.getElementById('banner').textContent };
});
ok(gold.st === 'stunned' && gold.hp < gold.hp0, 'a golden boulder hit back at him leaves him dazed', JSON.stringify(gold));
await page.screenshot({ path: `${out}/bf-gold.png` });
// 7. phase 3: he vanishes into the fog, circles, and drops out of the sky
const v1 = await ev(async () => {
  const g = game, c = g.creatures.list.find((c) => c.defId === 'bigfoot'), B = g.bosses, A = B.ai(c);
  A.st = 'chase'; A.phase = 2; c.hp = Math.round(c.hpMax * 0.3); B.afterHit(c);
  await new Promise((r) => setTimeout(r, 3300));
  return { st: A.st, vis: c.root.visible, op: c.material.opacity.toFixed(2), fog: g.sky.fogMul.toFixed(2), banner: document.getElementById('banner').textContent };
});
ok(v1.st === 'vanish' && (v1.op < 0.1 || !v1.vis), 'furious: he vanishes into the fog', JSON.stringify(v1));
await page.screenshot({ path: `${out}/bf-vanish.png` });
await page.waitForFunction(() => { const c = game.creatures.list.find((c) => c.defId === 'bigfoot'); return c.bf.st === 'recover' || c.bf.st === 'chase'; }, null, { timeout: 10000 }).catch(() => {});
const v2 = await ev(() => { const c = game.creatures.list.find((c) => c.defId === 'bigfoot'); return { st: c.bf.st, vis: c.root.visible, op: c.material.opacity, tr: c.material.transparent, vanished: c.bf.vanished }; });
ok(v2.vanished && v2.vis && v2.op === 1 && !v2.tr, '...then drops out of the sky and is solid again', JSON.stringify(v2));
// 8. beat him, then the photo
await ev(() => { const g = game, c = g.creatures.list.find((c) => c.defId === 'bigfoot'); c.hp = 1; c.bf.st = 'chase'; g.controller.teleport(c.pos.x + 2, c.pos.z); g.controller.facing = Math.atan2(c.pos.x - g.controller.pos.x, c.pos.z - g.controller.pos.z); });
for (let i = 0; i < 12 && (await ev(() => game.creatures.list.some((c) => c.defId === 'bigfoot' && c.alive))); i++) { await ev(() => { const g = game, c = g.creatures.list.find((c) => c.defId === 'bigfoot'); while (g.sparkUI.cur) { g.sparkUI.cur = null; g.sparkUI.close?.(); } g.controller.teleport(c.pos.x + 2.2, c.pos.z); g.controller.facing = -Math.PI / 2; c.bf.st = 'recover'; c.bf.t = 0; c.bf.rec = 5; g.combat.cooldown = 0; g.combat.swing(); }); await wait(700); }
console.log('   after the last hits:', await ev(() => JSON.stringify(game.creatures.list.filter((c) => c.defId === 'bigfoot').map((c) => ({ alive: c.alive, hp: c.hp, st: c.bf?.st })))));
await page.waitForFunction(() => document.getElementById('photo').className === 'offer', null, { timeout: 8000 }).catch(() => {});
ok(await ev(() => document.getElementById('photo').className === 'offer'), 'when he sits down: “Take a photo with him”');
await page.keyboard.press('KeyP');
await wait(1200);
const ph = await ev(() => ({ shown: document.getElementById('photo').className, n: game.photo.list().length, size: game.photo.list()[0]?.url.length }));
ok(ph.shown === 'show' && ph.n === 1 && ph.size > 5000, 'P takes the photo: a polaroid, kept for this player', JSON.stringify(ph));
await page.screenshot({ path: `${out}/bf-photo.png` });
await wait(6000);
ok(await ev(() => !game.bigfootCountry.music), 'the drums stop after the fight');
ok(!errs.length, 'no page errors', errs.join('\n'));
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
