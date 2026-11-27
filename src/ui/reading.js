// Close reading for Lore Stones, history markers, ranger signs and every passage question.
//
//  1. READ FIRST   The passage comes alone, a page (paragraph) at a time. Read-along mode: Skye reads and each word
//                  lights up as it is spoken; the page can be turned only after it has been heard. Read-myself mode:
//                  the page turns after a fair reading time for the child's grade; any word can be tapped to hear it.
//  2. THINK        The question is read aloud before any answers appear ("🤔 think…"), then each answer is read.
//  3. PROVE IT     After choosing, the child taps the sentence in the text that proves the answer, BEFORE learning
//                  whether it was right (Utah Core RL/RI 2.1, 3.1: answer by referring explicitly to the text).
//  4. LOOK BACK    A wrong answer is never followed by a quick retry: Skye highlights and reads the part of the text
//                  where the answer lives, and the answers stay locked until it has been read. Guessing is slower than reading.
//  Rushed answers (under 1.5 s after the answers appear) and answers without proof don't count toward mastery.
import { PASSAGES } from '../learn/data/passages.js';
import { PASSAGES2 } from '../learn/data/passages2.js';
import { pref } from '../learn/stage.js';
import { structure, evidenceFor } from '../learn/evidence.js';
import { SUBJECTS } from '../learn/curriculum.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const WPM = (g) => (g <= 1 ? 55 : g <= 2 ? 75 : g <= 3 ? 95 : 115);   // slow, fair oral-reading rates
export const RUSH_MS = 1500;
export const PROOF_LINE = 'Prove it! Tap the sentence in the story that tells you.';

export const passageOf = (it) => (it?.visual?.type === 'passage' ? [...PASSAGES, ...PASSAGES2].find((p) => p.id === it.visual.id) : null);

