// Little things to do in Thalia's room (world/bedroom.js): the piano (8 coloured keys; 1-8 or click; it can teach
// Twinkle Twinkle by lighting the next key), the claw machine (2 coins; drop the claw when it's over a plushie), and
// the light-mode picker for the LED strips.
import { LIGHT_MODES } from '../world/bedroom.js';

function overlay(g, id, html) {
  document.getElementById(id)?.remove();
  const el = document.createElement('div'); el.id = id; el.className = 'roomfun'; el.innerHTML = `<div class="rf-card">${html}</div>`;
  document.body.appendChild(el); document.exitPointerLock?.(); g.freeMouse = true;
  const close = () => { el.remove(); g.freeMouse = false; removeEventListener('keydown', key, true); g.relock?.(); };
  const key = (e) => { if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } else el.onkey?.(e); };
  addEventListener('keydown', key, true);
  el.querySelector('.rf-x')?.addEventListener('click', close);
  return { el, close };
}
const young = () => document.body.classList.contains('young');

// ---------------------------------------------------------------- the piano
const NOTES = [['C', 261.63, '#ff6a6a'], ['D', 293.66, '#ffa84a'], ['E', 329.63, '#ffe06a'], ['F', 349.23, '#8ae86a'], ['G', 392.0, '#6ab8ff'], ['A', 440.0, '#b08aff'], ['B', 493.88, '#ff8ad0'], ['C', 523.25, '#ff6a6a']];
const TWINKLE = [0, 0, 4, 4, 5, 5, 4, 3, 3, 2, 2, 1, 1, 0];
export function piano(g) {
  const { el, close } = overlay(g, 'rfpiano', `<div class="rf-top"><b>🎹 Piano</b><button class="rf-learn">⭐ Learn Twinkle Twinkle</button><button class="rf-x">✕</button></div>
    <div class="rf-keys">${NOTES.map(([n, , c], i) => `<button data-i="${i}" style="--c:${c}"><span>${i + 1}</span><b>${n}</b></button>`).join('')}</div><p class="rf-tip">${young() ? 'Tap the keys!' : 'Click the keys or press 1–8.'}</p>`);
  let ac; const tone = (f) => { try { ac ||= g.hud.audio || new AudioContext(); const o = ac.createOscillator(), gn = ac.createGain(), o2 = ac.createOscillator(); o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = f; o2.frequency.value = f * 2; gn.gain.setValueAtTime(0.18, ac.currentTime); gn.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 1.2); o.connect(gn); o2.connect(gn); gn.connect(ac.destination); o.start(); o2.start(); o.stop(ac.currentTime + 1.2); o2.stop(ac.currentTime + 1.2); } catch {} };
  let lesson = null;
  const hint = () => { el.querySelectorAll('.rf-keys button').forEach((b) => b.classList.toggle('next', lesson != null && +b.dataset.i === TWINKLE[lesson])); };
  const press = (i) => {
    tone(NOTES[i][1]); const b = el.querySelector(`.rf-keys [data-i="${i}"]`); b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 180);
    g.particles?.burst(g.controller.pos.clone().setY(g.controller.pos.y + 2.2), parseInt(NOTES[i][2].slice(1), 16), 4, 0.5, 0.8);
    if (lesson != null) { if (i === TWINKLE[lesson]) { lesson++; if (lesson >= TWINKLE.length) { lesson = null; g.hud.chat('⭐ You played Twinkle Twinkle Little Star!', 'good'); g.guide?.say('You played a whole song!', { now: true }); g.hud.sfx('levelup'); } } hint(); }
  };
  el.querySelectorAll('.rf-keys button').forEach((b) => (b.onpointerdown = () => press(+b.dataset.i)));
  el.onkey = (e) => { const m = /^Digit([1-8])$/.exec(e.code); if (m) { e.preventDefault(); e.stopImmediatePropagation(); press(+m[1] - 1); } };
  el.querySelector('.rf-learn').onclick = () => { lesson = 0; hint(); if (young()) g.guide?.say('Tap the glowing key!', { now: true }); };
  return close;
}

// ---------------------------------------------------------------- the claw machine
const PRIZES = ['🦄', '🐻', '🐰', '🦖', '🐱', '🐼', '🦊', '🐸'];
export function claw(g, onWin) {
  if (!g.player.remove('coins', 2)) { g.hud.chat('🕹️ The claw machine needs 2 coins.', 'warn'); g.guide?.say('We need 2 coins!', { now: true }); return; }
  const prizes = Array.from({ length: 5 }, (_, i) => ({ x: 12 + i * 19 + Math.random() * 6, k: Math.floor(Math.random() * PRIZES.length) }));
  const { el, close } = overlay(g, 'rfclaw', `<div class="rf-top"><b>🕹️ Claw machine</b><button class="rf-x">✕</button></div>
    <div class="rf-box"><div class="rf-claw">🪝</div>${prizes.map((p, i) => `<span class="rf-p" data-i="${i}" style="left:${p.x}%">${PRIZES[p.k]}</span>`).join('')}</div>
    <button class="rf-drop">⬇ DROP!</button><p class="rf-tip">${young() ? 'Tap DROP over a toy!' : 'Press DROP (or Space) when the claw is over a plushie.'}</p>`);
  const cl = el.querySelector('.rf-claw'); let x = 5, dir = 1, dropped = false, raf;
  const move = () => { if (dropped) return; x += dir * 0.55; if (x > 94 || x < 4) dir = -dir; cl.style.left = x + '%'; raf = requestAnimationFrame(move); };
  move();
  const drop = () => {
    if (dropped) return; dropped = true; cancelAnimationFrame(raf);
    cl.classList.add('down');
    const hit = prizes.map((p, i) => [i, Math.abs(p.x + 3 - x)]).sort((a, b) => a[1] - b[1])[0];
    setTimeout(() => {
      const win = hit && hit[1] < 5.5 && Math.random() < 0.8;
      if (win) { const p = prizes[hit[0]]; el.querySelector(`.rf-p[data-i="${hit[0]}"]`).classList.add('won'); onWin?.(p.k); g.hud.sfx('levelup'); g.hud.chat(`🕹️ You won a ${PRIZES[p.k]} plushie! It’s on the shelf over your bed.`, 'good'); g.guide?.say('You won a plushie!', { now: true }); }
      else { g.hud.chat('🕹️ So close! Try again!', 'dim'); g.guide?.say('So close! Try again!', { now: true }); }
      el.querySelector('.rf-drop').textContent = win ? '🎉 Yay!' : '🔁 Again (2 coins)';
      el.querySelector('.rf-drop').onclick = () => { close(); if (!win) claw(g, onWin); };
    }, 900);
  };
  el.querySelector('.rf-drop').onclick = drop;
  el.onkey = (e) => { if (e.code === 'Space') { e.preventDefault(); e.stopImmediatePropagation(); drop(); } };
}

// ---------------------------------------------------------------- light modes
export function lightPicker(g, cur, set) {
  const { el, close } = overlay(g, 'rflights', `<div class="rf-top"><b>💡 Light mode</b><button class="rf-x">✕</button></div>
    <div class="rf-modes">${LIGHT_MODES.map(([id, ic, n]) => `<button data-m="${id}" class="${id === cur ? 'on' : ''}" data-say="${n}"><span>${ic}</span>${n}</button>`).join('')}</div>`);
  el.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => { set(b.dataset.m); close(); }));
}
