// Town projects (lasting changes): after the council, Ostrander lets you pick Provo's next project; right-first-try
// answers build it in 3 stages on the edge of town; it stays after a reload; then the next one can be picked.
//   node tools/flow36-projects.mjs <outdir>
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://localhost:5199/?auto=1&fresh=1&town=provo&age=8&grade=2.5&name=Builder');
await page.waitForFunction(() => window.game?.started && game.projects?.spots, null, { timeout: 180000 });
const ev = (f, a) => page.evaluate(f, a);
await ev(() => { const g = game; g.profile.settings.studyMode = 'off'; setInterval(() => { if (g.sparkUI.cur) { g.sparkUI.cur = null; g.sparkUI.close?.(); } g.sparkUI.q = []; }, 200); g.quests.state.first_steps = { status: 'done' }; });
let r = await ev(() => Object.fromEntries(Object.entries(game.projects.spots).map(([k, v]) => [k, Math.round(Math.hypot(v.x - game.TOWNS.find((t) => t.name === 'Provo').x, v.z - game.TOWNS.find((t) => t.name === 'Provo').z))])));
ok(Object.keys(r).length === 3, 'a spot for each project just outside Provo', JSON.stringify(r));
// not offered before the council
r = await ev(() => { const o = []; game.projects.dialogueOptions({ id: 'ostrander' }, o, () => {}); return o.length; });
ok(r === 0, 'no projects before the town council');
await ev(() => { game.quests.state.civ1 = { status: 'done' }; });
await ev(() => { const o = []; game.projects.dialogueOptions({ id: 'ostrander' }, o, () => {}); o[0].fn(); });
await page.waitForTimeout(300);
r = await ev(() => document.querySelectorAll('[data-proj]').length);
ok(r === 3, 'Ostrander: pick from playground, library, pool', r);
await ev(() => document.querySelector('[data-proj="park"]').click());
const rec = (n, act) => ev(([n, act]) => { for (let i = 0; i < n; i++) game.learner.record({ skill: 'm.money', subject: 'math', level: 0, review: false, prompt: 'x' + Math.random() }, { firstTry: true, attempts: 1, hints: 0, ms: 5000, ctx: 'test', act }); }, [n, act]);
r = await ev(() => ({ cur: game.projects.S.cur, st: game.projects.stage('park'), shown: !!game.projects.built.park }));
ok(r.cur === 'park' && r.st === 1 && r.shown, 'stage 1: stakes in the ground', JSON.stringify(r));
await rec(8, 'forge');   // 16 days
r = await ev(() => ({ pts: game.projects.S.pts, st: game.projects.stage('park') }));
ok(r.pts === 16 && r.st === 2, 'hands-on answers count double; stage 2: going up', JSON.stringify(r));
await ev(() => game.learner.record({ skill: 'm.money', subject: 'math', level: 0, review: false, prompt: 'y' }, { firstTry: false, attempts: 2, hints: 1, ms: 5000, ctx: 'test' }));
r = await ev(() => game.projects.S.pts);
ok(r === 16, 'a wrong first try isn’t a day of work', r);
await rec(14);
r = await ev(() => ({ done: game.projects.S.done, cur: game.projects.S.cur, st: game.projects.stage('park') }));
ok(r.done.includes('park') && !r.cur && r.st === 3, 'finished playground', JSON.stringify(r));
await ev(() => { const s = game.projects.spots.park, c = game.controller; c.teleport(s.x + 14, s.z + 14); c.yaw = Math.atan2(s.x - c.pos.x, s.z - c.pos.z); c.pitch = 0.25; c.distTarget = 10; });
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}/project-park.png` });
await ev(() => game.save?.());
await page.waitForTimeout(500);
await page.goto('http://localhost:5199/?auto=1&town=provo&age=8&grade=2.5&name=Builder');
await page.waitForFunction(() => window.game?.started && game.projects?.built?.park, null, { timeout: 180000 }).catch(() => {});
r = await ev(() => ({ st: game.projects.stage('park'), shown: !!game.projects.built.park, av: game.projects.available() }));
ok(r.st === 3 && r.shown && r.av.join() === 'library,pool', 'still there after a reload; library and pool are next', JSON.stringify(r));
ok(!errs.length, 'no page errors', errs.join(' | '));
await b.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
