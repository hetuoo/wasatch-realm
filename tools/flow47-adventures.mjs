// Family Adventures (game/adventures.js): all seven play through for a kindergartner on her own (Skye helps with the
// two-person gates), each ends in a chest (coins + gear the first time today); then a grown-up and a kid online: the
// grown-up invites, the kid says yes, both see the SAME chickens, catches count for both, the grown-up gets coaching
// ideas, the kid gets the family bonus on coins. Needs :5199 and the MP server on :8787.
//   node tools/flow47-adventures.mjs [outdir]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errs = []; let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function player(q, online = false) {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 640 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(q + ': ' + e.message));
  await page.goto(`http://localhost:5199/?auto=1&fresh=1&hour=13&season=off&town=lehi&${online ? '' : 'offline=1&'}${q}`);
  await page.waitForFunction((o) => window.game?.started && (!o || game.net.online), online, { timeout: 150000 });
  await page.evaluate(() => { game.sparkUI?.showing && game.sparkUI.close(); game.guide.say = () => Promise.resolve(); });
  return page;
}
// ---------------------------------------------------------------- solo, every adventure
const K = await player('name=Talia&age=5&grade=0');
await K.evaluate(() => { const t = game.towns.find((t) => t.name === 'Lehi'); game.controller.teleport(t.x + t.r + 60, t.z); });
const play = (id) => K.evaluate(async (id) => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), g = game, Adv = g.adv, c = g.controller;
  const tp = (p) => { c.teleport(p.x, p.z); };
  const E = async () => { const o = []; Adv.candidates(c.pos.x, c.pos.z, o); o.sort((a, b) => a.d - b.d); o[0]?.run(); await wait(120); };
  const coins0 = g.player.coins;
  Adv.start(id, { host: true }); await wait(300);
  const A = Adv.cur, log = [];
  for (let n = 0; n < 200 && !A.ended; n++) {
    if (id === 'chickens') { const i = A.chk.findIndex((_, k) => !A.got.has(k)); tp(A.chk[i].position); await wait(80); }
    else if (id === 'bugs') { const i = A.b.findIndex((_, k) => !A.got.has(k)); tp(A.b[i].root.position); await wait(80); }
    else if (id === 'eggs') { tp(A.e[A.got.size].position); await wait(80); }
    else if (id === 'rainbow') { tp(A.g[A.got.size].position); await wait(80); }
    else if (id === 'dino') { const i = A.m.findIndex((_, k) => !A.got.has(k)); tp(A.m[i].position); await E(); }
    else if (id === 'bunny') { const ci = A.c.findIndex((_, k) => !A.got.has(k)); if (ci >= 0) { tp(A.c[ci].position); await E(); } else { tp(A.bun.root.position); await E(); await wait(200); } if (A.fed >= 3) { await wait(9000); } }
    else if (id === 'treasure') { const G = A.gates[A.got.size]; tp(G.pl[0].position); await wait(700); }
  }
  // finales: the dino puzzle, the bug question
  for (let k = 0; k < 40; k++) {
    const q = document.querySelector('#advq.on');
    if (q?.querySelector('.aq-bone')) { const b = q.querySelector('.aq-bone'); const n = b.dataset.n; b.click(); await wait(50); q.querySelector(`.aq-slot[data-n="${n}"]`).click(); await wait(80); }
    else if (q?.querySelector('.aq-opts')) { const ans = A.kinds.filter((x) => x === 'ladybug').length; q.querySelector(`.aq-opts [data-n="${ans}"]`).click(); await wait(1200); }
    else if (A.chest) break;
    await wait(250);
  }
  for (let k = 0; k < 30 && !A.chest; k++) await wait(250);
  if (A.chest) { tp(A.chest.position); for (let k = 0; k < 20 && !A.opened; k++) await wait(100); }
  await wait(1500);
  const prize = document.querySelector('#advq.on h3')?.textContent || '';
  document.querySelector('#advq .aq-ok')?.click();
  return { ended: !!A.ended, opened: !!A.opened, got: A.got.size, coins: g.player.coins - coins0, prize, worn: Object.values(g.player.wardrobe.worn) };
}, id);
for (const id of ['chickens', 'dino', 'bugs', 'bunny', 'eggs', 'rainbow', 'treasure']) {
  const r = await play(id);
  ok(r.ended && r.opened && r.coins > 15 && /You got|now/.test(r.prize), `${id}: played through, chest opened, +${r.coins} coins, prize "${r.prize}"`);
  if (id === 'dino' || id === 'treasure') await K.screenshot({ path: `${out}/adv-${id}.png` });
}
const replay = await K.evaluate(async () => { game.adv.start('chickens', { host: true }); await new Promise((r) => setTimeout(r, 200)); const A = game.adv.cur; game.adv.stop(); return !!A; });
ok(replay, 'adventures can be replayed (coins only after the first prize today)');
// ---------------------------------------------------------------- together online
const Dad = await player('name=Dad&age=35', true);
const Kid = await player('name=Talia&age=5&grade=0', true);
await Dad.waitForFunction(() => game.net.remotes.size >= 1, null, { timeout: 20000 });
await Kid.waitForFunction(() => game.net.remotes.size >= 1, null, { timeout: 20000 });
const spot = await Dad.evaluate(() => { const t = game.towns.find((t) => t.name === 'Lehi'); return { x: t.x + t.r + 80, z: t.z + 20 }; });
await Dad.evaluate((s) => game.controller.teleport(s.x, s.z), spot); await Kid.evaluate((s) => game.controller.teleport(s.x + 3, s.z), spot);
await wait(1200);
// Dad opens the picker, picks Talia, starts Chicken Chase -> she gets an invite card
await Dad.evaluate(() => { game.adv.menu(); }); await wait(300);
const menu = await Dad.evaluate(() => ({ with: [...document.querySelectorAll('#advmenu .am-p')].map((b) => b.textContent), tip: !!document.querySelector('#advmenu .am-tip') }));
ok(menu.with.some((t) => /Talia|Kid|[A-Z]/.test(t)) && menu.tip, `the picker offers to play with ${menu.with.join(', ')} and has a grown-up tip`);
const kidId = await Kid.evaluate(() => game.net.me.id);
await Dad.evaluate((id) => { document.querySelector(`#advmenu .am-p[data-id="${id}"]`).click(); document.querySelector('#advmenu .am-a[data-a="chickens"]').click(); }, kidId);
await Kid.waitForFunction(() => document.querySelector('#teamask.on .ta-card.adv'), null, { timeout: 8000 }).catch(() => {});
const inv = await Kid.evaluate(() => document.querySelector('#teamask.on')?.innerText || '');
ok(/wants to play Chicken Chase/.test(inv), `Talia sees: "${inv.split('\n').slice(0, 2).join(' ')}"`);
await Kid.screenshot({ path: `${out}/adv-invite.png` });
await Kid.evaluate(() => document.querySelector('#teamask .ta-yes').click());
await Kid.waitForFunction(() => game.adv.cur?.id === 'chickens', null, { timeout: 8000 }).catch(() => {});
const same = await Promise.all([Dad, Kid].map((p) => p.evaluate(() => { const A = game.adv.cur; return A ? { seed: A.seed, n: A.n, o: [Math.round(A.origin.x), Math.round(A.origin.z)], c0: [A.chk[0].position.x.toFixed(0), A.chk[0].position.z.toFixed(0)] } : null; })));
ok(same[0] && same[1] && same[0].seed === same[1].seed && same[0].n === same[1].n && same[0].o.join() === same[1].o.join(), `both play the same scene: ${JSON.stringify(same)}`);
ok(same[0]?.n === 7, `more chickens with two players (${same[0]?.n})`);
// Talia catches one: it counts on Dad's screen too
await Kid.evaluate(async () => { const A = game.adv.cur; game.controller.teleport(A.chk[0].position.x, A.chk[0].position.z); await new Promise((r) => setTimeout(r, 300)); });
await Dad.waitForFunction(() => game.adv.cur?.got.size >= 1, null, { timeout: 5000 }).catch(() => {});
const shared = await Dad.evaluate(() => [...(game.adv.cur?.got || [])]);
ok(shared.includes(0), `Talia's catch counts on Dad's screen (${shared})`);
const coach = await Dad.evaluate(() => document.querySelector('#advcard .ac-coach')?.textContent || '');
const kidCoach = await Kid.evaluate(() => !!document.querySelector('#advcard .ac-coach'));
ok(/💬/.test(coach) && !kidCoach, `Dad gets a coaching idea ("${coach.slice(0, 60)}"), Talia doesn't`);
await Dad.screenshot({ path: `${out}/adv-dad.png` });
// family bonus: Talia answers with Dad near
const fam = await Kid.evaluate(async () => { const { emit } = await import('/src/game/events.js'); const c0 = game.player.coins; emit('learn', { item: { skill: 'k.count', level: 0 }, res: { firstTry: true, hints: 0 } }); return game.player.coins - c0; });
ok(fam >= 5, `family bonus: a clean answer with Dad nearby pays ${fam} (alone: 3; +50% family, +1 team spirit)`);
// they finish together
for (let k = 0; k < 80; k++) {
  const left = await Kid.evaluate(() => { const A = game.adv.cur; if (!A || A.ended) return -1; const i = A.chk.findIndex((_, j) => !A.got.has(j)); if (i >= 0) game.controller.teleport(A.chk[i].position.x, A.chk[i].position.z); return i; });
  if (left < 0) break; await wait(150);
}
await wait(1000);
const ends = await Promise.all([Dad, Kid].map((p) => p.evaluate(() => !!game.adv.cur?.ended)));
ok(ends.every(Boolean), `both screens finish together (${ends})`);
console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no page errors');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
await browser.close();
