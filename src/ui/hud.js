import { TOWNS, PEAKS, PIT, SALTAIR } from '../world/towns.js';
import { SKILLS } from '../game/skills.js';
import { on } from '../game/events.js';
import { item } from '../game/items.js';
import { stageId } from '../learn/stage.js';
import { unlocksAt, nextUnlock } from '../game/unlocks.js';

export class HUD {
  constructor(terrain) {
    this.t = terrain;
    this.el = (id) => document.getElementById(id);
    this.region = this.el('region');
    this.clock = this.el('clock');
    this.banner = this.el('banner');
    this.prompt = this.el('prompt');
    this.prog = this.el('progress');
    this.chatBox = this.el('chat');
    this.inv = this.el('inventory');
    this.coords = this.el('coords');
    this.mini = this.el('minimap');
    this.mctx = this.mini.getContext('2d');
    this.lastRegion = '';
    this.regionTimer = 0;
    this.audio = null;
    this.buildMapImage();
    this.hpBar = this.el('hpbar'); this.stBar = this.el('stbar'); this.cbl = this.el('cblvl');
    this.tracker = this.el('tracker');
    this.xpdrops = this.el('xpdrops');
    on('xp', (d) => this.xpDrop(d.skill, d.amount));
    on('levelup', (d) => this.levelUp(d.skill, d.level));
    on('inventory', () => this.renderQuickPack());
    this.el('worldmap-canvas').addEventListener('click', (e) => this.mapClick(e));
    this.trailEl = this.el('trail');
    this.compassEl = this.el('compass');
  }

  // ---------------- learning HUD: daily trail + wayfinder compass ----------------
  // "School today": always on screen for students. How many of today's lessons are done, per subject, and what
  // unlocks when they're done (or that it's free adventure time). Click it (or P) for My progress.
  renderTrail() {
    const g = this.g, L = g?.learner;
    // young players (Age Rules): the page gets body.young, so HUD text they can't read gives way to pictures
    const young = !!g && !g.adventure && ['pre', 'early'].includes(stageId(g.profile));
    if (young !== this._young) { this._young = young; document.body.classList.toggle('young', young); }
    if (!L || g.adventure) { if (this.trailEl.style.display !== 'none') this.trailEl.style.display = 'none'; return; }
    const tr = L.trail(), st = g.guide?.study?.() || { mode: 'off' };
    const dn = tr.reduce((a, t) => a + Math.min(t.done, t.goal), 0), of = tr.reduce((a, t) => a + t.goal, 0);
    const free = st.mode !== 'off' ? !st.active : dn >= of;
    const key = `${tr.map((t) => t.done).join(',')}|${L.day().chest}|${st.active}|${st.mode}|${Math.floor(st.minutes || 0)}`;
    if (key === this._trailKey) return;
    this._trailKey = key;
    if (!this.trailEl.onclick) this.trailEl.onclick = () => g.ui.openPanel?.('paths');
    const SUBJ = g.SUBJECTS;
    const subj = tr.map((t) => {
      const f = Math.min(1, t.done / t.goal), S = SUBJ[t.subject];
      return `<span class="sd-s ${f >= 1 ? 'done' : ''}" style="--subj:${S.color}" title="${S.path} (${S.school}): ${Math.min(t.done, t.goal)} of ${t.goal}"><i>${S.icon}</i>${f >= 1 ? '✓' : `${t.done}/${t.goal}`}<span class="pip"><u style="width:${f * 100}%"></u></span></span>`;
    }).join('');
    const mins = st.active && st.needMin ? ` · ${Math.floor(st.minutes)}/${st.needMin} min` : '';
    this.trailEl.className = free ? 'free' : '';
    this.trailEl.dataset.say = free ? 'School is done! Free time!' : `School today. ${dn} of ${of} done.`;   // (spoken on hover for pre-readers)
    this.trailEl.style.display = 'block';
    this.trailEl.innerHTML = free
      ? `<div class="sd-head"><b>🏕 Free adventure!</b><span class="sd-n">${dn}/${of} ✓</span></div>
         <div class="sd-subj" style="margin-top:6px">${subj}</div>
         <div class="sd-then">${dn >= of ? `School’s done for today${L.day().chest ? ' 🌟' : ''}. The whole realm is yours!` : 'Play freely. Today’s Trail is here when you want it.'}</div>`
      : `<div class="sd-head"><b>📚 School today</b><span class="sd-n">${dn}<small>/${of}</small>${mins}</span></div>
         <div class="sd-bar"><i style="width:${(dn / of) * 100}%"></i></div>
         <div class="sd-subj">${subj}</div>
         <div class="sd-then">${st.active ? '🔒 Then <b>free adventure</b>: rides, fishing, crafting, shops' : 'Finish all four for a 🌟 treasure chest'}</div>`;
  }
  schoolFlash() {
    if (!this.trailEl) return;
    this.trailEl.classList.remove('flash'); void this.trailEl.offsetWidth; this.trailEl.classList.add('flash');
  }
  updateCompass(yaw) {
    if (!this.g.player.flags.compass) { this.compassEl.style.display = 'none'; return; }
    this.compassEl.style.display = 'block';
    // facing direction in degrees clockwise from north (north = -z)
    const fwdX = Math.sin(yaw), fwdZ = Math.cos(yaw);
    let deg = (Math.atan2(fwdX, -fwdZ) * 180) / Math.PI;
    deg = (deg + 360) % 360;
    const marks = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SW', 225], ['W', 270], ['NW', 315]];
    let html = '';
    for (const [l, d] of marks) for (const off of [-360, 0, 360]) {
      const rel = d + off - deg;
      if (Math.abs(rel) > 70) continue;
      html += `<b class="${l.length === 1 ? 'big' : ''}" style="left:${50 + rel * 0.7}%">${l}</b>`;
    }
    const near = marks.reduce((a, m) => { const dd = Math.abs(((m[1] - deg + 540) % 360) - 180); return dd < a[1] ? [m[0], dd] : a; }, ['N', 999]);
    const names = { N: 'north', NE: 'northeast', E: 'east', SE: 'southeast', S: 'south', SW: 'southwest', W: 'west', NW: 'northwest' };
    this.compassEl.innerHTML = `<div class="cs">${html}<i class="needle"></i></div><div class="cn">facing ${names[near[0]]}</div>`;
  }

