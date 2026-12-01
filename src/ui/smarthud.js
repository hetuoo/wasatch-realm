// The smart HUD (g.smart): less on screen, and what is there knows when it matters.
//  - ONE dock (bottom right): 🎒 pack · 🪙 coins · 👗 shop · 🎪 play · 📗 book · ☰ more. Badges light up when there's
//    something for you: 👗 "!" when you can afford something new, 🎪 🎁 while today's adventure prizes are waiting,
//    📗 a dot after you find something new. ☰ opens a drawer with everything else (map, quests, skills, progress,
//    stickers, toy, keys, menu) as big picture buttons, so nobody has to remember 20 keys.
//  - No key bar: the E prompt already says what you can do where you are; "⌨️ Keys" in the drawer shows them all.
//  - Health and stamina only show when they're not full or you're in a fight; coordinates are gone (the map has them).
//  - The quest tracker hides while Skye's own card shows the same thing; the chat keeps just the last few lines.
import { GEAR, priceOf, levelFor } from '../game/gear.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class SmartHUD {
  constructor(g) {
    this.g = g; this.t = 0; this.seenBook = 0;
    document.body.classList.add('smart', 'hints-off');
    this.drawer = document.createElement('div'); this.drawer.id = 'moredrawer'; document.body.appendChild(this.drawer);
    setInterval(() => this.tick(), 500);
  }
  young() { return document.body.classList.contains('young'); }

  // the dock (hud.renderQuickPack calls this)
  dock(P) {
    const g = this.g, used = 28 - P.freeSlots;
    return `<button id="packbtn" class="dk" title="Pack (I)" data-say="Pack"><span>🎒</span><small>${used}/28</small></button>
      <span class="coinsq">🪙 ${P.coins.toLocaleString()}</span>
      <button class="dk wdbtn" title="Wardrobe & gear shop (O)" data-say="Shop"><span>👗</span><small>Shop</small><i class="bdg"></i></button>
      <button class="dk advbtn" title="Family adventures (U)" data-say="Play"><span>🎪</span><small>Play</small><i class="bdg"></i></button>
      <button class="dk nbbtn" title="My Nature Book" data-say="Nature book"><span>📗</span><small>Book</small><i class="bdg"></i></button>
      <button class="dk morebtn" title="More" data-say="More"><span>☰</span><small>More</small></button>`;
  }
  wire(inv) {
    const g = this.g;
    inv.querySelector('#packbtn').onclick = () => g.ui.openPanel('pack');
    inv.querySelector('.wdbtn').onclick = () => g.wardrobeUI?.show();
    inv.querySelector('.advbtn').onclick = () => g.adv?.menu();
    inv.querySelector('.nbbtn').onclick = () => { this.seenBook = g.nature?.total() || 0; g.nature?.open(); };
    inv.querySelector('.morebtn').onclick = () => this.more();
    this.badges();
  }

  // ---- the ☰ drawer: everything else, as pictures
  more() {
    const g = this.g, d = this.drawer;
    if (d.classList.contains('on')) return this.closeMore();
    const items = [
      ['🗺️', 'Map', 'M', () => g.hud.toggleMap(true)], ['📜', 'Quests', 'J', () => g.ui.openPanel('quests')], ['🛠️', 'Skills', 'K', () => g.ui.openPanel('skills')],
      ...(g.adventure ? [] : [['⭐', 'My progress', 'P', () => g.ui.openPanel('paths')], ['📒', 'Stickers', 'B', () => g.sparkUI?.openBook?.()]]),
      ['🧸', 'Play with toy', 'Y', () => g.toys?.use()], ['🐦', 'Ask Skye', 'H', () => g.guide?.toggleChat?.(true)], ['🧭', 'Lead me', 'N', () => g.guide?.leadNext?.()],
      ['⌨️', 'Keys', '?', () => document.body.classList.toggle('hints-off')], ['⚙️', 'Menu', 'Esc', () => g.openMenu?.()],
    ];
    d.innerHTML = `<div class="md-grid">${items.map(([ic, label, key], i) => `<button data-i="${i}" data-say="${esc(label)}"><span>${ic}</span><b>${esc(label)}</b>${this.young() ? '' : `<kbd>${key}</kbd>`}</button>`).join('')}</div>`;
    d.classList.add('on'); this.moreOpen = true; document.exitPointerLock?.();
    d.querySelectorAll('button').forEach((b) => (b.onclick = () => { this.closeMore(); items[+b.dataset.i][3](); }));
    this.keyEsc = (e) => { if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.closeMore(); } };
    addEventListener('keydown', this.keyEsc, true);
  }
  closeMore() { this.drawer.classList.remove('on'); this.moreOpen = false; removeEventListener('keydown', this.keyEsc, true); this.g.relock?.(); }

  // ---- badges: something for you here
  badges() {
    const g = this.g, P = g.player, inv = document.getElementById('inventory'); if (!inv || !g.profile) return;
    const W = P.wardrobe, lvl = g.wardrobeUI?.level?.() || 1;
    const canBuy = Object.values(GEAR).some((x) => { const t = W.tier(x.id); return t < 4 && P.coins >= priceOf(x.id, t + 1) && lvl >= levelFor(t + 1); });
    const prizes = g.adv ? Object.keys(g.adv.today() || {}).length < 7 : false;
    const newBook = (g.nature?.total() || 0) > this.seenBook;
    const set = (sel, on, txt) => { const b = inv.querySelector(sel + ' .bdg'); if (b) { b.textContent = on ? txt : ''; b.classList.toggle('on', !!on); } };
    set('.wdbtn', canBuy, '!'); set('.advbtn', prizes && !g.adv?.cur, '🎁'); set('.nbbtn', newBook, '•');
  }

  // ---- show things only when they matter
  tick() {
    const g = this.g; if (!g.started) return;
    const P = g.player, c = g.controller, B = document.body;
    const hurt = P.hp < P.maxHp - 0.5, tired = (c.stamina ?? 1) < 0.97, fight = (g.combat?.inCombatT || 0) > 0;
    B.classList.toggle('vit-show', hurt || tired || fight || !!g.dead);
    // Skye's card already says where we're going: the tracker doesn't need to say it again
    B.classList.toggle('trk-dup', !!(g.guide?.target && !document.querySelector('#tracker .tsteps')));
    this.badges();
    if (this.seenBook === 0 && g.nature) this.seenBook = g.nature.total();
  }
}
