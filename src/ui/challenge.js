import { renderVisual } from '../learn/visuals.js';
import { tts } from '../learn/tts.js';
import { SUBJECTS } from '../learn/curriculum.js';
import { pref, stageOf } from '../learn/stage.js';
import { emit } from '../game/events.js';
import { Reading, passageOf } from './reading.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PRAISE = ['You got it!', 'Nice work!', 'Exactly right!', 'Great thinking!', 'Spot on!', 'Brilliant!', 'That’s it!', 'Well done!'];
const NUDGE = ['Not quite. Let’s look again.', 'Close! Try once more.', 'Hmm, not that one.', 'Good try. Look carefully.'];
const COIN_VAL = { quarter: 25, dime: 10, nickel: 5, penny: 1 };

// The challenge card. Opens over the game, runs one or more items, records each
// answer in the learner, and calls onDone({ correct, total, xp }) at the end.
export class ChallengeUI {
  constructor(game) {
    this.g = game;
    this.el = document.getElementById('challenge');
    this._open = false;
    this.ext = 0;   // activities in the world (learn/do/) that pause the game the same way a card does
    addEventListener('keydown', (e) => this.onKey(e));
  }

  get learner() { return this.g.learner; }

  get open() { return this._open || this.ext > 0; }
  set open(v) { this._open = v; }

  start({ items, source, sourceIcon, intro, onDone, allowLater = true, ctx = '' }) {
    this.g.spark?.lessonStart({ items, ctx });
    this.items = items;
    this.i = 0;
    this.source = source || 'A question';
    this.sourceIcon = sourceIcon || '📜';
    this.onDone = onDone;
    this.allowLater = allowLater;
    this.ctx = ctx;
    this.results = { correct: 0, total: items.length, xp: 0, firstTry: 0, proofs: 0, proofable: 0, rushed: 0 };
    this.readId = null; this.rd = null;
    this._open = true;
    this.g.controller.enabled = false;
    this.g.actions?.cancel(true);
    document.exitPointerLock?.();
    this.el.style.display = 'flex';
    this.intro = intro;
    this.showItem();
  }

  close(finished) {
    clearTimeout(this.stallT);
    clearTimeout(this.autoT);
    tts.stop();
    if (this.rd) this.rd.tok++;
    this.g.voice?.stop();
    this._open = false;
    this.el.style.display = 'none';
    this.g.controller.enabled = true;
    if (finished && this.onDone) this.onDone(this.results);
    if (finished) emit('challenge', { results: this.results, ctx: this.ctx });
    if (!finished && this.onCancel) this.onCancel();
    this.g.relock?.();
  }

