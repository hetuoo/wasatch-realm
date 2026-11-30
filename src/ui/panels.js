import { item, ITEMS, isFood, isEquip } from '../game/items.js';
import { SKILLS, xpForLevel } from '../game/skills.js';
import { recipesFor, STATION_INFO, shopFor, sellPrice } from '../game/crafting.js';
import { on, emit } from '../game/events.js';
import { SUBJECTS, SUBJECT_IDS, SKILLS as LSKILLS, skillsOf } from '../learn/curriculum.js';
import { rankOf } from '../learn/world.js';
import { PASSAGES } from '../learn/data/passages.js';
import { FIELD_NOTES } from '../learn/data/science.js';
import { PETS } from '../learn/pets.js';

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
    on('learn', () => { if (this.panelOpen && this.tab === 'paths') this.refresh(); });
  }

  get modalOpen() { return !!this.modal || !!this.g.dialogue?.npc || !!this.g.challenge?.open || !!this.g.sparkUI?.showing; }
  get inMenus() { return this.modalOpen || this.panelOpen || !!this.g.guide?.chatOpen; }

  onKey(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
      if (e.code === 'Escape') e.target.blur();
      return;
    }
    if (!this.g.started || this.g.challenge?.open) return;
    if (this.g.dialogue.npc) {
      const n = parseInt(e.key, 10);
      const btns = [...this.dlg.querySelectorAll('.opts button')];
      if (n >= 1 && n <= btns.length) { btns[n - 1].click(); e.preventDefault(); return; }
      if (e.code === 'Space' && btns.length === 1) { btns[0].click(); e.preventDefault(); return; }
      if (e.code === 'Escape') { this.g.dialogue.close(); return; }
      return;
    }
    if (this.modal === 'sign' && this.onSignKey?.(e)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (e.code === 'Escape' && this.modal) { this.closeModal(); e.preventDefault(); return; }
    const map = { KeyI: 'pack', KeyG: 'gear', KeyK: 'skills', KeyJ: 'quests', KeyL: 'quests', ...(this.g.adventure ? {} : { KeyP: 'paths' }) };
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
    } else if (this.tab === 'paths') {
      const L = this.g.learner;
      const trail = L.trail();
      const stars = (id) => { const st = L.sk(id), n = LSKILLS[id].levels.length; return Array.from({ length: n }, (_, i) => `<i class="${st.mastered[i] ? 'on' : i === st.lvl ? 'cur' : ''}">★</i>`).join(''); };
      const st = this.g.guide?.study?.() || { mode: 'off' };
      const dn = trail.reduce((a, t) => a + Math.min(t.done, t.goal), 0), of = trail.reduce((a, t) => a + t.goal, 0);
      const free = st.mode !== 'off' ? !st.active : dn >= of;
      const gr = this.g.profile?.grade ?? 2, sp = L.s.spark;
      this.body.innerHTML = `
        <h3 class="mp-h">My progress</h3>
        <div class="mp-today ${free ? 'free' : ''}">
          <div class="mt-top"><b>${free ? '🏕 Free adventure!' : '📚 School today'}</b><span>${dn} of ${of} lessons${st.active && st.needMin ? ` · ${Math.floor(st.minutes)}/${st.needMin} min` : ''}</span></div>
          <div class="mt-bar"><i style="width:${(dn / of) * 100}%"></i></div>
          <div class="mt-subj">${trail.map((t) => `<span class="tchip ${t.done >= t.goal ? 'done' : ''}" style="--subj:${SUBJECTS[t.subject].color}">${SUBJECTS[t.subject].icon} ${SUBJECTS[t.subject].path} ${Math.min(t.done, t.goal)}/${t.goal}</span>`).join('')}</div>
          <p>${free ? (dn >= of ? 'You finished today’s school. Rides, fishing, crafting and shops are all yours. Come back tomorrow to keep your streak!' : 'Play freely. Skye can still take you to a lesson (N).') : 'Skye leads you from lesson to lesson (N). When all four are done, rides, fishing, crafting and shops unlock for the rest of the day.'}</p>
        </div>
        <div class="mp-row">
          <div class="mp-stat"><b>🎓 ${L.scholarLevel}</b><span>Scholar level</span></div>
          <div class="mp-stat"><b>🔥 ${sp?.streak?.n || 0}</b><span>day streak</span></div>
          <div class="mp-stat"><b>📖 ${sp ? Object.keys(sp.stickers || {}).length : 0}</b><span>stickers</span></div>
          ${P.flags.pet ? `<div class="mp-stat"><b>${PETS[P.flags.pet].icon}</b><span>${PETS[P.flags.pet].name}</span></div>` : ''}
        </div>
        <div class="mp-grade"><b>${gr === 0 ? 'Kindergarten' : `Grade ${gr}`}: how much you’ve mastered</b>
          ${SUBJECT_IDS.map((s) => { const f = L.gradeProgress(s, gr); return `<div class="mg" style="--subj:${SUBJECTS[s].color}"><span>${SUBJECTS[s].icon} ${SUBJECTS[s].school}</span><i><u style="width:${Math.round(f * 100)}%"></u></i><em>${Math.round(f * 100)}%</em></div>`; }).join('')}</div>
        ${SUBJECT_IDS.map((s) => {
          const S = SUBJECTS[s], lvl = L.pathLevel(s);
          return `<div class="pathcard" style="--subj:${S.color}">
            <div class="ph"><span class="pi">${S.icon}</span><div><b>${S.path}</b> <span class="lv">${lvl}</span><br><small>${rankOf(lvl)} · ${esc(S.blurb)}</small></div></div>
            <div class="pbar"><i style="width:${Math.round(L.pathProgress(s) * 100)}%"></i></div>
            <div class="pskills">${skillsOf(s).map((id) => `<div class="psk" title="${esc(LSKILLS[id].levels[L.sk(id).lvl].desc)}"><span>${LSKILLS[id].icon} ${esc(LSKILLS[id].name)}</span><span class="stars">${stars(id)}</span></div>`).join('')}</div>
          </div>`;
        }).join('')}
        <div class="codex"><b>📜 Codex</b> ${L.s.codex.length}/${PASSAGES.length} pages<br>${PASSAGES.filter((p) => L.s.codex.includes(p.id)).map((p) => `<span class="pg">${esc(p.title)}</span>`).join('') || '<small>Find Lore Stones and history markers to fill your Codex.</small>'}</div>
        <div class="codex"><b>🔍 Field Journal</b> ${Object.keys(L.s.journal).length}/${Object.keys(FIELD_NOTES).length}<br>${Object.keys(L.s.journal).map((k) => `<span class="pg" title="${esc(FIELD_NOTES[k]?.fact || '')}">${esc(FIELD_NOTES[k]?.name || k)}</span>`).join('') || '<small>Press Q near an animal or plant to study it.</small>'}</div>`;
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
    if (this.modal && this.modal !== kind) { const after = this.onModalClose; this.onModalClose = null; after?.(); }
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
    const after = this.onModalClose; this.onModalClose = null; after?.();
  }

  openCrafting(stationType, station) {
    if (this.g.guide?.blocks('craft')) return;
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
    // nothing you can make here? Skye works out what you need and where to get it
    const none = !recipesFor(st.type).some((r) => P.skills.level(r.skill) >= r.lvl && g.crafting.maxMake(r) > 0);
    const hint = none && st.type !== 'bank' ? g.guide?.stationHint(st.type) : null;
    this.modalEl.innerHTML = `<div class="mhead">${info.name}<button class="x">✕</button></div><div class="mbody">${rows.join('')}</div>
      ${hint ? `<div class="skyehint">🐦 <b>Skye:</b> ${esc(hint.text)}${hint.x != null ? ' <button class="showme">Show me ➜</button>' : ''}</div>` : ''}
      <div class="mfoot">Your pack: ${P.freeSlots} free slots · Esc to close</div>`;
    this.modalEl.querySelector('.x').onclick = () => this.closeModal();
    const sm = this.modalEl.querySelector('.showme');
    if (sm) sm.onclick = () => { this.closeModal(); g.guide.go({ ...hint, why: 'quest' }, { now: true }); };
    const list = recipesFor(st.type);
    this.modalEl.querySelectorAll('button[data-i]').forEach((b) => (b.onclick = () => {
      g.crafting.make(list[+b.dataset.i], +b.dataset.n, st.ref);
      g.controller.lock?.();
    }));
  }

  openShop(town, keeper, stock = null) {
    if (this.g.guide?.blocks('shop')) return;
    if (this.shopKeeper !== keeper) this.haggled = false;
    this.shopTown = town; this.shopKeeper = keeper; this.shopStock = stock;   // stock: a walk-in shop's own wares
    this.openModal('shop', '');
    this.renderShop();
  }
  renderShop() {
    const g = this.g, P = g.player;
    const stock = this.shopStock || shopFor(this.shopTown);
    const sellable = P.slots.filter((s) => s && !item(s.id).quest && sellPrice(s.id) > 0);
    // what Skye is here to buy: highlighted, with how many more (counting down as you buy)
    const want = g.guide?.wanted?.() || new Map();
    this.modalEl.innerHTML = `<div class="mhead">${esc(this.shopKeeper)}’s wares<button class="x">✕</button></div>
      <div class="mbody two">
        <div><h4>Buy</h4>${stock.map((id, i) => `<div class="recipe ${P.coins >= item(id).value ? '' : 'off'} ${want.has(id) ? 'skyewant' : ''}"><span class="ic">${item(id).icon}</span><div class="rinfo"><b>${esc(item(id).name)}</b>${want.has(id) ? ` <span class="sw">🐦 Skye: get ${want.get(id)}</span>` : ''}<br><small>🪙 ${item(id).value}</small></div><div class="rbtns"><button data-b="${i}" data-n="1">Buy</button>${item(id).heal || ['coal', 'raw_carp'].includes(id) ? `<button data-b="${i}" data-n="5">×5</button>` : ''}</div></div>`).join('')}</div>
        <div><h4>Sell</h4>${sellable.length ? sellable.map((s) => `<div class="recipe"><span class="ic">${item(s.id).icon}</span><div class="rinfo"><b>${esc(item(s.id).name)}</b> ×${s.n}<br><small>🪙 ${sellPrice(s.id)} each</small></div><div class="rbtns"><button data-s="${s.id}" data-n="1">1</button><button data-s="${s.id}" data-n="999">All</button></div></div>`).join('') : '<div class="empty">Nothing to sell.</div>'}</div>
      </div><div class="mfoot">🪙 ${P.coins.toLocaleString()} coins · shops buy at half value${P.flags.discount ? ' · <b>🎉 20% off your next item!</b>' : P.flags.haggle && !this.haggled ? ' · <button id="haggle">🪙 Haggle</button>' : ''}</div>`;
    this.modalEl.querySelector('.x').onclick = () => this.closeModal();
    const hb = this.modalEl.querySelector('#haggle');
    if (hb) hb.onclick = () => {
      this.haggled = true;
      const town = this.shopTown, keeper = this.shopKeeper;
      this.closeModal();
      const stock0 = this.shopStock;
      g.world.haggle(keeper, (ok) => { g.hud.chat(ok ? `${keeper.split(' ').pop()}: "Ha! Sharp as a tack. 20% off your next item."` : `${keeper.split(' ').pop()}: "Close! No discount today, but come back tomorrow."`, ok ? 'good' : 'dim'); this.openShop(town, keeper, stock0); });
    };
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
    if (this.g.guide?.blocks('bank')) return;
    const interest = this.g.world?.bankInterest() || 0;
    this.openModal('bank', '');
    this.renderBank();
    if (interest > 0) { this.g.hud.chat(`Your savings earned ${interest} coins of interest while you were away!`, 'good'); this.g.hud.sfx('coins'); }
  }
  renderBank() {
    const P = this.g.player;
    const bankIds = Object.keys(P.bank).filter((k) => P.bank[k] > 0);
    this.modalEl.innerHTML = `<div class="mhead">Bank of the Wasatch<button class="x">✕</button></div>
      <div class="mbody two">
        <div><h4>Your pack <small>(click to deposit)</small></h4><div class="grid pack">${P.slots.map((s, i) => this.slotHTML(s, i)).join('')}</div>
          <button class="wide" id="depall">Deposit everything</button></div>
        <div><h4>Bank <small>(click to withdraw)</small></h4>
          <div class="coinbank">🪙 Pack: <b>${P.coins}</b> · Saved: <b>${P.bank.coins || 0}</b><br>
          <button data-cd="10">Save 10</button><button data-cd="all">Save all</button><button data-cw="10">Take 10</button><button data-cw="all">Take all</button>
          <small>Saved coins earn 2% interest each day.</small></div>
          <div class="grid bank">${bankIds.filter((id) => id !== 'coins').map((id) => `<div class="slot" data-w="${id}"><span class="ic">${item(id).icon}</span><span class="n">${P.bank[id]}</span></div>`).join('') || '<div class="empty">Empty</div>'}</div></div>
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
    this.modalEl.querySelectorAll('button[data-cd]').forEach((b) => (b.onclick = () => { P.deposit('coins', b.dataset.cd === 'all' ? P.coins : 10); this.g.hud.sfx('coins'); this.renderBank(); }));
    this.modalEl.querySelectorAll('button[data-cw]').forEach((b) => (b.onclick = () => { P.withdraw('coins', b.dataset.cw === 'all' ? (P.bank.coins || 0) : 10); this.g.hud.sfx('coins'); this.renderBank(); }));
    $('depall').onclick = () => { for (const s of [...P.slots]) if (s && !item(s.id).tool) P.deposit(s.id, s.n); this.renderBank(); };
  }

  choosePet() {
    const g = this.g;
    this.openModal('pet', `<div class="mhead">Choose a companion<button class="x">✕</button></div>
      <div class="mbody pets">${Object.entries(PETS).map(([k, p]) => `<button data-p="${k}"><span>${p.icon}</span>${p.name}</button>`).join('')}</div>
      <div class="mfoot">Juniper found them in the hills. They\u2019ll follow you everywhere.</div>`);
    this.modalEl.querySelectorAll('button[data-p]').forEach((b) => (b.onclick = () => {
      const k = b.dataset.p;
      g.world.givePet(k);
      this.closeModal();
      g.hud.showBanner(`${PETS[k].icon} New companion!`, `Your ${PETS[k].name.toLowerCase()} will follow you everywhere`);
      g.hud.sfx('fanfare');
    }));
  }

  // ================================================================ dialogue box
  showDialogue({ name, sub, text, options, input, onSubmit, log, keepText }) {
    const d = this.dlg;
    // the line is already up (it was being spoken): just bring in its choices, no retyping
    if (keepText && d.style.display === 'block' && d.querySelector('.opts')) {
      clearInterval(this._tw);
      d.querySelector('.text').textContent = String(text);
      const o = d.querySelector('.opts');
      o.innerHTML = options.map((op, i) => `<button class="${op.cls || ''}">${options.length > 1 ? `<kbd>${i + 1}</kbd> ` : ''}${esc(op.label)}</button>`).join('');
      o.querySelectorAll('button').forEach((b, k) => (b.onclick = () => options[k].fn()));
      o.classList.remove('pop'); void o.offsetWidth; o.classList.add('pop');
      return;
    }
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
    this.g.relock?.();   // back to looking around (called from the click/key that closed it, so the browser allows it)
  }
}

export { ITEMS, isFood };
