// Star Catcher: the game on Thalia's gaming PC (world/bedroom.js). Stars, hearts and gems fall; move the basket with
// the mouse (or ← →) and catch them. 30 seconds; young players hear the count. A few coins for playing (more the first
// times each day), and your best score is kept. Esc to stop.
export function starCatcher(g) {
  if (document.getElementById('minigame')) return;
  const young = document.body.classList.contains('young');
  const el = document.createElement('div'); el.id = 'minigame';
  el.innerHTML = `<div class="mg-card"><div class="mg-top"><b>⭐ Star Catcher</b><span class="mg-score">0</span><span class="mg-time">30</span><button class="mg-x">✕</button></div>
    <canvas width="720" height="440"></canvas><div class="mg-tip">${young ? 'Move the mouse! Catch the stars!' : 'Move the mouse (or ← →) to catch the stars. Hearts are worth 2, gems 3. Dodge the rain clouds!'}</div></div>`;
  document.body.appendChild(el); document.exitPointerLock?.(); g.freeMouse = true;
  const cv = el.querySelector('canvas'), x = cv.getContext('2d'), W = cv.width, H = cv.height;
  let bx = W / 2, score = 0, t0 = performance.now(), last = t0, spawn = 0, items = [], pops = [], over = false, keys = {};
  const KINDS = [['⭐', 1, 0.62], ['💖', 2, 0.2], ['💎', 3, 0.08], ['🌧️', -2, young ? 0 : 0.1]];
  cv.addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); bx = ((e.clientX - r.left) / r.width) * W; });
  const key = (e) => { if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); end(true); } keys[e.code] = e.type === 'keydown'; };
  addEventListener('keydown', key, true); addEventListener('keyup', key, true);
  el.querySelector('.mg-x').onclick = () => end(true);
  const frame = (now) => {
    if (over) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const left = 30 - (now - t0) / 1000;
    if (left <= 0) return end(false);
    if (keys.ArrowLeft || keys.KeyA) bx -= 520 * dt; if (keys.ArrowRight || keys.KeyD) bx += 520 * dt;
    bx = Math.max(50, Math.min(W - 50, bx));
    spawn -= dt; if (spawn <= 0) { spawn = young ? 0.75 : 0.5; let r = Math.random(), k = KINDS[0]; for (const q of KINDS) { if (r < q[2]) { k = q; break; } r -= q[2]; } items.push({ x: 40 + Math.random() * (W - 80), y: -30, v: (young ? 120 : 160) + Math.random() * 80 + (30 - left) * 3, k, w: Math.random() * 6 }); }
    // draw: a night sky, the basket, the falling things
    const grd = x.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#2a1a5a'); grd.addColorStop(1, '#a85ad0'); x.fillStyle = grd; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,255,255,${0.3 + 0.3 * Math.sin(now / 400 + i)})`; x.fillRect((i * 97) % W, (i * 53) % (H - 80), 2, 2); }
    x.font = '34px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i]; it.y += it.v * dt; it.x += Math.sin(now / 300 + it.w) * 0.6;
      x.fillText(it.k[0], it.x, it.y);
      if (it.y > H - 62 && it.y < H - 20 && Math.abs(it.x - bx) < 58) {
        score = Math.max(0, score + it.k[1]); items.splice(i, 1); pops.push({ x: it.x, y: H - 70, t: 0, txt: it.k[1] > 0 ? `+${it.k[1]}` : `${it.k[1]}` });
        g.hud.sfx?.('coin1', Math.min(12, score % 12));
        if (young && it.k[1] > 0 && score % 5 === 0) g.guide?.say(`${score}!`, { now: true });
      } else if (it.y > H + 30) items.splice(i, 1);
    }
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t += dt; x.fillStyle = `rgba(255,240,160,${1 - p.t})`; x.font = 'bold 26px system-ui'; x.fillText(p.txt, p.x, p.y - p.t * 60); if (p.t > 1) pops.splice(i, 1); }
    x.font = '64px system-ui'; x.fillText('🧺', bx, H - 40);
    el.querySelector('.mg-score').textContent = `⭐ ${score}`; el.querySelector('.mg-time').textContent = `⏱ ${Math.ceil(left)}`;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  if (young) g.guide?.say('Catch the falling stars!', { now: true });
  function end(quit) {
    if (over) return; over = true;
    removeEventListener('keydown', key, true); removeEventListener('keyup', key, true);
    const F = g.player.flags, day = new Date().toDateString(); if (F.scDay !== day) { F.scDay = day; F.scPlays = 0; }
    F.scPlays = (F.scPlays || 0) + 1;
    const best = Math.max(F.scBest || 0, score), newBest = score > (F.scBest || 0) && score > 0; F.scBest = best;
    const coins = quit ? 0 : Math.min(F.scPlays <= 3 ? 12 : 3, Math.ceil(score / 4));
    if (coins) { g.player.add('coins', coins, true); g.hud.coinBurst?.(coins, null); }
    el.querySelector('.mg-card').innerHTML = `<div class="mg-end"><div class="mg-big">${newBest ? '🏆' : '⭐'}</div><h3>${score} points!</h3><p>${newBest ? 'New best score!' : `Best: ${best}`}${coins ? ` · 🪙 +${coins}` : ''}</p>
      <button class="mg-again">🔁 Play again</button><button class="mg-done">✔ Done</button></div>`;
    if (!quit) g.guide?.say(newBest ? `${score} points! A new best!` : `${score} points! Great catching!`, { now: true });
    const close = () => { el.remove(); g.freeMouse = false; g.relock?.(); };
    el.querySelector('.mg-again').onclick = () => { el.remove(); starCatcher(g); };
    el.querySelector('.mg-done').onclick = close;
    if (quit) close();
  }
}
