import { item, ITEMS, isFood, isEquip } from '../game/items.js';
import { SKILLS, xpForLevel } from '../game/skills.js';
import { recipesFor, STATION_INFO, shopFor, sellPrice } from '../game/crafting.js';
import { on, emit } from '../game/events.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class UI {
  constructor(game) {
    this.g = game;
    this.tab = 'pack';
    this.panelOpen = false;
    this.modal = null;
    this.panel = $('panel');
    this.body = $('panel-body');
    this.modalEl = $('modal');
    this.ctx = $('ctxmenu');
    this.tip = $('tooltip');
    this.dlg = $('dialogue');
    document.querySelectorAll('#panel .tabs button').forEach((b) => b.addEventListener('click', () => this.openPanel(b.dataset.tab)));
    $('panel-close').onclick = () => this.closePanel();
    addEventListener('keydown', (e) => this.onKey(e));
    addEventListener('mousedown', (e) => { if (!this.ctx.contains(e.target)) this.ctx.style.display = 'none'; });
    on('inventory', () => this.refresh());
    on('equip', () => this.refresh());
    on('xp', () => { if (this.panelOpen && this.tab === 'skills') this.refresh(); });
    on('quest', () => { if (this.panelOpen && this.tab === 'quests') this.refresh(); });
  }

  get modalOpen() { return !!this.modal || !!this.g.dialogue?.npc; }
  get inMenus() { return this.modalOpen || this.panelOpen; }

  onKey(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
      if (e.code === 'Escape') e.target.blur();
      return;
    }
    if (!this.g.started) return;
    if (this.g.dialogue.npc) {
      const n = parseInt(e.key, 10);
      const btns = [...this.dlg.querySelectorAll('.opts button')];
      if (n >= 1 && n <= btns.length) { btns[n - 1].click(); e.preventDefault(); return; }
      if (e.code === 'Space' && btns.length === 1) { btns[0].click(); e.preventDefault(); return; }
      if (e.code === 'Escape') { this.g.dialogue.close(); return; }
      return;
    }
    if (e.code === 'Escape' && this.modal) { this.closeModal(); e.preventDefault(); return; }
    const map = { KeyI: 'pack', KeyB: 'pack', KeyG: 'gear', KeyK: 'skills', KeyJ: 'quests', KeyL: 'quests' };
    if (map[e.code]) { this.panelOpen && this.tab === map[e.code] ? this.closePanel() : this.openPanel(map[e.code]); }
    if (e.code === 'Tab') { this.panelOpen ? this.closePanel() : this.openPanel(this.tab); e.preventDefault(); }
  }

  // ================================================================ side panel
  openPanel(tab) {
    this.tab = tab || this.tab;
    this.panelOpen = true;
    this.panel.classList.add('open');
    document.querySelectorAll('#panel .tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === this.tab));
    document.exitPointerLock?.();
    this.refresh();
  }
  closePanel() {
    this.panelOpen = false;
    this.panel.classList.remove('open');
    this.hideTip();
    this.ctx.style.display = 'none';
  }

  refresh() {
    if (this.modal === 'bank') this.renderBank();
    if (this.modal === 'shop') this.renderShop();
    if (this.modal === 'craft') this.renderCrafting();
    this.g.hud.renderQuickPack?.();
    if (!this.panelOpen) return;
    const P = this.g.player;
    if (this.tab === 'pack') {
      this.body.innerHTML = `<div class="grid pack">${P.slots.map((s, i) => this.slotHTML(s, i)).join('')}</div>
        <div class="coins">🪙 ${P.coins.toLocaleString()} coins · ${P.freeSlots} free slots</div>
        <div class="hint">Click: use · Right-click: more · Shift-click: drop</div>`;
      this.body.querySelectorAll('.slot[data-i]').forEach((el) => {
        const i = +el.dataset.i;
        el.onclick = (e) => { const s = P.slots[i]; if (!s) return; if (e.shiftKey) this.drop(s.id); else this.useItem(s.id); };
        el.oncontextmenu = (e) => { e.preventDefault(); const s = P.slots[i]; if (s) this.itemMenu(s.id, e.clientX, e.clientY); };
        el.onmouseenter = () => { const s = P.slots[i]; if (s) this.showTip(el, this.itemTip(s.id)); };
        el.onmouseleave = () => this.hideTip();
      });
    } else if (this.tab === 'gear') {
      const slot = (k, label) => {
        const id = P.equip[k];
        return `<div class="gslot" data-k="${k}"><div class="slot big">${id ? `<span class="ic">${item(id).icon}</span>` : '<span class="ic dim">·</span>'}</div><div><b>${label}</b><br>${id ? esc(item(id).name) : '<span class="dim">empty</span>'}</div></div>`;
      };
      this.body.innerHTML = `
        ${P.flags.title ? `<div class="titlebadge">✦ ${esc(P.flags.title)} ✦</div>` : ''}
        ${slot('weapon', 'Weapon')}${slot('body', 'Body')}${slot('trinket', 'Trinket')}
        <div class="stats">
          <div>⚔️ Attack <b>${P.attack}</b></div><div>🛡️ Defence <b>${P.defense}</b></div>
          <div>❤️ Health <b>${P.hp}/${P.maxHp}</b></div><div>🎖️ Combat lvl <b>${P.skills.combatLevel}</b></div>
          <div>🪙 Coins <b>${P.coins.toLocaleString()}</b></div><div>✨ XP bonus <b>${Math.round(P.xpBonus * 100)}%</b></div>
        </div><div class="hint">Click an item to take it off. Equip things from your pack.</div>`;
      this.body.querySelectorAll('.gslot').forEach((el) => { el.onclick = () => { const r = P.unequip(el.dataset.k); if (typeof r === 'string') this.g.hud.chat(r, 'warn'); this.refresh(); }; });
    } else if (this.tab === 'skills') {
      const S = P.skills;
      this.body.innerHTML = `<div class="skills">${Object.entries(SKILLS).map(([k, s]) => {
        const l = S.level(k);
        return `<div class="skill" data-k="${k}"><span class="ic">${s.icon}</span><span class="lv">${l}</span><div class="bar"><i style="width:${Math.round(S.progress(k) * 100)}%"></i></div></div>`;
      }).join('')}</div><div class="coins">Total level <b>${S.total}</b> · Combat <b>${S.combatLevel}</b></div>`;
      this.body.querySelectorAll('.skill').forEach((el) => {
        const k = el.dataset.k;
        el.onmouseenter = () => {
          const l = S.level(k), xp = Math.floor(S.xp[k]);
          this.showTip(el, `<b>${SKILLS[k].name}</b> · level ${l}<br>${xp.toLocaleString()} XP${l < 99 ? `<br>${(xpForLevel(l + 1) - xp).toLocaleString()} to level ${l + 1}` : ''}`);
        };
        el.onmouseleave = () => this.hideTip();
      });
    } else if (this.tab === 'quests') {
      const J = this.g.quests.journal();
      const total = this.g.quests.all().filter((q) => !q.dynamic).length;
      const done = J.filter((j) => j.done && !j.q.dynamic).length;
      this.body.innerHTML = `<div class="coins">Quests complete: <b>${done}/${total}</b></div>` + (J.length ? J.map((j) => `
        <div class="quest ${j.done ? 'done' : ''} ${j.q.main ? 'main' : ''} ${this.g.quests.tracked === j.q.id ? 'tracked' : ''}" data-id="${j.q.id}">
          <div class="qt">${j.q.main ? '⭐ ' : j.q.dynamic ? '💬 ' : ''}${esc(j.q.title)}${j.done ? ' ✔' : ''}</div>
          ${j.done ? '' : `<ul>${j.steps.map((s) => `<li class="${s.done ? 'd' : ''} ${s.current ? 'c' : ''}">${esc(s.text || '')}</li>`).filter((_, i) => j.steps[i].done || j.steps[i].current).join('')}</ul>`}
        </div>`).join('') : '<div class="empty">No quests yet. Look for people with a ❗ over their heads.</div>');
      this.body.querySelectorAll('.quest:not(.done)').forEach((el) => { el.onclick = () => { this.g.quests.tracked = el.dataset.id; this.refresh(); }; });
    }
  }

  slotHTML(s, i) {
    if (!s) return `<div class="slot" data-i="${i}"></div>`;
    const it = item(s.id);
    return `<div class="slot ${it.quest ? 'questitem' : ''}" data-i="${i}"><span class="ic">${it.icon}</span>${s.n > 1 ? `<span class="n">${s.n > 9999 ? Math.floor(s.n / 1000) + 'k' : s.n}</span>` : ''}</div>`;
  }

  itemTip(id) {
    const it = item(id);
    const bits = [`<b>${esc(it.name)}</b>`];
    if (it.heal) bits.push(`Heals ${it.heal}`);
    if (it.tool) bits.push(`Tool tier ${it.tool.tier}${it.tool.lvl > 1 ? ` · needs level ${it.tool.lvl}` : ''}`);
    if (it.weapon) bits.push(`Attack +${it.weapon.atk} · Combat ${it.weapon.lvl}`);
    if (it.armor) bits.push(`Defence +${it.armor.def} · Combat ${it.armor.lvl}`);
    if (it.trinket) bits.push(it.trinket.desc);
    if (it.burn) bits.push(`Burnable · Firemaking ${it.burn.lvl}`);
    if (it.desc) bits.push(`<i>${esc(it.desc)}</i>`);
    if (it.quest) bits.push('<span class="dim">Quest item</span>');
    else if (it.value) bits.push(`<span class="dim">Worth ${it.value} coins</span>`);
    return bits.join('<br>');
  }

  primaryLabel(id) {
    const it = item(id);
    if (it.heal) return 'Eat';
    if (isEquip(id)) return 'Equip';
    if (it.burn) return 'Light fire';
    return null;
  }

  useItem(id) {
    const g = this.g, P = g.player, it = item(id);
    if (it.heal) {
      if (P.hp >= P.maxHp) { g.hud.chat('You’re not hungry.', 'dim'); return; }
      P.remove(id, 1); P.heal(it.heal);
      g.hud.chat(`You eat the ${it.name.toLowerCase()}. It heals ${it.heal} health.`, 'good');
      g.hud.sfx('eat');
      emit('eat', { item: id });
    } else if (isEquip(id)) {
      const r = P.equipItem(id);
      if (r !== true) g.hud.chat(r, 'warn'); else g.hud.chat(`You equip the ${it.name.toLowerCase()}.`, 'dim');
    } else if (it.burn) {
      this.closePanel();
      g.controller.lock?.();
      g.crafting.lightFire(id);
    } else g.hud.chat(it.desc || `It’s ${/^[aeiou]/i.test(it.name) ? 'an' : 'a'} ${it.name.toLowerCase()}.`, 'dim');
    this.refresh();
  }

  drop(id) {
    const it = item(id);
    if (it.quest) { this.g.hud.chat('You can’t drop that — someone needs it.', 'warn'); return; }
    const n = this.g.player.count(id);
    this.g.player.remove(id, n);
    this.g.hud.chat(`You drop ${n > 1 ? n + ' ' : 'the '}${it.name.toLowerCase()}.`, 'dim');
  }

  itemMenu(id, x, y) {
    const opts = [];
    const prim = this.primaryLabel(id);
    if (prim) opts.push([prim, () => this.useItem(id)]);
    opts.push(['Examine', () => this.g.hud.chat(item(id).desc || this.itemTip(id).replace(/<[^>]+>/g, ' · ').replace(/( · )+/g, ' · '), 'dim')]);
    opts.push(['Drop', () => this.drop(id)]);
    this.ctx.innerHTML = `<div class="ttl">${esc(item(id).name)}</div>` + opts.map((o, i) => `<button data-i="${i}">${o[0]}</button>`).join('');
    this.ctx.querySelectorAll('button').forEach((b) => (b.onclick = () => { this.ctx.style.display = 'none'; opts[+b.dataset.i][1](); }));
    this.ctx.style.display = 'block';
    this.ctx.style.left = Math.min(x, innerWidth - 170) + 'px';
    this.ctx.style.top = Math.min(y, innerHeight - 140) + 'px';
  }

  showTip(el, html) {
    const r = el.getBoundingClientRect();
    this.tip.innerHTML = html;
    this.tip.style.display = 'block';
    const w = this.tip.offsetWidth;
    this.tip.style.left = Math.max(8, Math.min(r.left - w - 8, innerWidth - w - 8)) + 'px';
    this.tip.style.top = Math.max(8, r.top) + 'px';
  }
  hideTip() { this.tip.style.display = 'none'; }

  // ================================================================ modals
  openModal(kind, html) {
    this.modal = kind;
    this.modalEl.innerHTML = html;
    this.modalEl.style.display = 'block';
    this.g.controller.enabled = false;
    document.exitPointerLock?.();
    this.modalEl.querySelector('.x')?.addEventListener('click', () => this.closeModal());
  }
  closeModal() {
    if (!this.modal) return;
    this.modal = null;
    this.modalEl.style.display = 'none';
    this.g.controller.enabled = true;
    this.hideTip();
  }

  openCrafting(stationType, station) {
    this.craftStation = { type: stationType, ...station, ref: station };
    this.openModal('craft', '<div class="mbody"></div>');
    this.renderCrafting();
  }
  renderCrafting() {
    const g = this.g, P = g.player, st = this.craftStation;
    const info = STATION_INFO[st.type];
    const rows = recipesFor(st.type).map((r, i) => {
      const lvlOk = P.skills.level(r.skill) >= r.lvl;
      const max = lvlOk ? g.crafting.maxMake(r) : 0;
      const ins = Object.entries(r.in).map(([id, n]) => `<span class="${P.has(id, n) ? '' : 'miss'}">${item(id).icon} ${n}× ${esc(item(id).name)}</span>`).join(' + ');
      return `<div class="recipe ${max ? '' : 'off'}">
        <span class="ic">${item(r.id).icon}</span>
        <div class="rinfo"><b>${esc(item(r.id).name)}</b> <span class="req ${lvlOk ? '' : 'miss'}">${SKILLS[r.skill].icon} ${r.lvl}</span><br><small>${ins} · ${r.xp} xp</small></div>
        <div class="rbtns">${max ? `<button data-i="${i}" data-n="1">1</button><button data-i="${i}" data-n="5">5</button><button data-i="${i}" data-n="999">All (${max})</button>` : ''}</div>
      </div>`;
    });
    this.modalEl.innerHTML = `<div class="mhead">${info.name}<button class="x">✕</button></div><div class="mbody">${rows.join('')}</div>
      <div class="mfoot">Your pack: ${P.freeSlots} free slots · Esc to close</div>`;
    this.modalEl.querySelector('.x').onclick = () => this.closeModal();
    const list = recipesFor(st.type);
    this.modalEl.querySelectorAll('button[data-i]').forEach((b) => (b.onclick = () => {
      g.crafting.make(list[+b.dataset.i], +b.dataset.n, st.ref);
      g.controller.lock?.();
    }));
  }

  openShop(town, keeper) {
    this.shopTown = town; this.shopKeeper = keeper;
    this.openModal('shop', '');
    this.renderShop();
  }
  renderShop() {
    const g = this.g, P = g.player;
    const stock = shopFor(this.shopTown);
    const sellable = P.slots.filter((s) => s && !item(s.id).quest && sellPrice(s.id) > 0);
    this.modalEl.innerHTML = `<div class="mhead">${esc(this.shopKeeper)}’s wares<button class="x">✕</button></div>
      <div class="mbody two">
        <div><h4>Buy</h4>${stock.map((id, i) => `<div class="recipe ${P.coins >= item(id).value ? '' : 'off'}"><span class="ic">${item(id).icon}</span><div class="rinfo"><b>${esc(item(id).name)}</b><br><small>🪙 ${item(id).value}</small></div><div class="rbtns"><button data-b="${i}" data-n="1">Buy</button>${item(id).heal || ['coal', 'raw_carp'].includes(id) ? `<button data-b="${i}" data-n="5">×5</button>` : ''}</div></div>`).join('')}</div>
        <div><h4>Sell</h4>${sellable.length ? sellable.map((s) => `<div class="recipe"><span class="ic">${item(s.id).icon}</span><div class="rinfo"><b>${esc(item(s.id).name)}</b> ×${s.n}<br><small>🪙 ${sellPrice(s.id)} each</small></div><div class="rbtns"><button data-s="${s.id}" data-n="1">1</button><button data-s="${s.id}" data-n="999">All</button></div></div>`).join('') : '<div class="empty">Nothing to sell.</div>'}</div>
      </div><div class="mfoot">🪙 ${P.coins.toLocaleString()} coins · shops buy at half value</div>`;
    this.modalEl.querySelector('.x').onclick = () => this.closeModal();
    this.modalEl.querySelectorAll('button[data-b]').forEach((b) => (b.onclick = () => {
      const id = stock[+b.dataset.b];
      for (let k = 0; k < +b.dataset.n; k++) {
        if (P.coins < item(id).value) { g.hud.chat('You can’t afford that.', 'warn'); break; }
        if (!P.canAdd(id)) { g.hud.chat('Your pack is full.', 'warn'); break; }
        P.coins -= item(id).value; P.add(id, 1);
      }
      g.hud.sfx('coins');
      this.renderShop();
    }));
    this.modalEl.querySelectorAll('button[data-s]').forEach((b) => (b.onclick = () => {
      const id = b.dataset.s, n = Math.min(+b.dataset.n, P.count(id));
      P.remove(id, n); P.add('coins', sellPrice(id) * n);
      g.hud.sfx('coins');
      this.renderShop();
    }));
  }

  openBank() {
    this.openModal('bank', '');
    this.renderBank();
  }
  renderBank() {
    const P = this.g.player;
    const bankIds = Object.keys(P.bank).filter((k) => P.bank[k] > 0);
    this.modalEl.innerHTML = `<div class="mhead">Bank of the Wasatch<button class="x">✕</button></div>
      <div class="mbody two">
        <div><h4>Your pack <small>(click to deposit)</small></h4><div class="grid pack">${P.slots.map((s, i) => this.slotHTML(s, i)).join('')}</div>
          <button class="wide" id="depall">Deposit everything</button></div>
        <div><h4>Bank <small>(click to withdraw)</small></h4><div class="grid bank">${bankIds.map((id) => `<div class="slot" data-w="${id}"><span class="ic">${item(id).icon}</span><span class="n">${P.bank[id]}</span></div>`).join('') || '<div class="empty">Empty</div>'}</div></div>
      </div><div class="mfoot">Shift-click to move all of a stack · Esc to close</div>`;
    this.modalEl.querySelector('.x').onclick = () => this.closeModal();
    this.modalEl.querySelectorAll('.pack .slot[data-i]').forEach((el) => {
      el.onclick = (e) => { const s = P.slots[+el.dataset.i]; if (!s) return; P.deposit(s.id, e.shiftKey ? s.n : 1); this.renderBank(); };
      el.onmouseenter = () => { const s = P.slots[+el.dataset.i]; if (s) this.showTip(el, this.itemTip(s.id)); };
      el.onmouseleave = () => this.hideTip();
    });
    this.modalEl.querySelectorAll('.slot[data-w]').forEach((el) => {
      el.onclick = (e) => { const id = el.dataset.w; P.withdraw(id, e.shiftKey ? P.bank[id] : 1); this.renderBank(); };
      el.onmouseenter = () => this.showTip(el, this.itemTip(el.dataset.w));
      el.onmouseleave = () => this.hideTip();
    });
    $('depall').onclick = () => { for (const s of [...P.slots]) if (s && !item(s.id).tool) P.deposit(s.id, s.n); this.renderBank(); };
  }

  // ================================================================ dialogue box
  showDialogue({ name, sub, text, options, input, onSubmit, log }) {
    const d = this.dlg;
    if (!this.g.dialogue.wasOpen) { document.exitPointerLock?.(); this.g.controller.enabled = false; }
    this.g.dialogue.wasOpen = true;
    d.style.display = 'block';
    d.innerHTML = `
      <div class="who">${esc(name)} <span>${esc(sub || '')}</span></div>
      ${log && log.length ? `<div class="log">${log.map((h) => `<div class="${h.role}">${h.role === 'player' ? 'You' : esc(name.split(' ')[0])}: ${esc(h.text)}</div>`).join('')}</div>` : ''}
      <div class="text"></div>
      ${input ? '<form class="say"><input maxlength="300" placeholder="Say something… (Enter to send)" autocomplete="off"><button>Say</button></form>' : ''}
      <div class="opts">${options.map((o, i) => `<button class="${o.cls || ''}">${options.length > 1 ? `<kbd>${i + 1}</kbd> ` : ''}${esc(o.label)}</button>`).join('')}</div>`;
    // typewriter
    const tEl = d.querySelector('.text');
    let i = 0;
    clearInterval(this._tw);
    const full = String(text);
    this._tw = setInterval(() => {
      i += 2;
      tEl.textContent = full.slice(0, i);
      if (i >= full.length) clearInterval(this._tw);
    }, 12);
    d.querySelectorAll('.opts button').forEach((b, k) => (b.onclick = () => { clearInterval(this._tw); options[k].fn(); }));
    if (input) {
      const f = d.querySelector('form'), inp = f.querySelector('input');
      setTimeout(() => inp.focus(), 30);
      f.onsubmit = (e) => { e.preventDefault(); const v = inp.value; inp.value = ''; onSubmit(v); };
    }
  }
  hideDialogue() {
    clearInterval(this._tw);
    this.dlg.style.display = 'none';
    this.g.dialogue.wasOpen = false;
    this.g.controller.enabled = true;
  }
}

export { ITEMS, isFood };
