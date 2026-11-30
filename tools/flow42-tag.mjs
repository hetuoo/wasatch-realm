// Tag (game/taggame.js + server/mp.mjs): start a game anywhere, others join at the flag, the host starts it, a random
// player is It, the SERVER decides tags by distance, the new It is frozen 2 s and can't tag straight back, the ring
// holds you in, the round ends with the least-time-as-It winner. Needs the dev server on :5199 and the AI/MP server
// on :8787 started with short rounds:  TAG_ROUND_MS=25000 TAG_COUNT_MS=2000 node server/ai-proxy.mjs
//   node tools/flow42-tag.mjs [outdir]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errs = []; let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
async function player(q) {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 450 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(q + ': ' + e.message));
  await page.goto(`http://localhost:5199/?auto=1&fresh=1&hour=13&season=off&town=lehi&${q}`);
  await page.waitForFunction(() => window.game?.started && game.net.online, null, { timeout: 150000 });
  return page;
}
const A = await player('name=Dad&age=30');
const B = await player('name=Kid&age=8&grade=2');
const C = await player('name=Mom&age=30');
const P = [A, B, C], wait = (ms) => new Promise((r) => setTimeout(r, ms));
const id = async (p) => p.evaluate(() => game.net.me.id);
const ids = await Promise.all(P.map(id));
for (const p of P) await p.waitForFunction((n) => game.net.remotes.size >= n, 2, { timeout: 20000 });
// everyone stands in an open spot outside Lehi
const spot = await A.evaluate(() => { const t = game.towns.find((t) => t.name === 'Lehi'); return { x: t.x + t.r + 60, z: t.z }; });
for (const [i, p] of P.entries()) await p.evaluate(([s, i]) => { game.controller.teleport(s.x + i * 6, s.z + 8); }, [spot, i]);
await wait(800);

// 1. Dad starts a game: everyone sees the ring
await A.evaluate(() => game.tagGame.start());
for (const p of P) await p.waitForFunction(() => game.tagGame.games.size === 1, null, { timeout: 5000 }).catch(() => {});
ok((await Promise.all(P.map((p) => p.evaluate(() => game.tagGame.games.size)))).every((n) => n === 1), 'everyone sees the tag ring');
const G0 = await A.evaluate(() => { const G = [...game.tagGame.games.values()][0]; return { id: G.id, x: G.x, z: G.z }; });
// 2. the others walk to the flag and join with E
for (const p of [B, C]) {
  await p.evaluate((G) => game.controller.teleport(G.x + 1.5, G.z + 1), G0); await wait(300);
  const joined = await p.evaluate(() => { const o = [], q = game.controller.pos; game.tagGame.candidates(q.x, q.z, o); const c = o.find((x) => x.label === 'Join the tag game'); c?.run(); return !!c; });
  ok(joined, 'prompt at the flag: Join the tag game');
}
await A.waitForFunction(() => [...game.tagGame.games.values()][0]?.players.length === 3, null, { timeout: 5000 }).catch(() => {});
await A.evaluate((G) => game.controller.teleport(G.x - 1.5, G.z), G0); await wait(300);
const startLabel = await A.evaluate(() => { const o = [], q = game.controller.pos; game.tagGame.candidates(q.x, q.z, o); return o[0]?.label; });
ok(startLabel === 'Start tag! (3 players)', `host prompt: ${startLabel}`);
await A.evaluate(() => { const o = [], q = game.controller.pos; game.tagGame.candidates(q.x, q.z, o); o[0].run(); });
await A.waitForFunction(() => [...game.tagGame.games.values()][0]?.state === 'run', null, { timeout: 8000 }).catch(() => {});
const it0 = await A.evaluate(() => [...game.tagGame.games.values()][0]?.it);
ok(ids.includes(it0), `the game is on, somebody is It`);
// spread everyone out inside the ring
for (const [i, p] of P.entries()) await p.evaluate(([G, i]) => game.controller.teleport(G.x + (i - 1) * 15, G.z + 10), [G0, i]);
await wait(2500);   // (let the new It's 2-second freeze pass)
// 3. It catches the runner closest to them: the server tags them
const itPage = P[ids.indexOf(it0)], runner = ids.find((x) => x !== it0), rPage = P[ids.indexOf(runner)];
const rp = await rPage.evaluate(() => ({ x: game.controller.pos.x, z: game.controller.pos.z }));
await itPage.evaluate((p) => game.controller.teleport(p.x + 1.0, p.z), rp);
await A.waitForFunction((r) => [...game.tagGame.games.values()][0]?.it === r, runner, { timeout: 4000 }).then(() => ok(true, 'catching a runner tags them (server decided)'), () => ok(false, 'catching a runner tags them'));
const frozen = await rPage.evaluate(() => !game.controller.enabled);
ok(frozen, 'the new It counts to 3 (frozen for a moment)');
// 4. no tag-backs: standing right next to each other for 1.5 s doesn't flip it back
await wait(1500);
const still = await A.evaluate(() => [...game.tagGame.games.values()][0]?.it);
ok(still === runner, 'no tagging straight back');
// 5. the ring is a wall
await B.evaluate((G) => { game.controller.teleport(G.x + 80, G.z); }, G0); await wait(600);
const dB = await B.evaluate((G) => Math.hypot(game.controller.pos.x - G.x, game.controller.pos.z - G.z), G0);
ok(dB <= 45, `you can't leave the ring during the game (${dB.toFixed(1)} from the flag)`);
await A.screenshot({ path: `${out}/tag-play.png` });
await rPage.screenshot({ path: `${out}/tag-it.png` });
// 6. the round ends (25 s in the test server): results, least time as It wins
await A.waitForFunction(() => game.tagGame.games.size === 0, null, { timeout: 40000 }).catch(() => {});
const end = await A.evaluate(() => ({ games: game.tagGame.games.size, mine: game.tagGame.mine, hud: document.querySelector('#taghud .tg-end')?.textContent || '' }));
ok(end.games === 0 && !end.mine && end.hud.includes('Tag is over'), 'the round ends with results');
await A.screenshot({ path: `${out}/tag-end.png` });
// 7. leaving: start another, someone joins then leaves from the T menu
await A.evaluate(() => game.tagGame.start());
await B.waitForFunction(() => game.tagGame.games.size === 1, null, { timeout: 5000 }).catch(() => {});
const G1 = await B.evaluate(() => { const G = [...game.tagGame.games.values()][0]; return { id: G.id, x: G.x, z: G.z }; });
await B.evaluate((G) => { game.controller.teleport(G.x + 1, G.z); game.tagGame.join(game.tagGame.games.get(G.id)); }, G1);
await B.waitForFunction(() => game.tagGame.mine, null, { timeout: 5000 }).catch(() => {});
await B.evaluate(() => game.tagGame.leave());
await B.waitForFunction(() => !game.tagGame.mine, null, { timeout: 5000 }).then(() => ok(true, 'leaving works'), () => ok(false, 'leaving works'));
await A.evaluate(() => game.tagGame.leave());
await wait(800);
ok((await B.evaluate(() => game.tagGame.games.size)) === 0, 'when everyone leaves, the ring goes away');
console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no page errors');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
await browser.close();
