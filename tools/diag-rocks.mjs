// Diagnostic: drive a ride straight at rocks (on the ground, holding gas) and measure how much it gets thrown around.
//   node tools/diag-rocks.mjs <ride> [n]   -> per run: airtime, max launch speed, pitch/roll jerk, sideways shoves, speed lost
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const id = process.argv[2] || 'tacoma', N = +process.argv[3] || 8;
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto('http://localhost:5199/?auto=1&fresh=1&town=alpine&age=30&grade=4&name=Diag');
await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
const res = await page.evaluate(async ({ id, N, V }) => { globalThis.V = V;
  const g = game; g.guide.blocks = () => false; g.profile.unlocks[id] = Date.now();
  const rocks = [];
  for (const arr of g.colliders.grid.values()) for (const c of arr) if (c.top !== undefined && c.type === 0 && c.r > 0.6 && c.top - c.base > 0.4 && c.top - c.base < 2.5 && !rocks.includes(c)) rocks.push(c);
  const a = g.TOWNS.find((t) => t.name === 'Alpine');
  let pick = rocks.filter((c) => { const d = Math.hypot(c.x - a.x, c.z - a.z); return d > a.r + 20 && d < 900 && [-24, -12, -4, 0, 4, 10, 16].every((o) => g.terrain.normalAt(c.x + o, c.z).y > 0.985); });
  pick = pick.sort((p, q) => (p.x * 7 + p.z) % 1 - (q.x * 7 + q.z) % 1).slice(0, N);
  const out = [];
  for (const c of pick) {
    g.garage.cur?.v.set(0, 0, 0); g.garage.exit(true);
    g.controller.teleport(c.x - 30, c.z); await new Promise((r) => setTimeout(r, 250));
    g.garage.summon(id, true); const r = g.garage.cur; if (!r) continue;
    r.place(c.x - 24, c.z, Math.PI / 2); r.v.set(24, 0, 0);
    g.controller.keys.add('KeyW');
    let air = 0, vyMax = 0, jerk = 0, shove = 0, last = null, t0 = performance.now(), minSp = 99, prev = null;
    await new Promise((done) => { const tick = () => {
      const now = performance.now(), dt = last ? (now - last.t) / 1000 : 0;
      const sp = Math.hypot(r.v.x, r.v.z);
      if (!r.grounded) air += dt; vyMax = Math.max(vyMax, r.vy);
      if (prev) { jerk += Math.abs(r.susp.p - prev.p) + Math.abs(r.susp.r - prev.r); if (Math.abs(r.pos.z - prev.z) > 0.6) shove++; }
      minSp = Math.min(minSp, sp);
      if (globalThis.V && out.length === 1) (globalThis.LOG ||= []).push([Math.round(now - t0), +(r.pos.x - c.x).toFixed(1), +r.pos.y.toFixed(2), +r.smoothGround().toFixed(2), +r.smoothGround(true).toFixed(2), +r.vy.toFixed(1), r.grounded ? 1 : 0].join(' '));
      prev = { p: r.susp.p, r: r.susp.r, z: r.pos.z }; last = { t: now };
      if (now - t0 < 1800) requestAnimationFrame(tick); else done(); }; requestAnimationFrame(tick); });
    g.controller.keys.delete('KeyW');
    out.push({ h: +(c.top - c.base).toFixed(1), r: +c.r.toFixed(1), air: +air.toFixed(2), vyMax: +vyMax.toFixed(1), jerk: +jerk.toFixed(2), shove, minSp: +minSp.toFixed(1), passed: r.pos.x > c.x + 3 });
  }
  return out;
}, { id, N, V: !!process.env.V });
if (process.env.V) console.log((await page.evaluate(() => globalThis.LOG || [])).join('\n'));
let A = 0, J = 0, V = 0, P = 0;
for (const o of res) { console.log(JSON.stringify(o)); A += o.air; J += o.jerk; V = Math.max(V, o.vyMax); P += o.passed ? 1 : 0; }
console.log(`${id}: total air ${A.toFixed(2)}s · total jerk ${J.toFixed(2)} · worst launch ${V} · drove over/past ${P}/${res.length}`);
await b.close();