  // ---------------- bars, tracker, popups ----------------
  bind(game) { this.g = game; }

  updateBars() {
    const g = this.g, P = g.player;
    const hp = Math.max(0, P.hp / P.maxHp);
    if (this._hp !== P.hp || this._mhp !== P.maxHp) {
      this._hp = P.hp; this._mhp = P.maxHp;
      this.hpBar.querySelector('i').style.width = hp * 100 + '%';
      this.hpBar.querySelector('span').textContent = `${P.hp} / ${P.maxHp}`;
      this.hpBar.classList.toggle('low', hp < 0.3);
    }
    const st = g.controller.stamina;
    this.stBar.querySelector('i').style.width = st * 100 + '%';
    this.stBar.classList.toggle('tired', g.controller.exhausted);
    const cl = P.skills.combatLevel;
    if (this._cl !== cl) { this._cl = cl; this.cbl.textContent = cl; }
  }

  updateTracker() {
    const o = this.g.quests.objective();
    const key = o ? o.title + o.text + (o.timer != null ? Math.ceil(o.timer) : '') + JSON.stringify(o.steps || '') : '';
    if (key === this._trk) return;
    this._trk = key;
    if (!o) { this.tracker.style.display = 'none'; return; }
    this.tracker.style.display = 'block';
    const t = o.timer != null ? `<div class="timer ${o.timer < 60 ? 'urgent' : ''}">⏱ ${Math.floor(o.timer / 60)}:${String(Math.floor(o.timer % 60)).padStart(2, '0')}</div>` : '';
    // Skye's plan as a checklist: done ✔, the thing to do now ▸, then what comes after
    let list = '';
    if (o.steps?.length > 1) {
      const now = o.steps.findIndex((x) => !x.done);
      const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      list = `<ul class="tsteps">${o.steps.slice(0, 6).map((x, i) => `<li class="${x.done ? 'done' : i === now ? 'now' : ''}"><i>${x.done ? '✔' : i === now ? '▸' : '◻'}</i><span>${esc(x.t)}</span></li>`).join('')}</ul>`;
    }
    this.tracker.innerHTML = `<div class="tq ${o.main ? 'main' : ''}">${o.main ? '⭐ ' : ''}${o.title}</div>${list ? '' : `<div class="ts">${o.text}</div>`}${list}${t}`;
  }

  renderQuickPack() {
    if (!this.g) return;
    const P = this.g.player;
    const used = 28 - P.freeSlots;
    this.inv.innerHTML = `<button id="packbtn" title="Pack (I)">🎒 <b>${used}/28</b></button><span class="coinsq">🪙 ${P.coins.toLocaleString()}</span><button class="wdbtn" title="Wardrobe & gear shop (O)" data-say="Shop">👗</button><button class="advbtn" title="Family adventures (U)" data-say="Adventures">🎪</button><button class="nbbtn" title="My Nature Book" data-say="Nature book">📗</button>`;
    this.inv.querySelector('#packbtn').onclick = () => this.g.ui.openPanel('pack');
    this.inv.querySelector('.wdbtn').onclick = () => this.g.wardrobeUI?.show();
    this.inv.querySelector('.advbtn').onclick = () => this.g.adv?.menu();
    this.inv.querySelector('.nbbtn').onclick = () => this.g.nature?.open();
  }

  xpDrop(skill, amount) {
    const d = document.createElement('div');
    d.className = 'xpdrop';
    d.innerHTML = `${SKILLS[skill]?.icon || ''} +${amount.toLocaleString()} xp`;
    this.xpdrops.appendChild(d);
    setTimeout(() => d.remove(), 1600);
  }

