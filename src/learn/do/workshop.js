// The workshop: one engine for the hands-on learning activities that happen at a person's workplace (Brann's forge,
// Hal's orchard, the footbridge...). Each activity (learn/do/forge.js, orchard.js, bridge.js) turns a problem from
// the adaptive engine into something to DO with your hands; the engine runs everything around it the same way as
// the shop counter (learn/do/counter.js):
//   - the game pauses like a quiz card (raises g.challenge.ext), side cards step back
//   - the person talks in a bubble at the top; Skye gives the hints
//   - 1st miss: the person reacts; 2nd: Skye hints and the activity shows its helpers (running totals...);
//     3rd: Skye works it through with you. No fail screens.
//   - every task is one learner.record, exactly like a quiz answer; the Lesson Complete screen at the end
// A problem an activity can't show yet (another skill, a level it doesn't cover) still happens here, written on the
// slate, so nothing is ever skipped.
import { emit } from '../../game/events.js';
import { T } from '../data/skye-talk.js';
import { stageId } from '../stage.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export class Workshop {
  constructor(g, providers) {
    this.g = g;
    this.providers = providers;
    this.el = document.createElement('div');
    this.el.id = 'workshop';
    document.body.appendChild(this.el);
    this.active = false;
    addEventListener('keydown', (e) => this.onKey(e));
  }
  // opts: { kind, npc, count, ctx, onDone(results) }
  start(opts) {
    const g = this.g, P = this.providers[opts.kind];
    if (!P || this.active || g.counter?.active) return false;
    this.opts = opts; this.P = P;
    this.total = opts.count || 3; this.done = 0; this.combo = 0;
    this.results = { correct: 0, total: this.total, xp: 0, firstTry: 0, proofs: 0, proofable: 0, rushed: 0 };
    this.active = true;
    // young children (Age Rules: kindergarten / 1st grade): no Hint button to find (Skye hints by herself when
    // nothing happens for a while), bigger buttons
    this.young = !g.adventure && ['pre', 'early'].includes(stageId(g.profile));
    g.challenge.ext = (g.challenge.ext || 0) + 1;
    g.spark?.lessonStart({ items: Array(this.total).fill({}), ctx: opts.ctx });
    g.controller.enabled = false;
    g.actions?.cancel(true);
    document.exitPointerLock?.();
    g.guide?.hide?.();
    document.body.classList.add('counter-on');
    if (opts.npc) g.controller.faceToward?.(opts.npc.pos.x, opts.npc.pos.z);
    this.el.style.display = 'flex';
    this.el.innerHTML = `<div class="ws-panel ws-${P.id}${this.young ? ' ws-young' : ''}">
      <div class="ws-head"><span class="ws-title">${P.icon} ${esc(P.title(opts.npc))}</span><span class="ws-count"></span><span class="ws-combo"></span><button class="ws-close" title="Stop for now (Esc)">✕</button></div>
      <div class="ws-say"></div><div class="ws-body"></div></div>`;
    this.el.querySelector('.ws-close').onclick = () => this.finish(false);
    this.next();
    return true;
  }

  // ---------------------------------------------------------------- one task
  next() {
    if (this.done >= this.total) return this.finish(true);
    const g = this.g, L = g.learner, P = this.P;
    const item = P.item ? P.item(L, this.done) : this.pickItem(L, P);   // an activity can set its own problem (the garden experiment)
    let task = P.task(item, this.g, this.opts, this.done) || slate(item);
    item.prompt = task.key || item.prompt;
    this.cur = { item, task, misses: 0, hints: 0, attempts: 0, t0: performance.now(), entry: '' };
    this.render();
    // a prompt Skye reads out (the rune doors: every child can play, readers or not)
    if (task.speak) { this.speak(task.say, true); setTimeout(() => { if (this.cur?.task === task) this.skye(task.speak); }, 250); }
    else this.speak(task.say);
  }
  // Prefer what this activity can do with your hands: a skill whose current level it covers; if the child sits just
  // below one (say arrays are one level up), practise that one level up, never more. Only then the slate.
  pickItem(L, P) {
    const H = P.hands || {};
    const at = (s) => L.sk(s).lvl;
    const fits = P.skills.filter((s) => L.inBand(s) && (H[s] || []).includes(at(s)));
    let skill = fits.length ? (P.pickSkill && fits.length > 1 ? (fits.includes(P.pickSkill(L)) ? P.pickSkill(L) : pick(fits)) : pick(fits)) : null;
    if (skill) return L.next(skill);
    const near = P.skills.map((s) => ({ s, lv: (H[s] || []).filter((x) => x >= at(s) && x <= at(s) + 1).sort((a, b) => a - b)[0] })).filter((x) => x.lv != null && L.inBand(x.s));
    if (near.length) { const n = pick(near); return L.next(n.s, { level: n.lv }); }
    return L.next(P.pickSkill ? P.pickSkill(L) : pick(P.skills));
  }
  render() {
    const c = this.cur, t = c.task, body = this.el.querySelector('.ws-body');
    this.el.querySelector('.ws-count').textContent = `${this.P.unit || 'Task'} ${this.done + 1} of ${this.total}`;
    this.el.querySelector('.ws-combo').textContent = this.combo >= 2 ? `🔥 ${this.combo} in a row` : '';
    body.innerHTML = `<div class="ws-work"></div><div class="ws-side">
      ${t.keypad ? `<div class="ws-slate"><small>${esc(t.slateLabel || 'Your answer')}</small><div class="ws-disp"><span class="v">&nbsp;</span>${t.unit ? `<em>${esc(t.unit)}</em>` : ''}</div>
        <div class="ws-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0].map((k) => `<button data-k="${k}">${k}</button>`).join('')}</div></div>` : ''}
      <div class="ws-btns">${this.young ? '' : '<button class="ws-hint">💡 Hint</button>'}${t.auto ? '' : `<button class="ws-go">${esc(t.go || '✔ Done')}</button>`}</div></div>`;
    c.ui = t.mount(body.querySelector('.ws-work'), { g: this.g, sfx: (k) => this.g.hud.sfx(k), changed: () => {} }) || {};
    body.querySelectorAll('.ws-pad button').forEach((b) => (b.onclick = () => this.key(b.dataset.k)));
    body.querySelector('.ws-hint')?.addEventListener('click', () => this.hint());
    clearTimeout(this.idleT);
    if (this.young) { const c = this.cur; this.idleT = setTimeout(() => { if (this.active && this.cur === c && !c.attempts && !c.busy) this.hint(); }, 20000); }
    body.querySelector('.ws-go')?.addEventListener('click', () => this.submit());   // (a step that finishes by itself has none)
    this.drawEntry();
  }
  speak(text, quiet = false) {
    const n = this.opts.npc, b = this.el.querySelector('.ws-say');
    if (b) b.innerHTML = `${n ? `<b>${esc(n.def.name.split(' ').pop())}:</b> ` : ''}“${esc(text)}”`;
    try { if (n && !quiet) this.g.voice.say(text, n.def.id, { def: n.def }); } catch {}
  }
  skye(text) { this.g.guide?.say(text, { hold: 7000, now: true }); }
  key(k) {
    const c = this.cur;
    if (!c || !c.task.keypad || c.busy) return;
    if (k === '⌫') c.entry = c.entry.slice(0, -1);
    else if (c.entry.length < 6) c.entry = (c.entry + k).replace(/^0+(?=\d)/, '');
    this.drawEntry();
  }
  drawEntry() { const v = this.el.querySelector('.ws-disp .v'); if (v) v.innerHTML = this.cur.entry === '' ? '&nbsp;' : this.cur.entry; }
  onKey(e) {
    if (!this.active || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) return;
    if (e.code === 'Escape') { this.finish(false); e.preventDefault(); return; }
    const m = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
    if (m && this.cur?.task.keypad) { this.key(m[1]); e.preventDefault(); }
    else if (e.code === 'Backspace' && this.cur?.task.keypad) { this.key('⌫'); e.preventDefault(); }
    else if (e.code === 'Enter') { this.submit(); e.preventDefault(); }
    else if (e.code === 'KeyH') { this.hint(); e.preventDefault(); }
  }
  value() {
    const c = this.cur, t = c.task;
    if (t.keypad) return c.entry === '' ? null : +c.entry;
    return c.ui.value ? c.ui.value() : null;
  }
  hint() {
    const c = this.cur;
    if (!c || c.busy) return;
    const h = c.task.hints[Math.min(c.hints, c.task.hints.length - 1)];
    c.hints++;
    this.skye(h);
    if (c.hints >= 2) c.ui.help?.(true);
    if (c.hints >= c.task.hints.length) this.workIt();
  }
  submit() {
    const c = this.cur;
    if (!c || c.busy) return;
    const v = this.value();
    if (v == null) { this.skye(c.task.empty || T.wsEmpty); return; }
    c.attempts++;
    if (c.task.check ? c.task.check(v) : v === c.task.answer) return this.success(false);
    c.misses++;
    this.g.hud.sfx('miss');
    const panel = this.el.querySelector('.ws-panel');
    panel.classList.remove('shake'); void panel.offsetWidth; panel.classList.add('shake');
    if (c.misses === 1) this.speak(c.task.react ? c.task.react(v) : (v < c.task.answer ? 'Hmm, not quite enough.' : 'Hmm, that’s a bit too many.'));
    else if (c.misses === 2) { c.hints = Math.max(c.hints, 1); this.skye(`${T.cuLetsLook} ${c.task.hints[1]}`); c.ui.help?.(true); }
    else this.workIt();
  }
  workIt() {
    const c = this.cur;
    if (c.busy) return;
    c.busy = true; c.hints = Math.max(c.hints, 3);
    this.skye(T.cuCountWithMe);
    const end = () => {
      if (!this.active || this.cur !== c) return;
      if (c.task.keypad) { c.entry = String(c.task.answer); this.drawEntry(); }
      this.skye(c.task.hints.at(-1));
      setTimeout(() => this.success(true), 1500);
    };
    if (c.ui.solve) c.ui.solve(end); else setTimeout(end, 600);
  }
  success(worked) {
    const g = this.g, c = this.cur;
    if (!c || c.finished) return;
    c.finished = true; c.busy = true;
    const first = !worked && c.attempts === 1;
    const ms = performance.now() - c.t0;
    // a practice step (a guess in an experiment) isn't graded or logged
    const out = c.task.practice ? { xp: 0 } : g.learner.record(c.item, { firstTry: first, attempts: Math.max(1, c.attempts), hints: c.hints, ms, ctx: this.opts.ctx, act: this.P.id });
    this.results.correct++; this.results.xp += out.xp || 0;
    if (first) { this.results.firstTry++; this.combo++; } else this.combo = 0;
    this.done++;
    g.hud.sfx(first ? 'get' : 'coins');
    this.speak(c.task.thanks || pick(first ? ['That’s it exactly!', 'Perfect!', 'Just right!'] : ['There we go. Thank you!', 'Got it now!']));
    c.ui.celebrate?.();
    this.P.reward?.(g, c, first);
    if (first && this.combo >= 3 && this.combo % 3 === 0) this.skye(T.wsStreak);
    setTimeout(() => { if (this.active && this.cur === c) this.next(); }, 1700);
  }
  finish(complete) {
    const g = this.g;
    if (!this.active) return;
    this.active = false;
    g.challenge.ext = Math.max(0, (g.challenge.ext || 1) - 1);
    this.el.style.display = 'none'; this.el.innerHTML = '';
    document.body.classList.remove('counter-on');
    g.controller.enabled = true;
    g.voice?.stop?.();
    this.results.total = this.done;
    if (complete) { g.hud.sfx('fanfare'); this.P.finished?.(g, this.results); this.opts.onDone?.(this.results); }
    if (this.done > 0) emit('challenge', { results: this.results, ctx: this.opts.ctx });
    g.relock?.();
  }
}

// a problem written on the slate: any skill, any level (the quiz generator's own problem and answer)
export function slate(item) {
  const a = item.answer;
  if (a.type === 'choice') {
    let picked = null;
    return {
      say: item.prompt, key: item.prompt, answer: a.correct, hints: item.hints?.length ? item.hints : ['Read it again slowly.', 'Which one fits best?', 'This one.'],
      react: () => 'Hmm, not that one. Look again.',
      mount(el) {
        el.innerHTML = `<div class="ws-note">${esc(item.prompt)}</div><div class="ws-choices">${a.choices.map((ch, i) => `<button data-i="${i}">${esc(ch.text)}</button>`).join('')}</div>`;
        el.querySelectorAll('.ws-choices button').forEach((b) => (b.onclick = () => { picked = +b.dataset.i; el.querySelectorAll('.ws-choices button').forEach((x) => x.classList.toggle('on', x === b)); }));
        return { value: () => picked, solve: (done) => { el.querySelector(`.ws-choices button[data-i="${a.correct}"]`)?.classList.add('right'); picked = a.correct; done(); } };
      },
    };
  }
  const v = a.type === 'coins' ? a.value : a.value;
  return {
    say: item.prompt, key: item.prompt, answer: v, keypad: true, unit: a.unit || '', hints: item.hints?.length ? item.hints : ['Take it one step at a time.', 'Write down what you know.', `It's ${v}.`],
    mount(el) { el.innerHTML = `<div class="ws-note">${esc(item.prompt)}</div>`; },
  };
}
