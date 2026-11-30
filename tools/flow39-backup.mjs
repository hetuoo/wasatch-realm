// Family save backups: computer A backs up; a brand-new computer B restores with the family code and gets the kid
// back with their progress; B's own new kid merges in without wiping A's; wrong codes are refused and rate-limited.
//   node tools/flow39-backup.mjs   (needs the local :8787 server running the current server/)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
const errs = [];
async function computer(q, br = browser) {
  const ctx = await br.newContext({ viewport: { width: 1200, height: 800 } }), page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://localhost:5199/?auto=1&fresh=1&' + q);
  await page.waitForFunction(() => window.game?.started, null, { timeout: 90000 }).catch(async () => console.log('STUCK', await page.evaluate(() => document.body.innerText.slice(0, 400))));
  return page;
}
const A = await computer('town=provo&age=8&grade=2.5&name=Eight');
await A.evaluate(() => { game.player.coins = 777; game.player.flags.backupTest = 'from A'; game.save(); });
await A.waitForTimeout(500);
const a = await A.evaluate(async () => { const B = await import('/src/net/backup.js'); const r = await B.backupNow(game.profiles); return { r, code: B.familyCode(), id: game.profile.id }; });
ok(a.r.ok && /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(a.code), 'computer A backs up under its family code', JSON.stringify(a));
// computer B: a new kid of its own first, then restore
const B = await computer('town=lehi&age=10&grade=4&name=Ten');
const b0 = await B.evaluate(async (code) => {
  const M = await import('/src/net/backup.js');
  const bad = await M.restore(game.profiles, 'AAAA-BBBB-CCCC');
  const r = await M.restore(game.profiles, code.toLowerCase().replace(/-/g, ' '));   // typed sloppily
  const p = game.profiles.list.map((x) => x.name), s = game.profiles.readSave(game.profiles.list.find((x) => x.name === 'Eight')?.id);
  return { bad: bad.ok, why: bad.why, r, names: p, coins: s?.player?.coins, flag: s?.player?.flags?.backupTest, code: M.familyCode() };
}, a.code);
ok(!b0.bad && /No backup/.test(b0.why || ''), 'a wrong code finds nothing', b0.why);
ok(b0.r.ok && b0.names.includes('Eight') && b0.names.includes('Ten') && b0.coins === 777 && b0.flag === 'from A', 'computer B restores Eight with their progress (and keeps its own kid)', JSON.stringify(b0));
ok(b0.code === a.code, 'computer B now backs up to the same family', b0.code);
// B backs up: the family now has both kids; A's kid is not wiped
const merged = await B.evaluate(async () => { const M = await import('/src/net/backup.js'); return M.backupNow(game.profiles); });
ok(merged.ok && merged.kids === 2, 'merged backup has both kids', JSON.stringify(merged));
// a third, empty computer can't wipe it (nothing to back up), and A's newer save wins over B's older copy
await A.evaluate(() => { game.player.coins = 900; game.save(); });
await A.waitForTimeout(300);
await A.evaluate(async () => { const M = await import('/src/net/backup.js'); return M.backupNow(game.profiles); });
await B.evaluate(async () => { const M = await import('/src/net/backup.js'); return M.backupNow(game.profiles); });   // B still holds the 777 copy
const dashOK = await A.evaluate(async () => { const { renderDashboard } = await import('/src/ui/profiles.js'); const el = document.createElement('div'); document.body.appendChild(el); renderDashboard(el, game.profiles, { onClose() {}, onChanged() {} }); return !!el.querySelector('#bk-now') && /Last backup/.test(el.textContent); });
await B.context().close(); await A.context().close();
const browser2 = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const C = await computer('town=lehi&age=10&grade=4&name=Kid3', browser2);
const c = await C.evaluate(async (code) => { const M = await import('/src/net/backup.js'); const r = await M.restore(game.profiles, code); const s = game.profiles.readSave(game.profiles.list.find((x) => x.name === 'Eight')?.id); return { ok: r.ok, coins: s?.player?.coins, names: game.profiles.list.map((x) => x.name) }; }, a.code);
ok(c.ok && c.coins === 900 && c.names.includes('Ten'), 'the newest save wins (a stale computer can’t roll progress back)', JSON.stringify(c));
// rate limit
const rl = await C.evaluate(async () => { let last; for (let i = 0; i < 11; i++) last = await (await fetch('./api/restore', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: 'ZZZZ-ZZZZ-ZZZ' + (i % 9 + 1) }) })).status; return last; });
ok(rl === 429, 'too many wrong codes: slowed down', rl);
// the dashboard section
ok(dashOK, 'parent dashboard: backups section with last backup time');
ok(!errs.length, 'no page errors', errs.join(' | '));
await browser.close(); await browser2.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
