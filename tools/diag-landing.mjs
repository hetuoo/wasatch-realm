// Diagnostic: drop rides from a jump onto real ground near rocks/trees and record each frame of the landing.
//   node tools/diag-landing.mjs <ride> [n]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const id = process.argv[2] || 'tacoma', N = +process.argv[3] || 6;
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto('http://localhost:5199/?auto=1&fresh=1&town=alpine&age=30&grade=4&name=Diag');
await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
const res = await page.evaluate(async ({ id, N, DROP }) => { globalThis.DROP = DROP;
  const g = game; g.guide.blocks = () => false; g.profile.unlocks[id] = Date.now();
  const out = [];
  // landing spots: next to rocks / trees with tops, in the foothills around Alpine
  const tops = [];
  for (const arr of g.colliders.grid.values()) for (const c of arr) if (c.top !== undefined && c.type === 0 && c.top - c.base > 0.8 && c.top - c.base < 6) tops.push(c);
  const a = g.TOWNS.find((t) => t.name === 'Alpine');
  const near = tops.filter((c) => Math.hypot(c.x - a.x, c.z - a.z) < 400).sort(() => Math.random() - 0.5).slice(0, N);
  for (const c of near) {
    g.garage.cur?.v.set(0, 0, 0); g.garage.exit(true);
    g.controller.teleport(c.x - 25, c.z); await new Promise((r) => setTimeout(r, 300));
    g.garage.summon(id, true);
    const r = g.garage.cur; if (!r) continue;
    // aim at the obstacle, launch from 9 units up at 30 u/s
    r.place(c.x - 22, c.z, Math.PI / 2); r.pos.y += +(globalThis.DROP || 9); r._sgPrev = r.pos.y; r.vy = 4; r.grounded = false; r.v.set(30, 0, 0);
    const rec = [];
    let prev = { x: r.pos.x, y: r.pos.y, z: r.pos.z, yaw: r.yaw };
    const t0 = performance.now();
    await new Promise((done) => {
      const tick = () => {
        const sg = r.smoothGround();
        rec.push({ t: Math.round(performance.now() - t0), y: +r.pos.y.toFixed(2), sg: +sg.toFixed(2), vy: +r.vy.toFixed(1), gr: r.grounded, p: +r.susp.p.toFixed(2), ro: +r.susp.r.toFixed(2), jump: +Math.hypot(r.pos.x - prev.x, r.pos.z - prev.z).toFixed(2), dyaw: +(r.yaw - prev.yaw).toFixed(3), sp: +Math.hypot(r.v.x, r.v.z).toFixed(1) });
        prev = { x: r.pos.x, y: r.pos.y, z: r.pos.z, yaw: r.yaw };
        if (performance.now() - t0 < 2600) requestAnimationFrame(tick); else done();
      };
      requestAnimationFrame(tick);
    });
    // badness: frame-to-frame jitter in pitch/roll, sideways teleports, height pops
    let jit = 0, pops = 0, shove = 0;
    for (let i = 2; i < rec.length; i++) {
      const A = rec[i], B = rec[i - 1], C = rec[i - 2];
      jit += Math.abs(A.p - 2 * B.p + C.p) + Math.abs(A.ro - 2 * B.ro + C.ro);
      if (Math.abs(A.y - B.y) > 1.2) pops++;
      if (A.jump > (B.sp * 0.05 + 0.8)) shove++;
    }
    out.push({ h: +(c.top - c.base).toFixed(1), r: +c.r.toFixed(1), jit: +jit.toFixed(2), pops, shove, rec: rec.filter((_, i) => i % 3 === 0).slice(0, 45) });
  }
  return out;
}, { id, N, DROP: +process.env.DROP || 9 });
for (const o of res) { console.log(`obstacle h=${o.h} r=${o.r}  jitter=${o.jit} pops=${o.pops} shoves=${o.shove}`); if (process.env.V) console.log(o.rec.map((x) => JSON.stringify(x)).join('\n')); }
await b.close();
