// The wardrobe shop (O, or 👗 by the pack): your character in 3D with a pedestal and your pet, every piece of gear
// as a big picture card. Tap a card to try it on; buy, wear, take off, and upgrade bronze → silver → gold → rainbow
// (coins + a Scholar level, RuneScape-style). Not enough coins? "Earn coins" sends you to a lesson with Skye.
import { Preview } from './stage3d.js';
import { GEAR, SLOTS, THEMES, TIERS, priceOf, levelFor, powersOf, POWER_WORDS } from '../game/gear.js';
import { buildPetModel } from '../learn/pets.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hex = (n) => '#' + Number(n).toString(16).padStart(6, '0');

export class WardrobeUI {
  constructor(g) { this.g = g; this.open = false; this.slot = 'hat'; this.theme = 'all'; this.sel = null; this.trying = null; }
  get W() { return this.g.player.wardrobe; }
  level() { const g = this.g; if (g.adventure) { const S = g.player.skills; const ks = Object.keys(S.xp); return Math.floor(ks.reduce((a, k) => a + S.level(k), 0) / Math.max(1, ks.length)); } return g.learner?.scholarLevel || 1; }
  levelName() { return this.g.adventure ? 'Skill level' : 'Scholar level'; }
  young() { return document.body.classList.contains('young'); }
  say(t) { if (this.young() && t) this.g.guide?.say(t, { now: true }); }

  show(slot) {
    const g = this.g; if (!g.profile || this.open) return;
    this.open = true; if (slot) this.slot = slot;
    document.querySelector('#inv .wdbtn')?.classList.remove('wiggle');
    g.actions?.cancel?.(true);
    let el = document.getElementById('wardrobe');
    if (!el) { el = document.createElement('div'); el.id = 'wardrobe'; document.body.appendChild(el); }
    this.el = el;
    el.innerHTML = `<div class="wd-wrap">
      <div class="wd-stage"><canvas class="wd-canvas"></canvas>
        <div class="wd-purse"><span class="wd-coins">🪙 0</span><span class="wd-lvl"></span></div>
        <button class="wd-earn" data-say="Earn more coins">📚 Earn coins</button>
        <div class="wd-hint">drag to spin</div></div>
      <div class="wd-panel">
        <div class="wd-head"><h2>👗 Wardrobe &amp; Gear Shop</h2><button class="wd-x" data-say="Close">✕</button></div>
        <div class="wd-tabs">${SLOTS.map(([id, ic, label]) => `<button data-slot="${id}" data-say="${label}"><span>${ic}</span><small>${label}</small></button>`).join('')}</div>
        <div class="wd-themes">${THEMES.map(([id, ic, label]) => `<button data-theme="${id}" data-say="${label}">${ic} ${label}</button>`).join('')}</div>
        <div class="wd-grid"></div>
        <div class="wd-detail"></div>
      </div></div>`;
    el.classList.add('on');
    document.exitPointerLock?.();
    this.prev = new Preview(el.querySelector('.wd-canvas'));
    el.querySelector('.wd-x').onclick = () => this.close();
    el.querySelector('.wd-earn').onclick = () => { this.close(); g.guide?.leadNext?.(); };
    el.querySelectorAll('.wd-tabs button').forEach((b) => (b.onclick = () => { this.slot = b.dataset.slot; this.sel = null; this.trying = null; this.draw(); this.say(b.dataset.say); }));
    el.querySelectorAll('.wd-themes button').forEach((b) => (b.onclick = () => { this.theme = b.dataset.theme; this.draw(); }));
    this.keys = (e) => { if (e.code === 'Escape' || e.code === 'KeyO') { e.preventDefault(); e.stopImmediatePropagation(); this.close(); } };
    addEventListener('keydown', this.keys, true);
    this.draw(); this.dress();
    g.playlog?.add?.('shop', {});
  }
  close() {
    if (!this.open) return;
    this.open = false;
    removeEventListener('keydown', this.keys, true);
    this.prev?.dispose(); this.prev = null;
    this.el.classList.remove('on'); this.el.innerHTML = '';
    this.g.style.apply();
    this.g.relock?.();
  }