const sentenceHTML = (s) => `<span class="s" data-s="${s.i}">${s.text.split(/\s+/).map((w, k) => `<span class="w" data-w="${k}">${esc(w)}</span>`).join(' ')}</span>`;
// where each word ENDS as a fraction of the sentence's spoken length (longer words and pauses take longer)
function cumWeights(text) {
  const wt = text.split(/\s+/).map((w) => w.replace(/[^a-z0-9]/gi, '').length + 1.5 + (/[.,!?;:]["'”’)]*$/.test(w) ? 3 : 0));
  const tot = wt.reduce((a, b) => a + b, 0);
  let acc = 0;
  return wt.map((x) => (acc += x) / tot);
}

export const Reading = {
  readSettings() {
    const p = this.g.profile;
    // listen = pre-readers: Skye reads every page and turns it; along = words light up; self = they read it
    return { mode: pref(p, 'readMode'), proof: pref(p, 'proof') !== false, aloud: pref(p, 'readAloud') !== false };
  },
  grade() { return this.g.profile?.grade ?? 2; },

  // Light up words in sentence element `el` while `text` is read aloud. Returns 'done' | 'stopped' | 'silent'.
  async speakSentence(el, text) {
    const ws = el ? [...el.querySelectorAll('.w')] : [];
    const cum = cumWeights(text);
    el?.classList.add('cur');
    const res = await this.g.voice.readAlong(text, 'reader', (f) => {
      let w = cum.findIndex((c) => f <= c); if (w < 0) w = ws.length - 1;
      ws.forEach((x, j) => x.classList.toggle('on', j === w));
    });
    ws.forEach((x) => x.classList.remove('on'));
    el?.classList.remove('cur');
    return res;
  },
  // read several sentences of the passage on screen, in order
  async readIds(ids, root, guard) {
    for (let k = 0; k < ids.length; k++) {
      if (!guard()) return 'stopped';
      const s = this.rd?.st.sentences[ids[k]] || this.cur.st.sentences[ids[k]];
      const next = ids[k + 1] != null ? (this.rd?.st || this.cur.st).sentences[ids[k + 1]] : null;
      if (next) this.g.voice.prefetch(next.text);
      const res = await this.speakSentence(root.querySelector(`.s[data-s="${s.i}"]`), s.text);
      if (res !== 'done') return res;
      root.querySelector(`.s[data-s="${s.i}"]`)?.classList.add('heard');
      await wait(200);
    }
    return 'done';
  },

  // ================================================================ 1. READ FIRST
  readPhase(it) {
    const p = passageOf(it), st = structure(p);
    const R = this.readSettings();
    this.cur = { it, reading: true };
    this.rd = { p, st, page: 0, mode: R.mode, seen: this.learner.s.codex.includes(p.id), tok: 0 };
    this.g.voice.prefetch(st.sentences[0].text);
    this.renderPage();
  },

  renderPage() {
    const rd = this.rd, { p, st, page, mode, seen } = rd;
    const subj = SUBJECTS[this.cur.it.subject];
    const last = page === st.pages.length - 1;
    rd.gate = false; rd.timing = false;
    this.el.innerHTML = `
      <div class="ch-card wide reading" style="--subj:${subj.color}">
        <div class="ch-head">
          <span class="src">${this.sourceIcon} ${esc(this.source)}</span>
          <span class="path" title="${subj.school}">${subj.icon} ${subj.path}</span>
          <div class="dots">${st.pages.map((_, k) => `<i class="${k < page ? 'done' : k === page ? 'cur' : ''}"></i>`).join('')}</div>
          ${this.allowLater ? '<button class="later" title="Come back later">✕</button>' : ''}
        </div>
        <h2 class="rd-title">${esc(p.title)}${st.pages.length > 1 ? ` <small>page ${page + 1} of ${st.pages.length}</small>` : ''}</h2>
        <div class="rd-page">${st.pages[page].map((i) => sentenceHTML(st.sentences[i])).join(' ')}</div>
        <div class="rd-help">${mode === 'listen' ? '🎧 Just listen! Skye is reading the story to you.' : mode === 'along' ? '🎧 Listen, and follow the glowing words with your eyes.' : '👀 Read it yourself. Tap any word to hear it.'}</div>
        <div class="ch-foot rd-foot">
          <button class="again">🔊 ${mode !== 'self' ? 'Read it again' : 'Read it to me'}</button>
          ${seen ? '<button class="skip" title="You have read this one before">Skip to questions</button>' : ''}
          <button class="turn" disabled><i class="fill"></i><span>${last ? 'I’m ready for the questions ▸' : 'Next page ▸'}</span></button>
        </div>
      </div>`;
    const q = (s) => this.el.querySelector(s);
    q('.later') && (q('.later').onclick = () => this.close(false));
    q('.again').onclick = () => this.playPage();
    q('.skip') && (q('.skip').onclick = () => this.finishReading());
    q('.turn').onclick = () => this.turnPage();
    this.el.querySelectorAll('.rd-page .w').forEach((w) => (w.onclick = () => {
      rd.tok++;                         // stop the page reading...
      this.g.voice.say(w.textContent.replace(/[^\w'’-]/g, ''), 'reader');
      if (!rd.gate) this.startReadTimer(); // ...and let them finish reading it themselves
    }));
    if ((mode === 'along' || mode === 'listen') && this.g.voice.enabled) {
      this.playPage();
      // safety net: if the voice is slow or broken, the page still opens after a generous reading time
      rd.backup = setTimeout(() => { if (this.rd === rd && !rd.gate) this.startReadTimer(1); }, this.readMs() * 1.5);
    } else this.startReadTimer();
  },

  async playPage() {
    const rd = this.rd, tok = ++rd.tok;
    const root = this.el.querySelector('.rd-page');
    root.querySelectorAll('.s').forEach((e) => e.classList.remove('heard'));
    const res = await this.readIds(rd.st.pages[rd.page], root, () => tok === rd.tok && this.open && this.rd === rd);
    if (res === 'done' && tok === rd.tok) {
      this.openGate();
      if (rd.mode === 'listen') setTimeout(() => { if (this.rd === rd && rd.tok === tok) this.turnPage(); }, 1300);   // pre-readers don't have to find the button
    }
    else if (res === 'silent') this.startReadTimer();
  },

  readMs() {
    const rd = this.rd;
    const words = rd.st.pages[rd.page].reduce((n, i) => n + rd.st.sentences[i].text.split(/\s+/).length, 0);
    return Math.max(2500, (words / WPM(this.grade())) * 60000 * 0.6);
  },
  startReadTimer(scale = 1) {
    const rd = this.rd;
    if (!rd || rd.gate || rd.timing) return;
    rd.timing = true;
    const ms = this.readMs() * scale;
    const turn = this.el.querySelector('.turn');
    turn.style.setProperty('--t', ms + 'ms');
    requestAnimationFrame(() => turn.classList.add('timing'));
    const page = rd.page;
    setTimeout(() => { if (this.rd === rd && rd.page === page) this.openGate(); }, ms);
  },

  openGate() {
    this.rd.gate = true;
    const turn = this.el.querySelector('.turn');
    if (turn) { turn.disabled = false; turn.classList.add('ready'); }
  },

  turnPage() {
    const rd = this.rd;
    if (!rd || !rd.gate) return;
    clearTimeout(rd.backup);
    rd.tok++;
    this.g.voice.stop();
    this.g.hud.sfx('page');
    if (rd.page < rd.st.pages.length - 1) { rd.page++; this.renderPage(); }
    else this.finishReading();
  },

  finishReading() {
    this.rd.tok++;
    this.g.voice.stop();
    this.readId = this.rd.p.id;
    this.rd = null;
    this.showItem();
  },

  // ================================================================ 2. THINK
  passageSetup() {
    const c = this.cur, it = c.it, p = passageOf(it), st = structure(p);
    c.p = p; c.st = st;
    c.ev = it.qi != null ? evidenceFor(p, it.qi) : null;
    c.proofMiss = 0; c.looks = 0;
    c.useProof = this.readSettings().proof && !!c.ev;
    if (c.useProof) this.results.proofable = (this.results.proofable || 0) + 1;
    const vis = this.el.querySelector('.ch-visual');
    vis.innerHTML = `<div class="lv-passage proofable"><h3>${esc(p.title)}</h3>${st.pages.map((ids) => `<p>${ids.map((i) => sentenceHTML(st.sentences[i])).join(' ')}</p>`).join('')}</div>`;
    vis.querySelectorAll('.s').forEach((el) => (el.onclick = () => this.tapSentence(+el.dataset.s)));
    const box = this.el.querySelector('.answer');
    box.classList.add('thinking');
    box.insertAdjacentHTML('afterbegin', '<div class="think">🤔 Listen to the question, and think…</div>');
    this.askQuestion(false);
  },

  async askQuestion(again) {
    const c = this.cur, it = c.it, R = this.readSettings();
    const guard = () => this.cur === c && this.open && !c.solved;
    if (R.aloud && this.g.voice.enabled) await this.g.voice.say(it.prompt, 'skye');
    else if (!again) await wait(1500 + it.prompt.split(/\s+/).length * 280);
    if (!guard()) return;
    if (!c.revealed) { await wait(500); if (!guard()) return; this.revealChoices(); }
    if (!(R.aloud && this.g.voice.enabled)) return;
    for (const b of this.el.querySelectorAll('.choices button:not(:disabled)')) {
      if (!guard() || c.picked != null || c.locked) break;
      b.classList.add('reading');
      await this.g.voice.say(b.textContent.replace(/^\d/, ''), 'skye');
      b.classList.remove('reading');
    }
  },

  revealChoices() {
    const c = this.cur;
    c.revealed = true;
    c.shownAt = performance.now();
    const box = this.el.querySelector('.answer');
    box.classList.remove('thinking');
    box.querySelector('.think')?.remove();
  },

  // ================================================================ 3. PROVE IT
  pickChoice(k) {
    const c = this.cur;
    if (c.solved || !c.revealed || c.locked) return;
    if (c.attempts === 0 && c.picked == null && performance.now() - c.shownAt < RUSH_MS) c.rushed = true;
    this.g.voice.stop();
    this.el.querySelectorAll('.choices button').forEach((b) => b.classList.toggle('picked', +b.dataset.k === k));
    if (!c.useProof) return this.judge(k, null);
    c.picked = k;
    this.el.querySelector('.ch-visual').classList.add('proving');
    this.say(`🔍 ${PROOF_LINE}`, 'proof');
    this.g.voice.say(PROOF_LINE, 'skye');
  },

  tapSentence(si) {
    const c = this.cur;
    if (!c || c.solved) return;
    if (c.picked == null || c.locked) {
      // outside of "prove it", tapping a sentence reads it aloud
      if (!c.locked) this.speakSentence(this.el.querySelector(`.ch-visual .s[data-s="${si}"]`), c.st.sentences[si].text);
      return;
    }
    this.judge(c.picked, si);
  },

  judge(k, si) {
    const c = this.cur;
    const right = this.isRight(k);
    const evOK = si == null || c.ev?.sentences.includes(si);
    const vis = this.el.querySelector('.ch-visual');
    const sEl = si != null ? vis.querySelector(`.s[data-s="${si}"]`) : null;
    vis.classList.remove('proving');
    if (right && evOK) {
      c.attempts++;
      c.proved = si != null && c.proofMiss === 0;
      sEl?.classList.add('proof');
      c.picked = null;
      return this.solved();
    }
    if (right) {
      // right answer, wrong proof: keep the answer and find the real proof
      c.proofMiss++;
      c.hints = Math.max(c.hints, c.proofMiss);
      sEl?.classList.add('nope'); setTimeout(() => sEl?.classList.remove('nope'), 900);
      if (c.proofMiss >= 3) {
        c.attempts++;
        this.markEvidence('proof');
        this.say('Here is the proof. See how it says it?', 'proof');
        c.picked = null;
        this.lock(this.readIds(c.ev.sentences, vis, () => this.cur === c)).then(() => { if (this.cur === c && !c.solved) this.solved(); });
        return;
      }
      vis.classList.add('proving');
      if (c.proofMiss === 1) { this.say('Your answer is right! But that sentence doesn’t prove it. Find the sentence that does.', 'proof'); this.g.voice.say('Your answer is right! But that sentence doesn’t prove it. Find the sentence that does.', 'skye'); }
      else { this.showPara(c.ev.para); this.say('The proof is in this glowing part. Read it again.', 'proof'); this.g.voice.say('The proof is in this glowing part. Read it again.', 'skye'); }
      return;
    }
    // wrong answer: no fast retry; look back at the text first
    c.attempts++;
    c.picked = null;
    this.g.hud.sfx('miss');
    const card = this.el.querySelector('.ch-card');
    card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
    const b = this.el.querySelector(`.choices button[data-k="${k}"]`);
    if (b) { b.classList.remove('picked'); b.classList.add('wrong'); b.disabled = true; }
    if (sEl && c.ev && evOK) {
      sEl.classList.add('look');
      const msg = 'You found the right part of the story! Read it again carefully. Does it match your answer?';
      this.say(msg, 'hint');
      this.lock((async () => { await this.g.voice.say(msg, 'skye'); await this.speakSentence(sEl, c.st.sentences[si].text); })());
    } else this.lookBack();
    if (c.attempts === 2) this.askTutor();
  },

  // ================================================================ 4. LOOK BACK
  lookBack(manual) {
    const c = this.cur;
    c.looks++;
    if (manual) c.hints = Math.min(c.hints + 1, 3);
    const vis = this.el.querySelector('.ch-visual');
    vis.querySelectorAll('.s.look').forEach((e) => e.classList.remove('look'));
    const guard = () => this.cur === c && this.open;
    let ids, msg;
    if (!c.ev) {
      // main idea / character: look at the whole thing
      ids = c.st.pages.map((p) => p[0]);
      msg = c.looks === 1 ? 'Think about the WHOLE story, not just one part. Here is how each part begins.' : c.it.hints[1];
    } else if (c.looks === 1) {
      ids = c.st.pages[c.ev.para];
      msg = 'Let’s look back. The answer is in this part of the story.';
    } else {
      ids = c.ev.sentences;
      msg = 'Read this sentence very carefully.';
    }
    for (const i of ids) vis.querySelector(`.s[data-s="${i}"]`)?.classList.add('look');
    vis.querySelector(`.s[data-s="${ids[0]}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    if (c.looks >= 3) this.glowAnswer();
    this.say(msg, c.looks >= 3 ? 'worked' : 'hint');
    this.lock((async () => {
      await this.g.voice.say(msg, 'skye');
      if (guard()) await this.readIds(ids, vis, guard);
    })());
  },

  showPara(pi) {
    const vis = this.el.querySelector('.ch-visual');
    vis.querySelectorAll('.s').forEach((e) => e.classList.toggle('look', this.cur.st.sentences[+e.dataset.s].p === pi));
  },
  markEvidence(cls) {
    const vis = this.el.querySelector('.ch-visual');
    for (const i of this.cur.ev.sentences) vis.querySelector(`.s[data-s="${i}"]`)?.classList.add(cls);
  },

  // answers wait while Skye reads (at least 2.5 s even without a voice)
  async lock(promise) {
    const c = this.cur;
    c.locked = true;
    this.el.querySelector('.answer')?.classList.add('locked');
    await Promise.all([promise, wait(2500)]);
    if (this.cur !== c) return;
    c.locked = false;
    this.el.querySelector('.answer')?.classList.remove('locked');
  },
};
