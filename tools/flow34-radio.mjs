// Radio: every station streams in the browser (with the muffle where the station allows CORS); the number keys are
// the decades (8 = 80s, 0 = 2000s, 2 = rap), the same number again turns it off; grown-ups get the uncensored rap.
//   node tools/flow34-radio.mjs
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0; const ok = (c, m, x = '') => { console.log(c ? 'PASS' : 'FAIL', m, x); if (!c) fails++; };
const page = await browser.newPage();
await page.goto('http://localhost:5199/?auto=1&fresh=1&town=lehi&age=10&grade=4&name=Ten');
await page.waitForFunction(() => window.game?.started, null, { timeout: 180000 });
const res = await page.evaluate(async () => {
  const { STATIONS } = await import('/src/game/radio.js');
  const urls = STATIONS.flatMap((s) => [[s.era + ' ' + s.name, s.url], ...(s.grown ? [[s.era + ' ' + s.grown.name, s.grown.url]] : [])]);
  return Promise.all(urls.map(([n, u]) => new Promise((done) => {
    const a = new Audio(); a.crossOrigin = 'anonymous'; a.muted = true; a.src = u;
    const t = setTimeout(() => { a.src = ''; done([n, 'timeout']); }, 15000);
    a.onplaying = () => { clearTimeout(t); setTimeout(() => { const ok = a.currentTime > 0.5; a.pause(); a.src = ''; done([n, ok ? 'plays (muffle ok)' : 'stalled']); }, 2500); };
    a.onerror = () => {   // no CORS: the game falls back to plain playback
      clearTimeout(t); const b = new Audio(); b.muted = true; b.src = u;
      const t2 = setTimeout(() => { b.src = ''; done([n, 'fails']); }, 15000);
      b.onplaying = () => { clearTimeout(t2); b.pause(); b.src = ''; done([n, 'plays (no muffle)']); };
      b.onerror = () => { clearTimeout(t2); done([n, 'fails']); };
      b.play().catch(() => {});
    };
    a.play().catch(() => {});
  })));
});
for (const [n, r] of res) ok(/plays/.test(r), n, r);
// keys
const keys = await page.evaluate(async () => {
  const g = game; g.guide.blocks = () => false; g.profile.unlocks.atv = Date.now(); g.garage.summon('atv', true);
  const press = (code) => dispatchEvent(new KeyboardEvent('keydown', { code }));
  const out = {};
  press('Digit8'); out.k8 = g.radio.station?.era;
  press('Digit0'); out.k0 = g.radio.station?.era;
  press('Digit2'); out.k2 = g.radio.station?.name;
  press('Digit2'); out.again = g.radio.station?.name || 'off';
  g.adventure = true; press('Digit2'); out.grown = g.radio.station?.name;
  return out;
});
ok(keys.k8 === '80s' && keys.k0 === '2000s' && keys.k2 === '181 The Beat' && keys.again === 'off' && keys.grown === 'TRAP.radio', 'decade keys, off, grown-up rap', JSON.stringify(keys));
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