  // the look on the pedestal: what you have on, plus whatever you're trying
  dress() {
    if (!this.prev) return;
    const W = this.W, look = { ...(this.g.profile.outfit || {}), ...W.lookFields() };
    if (this.trying) { const gr = GEAR[this.trying.id]; look['g_' + gr.slot] = `${gr.id}-${this.trying.tier}`; }
    this.prev.set(look, this.g.profile.role === 'parent');
    // the pet stands beside you on the pedestal
    if (this.pet) { this.prev.scene.remove(this.pet.root); this.pet = null; }
    const pid = this.trying && GEAR[this.trying.id].slot === 'pet' ? this.trying.id : W.worn.pet;
    if (pid) {
      const tier = this.trying?.id === pid ? this.trying.tier : W.tier(pid);
      this.pet = buildPetModel(GEAR[pid].pet, tier); this.pet.root.position.set(0.75, 0, 0.35); this.pet.root.rotation.y = -0.5; this.prev.scene.add(this.pet.root);
      const t0 = performance.now(), p = this.pet; const tick = () => { if (!this.open || this.pet !== p) return; p.animate?.((performance.now() - t0) / 1000, 0); requestAnimationFrame(tick); }; tick();
    }
  }

  draw() {
    const el = this.el, W = this.W, coins = this.g.player.coins, lvl = this.level();
    el.querySelector('.wd-coins').textContent = `🪙 ${coins.toLocaleString()}`;
    el.querySelector('.wd-lvl').textContent = `🎓 ${this.levelName()} ${lvl}`;
    el.querySelectorAll('.wd-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.slot === this.slot));
    el.querySelectorAll('.wd-themes button').forEach((b) => b.classList.toggle('on', b.dataset.theme === this.theme));
    const list = Object.values(GEAR).filter((x) => x.slot === this.slot && (this.theme === 'all' || x.theme === this.theme))
      .sort((a, b) => (W.tier(b.id) ? 1 : 0) - (W.tier(a.id) ? 1 : 0) || a.price - b.price);
    el.querySelector('.wd-grid').innerHTML = list.map((x) => {
      const t = W.tier(x.id), worn = W.worn[x.slot] === x.id, next = Math.min(4, t + 1), cost = priceOf(x.id, next);
      const dots = [1, 2, 3, 4].map((i) => `<i class="${i <= t ? 'on' : ''}" style="--c:${hex(TIERS[i].color)}"></i>`).join('');
      const tag = worn ? '<b class="wd-tag wear">✔ On</b>' : t ? '<b class="wd-tag own">Yours</b>' : `<b class="wd-tag price ${coins >= cost ? '' : 'poor'}">🪙 ${cost}</b>`;
      return `<button class="wd-card ${this.sel === x.id ? 'sel' : ''} ${t ? 'owned' : ''} t${t}" data-id="${x.id}" data-say="${esc(x.name)}" style="--tc:${hex(TIERS[Math.max(1, t)].color)}">
        <span class="wd-ic">${x.icon}</span><span class="wd-nm">${esc(x.name)}</span><span class="wd-dots">${dots}</span>${tag}</button>`;
    }).join('') || '<p class="wd-empty">Nothing here yet!</p>';
    el.querySelectorAll('.wd-card').forEach((b) => (b.onclick = () => this.pick(b.dataset.id)));
    this.detail();
  }

  pick(id) {
    const W = this.W, t = W.tier(id);
    this.sel = id; this.trying = { id, tier: Math.max(1, t) };
    this.say(GEAR[id].say || GEAR[id].name);
    this.draw(); this.dress();
  }

  detail() {
    const d = this.el.querySelector('.wd-detail'), id = this.sel;
    if (!id) { d.innerHTML = `<p class="wd-tip">${this.young() ? 'Tap something to try it on! 👆' : 'Tap a piece to try it on. Every piece upgrades: 🥉 Bronze → 🥈 Silver → 🥇 Gold → 🌈 Rainbow.'}</p>`; return; }
    const x = GEAR[id], W = this.W, t = W.tier(id), worn = W.worn[x.slot] === id, coins = this.g.player.coins, lvl = this.level();
    const next = t + 1, cost = next <= 4 ? priceOf(id, next) : 0, need = levelFor(next), can = next <= 4 && coins >= cost && lvl >= need;
    const showT = this.trying?.tier || Math.max(1, t);
    const pw = powersOf(id, showT).map(([k, v]) => `<li>${POWER_WORDS[k](v)}</li>`).join('');
    const btn = [];
    if (!t) btn.push(`<button class="wd-buy go ${can ? '' : 'off'}" data-say="Buy it">${can ? `🛍️ Buy it! 🪙 ${cost}` : coins < cost ? `Need ${cost - coins} more 🪙` : `🔒 ${this.levelName()} ${need}`}</button>`);
    else {
      btn.push(worn ? `<button class="wd-off" data-say="Take it off">Take it off</button>` : `<button class="wd-wear go" data-say="Wear it">👕 Wear it!</button>`);
      if (next <= 4) btn.push(`<button class="wd-up ${can ? 'go' : 'off'}" data-say="Make it ${TIERS[next].name}">${TIERS[next].icon} Make it ${TIERS[next].name}! ${can ? `🪙 ${cost}` : coins < cost ? `<small>need ${cost - coins} more 🪙</small>` : `<small>🔒 ${this.levelName()} ${need}</small>`}</button>`);
      else btn.push('<span class="wd-max">🌈 All the way to Rainbow!</span>');
    }
    d.innerHTML = `<div class="wd-dh"><span class="wd-big">${x.icon}</span><div><b>${esc(x.name)}</b> <small>${TIERS[showT].icon} ${TIERS[showT].name}</small>
      ${pw ? `<ul class="wd-pw">${pw}</ul>` : '<ul class="wd-pw"><li>Just for fun!</li></ul>'}</div></div>
      ${t && next <= 4 ? `<div class="wd-tiers">${[1, 2, 3, 4].map((i) => `<button class="wd-tt ${i === showT ? 'on' : ''} ${i <= t ? 'have' : ''}" data-t="${i}" style="--c:${hex(TIERS[i].color)}" data-say="${TIERS[i].name}">${TIERS[i].icon}</button>`).join('')}</div>` : ''}
      <div class="wd-btns">${btn.join('')}</div>`;
    d.querySelector('.wd-buy')?.addEventListener('click', () => can && this.buy(id, 1));
    d.querySelector('.wd-up')?.addEventListener('click', () => can && this.buy(id, next));
    d.querySelector('.wd-wear')?.addEventListener('click', () => { W.wear(id); this.trying = null; this.say('Looking good!'); this.g.hud.sfx('equip'); this.draw(); this.dress(); });
    d.querySelector('.wd-off')?.addEventListener('click', () => { W.takeOff(x.slot); this.trying = null; this.draw(); this.dress(); });
    d.querySelectorAll('.wd-tt').forEach((b) => (b.onclick = () => { this.trying = { id, tier: +b.dataset.t }; this.detail(); this.dress(); this.say(TIERS[+b.dataset.t].name); }));
  }

  buy(id, tier) {
    const P = this.g.player, cost = priceOf(id, tier);
    if (!P.remove('coins', cost)) return;
    this.W.owned[id] = tier; this.W.wear(id);
    this.trying = { id, tier };
    this.g.hud.sfx('levelup');
    this.say(tier === 1 ? `It's yours! ${GEAR[id].say || ''}` : `Now it's ${TIERS[tier].name}!`);
    this.g.playlog?.add?.('buy', { id, tier, cost });
    this.g.save?.();
    this.confetti();
    this.draw(); this.dress();
  }
  confetti() {
    const host = this.el.querySelector('.wd-stage');
    for (let i = 0; i < 40; i++) {
      const c = document.createElement('i'); c.className = 'wd-conf';
      c.style.cssText = `left:${50 + (Math.random() - 0.5) * 30}%;--dx:${(Math.random() - 0.5) * 500}px;--dy:${-200 - Math.random() * 260}px;--r:${Math.random() * 720}deg;background:${['#ffd23a', '#ff6aa8', '#6ad0ff', '#8ae86a', '#b08aff'][i % 5]};animation-delay:${Math.random() * 0.15}s`;
      host.appendChild(c); setTimeout(() => c.remove(), 1600);
    }
  }
}
