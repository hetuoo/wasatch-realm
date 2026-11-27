// Contact sheets of every character-creator option (front, and back for capes/backpacks).
// node tools/looks-sheet.mjs <outdir>    (dev server on :5199)
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.HOME + '/.local/share/mise/installs/npm-playwright/latest/node_modules/playwright');
const out = process.argv[2] || 'looks';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on('pageerror', (e) => console.log('ERR', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text()); });
await page.goto('http://localhost:5199/?sheet=1');
await page.waitForFunction(() => document.body.classList.contains('ready') && window.game?.lib, null, { timeout: 120000 });
const sheet = async (name, rows, opts = {}) => {
  await page.evaluate(async ({ rows, opts }) => {
    const { THREE, Character, toCharacter } = window.game.lib;
    let c = document.getElementById('sheet');
    if (!c) { c = document.createElement('canvas'); c.id = 'sheet'; Object.assign(c.style, { position: 'fixed', inset: 0, zIndex: 999, background: '#bfe0f5' }); document.body.appendChild(c); }
    c.width = 1600; c.height = 900;
    const r = new THREE.WebGLRenderer({ canvas: c, antialias: true });
    r.setClearColor(0xbfe0f5); r.toneMapping = THREE.NeutralToneMapping;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xfff4e0, 0x6a7a90, 1.2));
    const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(2, 4, 4); scene.add(key);
    const n = rows.length, cols = Math.ceil(n / 2), gap = 1.5;
    rows.forEach((look, i) => {
      const ch = new Character(toCharacter(look.look, look.parent), { showCape: !!opts.cape, noBlob: true });
      ch.update(0.016, { speed: opts.speed || 0, grounded: true, swimming: false, vy: 0 });
      for (let k = 0; k < 30; k++) ch.update(0.05, { speed: opts.speed || 0, grounded: true, swimming: false, vy: 0, sprint: !!opts.speed });
      ch.root.position.set((i % cols - (cols - 1) / 2) * gap, i < cols ? 2.6 : -0.2, 0);
      ch.root.rotation.y = opts.back ? Math.PI + 0.5 : opts.side ? -Math.PI / 2 : 0.25;
      scene.add(ch.root);
    });
    const w = cols * gap / 2 + 0.3, h = w * 900 / 1600;
    const cam = new THREE.OrthographicCamera(-w, w, h, -h, 0.1, 50);
    cam.position.set(0, 2.4, 10); cam.lookAt(0, 2.4, 0);
    r.render(scene, cam);
    // labels
    const ctx2 = document.createElement('div'); ctx2.id = 'labels';
    document.getElementById('labels')?.remove();
    Object.assign(ctx2.style, { position: 'fixed', inset: 0, zIndex: 1000, pointerEvents: 'none', font: '800 13px Nunito', color: '#123' });
    rows.forEach((look, i) => { const d = document.createElement('div'); d.textContent = look.label; const x = ((i % cols) + 0.5) / cols * 100; Object.assign(d.style, { position: 'absolute', left: x + '%', top: i < cols ? '6%' : '54%', transform: 'translateX(-50%)' }); ctx2.appendChild(d); });
    document.body.appendChild(ctx2);
  }, { rows, opts });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${name}.png` });
};
const base = { skin: 0xf0c09a, hair: 0x5a3a22, tunic: 0x3f7fd0, hat: 'none', pack: false };
const L = (label, extra, parent = false) => ({ label, look: { ...base, ...extra }, parent });
const HAIR = ['short', 'sidepart', 'buzz', 'spiky', 'curly', 'afro', 'long', 'ponytail', 'pigtails', 'braids', 'bun', 'mohawk', 'bald'];
await sheet('hair-front', HAIR.map((h) => L(h, { hairStyle: h })));
await sheet('hair-back', HAIR.map((h) => L(h, { hairStyle: h })), { back: true });
await sheet('hair-side', HAIR.map((h) => L(h, { hairStyle: h })), { side: true });
const HATS = ['explorer', 'cap', 'beanie', 'cowboy', 'hood', 'bonnet', 'wizard', 'crown', 'bow', 'headband', 'headphones', 'flowers', 'helmet', 'bandana'];
await sheet('hats', HATS.map((h) => L(h, { hat: h, hatColor: 0xc8463a, hairStyle: 'long' })));
await sheet('hats-back', HATS.map((h) => L(h, { hat: h, hatColor: 0xc8463a, hairStyle: 'ponytail' })), { back: true });
const TOPS = ['tunic', 'hoodie', 'jacket', 'vest', 'overalls', 'dress'];
await sheet('tops', [...TOPS.map((t) => L(t, { top: t, accent: 0xf2efe6, pants: 0x34465e })), ...TOPS.map((t) => L(t + ' sturdy', { top: t, build: 'sturdy', accent: 0xe0a020 })), L('slim', { build: 'slim' }), L('scarf', { scarf: 0xc8463a })]);
await sheet('face', [L('smile', {}), L('grin', { mouth: 'grin' }), L('calm', { mouth: 'calm' }), L('round', { glasses: 'round' }), L('square', { glasses: 'square' }), L('red', { glasses: 'red' }), L('sun', { glasses: 'sun' }), L('freckles+blush', { freckles: true, blush: true }),
  L('stubble', { beard: 'stubble' }, true), L('mustache', { beard: 'mustache' }, true), L('goatee', { beard: 'goatee' }, true), L('full', { beard: 'full' }, true), L('eyes blue', { eyes: 0x3a6ab0 }), L('dark skin', { skin: 0x6a4a32, hair: 0x1a1a1a, hairStyle: 'afro' })]);
await sheet('cape-still', [L('cape', { pack: false }), L('cape+pack', { pack: true }), L('cape sturdy', { build: 'sturdy', pack: true }), L('cape hood', { hat: 'hood', pack: true })], { cape: true, back: true });
await sheet('cape-run', [L('cape', { pack: false }), L('cape+pack', { pack: true }), L('cape sturdy', { build: 'sturdy', pack: true }), L('cape hood', { hat: 'hood', pack: true })], { cape: true, side: true, speed: 14 });
await browser.close();
