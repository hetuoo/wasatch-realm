// The shop counter: "learning by doing" for money (skill m.money).
// You stand behind a merchant's counter; customers walk up one at a time. What they need depends on the child's
// level, picked by the same adaptive engine as the quiz cards (learner.next / learner.record):
//   L0  count pennies, nickels and dimes they put on the counter, ring it up on the register
//   L1  the same with quarters, or bag up an exact amount for the bank runner from the till
//   L2  dollars and cents: bills and coins on the counter, ring it up as $ and ¢
//   L3  make change from the till (one or two things bought), or ring up what two things cost together
// Mistakes: 1st miss the customer reacts; 2nd Skye hints (and the till shows a running total); 3rd Skye counts it
// through with you. No fail screens. Every customer is one logged answer, exactly like a quiz card.
import * as THREE from 'three';
import { Character } from '../../player/character.js';
import { emit } from '../../game/events.js';
import { T } from '../data/skye-talk.js';

const COIN = { quarter: 25, dime: 10, nickel: 5, penny: 1, dollar: 100 };
const TILL = ['quarter', 'dime', 'nickel', 'penny'];
const GOODS = [['a honey scone', '🥐'], ['a fishing hook', '🪝'], ['a lantern wick', '🕯️'], ['a bag of nails', '🔩'], ['an apple', '🍎'], ['a ball of string', '🧶'], ['a candle', '🕯️'], ['a ribbon', '🎀'], ['a jar of jam', '🍯'], ['a pencil', '✏️'], ['a bar of soap', '🧼'], ['a whistle', '📯']];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const fmt = (c) => (c >= 100 ? `$${Math.floor(c / 100)}.${String(c % 100).padStart(2, '0')}` : `${c}¢`);
const sum = (coins) => coins.reduce((s, c) => s + COIN[c], 0);
// fewest coins for an amount (for worked examples)
const greedy = (v) => { const out = []; for (const c of TILL) while (v >= COIN[c]) { out.push(c); v -= COIN[c]; } return out; };
// a handful of coins of the given kinds adding to between lo and hi
function handful(kinds, lo, hi, nMin = 3, nMax = 7) {
  for (let tries = 0; tries < 200; tries++) {
    const n = int(nMin, nMax), coins = [];
    for (let i = 0; i < n; i++) coins.push(pick(kinds));
    const s = sum(coins);
    if (s >= lo && s <= hi) return coins.sort((a, b) => COIN[b] - COIN[a]);
  }
  return greedy(int(lo, hi));
}
const coinWords = (coins) => {
  const n = {}; for (const c of coins) n[c] = (n[c] || 0) + 1;
  return Object.entries(n).sort((a, b) => COIN[b[0]] - COIN[a[0]]).map(([c, k]) => `${k} ${c === 'penny' && k > 1 ? 'pennies' : c + (k > 1 ? 's' : '')} = ${fmt(COIN[c] * k)}`).join(', ');
};

