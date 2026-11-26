import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://localhost:5199/?auto=1&fresh=1');
await page.waitForFunction(() => window.game && window.game.started, null, { timeout: 120000 });
await page.waitForTimeout(1000);
for (const [label, lat, lon, sprint] of [['valley run', 40.30, -111.66, false], ['valley sprint', 40.30, -111.66, true], ['uphill run', 40.42, -111.60, false], ['steep downhill sprint', 40.42, -111.62, true]]) {
  const r = await page.evaluate(([lat, lon, sprint]) => new Promise((res) => {
    const g = game, c = g.controller, w = g.terrain.latLonToWorld(lat, lon);
    c.teleport(w.x, w.z); c.yaw = 0.6; c.distTarget = 7.5; c.boom = 7.5; c.keys.clear(); c.keys.add('KeyW'); if (sprint) c.keys.add('ShiftLeft');
    const samples = [];
    let n = 0;
    const tick = () => {
      const head = new THREE_V(c.pos.x, c.pos.y + 1.75, c.pos.z);
      samples.push({ d: g.camera.position.distanceTo(head), air: !c.grounded });
      if (++n < 180) requestAnimationFrame(tick); else { c.keys.clear(); res(samples); }
    };
    function THREE_V(x, y, z) { return { x, y, z, distanceTo: undefined }; }
    // use plain math instead of THREE
    const tick2 = () => {
      const dx = g.camera.position.x - c.pos.x, dy = g.camera.position.y - (c.pos.y + 1.75), dz = g.camera.position.z - c.pos.z;
      samples.push({ d: Math.hypot(dx, dy, dz), air: !c.grounded && !c.swimming, y: c.pos.y, cy: g.camera.position.y });
      if (++n < 180) requestAnimationFrame(tick2); else { c.keys.clear(); res(samples); }
    };
    requestAnimationFrame(tick2);
  }), [lat, lon, sprint]);
  const deltas = r.slice(20).map((s, i, a) => (i ? Math.abs(s.d - a[i - 1].d) : 0));
  const maxJump = Math.max(...deltas), mean = deltas.reduce((a, b) => a + b, 0) / deltas.length;
  const airFrames = r.filter((s) => s.air).length;
  const cyd = r.slice(20).map((s, i, a) => (i ? Math.abs((s.cy - s.y) - (a[i - 1].cy - a[i - 1].y)) : 0));
  console.log(`   camera height-above-player change per frame: mean ${(cyd.reduce((a, b) => a + b, 0) / cyd.length).toFixed(4)}, max ${Math.max(...cyd).toFixed(3)}`);
  console.log(`${label}: boom-length change per frame mean ${mean.toFixed(4)}, max ${maxJump.toFixed(3)} units; airborne frames ${airFrames}/180`);
}
await browser.close();