  // coins burst out of where they were earned (a question card, an activity) and fly into the purse, one by one
  coinBurst(n, from = null, text = '') {
    const purse = document.querySelector('#inv .coinsq');
    const fx = this.el('coinfx') || Object.assign(document.body.appendChild(document.createElement('div')), { id: 'coinfx' });
    const r = from?.getBoundingClientRect?.(), x0 = r ? r.left + r.width / 2 : innerWidth / 2, y0 = r ? r.top + r.height * 0.45 : innerHeight * 0.45;
    const pr = purse?.getBoundingClientRect(), x1 = pr ? pr.left + 18 : innerWidth - 60, y1 = pr ? pr.top + pr.height / 2 : 30;
    const plus = document.createElement('div'); plus.className = 'cf-plus'; plus.textContent = `+${n} 🪙`; plus.style.left = x0 + 'px'; plus.style.top = y0 + 'px'; fx.appendChild(plus);
    setTimeout(() => plus.remove(), 1400);
    if (text) this.chat(text, 'good');
    const k = Math.min(n, 12), shown = purse ? (this.g?.player.coins ?? 0) - n : 0;
    if (purse) purse.textContent = `🪙 ${Math.max(0, shown).toLocaleString()}`;
    let got = 0;
    for (let i = 0; i < k; i++) {
      const c = document.createElement('div'); c.className = 'cf-coin'; c.textContent = '🪙';
      const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 50;
      c.style.left = x0 + 'px'; c.style.top = y0 + 'px';
      fx.appendChild(c);
      requestAnimationFrame(() => { c.style.transform = `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d - 30}px) scale(1.3)`; });
      setTimeout(() => { c.style.transition = 'transform .55s cubic-bezier(.5,-0.3,.7,1), opacity .2s .5s'; c.style.transform = `translate(${x1 - x0}px, ${y1 - y0}px) scale(.7)`; c.style.opacity = '0'; }, 380 + i * 70);
      setTimeout(() => {
        c.remove(); got++;
        const val = shown + Math.round((n * got) / k);
        if (purse) { purse.textContent = `🪙 ${val.toLocaleString()}`; purse.classList.remove('bump'); void purse.offsetWidth; purse.classList.add('bump'); }
        this.sfx('coin1', got);
        if (got === k) this.renderQuickPack();
      }, 950 + i * 70);
    }
  }

  levelUp(skill, level) {
    const s = SKILLS[skill];
    this.showBanner(`${s.icon} ${s.name} ${level}!`, 'Level up');
    this.chat(`Congratulations! Your ${s.name} level is now ${level}.`, 'level');
    this.sfx('levelup');
    this.levelCard(skill, level);
    if (this.g) {
      const p = this.g.controller.pos;
      for (let i = 0; i < 4; i++) setTimeout(() => this.g.particles.burst(p.clone().setY(p.y + 2), [0xffd34d, 0x7fe8ff, 0xff7aa8, 0x8aff8a][i], 14, 1.2, 1.3), i * 120);
    }
  }

  // RuneScape-style: what the new level lets you do, and what's next
  levelCard(skill, level) {
    const s = SKILLS[skill], now = unlocksAt(skill, level), nx = nextUnlock(skill, level), young = document.body.classList.contains('young');
    const el = this.el('lvlcard') || Object.assign(document.body.appendChild(document.createElement('div')), { id: 'lvlcard' });
    el.innerHTML = `<div class="lc-burst">${s.icon}</div><div class="lc-h">${s.name} level <b>${level}</b>!</div>
      ${now.length ? `<div class="lc-now"><small>Now you can:</small>${now.slice(0, young ? 2 : 5).map((u) => `<div>${u.icon} ${u.text}</div>`).join('')}</div>` : ''}
      ${nx && !young ? `<div class="lc-next">Next at level ${nx.level}: ${nx.list.slice(0, 2).map((u) => `${u.icon} ${u.text}`).join(', ')}</div>` : ''}
      <button class="lc-ok">${young ? '🎉 Yay!' : 'Nice! ✔'}</button>`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    const close = () => el.classList.remove('show');
    el.querySelector('.lc-ok').onclick = close;
    clearTimeout(this._lcT); this._lcT = setTimeout(close, young ? 7000 : 9000);
    if (this.g?.guide && young) this.g.guide.say(now[0] ? `Level ${level}! ${now[0].text}!` : `${s.name} level ${level}! Yay!`, { now: true });
  }

  questToast(head, title) {
    const t = this.el('qtoast');
    t.innerHTML = `<div class="h">${head}</div><div class="t">${title}</div>`;
    t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
  }

  questComplete(title, rewards) {
    const q = this.el('qdone');
    q.innerHTML = `<div class="h">Quest complete!</div><div class="t">${title}</div><div class="r">${rewards.map((r) => `<span>${r}</span>`).join('')}</div>`;
    q.classList.remove('show'); void q.offsetWidth; q.classList.add('show');
    this.chat(`Quest complete: ${title}`, 'quest');
    if (this.g) {
      const p = this.g.controller.pos;
      for (let i = 0; i < 6; i++) setTimeout(() => this.g.particles.burst(p.clone().setY(p.y + 2.5), [0xffd34d, 0x7fe8ff, 0xff7aa8][i % 3], 18, 1.4, 1.5), i * 150);
    }
  }

  flashDamage() {
    const v = this.el('dmgflash');
    v.classList.remove('on'); void v.offsetWidth; v.classList.add('on');
  }