  showItem() {
    // items can be functions so each problem is generated AFTER the previous answer
    // (that way fast placement and level changes apply within one errand)
    if (typeof this.items[this.i] === 'function') this.items[this.i] = this.items[this.i]();
    const it = this.items[this.i];
    // passages are read first, page by page, before any question appears
    if (passageOf(it) && this.readId !== it.visual.id) return this.readPhase(it);
    this.cur = { it, attempts: 0, hints: 0, t0: performance.now(), solved: false, entry: '', coins: [] };
    const stage = stageOf(this.g.profile);
    this.listen = stage.listen;
    // fewer answers for the youngest (keep the right one)
    const a = it.answer;
    if (a.type === 'choice' && a.choices.length > stage.maxChoices && !a.trimmed) {
      const right = a.choices[a.correct], keep = a.choices.filter((c) => c !== right).slice(0, stage.maxChoices - 1);
      const pos = Math.floor(Math.random() * stage.maxChoices);
      keep.splice(pos, 0, right);
      it.answer = { ...a, choices: keep, correct: pos, trimmed: true };
    }
    const subj = SUBJECTS[it.subject];
    const dots = this.items.length > 1 ? `<div class="dots">${this.items.map((_, k) => `<i class="${k < this.i ? 'done' : k === this.i ? 'cur' : ''}"></i>`).join('')}</div>` : '';
    const isPassage = it.visual?.type === 'passage';
    this.el.innerHTML = `
      <div class="ch-card ${isPassage ? 'wide' : ''} ${this.listen ? 'listen' : ''}" style="--subj:${subj.color}">
        <div class="ch-head">
          <span class="src">${this.sourceIcon} ${esc(this.source)}</span>
          <span class="path" title="${subj.school}">${subj.icon} ${subj.path}</span>
          ${dots}
          ${this.allowLater ? '<button class="later" title="Come back later">✕</button>' : ''}
        </div>
        ${this.intro && this.i === 0 ? `<div class="ch-intro">${esc(this.intro)}</div>` : ''}
        <div class="ch-body ${isPassage ? 'split' : ''}">
          <div class="ch-visual">${renderVisual(it.visual, false)}</div>
          <div class="ch-q">
            <div class="prompt">${esc(it.prompt).replace(/\n/g, '<br>')}</div>
            <div class="answer"></div>
            <div class="feedback"></div>
          </div>
        </div>
        <div class="ch-foot">
          <button class="say" title="Read it to me">🔊 Read to me</button>
          <button class="hint" title="Get a hint">💡 Hint</button>
          <span class="lvl">${esc(it.levelDesc || '')}</span>
        </div>
      </div>`;
    this.el.querySelector('.say').onclick = () => this.read(true);
    this.el.querySelector('.hint').onclick = () => this.hint(true);
    const later = this.el.querySelector('.later');
    if (later) later.onclick = () => this.close(false);
    this.renderAnswer();
    if (passageOf(it)) this.passageSetup();
    else if (pref(this.g.profile, 'readAloud') !== false) setTimeout(() => this.read(false), 250);
    this.armStall();
  }

  read(manual) {
    if (this.cur.p) { this.g.voice.stop(); this.askQuestion(true); return; }
    if (this.listen) return this.readListen();
    const it = this.cur.it;
    let text = it.say || it.prompt;
    if (it.visual?.type === 'passage' && manual && this.g.profile?.settings?.readPassages) text = it.visual.title + '. ' + it.visual.text + ' ... ' + text;
    if (it.answer.type === 'choice' && !it.noReadChoices) text += ' ' + it.answer.choices.map((c) => c.text).join('. Or, ') + '?';
    tts.speak(text);
  }

  // pre-readers: the intro, the question, then each answer, one at a time, with the answer lighting up as it is said
  async readListen() {
    const c = this.cur, it = c.it, v = this.g.voice, tok = (this.listenTok = (this.listenTok || 0) + 1);
    const live = () => this._open && this.cur === c && !c.solved && this.listenTok === tok;
    v.stop();
    if (this.intro && this.i === 0 && !c.introSaid) { c.introSaid = true; await v.say(this.intro, 'skye'); if (!live()) return; }
    await v.say(it.say || it.prompt, 'skye', { interrupt: false });
    if (!live() || it.noReadChoices || it.answer.type !== 'choice') return;
    for (const b of this.el.querySelectorAll('.choices button:not(:disabled)')) {
      if (!live()) break;
      b.classList.add('reading');
      await v.say(b.dataset.say, 'skye', { interrupt: false });
      b.classList.remove('reading');
    }
  }

  armStall() {
    clearTimeout(this.stallT);
    this.stallT = setTimeout(() => {
      if (!this._open || this.cur.solved) return;
      const h = this.el.querySelector('.hint');
      if (h) h.classList.add('pulse');
      this.say('Want a hint? Tap the light bulb.', 'dim');
    }, 40000);
  }

  say(text, cls = '') {
    const fb = this.el.querySelector('.feedback');
    if (fb) { fb.className = 'feedback ' + cls; fb.textContent = text; }
  }

