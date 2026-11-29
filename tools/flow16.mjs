// One world for everyone (server/mp.mjs): a kid (8), the parent player and an 18-year-old together.
// Nicknames for kids, typed text and push-to-talk voice only between 16+, name-tag status (school / free adventure),
// rides held until today's school is done. Needs the dev server on :5199 and the AI/MP server on :8787.
// node tools/flow16.mjs [outdir]
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
const out = process.argv[2] || 'flow16'; fs.mkdirSync(out, { recursive: true });
const errs = []; let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
async function player(q) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, permissions: ['microphone'] });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(q + ': ' + e.message));
  await page.goto(`http://localhost:5199/?auto=1&fresh=1&hour=13&${q}`);
  await page.waitForFunction(() => window.game?.started && game.net.online, null, { timeout: 120000 });
  return page;
}
const kid = await player('name=Kiddo&age=8&grade=2');
const dad = await player('parent=1');
const uncle = await player('name=Uncle&age=18');
await dad.waitForFunction(() => game.net.remotes.size === 2, null, { timeout: 10000 });
// gather everyone in one spot
const k0 = await kid.evaluate(() => ({ x: game.controller.pos.x, z: game.controller.pos.z }));
for (const [p, dx] of [[dad, 4], [uncle, -4]]) await p.evaluate(([k, dx]) => game.controller.teleport(k.x + dx, k.z + 3), [k0, dx]);
await kid.waitForTimeout(2500);
const names = await kid.evaluate(() => ({ me: game.net.me.name, others: [...game.net.remotes.values()].map((r) => r.name) }));
ok(!/Kiddo/.test(names.me) && / /.test(names.me), 'kid is online under a nickname', names.me);
ok(names.others.includes('Tester Parent') && names.others.includes('Uncle'), 'kid sees the grown-ups by name (one world)', names.others.join(', '));
const kidNick = names.me;
const dadSees = await dad.evaluate(() => [...game.net.remotes.values()].map((r) => ({ n: r.name, st: r.tag.querySelector('.st').textContent })));
ok(dadSees.some((r) => r.st.startsWith('📚 At school 0/16')), 'dad sees the kid’s tag: 📚 At school 0/16', JSON.stringify(dadSees));
ok(dadSees.some((r) => r.n === 'Uncle' && /Adventurer/.test(r.st)), 'uncle’s tag says 🧭 Adventurer');
// nickname is the same next time
// typed chat: only 16+
const before = await kid.evaluate(() => document.getElementById('chat').textContent);
await dad.evaluate(() => game.net.sayText('hello grown-ups only'));
await dad.waitForTimeout(800);
ok(await uncle.evaluate(() => document.getElementById('chat').textContent.includes('hello grown-ups only')), 'uncle (18) gets typed text');
ok(!(await kid.evaluate(() => document.getElementById('chat').textContent.includes('hello grown-ups only'))), 'kid never receives typed text');
await kid.evaluate(() => game.net.sayText('kid typing'));
await kid.waitForTimeout(600);
ok(!(await dad.evaluate(() => document.getElementById('chat').textContent.includes('kid typing'))), 'a kid can’t send typed text');
await kid.evaluate(() => game.net.sayPhrase(0));
await kid.waitForTimeout(600);
ok(await dad.evaluate((n) => document.getElementById('chat').textContent.includes(n + ': Hi!'), kidNick), 'kid’s preset phrase reaches everyone');
// voice
await dad.waitForTimeout(2500);
const vstate = async (p) => p.evaluate(() => ({ allowed: game.net.voiceAllowed, peers: [...game.net.peers.keys()].map((id) => game.net.remotes.get(id)?.name), conn: [...game.net.peers.values()].map((P) => P.pc.connectionState) }));
const vd = await vstate(dad), vu = await vstate(uncle), vk = await vstate(kid);
ok(vd.allowed && vd.peers.length === 1 && vd.peers[0] === 'Uncle', 'dad’s voice mesh has only Uncle', JSON.stringify(vd));
ok(vu.peers.length === 1, 'uncle’s mesh has only Dad', JSON.stringify(vu));
ok(!vk.allowed && vk.peers.length === 0, 'kid: no voice at all', JSON.stringify(vk));
ok(vd.conn[0] === 'connected', 'dad↔uncle call connected (listening before anyone talks)', vd.conn[0]);
// push to talk
await dad.evaluate(() => document.getElementById('game').click());
await dad.keyboard.down('KeyZ'); await dad.waitForTimeout(1500);
const talk = await dad.evaluate(() => ({ talking: game.net.talking, track: game.net.micTrack?.enabled, badge: document.getElementById('mp-badge').textContent }));
ok(talk.talking && talk.track === true && /Talking/.test(talk.badge), 'holding Z: mic on, badge says Talking…', JSON.stringify(talk));
ok(await uncle.evaluate(() => [...game.net.remotes.values()].find((r) => r.name === 'Tester Parent').tag.classList.contains('talking')), 'uncle sees 🔊 on dad’s tag');
ok(!(await kid.evaluate(() => [...game.net.remotes.values()].some((r) => r.tag.classList.contains('talking')))), 'kid doesn’t even see that dad is talking');
const heard = await uncle.evaluate(async () => { const P = [...game.net.peers.values()][0]; if (!P?.src) return 'no audio node'; const an = P.src.context.createAnalyser(); P.src.connect(an); const a = new Float32Array(an.fftSize); let m = 0; for (let i = 0; i < 20; i++) { await new Promise((r) => setTimeout(r, 50)); an.getFloatTimeDomainData(a); for (const v of a) m = Math.max(m, Math.abs(v)); } return m; });
ok(typeof heard === 'number' && heard > 0.01, 'uncle hears dad (audio level)', heard);
await dad.keyboard.up('KeyZ'); await dad.waitForTimeout(800);
const after = await dad.evaluate(() => ({ talking: game.net.talking, track: game.net.micTrack?.enabled }));
ok(!after.talking && after.track === false, 'letting go of Z: mic off', JSON.stringify(after));
const quiet = await uncle.evaluate(async () => { const P = [...game.net.peers.values()][0]; const an = P.src.context.createAnalyser(); P.src.connect(an); const a = new Float32Array(an.fftSize); await new Promise((r) => setTimeout(r, 600)); let m = 0; for (let i = 0; i < 10; i++) { await new Promise((r) => setTimeout(r, 50)); an.getFloatTimeDomainData(a); for (const v of a) m = Math.max(m, Math.abs(v)); } return m; });
ok(quiet < 0.005, 'after letting go, uncle hears silence', quiet);
// kid presses Z: nothing
await kid.keyboard.down('KeyZ'); await kid.waitForTimeout(400); await kid.keyboard.up('KeyZ');
ok(await kid.evaluate(() => !game.net.micTrack && !game.net.talking), 'Z does nothing for a kid (no mic asked)');
// school hold: rides
await kid.evaluate(() => { const g = game; g.quests.state.first_steps = { status: 'done' }; g.profile.unlocks.tacoma = Date.now(); });
const held = await kid.evaluate(() => { const g = game; g.garage.summon('tacoma', true); return { cur: !!g.garage.cur, bubble: document.getElementById('skye-bubble').textContent }; });
ok(!held.cur && /Rides wait until school/.test(held.bubble), 'kid’s ride waits until school is done', held.bubble.slice(0, 90));
await kid.screenshot({ path: `${out}/ow-kid-held.png` });
// finish school
await kid.evaluate(() => { const g = game, d = g.learner.day(); for (const s of ['math', 'reading', 'science', 'social']) d.c[s] = 10; });
await kid.waitForTimeout(3000);
const free = await kid.evaluate(() => ({ card: document.getElementById('trail').textContent.replace(/\s+/g, ' '), active: game.guide.study().active }));
ok(!free.active && /Free adventure/.test(free.card), 'school done: card says Free adventure', free.card.slice(0, 80));
const ride = await kid.evaluate(() => { const g = game; g.garage.summon('tacoma', true); const c = !!g.garage.cur; g.garage.exit?.(); return c; });
ok(ride, 'and the ride works now');
await dad.waitForTimeout(2500);
ok(await dad.evaluate(() => [...game.net.remotes.values()].some((r) => /Free adventure/.test(r.tag.querySelector('.st').textContent))), 'dad sees the kid’s tag flip to 🏕 Free adventure');
await dad.screenshot({ path: `${out}/ow-dad.png` });
await kid.screenshot({ path: `${out}/ow-kid-free.png` });
console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no page errors');
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
await browser.close();
