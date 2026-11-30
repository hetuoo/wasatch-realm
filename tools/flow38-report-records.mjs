// Weekly report + permanent race records.
//   1. the report: this week vs last week, mastered levels, what was hard, hands-on, play time, a tip, copyable
//   2. race records are saved to disk (dev: .state/race-records.json) with an all-time and a this-week best,
//      and a fresh player joining gets both on the arches
//   node tools/flow38-report-records.mjs <outdir>
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || '.';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
const errs = [];
const open = async (q) => { const p = await b.newPage({ viewport: { width: 1280, height: 900 } }); p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://localhost:5199/?auto=1&fresh=1&' + q); await p.waitForFunction(() => window.game?.started && game.trails?.built, null, { timeout: 180000 }); await p.evaluate(() => { game.guide.blocks = () => false; game.profile.settings.studyMode = 'off'; }); return p; };
const page = await open('town=alpine&age=8&grade=2.5&name=Eight');
// ---- 1. seed a week of answers (and last week's), a mastered level, play time
const r1 = await page.evaluate(async () => {
  const g = game, L = g.learner, now = Date.now(), { weekStart, weeklyReport, reportHTML, reportText } = await import('/src/ui/report.js');
  const t0 = weekStart(0), lastWk = weekStart(1);
  const push = (t, sk, ok, d) => L.s.log.push({ t, sk, lv: 1, ok: ok ? 1 : 0, h: ok ? 0 : 2, a: ok ? 1 : 2, ms: 20000, c: 'test', rv: 0, ...(d ? { d } : {}) });
  for (let i = 0; i < 20; i++) push(Math.min(now, t0 + 3600e3 + i * 6e5), 'm.multdiv', i % 5 !== 0, i % 2 ? 'forge' : null);
  for (let i = 0; i < 6; i++) push(Math.min(now, t0 + 7200e3 + i * 6e5), 'r.phonics', i === 0);
  for (let i = 0; i < 10; i++) push(lastWk + 86400e3 + i * 6e5, 'm.money', true);
  L.sk('m.multdiv').mastered[1] = Math.min(now, t0 + 5000e3);
  const d = new Date(Math.min(now, t0 + 3600e3)); L.s.play = { [`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`]: 95 * 60000 };
  const R = weeklyReport(g.profile, L, 0), html = reportHTML(g.profile, L, 0), txt = reportText(g.profile, L, 0), last = weeklyReport(g.profile, L, 1);
  return { n: R.n, prevN: R.prevN, mastered: R.mastered.map((m) => m.id), hard: R.hard.map((h) => h.id), hands: R.hands, play: R.play, tip: R.tip, lastN: last.n, txt: txt.slice(0, 400), has: /Weekly report/.test(html) && /Mastered/.test(html) && /Found hard/.test(html) };
});
ok(r1.n === 26 && r1.prevN === 10 && r1.lastN === 10, 'this week and last week counted separately', JSON.stringify({ n: r1.n, prevN: r1.prevN, lastN: r1.lastN }));
ok(r1.mastered.includes('m.multdiv') && r1.hard.includes('r.phonics') && r1.hands === 10 && r1.play === 95 * 60000, 'mastered, found hard, hands-on, play time', JSON.stringify(r1));
ok(/rune doors/.test(r1.tip), 'tip: practise the hard skill by doing it', r1.tip);
ok(/Eight/.test(r1.txt) && /questions/.test(r1.txt), 'copyable plain-text version', r1.txt);
// the dashboard shows it (save first so the dashboard's copy of the learner has the data)
await page.evaluate(() => game.save());
await page.waitForTimeout(600);
const dash = await page.evaluate(async () => {
  const { renderDashboard } = await import('/src/ui/profiles.js');
  const el = document.createElement('div'); el.id = 'testdash'; el.style.cssText = 'position:fixed;inset:0;overflow:auto;z-index:99;background:#f6efe0'; document.body.appendChild(el);
  renderDashboard(el, game.profiles, { onClose() {}, onChanged() {} });
  const tab = [...el.querySelectorAll('.dtabs button[data-id]')].find((x) => /Eight/.test(x.textContent)); tab?.click();
  return { report: !!el.querySelector('.rp'), head: el.querySelector('.rp-head')?.textContent || '' };
});
ok(dash.report && /questions/.test(dash.head), 'the parent dashboard opens with the weekly report', dash.head.slice(0, 160));
await page.screenshot({ path: `${out}/weekly-report.png` });
await page.evaluate(() => document.getElementById('testdash').remove());
// ---- 2. race records on disk
const recFile = '/home/hetuu/wasatch-realm/.state/race-records.json';
// (the server keeps its records in memory too: a slower run than the record doesn't rewrite the file)
await page.evaluate(() => { const g = game, c = g.trails.courses[0], s = c.pts[0]; g.garage.summon('scooter', true); g.garage.cur.place(s.x, s.z, 0); });
await page.waitForFunction(() => game.trails.run, null, { timeout: 12000 }).catch(() => {});
const n = await page.evaluate(() => game.trails.courses[0].pts.length);
for (let i = 1; i < n; i++) { await page.evaluate((i) => { const p = game.trails.courses[0].pts[i]; game.garage.cur.place(p.x, p.z, 0); }, i); await page.waitForTimeout(600); }
await page.waitForTimeout(2500);
let file = null; try { file = JSON.parse(fs.readFileSync(recFile, 'utf8')); } catch {}
ok(file?.all?.alpine && file?.week?.recs?.alpine, 'record saved to disk: all-time and this week', JSON.stringify(file));
const other = await open('town=alpine&age=10&grade=4&name=Ten');
const r2 = await other.evaluate(() => ({ rec: game.trails.records.alpine, wk: game.trails.week.alpine, garage: (game.garage.openGarage(), document.querySelector('.gr-trail small')?.textContent || '') }));
ok(r2.rec && r2.wk && /this week/.test(r2.garage), 'a new player sees the record and this week’s best (arch + garage)', JSON.stringify(r2));
ok(!errs.length, 'no page errors', errs.join(' | '));
await b.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
