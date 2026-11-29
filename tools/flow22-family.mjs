// Family playtest check: three kids (8, 10, 13) join the one shared world together on the 2x map.
// Each is a new profile at their own grade; they all see each other under nicknames, preset phrases and emotes reach
// everyone, nobody gets typed text or voice, school content matches each grade, and a parent can turn Study Time off
// for one of them (rides then work for that one only).
// Needs the dev server on :5199 and the AI/MP server on :8787.   node tools/flow22-family.mjs [outdir]
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const out = process.argv[2] || 'flow22'; fs.mkdirSync(out, { recursive: true });
const errs = []; let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
async function player(q) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(q + ': ' + e.message));
  await page.goto(`http://localhost:5199/?auto=1&fresh=1&hour=13&town=provo&${q}`);
  await page.waitForFunction(() => window.game?.started && game.net.online, null, { timeout: 180000 });
  await page.evaluate(() => { game.profile.settings.voices = false; game.voice.stop(); });
  return page;
}
const k8 = await player('name=Eight&age=8&grade=2.5');
const k10 = await player('name=Ten&age=10&grade=4.5');
const k13 = await player('name=Thirteen&age=13&grade=7.5');
const kids = [['8', k8], ['10', k10], ['13', k13]];
for (const [, p] of kids) await p.waitForFunction(() => game.net.remotes.size >= 2, null, { timeout: 15000 }).catch(() => {});
// meet up by the keep
const at = await k8.evaluate(() => ({ x: game.controller.pos.x, z: game.controller.pos.z }));
await k10.evaluate((a) => game.controller.teleport(a.x + 3, a.z + 2), at);
await k13.evaluate((a) => game.controller.teleport(a.x - 3, a.z + 2), at);
await k8.waitForTimeout(3000);
const nick = {};
for (const [age, p] of kids) {
  const s = await p.evaluate(() => ({ me: game.net.me.name, others: [...game.net.remotes.values()].map((r) => ({ n: r.name, st: r.tag.querySelector('.st')?.textContent, vis: r.char?.root.visible })), grown: game.net.grown, voice: game.net.voiceAllowed, text: game.net.textAllowed, adventure: !!game.adventure }));
  nick[age] = s.me;
  ok(s.others.length === 2 && s.others.every((o) => o.vis), `${age}-year-old sees the other two in the world`, s.others.map((o) => o.n).join(', '));
  ok(!/Eight|Ten|Thirteen/.test(s.me) && / /.test(s.me), `${age}-year-old is online under a nickname`, s.me);
  ok(!s.grown && !s.voice && !s.text && !s.adventure, `${age}-year-old: kid rules (no typing, no voice, school day)`, JSON.stringify({ grown: s.grown, voice: s.voice, text: s.text }));
  ok(s.others.every((o) => /At school/.test(o.st || '')), `${age}-year-old sees the others' tags: 📚 At school`, s.others.map((o) => o.st).join(' | '));
}
ok(new Set(Object.values(nick)).size === 3, 'three different nicknames', JSON.stringify(nick));
// talk with preset phrases and emotes
await k10.evaluate(() => game.net.sayPhrase(5));   // Let's explore!
await k13.evaluate(() => game.net.emote?.('wave'));
await k8.waitForTimeout(800);
ok(await k8.evaluate((n) => document.getElementById('chat').textContent.includes(n + ': Let’s explore!'), nick['10']), 'the 10-year-old’s phrase reaches the 8-year-old');
ok(await k13.evaluate((n) => document.getElementById('chat').textContent.includes(n + ': Let’s explore!'), nick['10']), '...and the 13-year-old');
await k13.evaluate(() => game.net.sayText?.('my address is'));
await k8.waitForTimeout(600);
ok(!(await k8.evaluate(() => document.getElementById('chat').textContent.includes('my address'))), 'typed text from a kid never goes out');
// school content fits each grade
const grades = {};
for (const [age, p] of kids) grades[age] = await p.evaluate(() => { const L = game.learner, gs = []; for (let i = 0; i < 12; i++) { const it = L.next('math'); gs.push(+(window.__SK?.[it.skill] ?? 0)); } return { grade: L.grade, band: L.band }; });
ok(grades['8'].grade < grades['10'].grade && grades['10'].grade < grades['13'].grade, 'each kid gets their own grade of school work', JSON.stringify(grades));
// the shop counter works online, with others around (the 8-year-old takes Hollis's quest)
await k8.evaluate(() => { const g = game, h = g.npcs.byId.hollis; g.quests.state.first_steps = { status: 'done', step: 0, progress: 0 }; g.quests.start('rk1'); g.controller.teleport(h.pos.x + 1.5, h.pos.z + 1.5); });
await k8.waitForTimeout(800);
await k8.evaluate(() => game.dialogue.open(game.npcs.byId.hollis));
for (let i = 0; i < 4 && !(await k8.evaluate(() => game.counter.active)); i++) { await k8.evaluate(() => document.querySelector('.opts button')?.click()); await k8.waitForTimeout(400); }
ok(await k8.evaluate(() => game.counter.active), 'the 8-year-old can run Hollis’s stall online');
await k8.screenshot({ path: `${out}/family-8.png` });
await k8.evaluate(() => game.counter.finish(false));
// a parent turns Study Time off for the 13-year-old: his rides work, the others' stay held until school
await k13.evaluate(() => { game.profile.settings.studyMode = 'off'; game.profiles?.save?.(game.profile); });
await k13.waitForTimeout(500);
// (a brand-new player is in Wren's tutorial first, where nothing is held; these two have finished it)
for (const p of [k10, k13]) await p.evaluate(() => { game.quests.state.first_steps = { status: 'done', step: 0, progress: 0 }; });
const held = async (p) => p.evaluate(() => !!game.guide.blocks?.('ride'));
ok(!(await held(k13)), 'Study Time off: the 13-year-old is free to ride and roam');
ok(await held(k10), 'the 10-year-old still does school first');
await k10.screenshot({ path: `${out}/family-10.png` });
// frame rate with three players together
const fps = []; for (const [, p] of kids) fps.push(Math.round(await p.evaluate(() => window.__fps)));
ok(fps.every((f) => f >= 40), 'all three run smoothly together (3 browsers on one GPU here)', fps.join(' / '));
ok(!errs.length, 'no page errors', errs.join('\n'));
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