  buildMapImage() {
    const t = this.t, N = t.N;
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const ctx = c.getContext('2d');
    ctx.putImageData(t.mapImage(true), 0, 0);
    this.mapCanvas = c;
    // hi-res version with icons for the world map
    const S = 2048;
    const big = document.createElement('canvas');
    big.width = big.height = S;
    const b = big.getContext('2d');
    b.imageSmoothingEnabled = true;
    b.drawImage(c, 0, 0, S, S);
    this.bigMap = big;
  }

  toMap(x, z, size) { return [((x + this.t.W / 2) / this.t.W) * size, ((z + this.t.D / 2) / this.t.D) * size]; }

  // ---------------- per-frame bits ----------------
  update(dt, ctrl, sky) {
    this.clock.textContent = sky.clockText();
    this.regionTimer -= dt;
    if (this.regionTimer <= 0) {
      this.regionTimer = 0.4;
      const py = this.g?.room ? this.t.heightAt(ctrl.pos.x, ctrl.pos.z) : ctrl.pos.y;   // indoors: rooms sit high above the map
      const r = this.regionAt(ctrl.pos.x, ctrl.pos.z, py);
      if (r.name !== this.lastRegion) {
        this.lastRegion = r.name;
        this.region.textContent = r.name;
        if (r.banner) this.showBanner(r.name, r.sub);
        if (this.g && TOWNS.some((t) => t.name === r.name) && this.g.player.waystones.has(r.name)) this.g.player.lastTown = r.name;
      }
      const ll = this.t.worldToLatLon(ctrl.pos.x, ctrl.pos.z);
      const ft = Math.round(this.t.yToM(py) * 3.28084);
      this.coords.textContent = `${ll.lat.toFixed(4)}°N ${Math.abs(ll.lon).toFixed(4)}°W · ${ft.toLocaleString()} ft`;
    }
    this.drawMinimap(ctrl);
    if (this.mapOpen) this.drawWorldMap(ctrl);
    if (this.g) { this.updateBars(); this.updateTracker(); this.updateAmbient(dt); this.renderTrail(); this.updateCompass(ctrl.yaw); }
  }

  regionAt(x, z, y) {
    for (const tw of TOWNS) if (Math.hypot(tw.x - x, tw.z - z) < tw.r * 1.35) return { name: tw.name, sub: tw.sub || tw.type[0].toUpperCase() + tw.type.slice(1), banner: true };
    for (const p of PEAKS) if (Math.hypot(p.x - x, p.z - z) < 30) return { name: p.name, sub: `Summit · ${Math.round(this.t.yToM(p.y) * 3.28084).toLocaleString()} ft`, banner: true };
    if (Math.hypot(PIT.x - x, PIT.z - z) < PIT.r) return { name: PIT.name, sub: PIT.sub, banner: true };
    if (SALTAIR.x != null && Math.hypot(SALTAIR.x - x, SALTAIR.z - z) < 30) return { name: SALTAIR.name, sub: SALTAIR.sub, banner: true };
    const w = this.t.waterLevelAt(x, z);
    if (w > -Infinity && y < w) return { name: w === this.t.utahLevel ? 'Utah Lake' : 'Great Salt Lake', sub: 'Waters', banner: true };
    const { lat, lon } = this.t.worldToLatLon(x, z);
    const m = this.t.yToM(y);
    if (lon > -111.52) return { name: lat > 40.4 ? 'Wasatch Back' : 'High Uintas Foothills' };
    if (m > 1850 && lon > -111.82) return { name: lat > 40.48 ? 'Central Wasatch' : lat > 40.12 ? 'Timpanogos Wilds' : 'Southern Wasatch' };
    if (m > 1750 && lon < -112.02) return { name: lat > 40.42 ? 'Oquirrh Mountains' : 'Western Ranges' };
    if (m > 1600 && lat > 40.4 && lat < 40.5) return { name: 'Traverse Ridge' };
    if (m > 1550 && lon > -111.98 && lon < -111.84 && lat < 40.35 && lat > 40.1) return { name: 'Lake Mountains' };
    if (lat > 40.47) return { name: 'Salt Lake Valley' };
    if (lon < -111.96) return { name: 'Cedar Valley' };
    return { name: 'Utah Valley' };
  }

  showBanner(title, sub) {
    this.banner.innerHTML = `<div class="b-title">${title}</div><div class="b-sub">${sub || ''}</div>`;
    this.banner.classList.remove('show');
    void this.banner.offsetWidth;
    this.banner.classList.add('show');
  }

  setPrompt(html) {
    if (html === this._prompt) return;
    this._prompt = html;
    this.prompt.innerHTML = html || '';
    this.prompt.style.opacity = html ? 1 : 0;
  }

  setProgress(p, label) {
    if (p === null) { this.prog.style.opacity = 0; return; }
    this.prog.style.opacity = 1;
    this.prog.querySelector('.bar').style.width = `${Math.round(p * 100)}%`;
    if (label) this.prog.querySelector('.label').textContent = label;
  }