// One customer's task for a money level. kind: count | bag | change | total
export function counterTask(level) {
  const [what, icon] = pick(GOODS);
  if (level <= 0 || (level === 1 && Math.random() < 0.65)) {
    const coins = level <= 0 ? handful(['dime', 'nickel', 'penny'], 11, 49) : handful(['quarter', 'dime', 'nickel', 'penny'], 30, 99);
    const v = sum(coins);
    return { kind: 'count', what, icon, coins, answer: v, say: `I'll take ${what}! Here you go.`, ask: 'How much did they put down?',
      hints: [T.cuBiggest, `${coinWords(coins)}.`, `Altogether that's ${fmt(v)}.`] };
  }
  if (level === 1) {
    const v = int(12, 95);
    return { kind: 'bag', what: 'the bank bag', icon: '💰', coins: [], answer: v, say: `Banker Pell sent me for the bank bag. Exactly ${v}¢, please!`, ask: `Put exactly ${v}¢ in the bag.`,
      hints: [T.cuQuarters, `${Math.floor(v / 25)} quarter${Math.floor(v / 25) === 1 ? '' : 's'} make ${Math.floor(v / 25) * 25}¢. Then make the other ${v % 25}¢.`, `${coinWords(greedy(v))}.`] };
  }
  if (level === 2) {
    const bills = int(1, 4), coins = [...Array(bills).fill('dollar'), ...handful(['quarter', 'dime', 'nickel', 'penny'], 5, 99, 2, 6)];
    const v = sum(coins);
    return { kind: 'count', money: true, what, icon, coins, answer: v, say: `${what[0].toUpperCase() + what.slice(1)}, please. Here's my money.`, ask: 'How much did they put down?',
      hints: [T.cuBills, `${bills} dollar${bills > 1 ? 's' : ''} and ${sum(coins.filter((c) => c !== 'dollar'))} cents.`, `That's ${fmt(v)}.`] };
  }
  // level 3+: make change, or add two prices
  if (Math.random() < 0.25) {
    const [w2, i2] = pick(GOODS.filter((g) => g[0] !== what)), a = int(11, 60), b = int(10, 39);
    return { kind: 'total', what, icon, what2: w2, icon2: i2, price: a, price2: b, answer: a + b, say: `I want ${what} and ${w2}. How much is that altogether?`, ask: 'Ring up the total.',
      hints: [T.cuAltogether, `${a}¢ + ${b}¢`, `${a}¢ + ${b}¢ = ${fmt(a + b)}.`] };
  }
  const two = Math.random() < 0.35;
  const [w2, i2] = pick(GOODS.filter((g) => g[0] !== what));
  const price = two ? int(10, 45) : int(11, 89), price2 = two ? int(10, 40) : 0, cost = price + price2;
  const pay = cost <= 45 && Math.random() < 0.5 ? 50 : 100;
  const change = pay - cost;
  return { kind: 'change', what, icon, what2: two ? w2 : null, icon2: two ? i2 : null, price, price2, pay, coins: pay === 100 ? ['dollar'] : ['quarter', 'quarter'], answer: change,
    say: two ? `I'll take ${what} and ${w2}. Here's ${pay === 100 ? 'a dollar' : '50 cents'}.` : `I'll take ${what}. Here's ${pay === 100 ? 'a dollar' : '50 cents'}.`, ask: 'Give them their change.',
    hints: [T.cuCountUp, two ? `First add: ${price}¢ + ${price2}¢ = ${cost}¢. Now count up from ${cost}¢ to ${pay}¢.` : `Count up from ${price}¢ to ${pay}¢.`, `${pay}¢ − ${cost}¢ = ${change}¢ in change.`] };
}

export class ShopCounter {
  constructor(g) {
    this.g = g;
    this.el = document.createElement('div');
    this.el.id = 'counter';
    document.body.appendChild(this.el);
    this.active = false;
    addEventListener('keydown', (e) => this.onKey(e));
  }

  // opts: { npc (the merchant), count, skill, ctx, onDone(results) }
  start(opts) {
    const g = this.g, n = opts.npc;
    this.opts = opts;
    this.left = opts.count || 4;
    this.total = this.left;
    this.served = 0; this.combo = 0;
    this.results = { correct: 0, total: this.total, xp: 0, firstTry: 0, proofs: 0, proofable: 0, rushed: 0 };
    this.active = true;
    g.challenge.ext = (g.challenge.ext || 0) + 1;     // everything that pauses for a quiz card pauses for this too
    g.spark?.lessonStart({ items: Array(this.total).fill({}), ctx: opts.ctx });
    g.controller.enabled = false;
    g.actions?.cancel(true);
    document.exitPointerLock?.();
    // where the counter goes: at the merchant's spot, facing away from the middle of town (the keep, the well...),
    // out over the market, so customers come walking across the square
    const home = n.home.clone(), town = n.town;
    let d = new THREE.Vector3(home.x - town.x, 0, home.z - town.z);
    if (d.length() < 3) d.set(0, 0, 1);
    d.normalize();
    const right = new THREE.Vector3(d.z, 0, -d.x);
    this.d = d; this.right = right; this.C = home;
    this.saved = { home: n.home.clone(), pos: n.pos.clone() };
    n.home.copy(home).addScaledVector(d, -0.7).addScaledVector(right, 1.9);    // the merchant stands aside, behind the counter
    n.pos.copy(n.home);
    this.buildProp();
    const facing = Math.atan2(d.x, d.z);
    const P = home.clone().addScaledVector(d, -1.0);
    g.controller.teleport(P.x, P.z);
    // you're behind the counter: your own body steps out of the shot so the counter and the customer fill the view
    g.controller.facing = facing; g.controller.yaw = facing; g.controller.pitch = 0.2;
    this.savedDist = g.controller.distTarget; g.controller.distTarget = 1.6;
    if (g.character) g.character.root.visible = false;
    g.guide?.hide?.();
    // Skye perches on the end of the counter
    this.perch = home.clone().addScaledVector(right, -1.25).addScaledVector(d, 0.05);
    this.perch.y = g.terrain.heightAt(home.x, home.z) + 1.45;
    this.el.style.display = 'flex';
    document.body.classList.add('counter-on');   // side cards step back while you work the counter
    this.renderShell();
    this.nextCustomer();
  }