  // ------------------------------------------------------------------ answer widgets
  renderAnswer() {
    const it = this.cur.it, a = it.answer, box = this.el.querySelector('.answer');
    if (a.type === 'choice') {
      // an answer that starts with a picture shows the picture big (pre-readers answer by picture)
      const pic = (t) => { const m = String(t).match(/^((?:\p{Extended_Pictographic}|\p{Emoji_Component}|\u200d|\ufe0f|[⬆⬇➡⬅▬⚪])+)\s*(.*)$/u); return m && !/^\d/.test(t) ? { e: m[1], label: m[2] } : null; };
      const big = it.bigText || it.letterChoices || a.choices.every((c) => /^\d{1,2}$/.test(c.text));
      box.innerHTML = `<div class="choices n${a.choices.length} ${a.choices.some((c) => pic(c.text)) ? 'pics' : ''} ${big ? 'bigtext' : ''}">${a.choices.map((c, k) => {
        const p = pic(c.text), say = (p ? p.label : c.text) || '';
        return `<button data-k="${k}" data-say="${esc(say)}"><kbd>${k + 1}</kbd>${p ? `<span class="pic">${p.e}</span>${p.label ? `<span class="lbl">${esc(p.label)}</span>` : ''}` : esc(c.text)}${this.listen && say && !it.noReadChoices ? '<i class="hear" title="Hear it">🔊</i>' : ''}</button>`;
      }).join('')}</div>`;
      box.querySelectorAll('button').forEach((b) => (b.onclick = (e) => {
        if (e.target.classList.contains('hear')) { e.stopPropagation(); this.listenTok = (this.listenTok || 0) + 1; this.g.voice.say(b.dataset.say, 'skye'); return; }
        this.submit(+b.dataset.k);
      }));
    } else if (a.type === 'number') {
      box.innerHTML = `<div class="numentry"><div class="disp">${a.prefix || ''}<span class="v">&nbsp;</span>${a.unit ? `<small>${esc(a.unit)}</small>` : ''}</div>
        <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, '✔'].map((k) => `<button data-k="${k}" class="${k === '✔' ? 'ok' : ''}">${k}</button>`).join('')}</div></div>`;
      box.querySelectorAll('.pad button').forEach((b) => (b.onclick = () => this.key(b.dataset.k)));
    } else if (a.type === 'coins') {
      box.innerHTML = `<div class="coinentry"><div class="tray"></div><div class="running"></div>
        <div class="coinbtns">${Object.keys(COIN_VAL).map((c) => `<button data-c="${c}" class="coin ${c}"><span>${COIN_VAL[c]}¢</span>${c}</button>`).join('')}</div>
        <div class="coinact"><button class="undo">↶ Undo</button><button class="clear">Clear</button><button class="ok">✔ Pay</button></div></div>`;
      box.querySelectorAll('.coinbtns button').forEach((b) => (b.onclick = () => { this.cur.coins.push(b.dataset.c); this.drawCoins(); this.g.hud.sfx('coins'); }));
      box.querySelector('.undo').onclick = () => { this.cur.coins.pop(); this.drawCoins(); };
      box.querySelector('.clear').onclick = () => { this.cur.coins = []; this.drawCoins(); };
      box.querySelector('.ok').onclick = () => this.submit(this.cur.coins.reduce((s, c) => s + COIN_VAL[c], 0));
      this.drawCoins();
    }
  }
  drawCoins() {
    const tray = this.el.querySelector('.tray');
    tray.innerHTML = this.cur.coins.map((c) => `<i class="coin ${c}">${COIN_VAL[c]}</i>`).join('') || '<span class="empty">Tap coins to add them</span>';
    const run = this.el.querySelector('.running');
    run.textContent = this.cur.hints >= 1 ? `So far: ${this.cur.coins.reduce((s, c) => s + COIN_VAL[c], 0)}¢` : '';
  }
  key(k) {
    if (this.cur.solved) return;
    const a = this.cur.it.answer;
    if (a.type !== 'number') return;
    if (k === '⌫') this.cur.entry = this.cur.entry.slice(0, -1);
    else if (k === '✔') { if (this.cur.entry !== '') this.submit(+this.cur.entry); return; }
    else if (this.cur.entry.length < 5) this.cur.entry += k;
    this.el.querySelector('.disp .v').innerHTML = this.cur.entry || '&nbsp;';
  }
  onKey(e) {
    if (!this._open) return;
    if (e.target && e.target.tagName === 'INPUT') return;
    if (this.cur?.reading) {
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'ArrowRight') { this.turnPage(); e.preventDefault(); }
      if (e.code === 'Escape' && this.allowLater) this.close(false);
      return;
    }
    const a = this.cur?.it.answer;
    if (this.cur?.solved) { if (e.code === 'Enter' || e.code === 'Space') { this.el.querySelector('.next')?.click(); e.preventDefault(); } return; }
    if (e.code === 'Escape' && this.allowLater) { this.close(false); return; }
    if (!a) return;
    if (a.type === 'choice') { const n = parseInt(e.key, 10); if (n >= 1 && n <= a.choices.length) { this.submit(n - 1); e.preventDefault(); } }
    if (a.type === 'number') {
      if (/^[0-9]$/.test(e.key)) this.key(e.key);
      else if (e.code === 'Backspace') this.key('⌫');
      else if (e.code === 'Enter') this.key('✔');
      e.preventDefault();
    }
  }

  isRight(val) {
    const a = this.cur.it.answer;
    if (a.type === 'choice') return val === a.correct;
    return val === a.value;
  }

  // ------------------------------------------------------------------ answering
  submit(val) {
    const c = this.cur;
    if (c.solved || c.locked) return;
    if (c.p) return this.pickChoice(val);
    c.attempts++;
    if (this.isRight(val)) return this.solved();
    // tapping answers fast one after another = guessing: pause, and hear the question again
    const now = performance.now();
    const spam = c.lastWrong && now - c.lastWrong < 2500;
    c.lastWrong = now;
    if (spam) {
      c.locked = true;
      const box = this.el.querySelector('.answer');
      box.classList.add('locked');
      setTimeout(() => { if (this.cur === c) { c.locked = false; box.classList.remove('locked'); } }, 3000);
      this.say('Whoa, slow down! 🐢 Guessing won’t help. Let’s read it again.', 'warn');
      tts.speak('Whoa, slow down! Let’s read it again. ' + (c.it.say || c.it.prompt));
    }
    // wrong: gentle, then climb the hint ladder automatically
    this.g.hud.sfx('miss');
    const card = this.el.querySelector('.ch-card');
    card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
    if (c.it.answer.type === 'choice') {
      const b = this.el.querySelector(`.choices button[data-k="${val}"]`);
      if (b) { b.classList.add('wrong'); b.disabled = true; }
    } else if (c.it.answer.type === 'number') {
      c.entry = ''; this.el.querySelector('.disp .v').innerHTML = '&nbsp;';
    }
    if (c.hints < c.attempts) this.hint(false);
    else this.say(NUDGE[(Math.random() * NUDGE.length) | 0], 'warn');
    if (c.attempts === 2) this.askTutor();
  }

  hint(manual) {
    const c = this.cur;
    if (c.solved) return;
    if (c.p) { if (!c.locked) this.lookBack(true); return; }
    const step = Math.min(c.hints, 2);
    c.hints = Math.min(c.hints + 1, 3);
    const text = c.it.hints[step];
    this.el.querySelector('.hint')?.classList.remove('pulse');
    if (step >= 1) {
      // reveal the scaffold in the picture
      const vis = this.el.querySelector('.ch-visual');
      if (vis && c.it.visual && c.it.visual.type !== 'passage') vis.innerHTML = renderVisual(c.it.visual, true);
      this.drawCoinsIf();
    }
    if (step >= 2) this.glowAnswer();
    this.say((manual ? '' : NUDGE[(Math.random() * NUDGE.length) | 0] + ' ') + text, step >= 2 ? 'worked' : 'hint');
    tts.speak(text);
    this.armStall();
  }
  drawCoinsIf() { if (this.cur.it.answer.type === 'coins') this.drawCoins(); }

  glowAnswer() {
    const a = this.cur.it.answer;
    if (a.type === 'choice') this.el.querySelector(`.choices button[data-k="${a.correct}"]`)?.classList.add('glow');
    else if (a.type === 'number') this.el.querySelector('.disp')?.classList.add('glow');
  }

  async askTutor() {
    // optional AI re-explanation (never reveals the answer); silently skipped without the server
    if (!this.g.ai?.enabled) return;
    const c = this.cur, it = c.it;
    const res = await this.g.ai.tutor(it, this.g.profile);
    if (!res || this.cur !== c || c.solved || !this._open) return;
    const fb = this.el.querySelector('.feedback');
    if (fb) { fb.className = 'feedback tutor'; fb.innerHTML = `<b>🐦 Skye:</b> ${esc(res)}`; tts.speak(res); }
  }

  solved() {
    const c = this.cur;
    c.solved = true;
    clearTimeout(this.stallT);
    const ms = performance.now() - c.t0;
    const firstTry = c.attempts === 1;
    const out = this.learner.record(c.it, { firstTry, hints: c.hints, attempts: c.attempts, ms, ctx: this.ctx, rushed: !!c.rushed, proof: c.useProof ? (c.proved ? 1 : 0) : undefined });
    if (c.rushed) this.results.rushed++;
    if (c.proved) { this.results.proofs++; this.g.player.add('coins', 2); }
    this.results.correct++;
    if (firstTry) this.results.firstTry++;
    this.results.xp += out.xp;
    const a = c.it.answer;
    if (a.type === 'choice') this.el.querySelectorAll('.choices button').forEach((b) => { b.disabled = true; if (+b.dataset.k === a.correct) b.classList.add('right'); });
    else this.el.querySelector('.disp, .tray')?.classList.add('right');
    const praise = c.proved ? '🔍 You proved it!' : firstTry && !c.hints ? PRAISE[(Math.random() * PRAISE.length) | 0] : 'You figured it out!';
    const subj = SUBJECTS[c.it.subject];
    const extra = c.it.explain && (!firstTry || c.hints) ? `<div class="why">${esc(c.it.explain)}</div>` : c.it.explain ? `<div class="why small">${esc(c.it.explain)}</div>` : '';
    const fb = this.el.querySelector('.feedback');
    fb.className = 'feedback good';
    const note = c.proved ? '<div class="proofok">You found the proof in the text on your first try. +2 coins</div>'
      : c.rushed && firstTry ? '<div class="why small">Right! Next time take a moment to think first. Careful readers check the text. 🐢</div>' : '';
    fb.innerHTML = `<b>${praise}</b> <span class="xp">+${out.xp} ${subj.icon}</span>${note}${out.leveled ? `<div class="lvlup">⬆ Ready for harder ones!</div>` : ''}${extra}`;
    this.g.hud.sfx('get');
    tts.speak(praise);
    if (out.pathUp) this.g.onPathLevel?.(c.it.subject, out.pathUp);
    const last = this.i >= this.items.length - 1;
    const foot = this.el.querySelector('.ch-foot');
    foot.innerHTML = `<button class="next">${last ? 'Done ✔' : 'Next ▸'}</button>`;
    foot.querySelector('.next').onclick = () => {
      if (last) this.close(true);
      else { this.i++; this.showItem(); }
    };
    // a little sparkle on the card
    const card = this.el.querySelector('.ch-card');
    card.classList.add('celebrate');
  }
}

Object.assign(ChallengeUI.prototype, Reading);