  chat(text, cls = '') {
    const d = document.createElement('div');
    d.className = 'msg ' + cls;
    d.textContent = text;
    this.chatBox.appendChild(d);
    while (this.chatBox.children.length > 7) this.chatBox.firstChild.remove();
    setTimeout(() => d.classList.add('old'), 9000);
  }

  drawMinimap(ctrl) {
    const ctx = this.mctx, S = this.mini.width;
    const R = 220; // world units shown from centre to edge
    const t = this.t;
    ctx.save();
    ctx.clearRect(0, 0, S, S);
    ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2); ctx.clip();
    ctx.translate(S / 2, S / 2);
    // rotate so camera-forward is up
    ctx.rotate(ctrl.yaw - Math.PI);
    const scale = (S / 2) / R;
    const px = (ctrl.pos.x + t.W / 2) / t.cx, pz = (ctrl.pos.z + t.D / 2) / t.cz;
    ctx.imageSmoothingEnabled = true;
    ctx.scale(scale * t.cx, scale * t.cz);
    ctx.drawImage(this.mapCanvas, -px, -pz);
    ctx.restore();
    // towns
    ctx.save();
    ctx.translate(S / 2, S / 2);
    ctx.rotate(ctrl.yaw - Math.PI);
    ctx.font = 'bold 11px Figtree, sans-serif';
    ctx.textAlign = 'center';
    for (const tw of TOWNS) {
      const dx = (tw.x - ctrl.pos.x) * scale, dz = (tw.z - ctrl.pos.z) * scale;
      if (Math.hypot(dx, dz) > S / 2 - 8) continue;
      ctx.save(); ctx.translate(dx, dz); ctx.rotate(-(ctrl.yaw - Math.PI));
      ctx.fillStyle = '#fff3c4'; ctx.strokeStyle = '#3a2a16'; ctx.lineWidth = 3;
      ctx.strokeText(tw.name, 0, -6); ctx.fillText(tw.name, 0, -6);
      ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, 7); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    if (this.g) {
      ctx.save();
      ctx.translate(S / 2, S / 2);
      ctx.rotate(ctrl.yaw - Math.PI);
      const scale2 = (S / 2) / 220;
      for (const n of this.g.npcs.list) {
        if (!n.def.named) continue;
        const mk = this.g.quests.marker(n.def.id);
        const dx = (n.pos.x - ctrl.pos.x) * scale2, dz = (n.pos.z - ctrl.pos.z) * scale2;
        if (Math.hypot(dx, dz) > S / 2 - 6) continue;
        ctx.fillStyle = mk === 'ready' || mk === 'new' || mk === 'main' ? '#ffd34d' : '#ffffff';
        ctx.strokeStyle = '#222'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(dx, dz, mk ? 4 : 2.5, 0, 7); ctx.fill(); ctx.stroke();
      }
      // other online players: blue dots, pinned to the rim when far away
      for (const r of this.g.net?.remotes?.values() || []) {
        let dx = (r.pos.x - ctrl.pos.x) * scale2, dz = (r.pos.z - ctrl.pos.z) * scale2;
        const l = Math.hypot(dx, dz), lim = S / 2 - 7;
        if (l > lim) { dx *= lim / l; dz *= lim / l; }
        const mate = this.g.net.team?.has(r.id);   // teammates in gold
        ctx.fillStyle = mate ? '#ffd34d' : '#5ab4ff'; ctx.strokeStyle = mate ? '#5a3a00' : '#0d2a44'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(dx, dz, mate ? 6 : 4.5, 0, 7); ctx.fill(); ctx.stroke();
      }
      const o = this.g.quests.objective();
      if (o && o.pos) {
        let dx = (o.pos.x - ctrl.pos.x) * scale2, dz = (o.pos.z - ctrl.pos.z) * scale2;
        const l = Math.hypot(dx, dz), lim = S / 2 - 10;
        if (l > lim) { dx *= lim / l; dz *= lim / l; }
        ctx.save(); ctx.translate(dx, dz); ctx.rotate(-(ctrl.yaw - Math.PI));
        ctx.fillStyle = o.main ? '#ffd34d' : '#ffb84d'; ctx.strokeStyle = '#3a2a16'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(6, 0); ctx.lineTo(0, 7); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
    // player arrow (always points where the character faces relative to camera)
    ctx.save();
    ctx.translate(S / 2, S / 2);
    ctx.rotate(-(ctrl.facing - ctrl.yaw));
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#222'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    // compass N marker on the rim
    const th = ctrl.yaw - Math.PI;
    const nx = S / 2 + Math.sin(th) * (S / 2 - 12), ny = S / 2 - Math.cos(th) * (S / 2 - 12);
    ctx.fillStyle = '#c33'; ctx.beginPath(); ctx.arc(nx, ny, 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px Figtree, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny + 0.5);
    ctx.textBaseline = 'alphabetic';
  }

  toggleMap(open, travel = false) {
    this.mapOpen = open ?? !this.mapOpen;
    this.travelMode = this.mapOpen && travel;
    this.el('worldmap').style.display = this.mapOpen ? 'flex' : 'none';
    this.el('wm-sub').textContent = this.travelMode ? '— click a glowing waystone to travel there · M to close' : '— Salt Lake & Utah Counties · press M to close';
    if (this.mapOpen) document.exitPointerLock?.();
  }

  mapClick(e) {
    if (!this.travelMode || !this.g) return;
    const cv = this.el('worldmap-canvas'), r = cv.getBoundingClientRect();
    const mx = (e.clientX - r.left) * (cv.width / r.width), my = (e.clientY - r.top) * (cv.height / r.height);
    let best = null, bd = 22;
    for (const tw of TOWNS) {
      if (!this.g.player.waystones.has(tw.name)) continue;
      const [x, y] = this.toMap(tw.x, tw.z, cv.width);
      const d = Math.hypot(x - mx, y - my);
      if (d < bd) { bd = d; best = tw; }
    }
    if (best) this.g.travel.go(best);
  }

  drawWorldMap(ctrl) {
    const cv = this.el('worldmap-canvas');
    const S = Math.min(innerWidth - 40, innerHeight - 90);
    if (cv.width !== S) { cv.width = S; cv.height = S; }
    const ctx = cv.getContext('2d');
    ctx.drawImage(this.bigMap, 0, 0, S, S);
    ctx.textAlign = 'center';
    for (const p of PEAKS) {
      const [x, y] = this.toMap(p.x, p.z, S);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#333'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 5, y + 3); ctx.lineTo(x - 5, y + 3); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.font = 'italic 11px Figtree, sans-serif'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.6)';
      ctx.strokeText(p.name, x, y + 15); ctx.fillText(p.name, x, y + 15);
    }
    {
      const [x, y] = this.toMap(PIT.x, PIT.z, S);
      ctx.font = 'bold 11px Figtree, sans-serif'; ctx.fillStyle = '#ffcf9a'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.7)';
      ctx.strokeText('⛏ ' + PIT.name, x, y); ctx.fillText('⛏ ' + PIT.name, x, y);
    }
    // towns: cities first, skip labels that would overlap (dots always drawn)
    const order = [...TOWNS].sort((a, b) => (b.type === 'city') - (a.type === 'city') || b.r - a.r);
    const boxes = [];
    for (const tw of order) {
      const [x, y] = this.toMap(tw.x, tw.z, S);
      const big = tw.type === 'city';
      ctx.fillStyle = big ? '#ffcf3a' : tw.type === 'ghost' ? '#bbb' : '#fff3c4';
      ctx.strokeStyle = '#3a2a16'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, big ? 6 : 4, 0, 7); ctx.fill(); ctx.stroke();
      ctx.font = `${big ? 'bold 15px' : 'bold 12px'} Figtree, sans-serif`;
      const w = ctx.measureText(tw.name).width, h = big ? 15 : 12;
      const box = [x - w / 2 - 2, y - 9 - h, x + w / 2 + 2, y - 7];
      if (boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
      boxes.push(box);
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(30,20,10,.85)';
      ctx.strokeText(tw.name, x, y - 9); ctx.fillText(tw.name, x, y - 9);
    }
    if (this.g && this.g.player.flags.mapGrid) {
      const L = 'ABCDEFGH';
      ctx.save();
      ctx.strokeStyle = 'rgba(40,25,10,.35)'; ctx.lineWidth = 1;
      ctx.font = 'bold 14px Figtree, sans-serif'; ctx.fillStyle = '#3a2a16'; ctx.textAlign = 'center';
      for (let i = 0; i <= 8; i++) {
        const x = (i / 8) * S, y = (i / 8) * S;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, S); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke();
        if (i < 8) {
          ctx.fillStyle = 'rgba(255,246,220,.85)'; ctx.fillRect(x + S / 16 - 10, 2, 20, 18); ctx.fillRect(2, y + S / 16 - 10, 20, 18);
          ctx.fillStyle = '#3a2a16'; ctx.fillText(L[i], x + S / 16, 16); ctx.fillText(i + 1, 12, y + S / 16 + 5);
        }
      }
      ctx.restore();
      const [px0, py0] = this.toMap(ctrl.pos.x, ctrl.pos.z, S);
      const sq = L[Math.min(7, Math.floor((px0 / S) * 8))] + (Math.min(7, Math.floor((py0 / S) * 8)) + 1);
      this.el('wm-sub').textContent = `— you are in square ${sq} · press M to close`;
    }
    if (this.g) {
      // attuned waystones
      for (const tw of TOWNS) {
        if (!this.g.player.waystones.has(tw.name)) continue;
        const [x, y] = this.toMap(tw.x, tw.z, S);
        ctx.fillStyle = this.travelMode ? '#7fe8ff' : 'rgba(127,232,255,.8)';
        ctx.strokeStyle = '#0a3a4a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 9, y - 3); ctx.lineTo(x + 13, y - 11); ctx.lineTo(x + 17, y - 3); ctx.lineTo(x + 13, y + 5); ctx.closePath(); ctx.fill(); ctx.stroke();
        if (this.travelMode) { ctx.beginPath(); ctx.arc(x, y, 14 + Math.sin(performance.now() / 200) * 2, 0, 7); ctx.strokeStyle = 'rgba(127,232,255,.8)'; ctx.stroke(); }
      }
      // quest objective
      const o = this.g.quests.objective();
      if (o && o.pos) {
        const [x, y] = this.toMap(o.pos.x, o.pos.z, S);
        ctx.fillStyle = o.main ? '#ffd34d' : '#ffb84d'; ctx.strokeStyle = '#3a2a16'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + 7, y); ctx.lineTo(x, y + 9); ctx.lineTo(x - 7, y); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
    const [px, py] = this.toMap(ctrl.pos.x, ctrl.pos.z, S);
    ctx.save(); ctx.translate(px, py); ctx.rotate(Math.PI - ctrl.facing);
    ctx.fillStyle = '#ff4040'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // ---------------- ambience: wind by altitude, birds by day, crickets by night, lapping water ----------------
  startAmbient() {
    try {
      this.audio ||= new AudioContext();
      const a = this.audio;
      if (this.amb) return;
      const len = a.sampleRate * 4, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; } // brown noise
      const mk = (freq, type) => {
        const src = a.createBufferSource(); src.buffer = buf; src.loop = true;
        const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq;
        const gn = a.createGain(); gn.gain.value = 0;
        src.connect(f).connect(gn).connect(a.destination); src.start();
        return { f, gn };
      };
      this.amb = { wind: mk(380, 'lowpass'), water: mk(900, 'bandpass'), t: 0, next: 2 };
    } catch { /* no audio */ }
  }
  updateAmbient(dt) {
    const A = this.amb, g = this.g;
    if (!A || !g) return;
    const a = this.audio, now = a.currentTime;
    const m = this.t.yToM(g.controller.pos.y);
    const vol = this.muted ? 0 : 1;
    const gust = 0.5 + 0.5 * Math.sin(now * 0.31) * Math.sin(now * 0.17 + 1);
    const windV = vol * (0.015 + Math.min(1, Math.max(0, (m - 1500) / 1600)) * 0.07) * (0.6 + gust * 0.6);
    A.wind.gn.gain.setTargetAtTime(windV, now, 0.5);
    A.wind.f.frequency.setTargetAtTime(300 + gust * 500, now, 0.5);
    // lake shore
    const p = g.controller.pos;
    const nearWater = [[6, 0], [-6, 0], [0, 6], [0, -6]].some(([dx, dz]) => this.t.waterLevelAt(p.x + dx, p.z + dz) > this.t.heightAt(p.x + dx, p.z + dz));
    A.water.gn.gain.setTargetAtTime(vol * (nearWater ? 0.05 * (0.6 + 0.4 * Math.sin(now * 1.3)) : 0), now, 0.4);
    // critters
    A.next -= dt;
    if (A.next > 0 || this.muted) return;
    const night = g.sky.isNight, high = m > 2900;
    A.next = night ? 0.35 + Math.random() * 0.5 : 1.5 + Math.random() * 4;
    const tone = (f, t0, dur, vol2, slide = 0) => {
      const o = a.createOscillator(), gn = a.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f, now + t0);
      if (slide) o.frequency.linearRampToValueAtTime(f + slide, now + t0 + dur);
      gn.gain.setValueAtTime(0, now + t0); gn.gain.linearRampToValueAtTime(vol2, now + t0 + 0.01); gn.gain.exponentialRampToValueAtTime(0.0005, now + t0 + dur);
      o.connect(gn).connect(a.destination); o.start(now + t0); o.stop(now + t0 + dur + 0.02);
    };
    if (night && !high) { for (let i = 0; i < 3; i++) tone(4200 + Math.random() * 300, i * 0.05, 0.035, 0.012); }
    else if (!night && !high && Math.random() < 0.8) {
      const base = 2200 + Math.random() * 1800, n = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) tone(base + Math.random() * 400, i * 0.12, 0.09, 0.02, (Math.random() - 0.3) * 1200);
    }
  }

  // ---------------- procedural sound effects (no audio files needed) ----------------
  sfx(kind, n = 0) {
    if (this.muted) return;
    try {
      this.audio ||= new AudioContext();
      const a = this.audio, now = a.currentTime;
      if (a.state === 'suspended') a.resume();
      const master = (this.master ||= (() => { const g = a.createGain(); g.gain.value = 0.7; g.connect(a.destination); return g; })());
      const tone = (f, t0, dur, type = 'triangle', vol = 0.08, slide = 0) => {
        const o = a.createOscillator(), g = a.createGain();
        o.type = type; o.frequency.setValueAtTime(f, now + t0);
        if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), now + t0 + dur);
        g.gain.setValueAtTime(0, now + t0); g.gain.linearRampToValueAtTime(vol, now + t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0008, now + t0 + dur);
        o.connect(g).connect(master); o.start(now + t0); o.stop(now + t0 + dur + 0.05);
      };
      const noise = (dur, freq, q, vol, decay = 3, type = 'bandpass') => {
        const buf = a.createBuffer(1, Math.max(1, a.sampleRate * dur), a.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, decay);
        const src = a.createBufferSource(); src.buffer = buf;
        const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
        const g = a.createGain(); g.gain.value = vol;
        src.connect(f).connect(g).connect(master); src.start();
      };
      switch (kind) {
        case 'page': tone(520, 0, 0.12, 'triangle', 0.035, -260); tone(380, 0.05, 0.1, 'triangle', 0.025, -150); break;
        case 'get': [660, 880, 1320].forEach((f, i) => tone(f, i * 0.07, 0.25)); break;
        case 'chop': noise(0.18, 420, 1.2, 0.5); break;
        case 'mine': noise(0.12, 2400, 6, 0.35, 6); tone(1900 + Math.random() * 300, 0, 0.25, 'sine', 0.06); break;
        case 'splash': noise(0.4, 900, 0.7, 0.35, 2, 'lowpass'); break;
        case 'swing': noise(0.16, 1800, 0.8, 0.22, 2, 'highpass'); break;
        case 'hit': noise(0.12, 300, 1, 0.6, 4); tone(140, 0, 0.12, 'square', 0.05, -60); break;
        case 'miss': noise(0.08, 3000, 2, 0.12, 5); break;
        case 'hurt': tone(220, 0, 0.18, 'sawtooth', 0.06, -120); noise(0.1, 500, 1, 0.3); break;
        case 'eat': [0, 0.12, 0.24].forEach((t) => setTimeout(() => noise(0.07, 1200, 2, 0.25, 4), t * 1000)); break;
        case 'coins': [1600, 2100].forEach((f, i) => tone(f, i * 0.05, 0.15, 'sine', 0.06)); break;
        case 'coin1': tone(1500 + Math.min(n, 12) * 60, 0, 0.09, 'sine', 0.05); break;
        case 'talk': tone(320 + Math.random() * 80, 0, 0.06, 'sine', 0.035); break;
        case 'chirp': tone(2600, 0, 0.08, 'sine', 0.05, 900); tone(3200, 0.1, 0.07, 'sine', 0.045, -600); break;
        case 'tick': tone(880, 0, 0.12, 'sine', 0.05); tone(1320, 0.06, 0.15, 'sine', 0.05); break;
        case 'quest': [523, 659, 784].forEach((f, i) => tone(f, i * 0.1, 0.35, 'triangle', 0.07)); break;
        case 'dive': noise(1.6, 900, 0.5, 0.3, 0.9, 'bandpass'); tone(180, 0.1, 1.5, 'sine', 0.05, 260); [392, 523, 659].forEach((f, i) => tone(f, 1.25 + i * 0.09, 0.5, 'triangle', 0.05)); break;
        case 'travel': tone(300, 0, 1.0, 'sine', 0.06, 900); noise(0.9, 2000, 0.5, 0.12, 1.2, 'highpass'); break;
        case 'levelup': [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, i * 0.11, i === 5 ? 0.6 : 0.25, 'square', 0.045)); break;
        case 'fanfare': [392, 523, 659, 784, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.13, i === 6 ? 0.9 : 0.3, 'triangle', 0.08)); break;
        case 'stomp': noise(0.5, 180, 0.6, 0.7, 3, 'lowpass'); tone(55, 0, 0.5, 'sine', 0.2, -25); break;
        case 'whoosh': noise(0.22, 1200, 0.5, 0.2, 3, 'bandpass'); break;
        case 'boss': tone(70, 0, 1.6, 'sawtooth', 0.12, -30); tone(105, 0.1, 1.4, 'sawtooth', 0.08, -40); noise(1.4, 200, 0.5, 0.5, 1, 'lowpass'); break;
        case 'combo': { const base = 523 * Math.pow(2, Math.min(n - 2, 12) / 12); [1, 1.26, 1.5].forEach((m, i) => tone(base * m, i * 0.05, 0.18, 'triangle', 0.06)); if (n >= 5) tone(base * 2, 0.15, 0.3, 'sine', 0.05); break; }
        case 'blip': tone(1500 + Math.random() * 200, 0, 0.04, 'sine', 0.03); break;
        case 'chest': [0, 0.09, 0.18, 0.3].forEach((t) => setTimeout(() => noise(0.06, 700, 3, 0.35, 4), t * 1000)); break;
        case 'open': noise(0.5, 3000, 0.6, 0.25, 1.5, 'highpass'); [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.05 + i * 0.06, 0.4, 'triangle', 0.06)); break;
        case 'reveal': [1046, 1318, 1568].forEach((f, i) => tone(f, i * 0.06, 0.3, 'sine', 0.06)); break;
        case 'epic': [523, 659, 784, 1046, 1318, 1568, 2093].forEach((f, i) => tone(f, i * 0.07, 0.5, 'triangle', 0.06)); noise(0.8, 5000, 0.5, 0.15, 1.2, 'highpass'); break;
        case 'flame': noise(0.7, 600, 0.6, 0.45, 1.4, 'lowpass'); tone(220, 0, 0.6, 'sine', 0.06, 440); [659, 880].forEach((f, i) => tone(f, 0.3 + i * 0.1, 0.4, 'triangle', 0.06)); break;
        case 'dun': [294, 277, 233].forEach((f, i) => tone(f, i * 0.28, i === 2 ? 0.9 : 0.3, 'triangle', 0.08)); break;
        case 'ko': [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.22, 0.4, 'triangle', 0.08)); break;
      }
    } catch { /* audio unavailable */ }
  }
}