  buildProp() {
    const g = this.g, C = this.C, d = this.d;
    const grp = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x9a6a3c }), dark = new THREE.MeshLambertMaterial({ color: 0x6b4522 }), cloth = new THREE.MeshLambertMaterial({ color: 0x3f6f4f });
    const box = (w, h, dd, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; grp.add(b); return b; };
    box(2.8, 0.12, 0.95, 0, 1.12, 0, wood);
    box(2.7, 1.06, 0.12, 0, 0.53, 0.38, dark);
    for (const s of [-1.3, 1.3]) box(0.12, 1.06, 0.85, s, 0.53, 0, dark);
    box(2.6, 0.04, 0.6, 0, 1.2, 0.05, cloth);
    box(0.55, 0.32, 0.4, 0.9, 1.34, -0.2, dark);                 // the till
    box(0.5, 0.06, 0.3, 0.9, 1.53, -0.25, wood);
    const y = g.terrain.heightAt(C.x, C.z);
    grp.position.set(C.x, y, C.z);
    grp.rotation.y = Math.atan2(d.x, d.z) + Math.PI;
    g.scene.add(grp);
    this.prop = grp;
  }

  // ---------------------------------------------------------------- customers
  nextCustomer() {
    const g = this.g;
    if (this.left <= 0) return this.finish(true);
    const L = g.learner;
    let item = L.next('m.money');
    // the counter is made for money: if the engine wanted another skill (out of this child's grade band), stay on money
    if (item.skill !== 'm.money') item = { skill: 'm.money', subject: 'math', level: Math.min(L.sk('m.money').lvl, 3), review: false };
    const task = counterTask(item.level);
    item.prompt = `counter:${task.kind}:${task.answer}`;
    const villagers = g.npcs.list.filter((v) => !v.def.named && v.def.outfit);
    const look = pick(villagers.length ? villagers : g.npcs.list);
    const ch = new Character(look.def.outfit || {}, { noShadow: true });
    const start = this.C.clone().addScaledVector(this.d, 13).addScaledVector(this.right, int(-5, 5));
    const stand = this.C.clone().addScaledVector(this.d, 1.25);
    ch.root.position.set(start.x, g.terrain.heightAt(start.x, start.z), start.z);
    g.scene.add(ch.root);
    this.cust = { ch, def: look.def, name: look.def.name || 'Customer', pos: start, stand, state: 'in', item, task, t0: 0, misses: 0, hints: 0, attempts: 0, tray: [], entry: '' };
    this.renderTask(true);
  }

  update(dt) {
    const c = this.cust;
    if (!this.active || !c) return;
    const g = this.g, goal = c.state === 'in' ? c.stand : c.state === 'out' ? c.away : null;
    let speed = 0;
    if (goal) {
      const dx = goal.x - c.pos.x, dz = goal.z - c.pos.z, l = Math.hypot(dx, dz);
      if (l > 0.15) {
        speed = 2.4;
        c.pos.x += (dx / l) * speed * dt; c.pos.z += (dz / l) * speed * dt;
        c.ch.root.rotation.y = Math.atan2(dx, dz);
      } else if (c.state === 'in') {
        c.state = 'wait'; c.t0 = performance.now();
        c.ch.root.rotation.y = Math.atan2(-this.d.x, -this.d.z);
        this.renderTask(false);
        this.speak(c.task.say);
      } else if (c.state === 'out') {
        g.scene.remove(c.ch.root); this.cust = null; this.nextCustomer(); return;
      }
    }
    c.ch.root.position.set(c.pos.x, g.terrain.heightAt(c.pos.x, c.pos.z), c.pos.z);
    c.ch.update(dt, { speed, grounded: true, swimming: false, vy: 0 });
  }

  speak(text) {
    const c = this.cust;
    if (!c) return;
    const b = this.el.querySelector('.cu-say');
    if (b) b.innerHTML = `<b>${esc(c.name)}:</b> “${esc(text)}”`;
    try { this.g.voice.say(text, c.def.id, { def: c.def }); } catch {}
  }
  skye(text) { this.g.guide?.say(text, { hold: 7000, now: true }); }

  // ---------------------------------------------------------------- UI
  renderShell() {
    this.el.innerHTML = `<div class="cu-panel">
      <div class="cu-head"><span class="cu-title">🪙 ${esc(this.opts.npc.def.name.split(' ').pop())}’s stall</span><span class="cu-count"></span><span class="cu-combo"></span><button class="cu-close" title="Close the stall (Esc)">✕</button></div>
      <div class="cu-say"></div>
      <div class="cu-body"></div></div>`;
    this.el.querySelector('.cu-close').onclick = () => this.finish(false);
  }
  renderTask(waiting) {
    const c = this.cust, t = c.task, body = this.el.querySelector('.cu-body');
    this.el.querySelector('.cu-count').textContent = `Customer ${this.served + 1} of ${this.total}`;
    this.el.querySelector('.cu-combo').textContent = this.combo >= 2 ? `😊 ${this.combo} happy in a row` : '';
    if (waiting) { this.el.querySelector('.cu-say').innerHTML = `<i>Someone’s coming over…</i>`; body.innerHTML = ''; return; }
    const coinEl = (k, i) => (k === 'dollar' ? `<i class="bill" data-i="${i}">$1</i>` : `<i class="coin ${k}" data-i="${i}">${COIN[k]}</i>`);
    const tag = (icon, w, p) => `<div class="cu-tag"><span>${icon}</span>${esc(w.replace(/^(a|an) /, ''))}${p ? `<b>${p}¢</b>` : ''}</div>`;
    let mat = '';
    if (t.kind === 'count') mat = `<div class="cu-goods">${tag(t.icon, t.what)}</div><div class="cu-paid"><small>They put down:</small><div class="cu-coins">${t.coins.map(coinEl).join('')}</div></div>`;
    if (t.kind === 'bag') mat = `<div class="cu-goods"><div class="cu-tag"><span>💰</span>bank bag<b>${t.answer}¢</b></div></div>`;
    if (t.kind === 'change') mat = `<div class="cu-goods">${tag(t.icon, t.what, t.price)}${t.what2 ? tag(t.icon2, t.what2, t.price2) : ''}</div><div class="cu-paid"><small>They paid:</small><div class="cu-coins">${t.coins.map(coinEl).join('')}</div></div>`;
    if (t.kind === 'total') mat = `<div class="cu-goods">${tag(t.icon, t.what, t.price)}${tag(t.icon2, t.what2, t.price2)}</div>`;
    const useTill = t.kind === 'bag' || t.kind === 'change';
    const right = useTill
      ? `<div class="cu-till"><small>${t.kind === 'bag' ? 'In the bag:' : 'Their change:'}</small><div class="cu-tray"></div><div class="cu-run"></div>
          <div class="cu-drawer">${TILL.map((k) => `<button data-c="${k}" class="coin ${k}"><span>${COIN[k]}¢</span></button>`).join('')}</div>
          <div class="cu-act"><button class="cu-undo">↶ Undo</button><button class="cu-clear">Clear</button></div></div>`
      : `<div class="cu-reg"><small>Register</small><div class="cu-disp">${t.money ? '$' : ''}<span class="v">&nbsp;</span>${t.money ? '' : '<em>¢</em>'}</div>
          <div class="cu-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0].map((k) => `<button data-k="${k}">${k}</button>`).join('')}</div></div>`;
    body.innerHTML = `<div class="cu-mat">${mat}<div class="cu-ask">${esc(t.ask)}</div></div>${right}
      <div class="cu-btns"><button class="cu-hint" title="Ask Skye (H)">💡 Hint</button><button class="cu-go">${useTill ? '✔ Hand it over' : '✔ Ring it up'}</button></div>`;
    body.querySelectorAll('.cu-drawer button').forEach((b) => (b.onclick = () => { if (c.tray.length < 15) { c.tray.push(b.dataset.c); this.g.hud.sfx('coins'); this.drawTray(); } }));
    body.querySelector('.cu-undo')?.addEventListener('click', () => { c.tray.pop(); this.drawTray(); });
    body.querySelector('.cu-clear')?.addEventListener('click', () => { c.tray = []; this.drawTray(); });
    body.querySelectorAll('.cu-pad button').forEach((b) => (b.onclick = () => this.key(b.dataset.k)));
    body.querySelector('.cu-hint').onclick = () => this.hint();
    body.querySelector('.cu-go').onclick = () => this.submit();
    this.drawTray(); this.drawEntry();
  }
  drawTray() {
    const c = this.cust, tray = this.el.querySelector('.cu-tray');
    if (!tray) return;
    tray.innerHTML = c.tray.map((k) => `<i class="coin ${k}">${COIN[k]}</i>`).join('') || '<span class="empty">Tap coins in the drawer</span>';
    const run = this.el.querySelector('.cu-run');
    if (run) run.textContent = c.hints >= 2 || c.misses >= 2 ? `So far: ${sum(c.tray)}¢` : '';
  }
  drawEntry() {
    const v = this.el.querySelector('.cu-disp .v');
    if (!v) return;
    const e = this.cust.entry, t = this.cust.task;
    v.innerHTML = e === '' ? '&nbsp;' : t.money ? (e.length > 2 ? `${e.slice(0, -2)}.${e.slice(-2)}` : `0.${e.padStart(2, '0')}`) : e;
  }
  key(k) {
    const c = this.cust;
    if (!c || c.state !== 'wait') return;
    if (k === '⌫') c.entry = c.entry.slice(0, -1);
    else if (c.entry.length < 5) c.entry = (c.entry + k).replace(/^0+(?=\d)/, '');
    this.drawEntry();
  }
  onKey(e) {
    if (!this.active || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) return;
    if (e.code === 'Escape') { this.finish(false); e.preventDefault(); return; }
    const c = this.cust;
    if (!c || c.state !== 'wait') return;
    const m = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
    if (m && c.task.kind !== 'bag' && c.task.kind !== 'change') { this.key(m[1]); e.preventDefault(); }
    else if (e.code === 'Backspace') { if (c.task.kind === 'bag' || c.task.kind === 'change') { c.tray.pop(); this.drawTray(); } else this.key('⌫'); e.preventDefault(); }
    else if (e.code === 'Enter') { this.submit(); e.preventDefault(); }
    else if (e.code === 'KeyH') { this.hint(); e.preventDefault(); }
  }

  // ---------------------------------------------------------------- answers
  value() { const c = this.cust; return c.task.kind === 'bag' || c.task.kind === 'change' ? sum(c.tray) : c.entry === '' ? null : +c.entry; }
  hint() {
    const c = this.cust;
    if (!c || c.state !== 'wait') return;
    const h = c.task.hints[Math.min(c.hints, c.task.hints.length - 1)];
    c.hints++;
    this.skye(h);
    this.drawTray();
    if (c.hints >= c.task.hints.length) this.workIt();
  }
  submit() {
    const c = this.cust;
    if (!c || c.state !== 'wait' || c.working) return;
    const v = this.value();
    if (v == null) return;
    c.attempts++;
    if (v === c.task.answer) return this.happy();
    c.misses++;
    this.g.hud.sfx('miss');
    const panel = this.el.querySelector('.cu-panel');
    panel.classList.remove('shake'); void panel.offsetWidth; panel.classList.add('shake');
    const t = c.task, more = v < t.answer;
    // 1st miss: the customer reacts. 2nd: Skye's hint. 3rd: she works it through with you.
    if (c.misses === 1) {
      this.speak(t.kind === 'count' ? (more ? 'Hey, I think I gave you more than that!' : 'Hmm, I don’t think I had that much.')
        : t.kind === 'change' ? (more ? 'I think I’m owed a bit more change.' : 'Whoa, that’s too much change!')
          : t.kind === 'bag' ? (more ? 'Pell says that’s not enough for the bag.' : 'That’s more than Pell asked for.')
            : (more ? 'That seems a bit low.' : 'That seems like a lot!'));
    } else if (c.misses === 2) {
      c.hints = Math.max(c.hints, 1);
      this.skye(`${T.cuLetsLook} ${t.hints[1]}`);
      this.drawTray();
    } else this.workIt();
  }
  // Skye counts it through, one coin at a time, then the sale goes through (not a first-try answer)
  workIt() {
    const c = this.cust, t = c.task;
    if (c.working) return;
    c.working = true; c.hints = Math.max(c.hints, 3);
    const steps = [];
    if (t.kind === 'count') { let s = 0; t.coins.forEach((k, i) => { s += COIN[k]; steps.push({ i, s }); }); }
    else if (t.kind === 'total') steps.push({ s: t.answer });
    else { let s = t.kind === 'change' ? t.price + t.price2 : 0; for (const k of greedy(t.answer)) { s += COIN[k]; steps.push({ k, s }); } }
    if (t.kind === 'bag' || t.kind === 'change') c.tray = [];
    this.skye(T.cuCountWithMe);
    let n = 0;
    const tick = () => {
      if (!this.active || this.cust !== c) return;
      if (n >= steps.length) {
        if (t.kind === 'count' || t.kind === 'total') c.entry = String(t.answer);
        this.drawEntry(); this.drawTray();
        this.skye(t.hints.at(-1));
        setTimeout(() => this.happy(true), 1400);
        return;
      }
      const st = steps[n++];
      if (st.i != null) this.el.querySelectorAll('.cu-paid .cu-coins > *').forEach((el) => el.classList.toggle('lit', +el.dataset.i <= st.i));
      if (st.k) { c.tray.push(st.k); this.drawTray(); }
      const run = this.el.querySelector('.cu-run') || this.el.querySelector('.cu-ask');
      if (run) run.textContent = t.kind === 'change' ? `${t.price + t.price2}¢ … ${st.s}¢` : `${fmt(st.s)}`;
      this.g.hud.sfx('coins');
      setTimeout(tick, 650);
    };
    setTimeout(tick, 500);
  }
  happy(worked = false) {
    const g = this.g, c = this.cust;
    if (!c || c.state !== 'wait') return;
    c.state = 'done';
    const first = !worked && c.attempts === 1;
    const ms = performance.now() - c.t0;
    const out = g.learner.record(c.item, { firstTry: first, attempts: Math.max(1, c.attempts), hints: c.hints, ms, ctx: this.opts.ctx, act: 'counter', rushed: first && ms < 1200 && c.task.kind === 'count' });
    this.results.correct++; this.results.xp += out.xp || 0;
    if (first) { this.results.firstTry++; this.combo++; } else this.combo = 0;
    this.served++; this.left--;
    const tip = first ? (c.hints ? 2 : 3) : 1;
    g.player.add('coins', tip);
    g.hud.sfx(first ? 'get' : 'coins');
    g.hud.chat(`🪙 ${c.name} leaves a tip: +${tip} coin${tip > 1 ? 's' : ''}`, 'good');
    this.speak(pick(first ? ['Thank you kindly!', 'Perfect, thanks!', 'You’re quick! Thanks!', 'Just right. Have a good day!'] : ['Thanks for your help!', 'Got it now. Thank you!']));
    c.ch.emote(first ? 'cheer' : 'wave');
    if (first && this.combo >= 3 && this.combo % 3 === 0) this.skye(T.cuStreak);
    setTimeout(() => {
      if (this.cust !== c) return;
      c.away = this.C.clone().addScaledVector(this.d, 15).addScaledVector(this.right, int(-8, 8));
      c.state = 'out';
      this.renderTask(true);
    }, 1300);
  }

  finish(complete) {
    const g = this.g;
    if (!this.active) return;
    this.active = false;
    g.challenge.ext = Math.max(0, (g.challenge.ext || 1) - 1);
    if (this.cust) { g.scene.remove(this.cust.ch.root); this.cust = null; }
    if (this.prop) { g.scene.remove(this.prop); this.prop = null; }
    const n = this.opts.npc;
    n.home.copy(this.saved.home); n.pos.copy(this.saved.pos);
    g.controller.distTarget = this.savedDist ?? g.controller.distTarget;
    if (g.character) g.character.root.visible = true;
    this.perch = null;
    g.controller.enabled = true;
    this.el.style.display = 'none';
    document.body.classList.remove('counter-on');
    g.voice?.stop?.();
    this.results.total = this.served;
    if (complete) {
      g.hud.sfx('fanfare');
      g.hud.chat(`${n.def.name.split(' ').pop()}: "Good shift! ${this.results.firstTry} of ${this.total} customers left happy on the first try."`, 'quest');
      this.opts.onDone?.(this.results);
    }
    if (this.served > 0) emit('challenge', { results: this.results, ctx: this.opts.ctx });
    g.relock?.();
  }
}
