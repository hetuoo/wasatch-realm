// Racing together + building together (two kids online):
//   1. both ride through the Alpine arch within seconds: one lobby, same countdown, both race
//   2. the live board shows both; A finishes first (1st), B second; the arch shows A's record for everyone
//   3. teamed up, B's right answers count toward A's town project
//   node tools/flow37-race.mjs   (needs the local :8787 server running the current server/mp.mjs)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
const errs = [];
async function kid(name, age) {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 700 } }), page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(name + ': ' + e.message));
  await page.goto(`http://localhost:5199/?auto=1&fresh=1&town=alpine&age=${age}&grade=4&name=${name}`);
  await page.waitForFunction(() => window.game?.started && game.net.online && game.trails.built, null, { timeout: 180000 });
  await page.evaluate(() => { const g = game; g.profile.settings.studyMode = 'off'; g.guide.blocks = () => false; setInterval(() => { if (g.sparkUI.cur) { g.sparkUI.cur = null; g.sparkUI.close?.(); } g.sparkUI.q = []; }, 200); g.quests.state.first_steps = { status: 'done' }; });
  return page;
}
const A = await kid('Ace', 10), B = await kid('Bo', 13);
await A.waitForFunction(() => game.net.remotes.size >= 1, null, { timeout: 15000 });
const atArch = (p, off) => p.evaluate((off) => { const g = game, c = g.trails.courses[0], s = c.pts[0]; g.garage.summon('scooter', true); g.garage.cur.place(s.x + off, s.z, 0); }, off);
await atArch(A, 0.5); await A.waitForTimeout(1500); await atArch(B, -0.5);
await A.waitForTimeout(1500);
let r = await Promise.all([A, B].map((p) => p.evaluate(() => ({ lobby: game.trails.lobby?.riders?.length || 0, hud: document.getElementById('trailrun').textContent }))));
ok(r[0].lobby === 2 && r[1].lobby === 2, 'one lobby, two racers, same countdown', JSON.stringify(r));
await A.waitForFunction(() => game.trails.run, null, { timeout: 10000 }).catch(() => {});
await B.waitForFunction(() => game.trails.run, null, { timeout: 10000 }).catch(() => {});
r = await Promise.all([A, B].map((p) => p.evaluate(() => ({ run: !!game.trails.run, racers: game.trails.run?.race?.size }))));
ok(r.every((x) => x.run && x.racers === 2), 'GO: both racing', JSON.stringify(r));
const ring = (p, i) => p.evaluate((i) => { const pt = game.trails.courses[0].pts[i]; game.garage.cur.place(pt.x, pt.z, 0); }, i);
const n = await A.evaluate(() => game.trails.courses[0].pts.length);
for (let i = 1; i < 4; i++) { await ring(A, i); await A.waitForTimeout(700); }
await ring(B, 1); await B.waitForTimeout(600);
r = await B.evaluate(() => document.querySelector('.tr-board')?.textContent || '');
ok(/You/.test(r) && /ring 3/.test(r), 'live board: who is at which ring', r);
await B.screenshot({ path: '/tmp/claude-1000/-home-hetuu/b705ccff-057c-4ece-a890-928bc2ee36c8/scratchpad/shots/race-board.png' });
for (let i = 4; i < n; i++) { await ring(A, i); await A.waitForTimeout(700); }
await A.waitForTimeout(800);
for (let i = 2; i < n; i++) { await ring(B, i); await B.waitForTimeout(300); }
await B.waitForTimeout(1200);
r = await Promise.all([A, B].map((p) => p.evaluate(() => ({ banner: document.querySelector('#banner, .banner')?.textContent || '', rec: game.trails.records.alpine }))));
ok(/won/.test(r[0].banner) && r[0].rec && r[1].rec && r[0].rec.name === r[1].rec.name, 'A wins; both see the same arch record', JSON.stringify(r));
// 3. building together
await A.evaluate(() => { game.garage.cur?.v.set(0, 0, 0); game.garage.exit(true); game.quests.state.civ1 = { status: 'done' }; game.projects.start('park'); });
const bId = await B.evaluate(() => game.net.me.id), aId = await A.evaluate(() => game.net.me.id);
await A.evaluate((id) => game.net.invite(id), bId);
await B.waitForFunction(() => document.getElementById('teamask').className === 'on', null, { timeout: 5000 }).catch(() => {});
await B.evaluate(() => document.querySelector('.ta-yes')?.click());
await A.waitForFunction((id) => game.net.team.has(id), bId, { timeout: 5000 }).catch(() => {});
await B.evaluate(() => { for (let i = 0; i < 3; i++) game.learner.record({ skill: 'm.money', subject: 'math', level: 0, review: false, prompt: 'q' + i }, { firstTry: true, attempts: 1, hints: 0, ms: 5000, ctx: 't', act: 'counter' }); });
await A.waitForTimeout(1000);
r = await A.evaluate(() => ({ pts: game.projects.S.pts, team: game.net.team.size }));
ok(r.team === 1 && r.pts === 6, 'a teammate’s hands-on answers build my playground', JSON.stringify(r));
ok(!errs.length, 'no page errors', errs.join('\n'));
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
