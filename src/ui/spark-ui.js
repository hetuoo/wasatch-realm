// Screens for the reward loop (see learn/spark.js): Lesson Complete, treasure chests, the storybook,
// the Sticker Book (stickers / Skye's hats / story / daily quests), the HUD streak + quest bar, confetti.
// Moments are queued and shown one at a time, never on top of a question card.
import { stageId } from '../learn/stage.js';
import { vista, badge, chest } from './art.js';
import { STICKER, STICKERS, SETS, RARITY, HATS, HAT, CHAPTERS, DQ } from '../learn/spark.js';
import { STORY_TITLE, STORY_LINES } from '../learn/data/story.js';
import { item } from '../game/items.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const WHO = { story: { name: '', icon: '' }, skye: { name: 'Skye', icon: '🐦' }, magnus: { name: 'Magnus', icon: '🐦‍⬛' }, azure: { name: 'Grandma Azure', icon: '👵' } };
function cumWeights(text) {
  const wt = text.split(/\s+/).map((w) => w.replace(/[^a-z0-9]/gi, '').length + 1.5 + (/[.,!?;:]["'”’)]*$/.test(w) ? 3 : 0));
  const tot = wt.reduce((a, b) => a + b, 0);
  let acc = 0;
  return wt.map((x) => (acc += x) / tot);
}
const words = (t) => t.split(/\s+/).map((w) => `<span class="w">${esc(w)}</span>`).join(' ');

export class SparkUI {
  constructor(g) {
    this.g = g;
    this.q = [];
    this.cur = null;
    this.root = document.createElement('div');
    this.root.id = 'spark';
    document.body.appendChild(this.root);
    this.fx = document.createElement('div');
    this.fx.id = 'confetti';
    document.body.appendChild(this.fx);
    this.bar = document.createElement('div');
    this.bar.id = 'sparkbar';
    (document.getElementById('rcol') || document.getElementById('hud')).appendChild(this.bar);
    this.toastEl = document.createElement('div');
    this.toastEl.id = 'sparktoast';
    document.getElementById('hud').appendChild(this.toastEl);
    addEventListener('keydown', (e) => this.onKey(e), true);
    setInterval(() => this.pump(), 200);
  }
  get S() { return this.g.spark.S; }
  get spark() { return this.g.spark; }
  // something on screen or waiting to be shown (Skye waits for this before moving on)
  get open() { return !!this.cur || this.q.length > 0; }
  get showing() { return !!this.cur; }

  // =================================================================== queue
  queue(m) {
    if (m.type === 'lesson') this.q.unshift(m); else this.q.push(m);
    this.pump();
  }
  pump() {
    const g = this.g;
    if (this.cur || !this.q.length || !g.started || g.challenge.open) return;
    // never in the middle of a boss fight (or its entrance): it waits until the fight is over
    if (g.bosses?.fighting || g.bigfootCountry?.cine) { clearTimeout(this._wait); this._wait = setTimeout(() => this.pump(), 1500); return; }
    // never pop a card up in the middle of a ride: it waits until you slow down
    const R = g.garage?.cur;
    if (R && Math.hypot(R.v.x, R.v.z) > 1.5) { clearTimeout(this._wait); this._wait = setTimeout(() => this.pump(), 800); return; }
    this.show(this.q.shift());
  }
  show(m) {
    this.cur = m;
    const g = this.g;
    g.controller.enabled = false;
    document.exitPointerLock?.();
    this.root.className = 'on ' + m.type;
    const r = ({ lesson: this.renderLesson, chest: this.renderChest, set: this.renderSet, chapter: this.renderChapter, piece: this.renderPiece, dayDone: this.renderDayDone, story: this.renderStory, book: this.renderBook, streakMilestone: this.renderSet }[m.type]).call(this, m);
    return r;
  }
  close(after) {
    const m = this.cur;
    this.cur = null;
    this.root.className = '';
    this.root.innerHTML = '';
    this.g.voice?.stop();
    if (!this.q.length && !this.g.challenge.open && !this.g.dialogue.npc && !this.g.ui.modal) this.g.controller.enabled = true;
    this.renderBar();
    after?.();
    m?.after?.();
    if (!this.q.length && !this.cur) this.g.relock?.();
    setTimeout(() => this.pump(), 250);
  }
  onKey(e) {
    if (!this.cur) {
      if (e.code === 'KeyB' && this.g.started && !this.g.adventure && !this.g.challenge.open && !this.g.dialogue.npc && !this.g.guide?.chatOpen && !this.g.ui.modal && e.target?.tagName !== 'INPUT' && !e.repeat) {
        e.preventDefault(); e.stopImmediatePropagation(); this.openBook();
      }
      return;
    }
    if (this.g.garage?.cur && /^(Digit|Numpad)[0-9]$/.test(e.code)) return;   // the truck radio's presets still work under a card
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); this.root.querySelector('.sp-go:not(:disabled)')?.click(); }
    else if (e.code === 'Escape' || (e.code === 'KeyB' && this.cur.type === 'book')) { e.preventDefault(); (this.root.querySelector('.sp-esc') || this.root.querySelector('.sp-go:not(:disabled)'))?.click(); }
  }

  // =================================================================== HUD bar: streak + daily quests
  renderBar() {
    const sp = this.spark;
    if (!sp || !this.g.started) { this.bar.style.display = 'none'; return; }
    const S = this.S, st = sp.streakState(), dq = sp.rollDailies();
    const fresh = (S.fresh || []).length;
    const done = dq.list.filter((q) => q.done).length;
    const html = `<div class="sb-top">
        <span class="flame ${st.today ? 'lit' : st.n ? 'cold' : 'none'}" title="${st.today ? 'Streak safe for today!' : 'Finish a lesson to keep your streak'}">🔥<b>${st.n}</b></span>
        ${S.streak.shields ? `<span class="shield" title="Flame Shields protect your streak if you miss a day">🛡️${S.streak.shields > 1 ? `<b>${S.streak.shields}</b>` : ''}</span>` : ''}
        <span class="dqn" title="Daily quests">🎯<b>${done}/3</b></span>
        <button class="book" title="Sticker Book (B)">📖<kbd>B</kbd>${fresh ? `<i class="dot">${fresh}</i>` : ''}</button>
      </div>
      <div class="sb-q">${dq.list.map((q) => `<div class="q ${q.done ? 'done' : ''}" data-say="${esc(sp.questText(q))}"><span class="qi">${q.done ? '✔' : DQ[q.id].icon}</span><span class="qt">${esc(sp.questText(q))}</span><span class="qb"><i style="width:${(q.n / q.goal) * 100}%"></i></span></div>`).join('')}</div>`;
    if (html === this._bar) return;
    this._bar = html;
    this.bar.innerHTML = html;
    this.bar.style.display = 'block';
    this.bar.querySelector('.book').onclick = () => this.openBook();
    this.bar.querySelector('.sb-q').onclick = () => this.openBook('quests');
  }
  questToast(q) {
    this.toast(`<b>🎯 Quest complete!</b> ${esc(this.spark.questText(q))} <span class="gift">🎁</span>`);
    this.g.hud.sfx('quest');
  }
  toast(html, ms = 2600) {
    const t = this.toastEl;
    t.innerHTML = html;
    t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
    clearTimeout(this.toastT);
    this.toastT = setTimeout(() => t.classList.remove('show'), ms);
  }

  // =================================================================== combo (inside the question card)
  comboFx(n, bonus, ended) {
    const head = document.querySelector('#challenge .ch-head');
    const g = this.g;
    if (!head) { if (n >= 3) this.toast(`<b>🔥 ${n} in a row!</b>`); return; }
    let b = head.querySelector('.combo');
    if (!b) { b = document.createElement('span'); b.className = 'combo'; head.insertBefore(b, head.querySelector('.x, .close') || null); }
    if (ended) { b.className = 'combo ended'; b.innerHTML = `🔥 ${ended} streak! Start a new one`; return; }
    if (n < 2) { b.className = 'combo'; b.innerHTML = ''; return; }
    b.className = 'combo on' + (n >= 5 ? ' hot' : '') + (n >= 10 ? ' blaze' : '');
    b.innerHTML = `🔥 <b>${n}</b> in a row`;
    b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
    g.hud.sfx('combo', n);
    if (bonus) {
      const f = document.createElement('div');
      f.className = 'combo-pop';
      f.innerHTML = `${n >= 10 ? 'UNSTOPPABLE!' : n >= 5 ? 'On fire!' : 'On a roll!'} <b>+${bonus} 🪙</b>`;
      head.appendChild(f);
      setTimeout(() => f.remove(), 1800);
      this.confetti(18, head.getBoundingClientRect());
    }
  }

  // =================================================================== Lesson Complete
  lessonComplete(d) {
    const r = d.results;
    // single quick questions (a haggle, a field note) get a small toast unless the streak just ticked
    if (r.total < 2 && !d.streak) {
      this.toast(`<b>✔ Nice!</b> +${r.xp} XP${d.coins ? ` · +${d.coins} 🪙` : ''}${d.combo >= 2 ? ` · 🔥 ${d.combo} in a row` : ''}`, 2200);
      return;
    }
    this.queue({ type: 'lesson', ...d });
  }
  renderLesson(d) {
    const r = d.results, g = this.g;
    const acc = Math.round((r.firstTry / Math.max(1, r.total)) * 100);
    const perfect = r.firstTry === r.total;
    const title = perfect ? (r.proofs && r.proofs === r.proofable ? 'Perfect proof!' : 'Perfect!') : r.firstTry >= r.total / 2 ? 'Lesson complete!' : 'You kept going!';
    const sub = perfect ? 'Every answer right on the first try.' : r.firstTry >= r.total / 2 ? 'Great work. Your brain just got stronger.' : 'Tricky ones make your brain grow the most!';
    const SUBJ = g.SUBJECTS;
    const st = d.streak;
    const streakHTML = st ? `<div class="lc-streak ${st.lost ? 'reset' : ''}">
        <div class="flamebig">🔥</div>
        <div><div class="sn"><b data-count="${st.n}" data-from="${st.from}">${st.from}</b> day streak!</div>
        <div class="ss">${st.lost ? `A brand new streak starts today. You can do it!` : st.used ? `🛡️ A Flame Shield kept your streak safe!` : st.n === 1 ? 'Come back tomorrow to make it 2!' : 'You kept your flame burning! See you tomorrow.'}</div>
        ${st.gifts.map((x) => x.type === 'hat' ? `<div class="gift">🎁 New hat for Skye: ${HAT[x.id].icon} ${esc(HAT[x.id].name)}!</div>` : `<div class="gift">🎁 You earned a Flame Shield 🛡️</div>`).join('')}</div></div>` : '';
    const trail = d.trailAfter.map((t, i) => {
      const b = d.trailBefore[i] || t;
      return `<div class="lt ${t.done >= t.goal ? 'done' : ''} ${t.done > b.done ? 'grew' : ''}" style="--subj:${SUBJ[t.subject].color}"><i>${SUBJ[t.subject].icon}</i><span class="pb"><span style="width:${(b.done / b.goal) * 100}%" data-to="${(t.done / t.goal) * 100}"></span></span><small>${t.done}/${t.goal}</small></div>`;
    }).join('');
    const quests = d.dqAfter.map((q, i) => {
      const b = d.dqBefore.find((x) => x.id === q.id) || { n: 0 };
      return `<div class="lq ${q.done ? 'done' : ''} ${q.done && !b.done ? 'just' : ''}"><span class="qi">${q.done ? '✔' : DQ[q.id].icon}</span><span class="qt">${esc(this.spark.questText(q))}</span><span class="pb"><span style="width:${(b.n / q.goal) * 100}%" data-to="${(q.n / q.goal) * 100}"></span></span>${q.done && !b.done ? '<b class="chestgo">🎁</b>' : `<small>${q.n}/${q.goal}</small>`}</div>`;
    }).join('');
    this.root.innerHTML = `<div class="sp-card lesson ${perfect ? 'perfect' : ''}">
      <div class="lc-burst">${perfect ? badge('★', 'gold', 96) : badge('✓', 'sage', 96)}</div>
      <div class="lc-title">${title}</div><div class="lc-sub">${sub}</div>
      <div class="lc-tiles">
        <div class="tile xp"><small>XP earned</small><b data-count="${r.xp}">0</b></div>
        <div class="tile acc"><small>First try</small><b data-count="${acc}" data-suf="%">0%</b></div>
        <div class="tile cmb"><small>Best combo</small><b data-count="${d.best}" data-pre="🔥 ">🔥 0</b></div>
        <div class="tile coin"><small>Coins</small><b data-count="${d.coins}" data-pre="+">+0</b></div>
      </div>
      ${streakHTML}
      <div class="lc-sec"><h4>Today’s Trail</h4><div class="lc-trail">${trail}</div></div>
      <div class="lc-sec"><h4>Daily quests</h4><div class="lc-quests">${quests}</div></div>
      <button class="sp-go">Continue ▸</button>
    </div>`;
    const go = this.root.querySelector('.sp-go');
    go.onclick = () => this.close();
    // count up, then fill the bars
    g.hud.sfx(perfect ? 'fanfare' : 'quest');
    if (perfect) this.confetti(70);
    const me = this.cur, alive = () => this.cur === me;   // stop animating if the kid already pressed Continue
    // the streak flame lights up first: it's the biggest moment of the day
    const sb0 = this.root.querySelector('.lc-streak b[data-count]');
    if (sb0) setTimeout(() => {
      if (!alive()) return;
      this.root.querySelector('.lc-streak').classList.add('go');
      g.hud.sfx('flame');
      sb0.textContent = sb0.dataset.count; sb0.classList.add('popnum');
      this.confetti(40, this.root.querySelector('.lc-streak').getBoundingClientRect());
    }, 700);
    (async () => {
      const nums = [...this.root.querySelectorAll('.tile b[data-count]')];
      for (const el of nums) { if (!alive()) return; await this.countUp(el, +el.dataset.count, 520); await wait(80); }
      await wait(150);
      if (!alive()) return;
      this.root.querySelectorAll('.pb span[data-to]').forEach((s) => (s.style.width = s.dataset.to + '%'));
      if (this.root.querySelector('.lq.just')) { await wait(500); if (!alive()) return; g.hud.sfx('get'); this.confetti(30, this.root.querySelector('.lc-quests')?.getBoundingClientRect()); }
    })();
  }
  async countUp(el, to, ms) {
    const pre = el.dataset.pre || '', suf = el.dataset.suf || '';
    if (!to) { el.textContent = pre + '0' + suf; return; }
    const t0 = performance.now();
    let lastTick = 0;
    return new Promise((res) => {
      const step = (t) => {
        const f = Math.min(1, (t - t0) / ms), v = Math.round(to * (1 - Math.pow(1 - f, 3)));
        el.textContent = pre + v + suf;
        if (t - lastTick > 70 && f < 1) { lastTick = t; this.g.hud.sfx('blip'); }
        if (f < 1 && this.cur) requestAnimationFrame(step); else { el.textContent = pre + to + suf; el.classList.add('popnum'); res(); }
      };
      requestAnimationFrame(step);
    });
  }

  // =================================================================== chests
  renderChest(m) {
    const big = m.kind !== 'quest';
    const name = { quest: 'Quest Chest', daily: 'Daily Chest', trail: 'Trail Treasure', welcome: 'Welcome Gift' }[m.kind];
    this.root.innerHTML = `<div class="sp-card chest ${m.kind}">
      <div class="ch-reason">${esc(m.reason || '')}</div>
      <div class="ch-name">${name}</div>
      <button class="chestbox ${big ? 'big' : ''}" title="Tap to open!">${chest(big ? 'gold' : 'lake', big ? 150 : 124)}</button>
      <div class="ch-tap">Tap to open!</div>
      <div class="loot"></div>
      <button class="sp-go" style="visibility:hidden">Awesome! ▸</button>
    </div>`;
    const box = this.root.querySelector('.chestbox'), go = this.root.querySelector('.sp-go');
    const g = this.g;
    let opened = false;
    g.hud.sfx('chest');
    const open = async () => {
      if (opened) return; opened = true;
      box.classList.add('shake'); g.hud.sfx('chest');
      await wait(650);
      box.classList.remove('shake'); box.classList.add('open');
      this.root.querySelector('.ch-tap').textContent = '';
      g.hud.sfx('open');
      this.confetti(big ? 90 : 45, box.getBoundingClientRect());
      const loot = this.spark.openChest(m.kind);
      const L = this.root.querySelector('.loot');
      let fact = null;
      const me = this.cur;
      for (const x of loot) {
        await wait(320);
        if (this.cur !== me) return;
        const el = document.createElement('div');
        if (x.type === 'coins') el.innerHTML = `<div class="lt coins"><span class="ic">🪙</span><b>+${x.n}</b><small>coins</small></div>`;
        else if (x.type === 'item') el.innerHTML = `<div class="lt"><span class="ic">${item(x.id).icon}</span><b>×${x.n}</b><small>${esc(item(x.id).name)}</small></div>`;
        else if (x.type === 'shield') el.innerHTML = `<div class="lt"><span class="ic">🛡️</span><b>Flame Shield</b><small>saves your streak</small></div>`;
        else if (x.type === 'hat') el.innerHTML = `<div class="lt hat"><span class="ic">${HAT[x.id].icon}</span><b>${esc(HAT[x.id].name)}</b><small>a hat for Skye!</small><button class="wear" data-h="${x.id}">Put it on Skye!</button></div>`;
        else if (x.type === 'sticker') {
          const s = STICKER[x.id];
          el.innerHTML = `<div class="lt sticker r-${s.r}" style="--rc:${RARITY[s.r].color}"><span class="ic">${s.icon}</span><b>${esc(s.name)}</b><small>${RARITY[s.r].label} sticker · NEW!</small></div>`;
          fact = s;
        }
        L.appendChild(el.firstElementChild);
        g.hud.sfx(x.type === 'sticker' ? (STICKER[x.id].r === 'epic' ? 'epic' : 'reveal') : x.type === 'coins' ? 'coins' : 'get');
      }
      L.querySelectorAll('.wear').forEach((b) => (b.onclick = () => { this.spark.wearHat(b.dataset.h); b.textContent = 'Skye loves it! 💙'; b.disabled = true; g.hud.sfx('chirp'); }));
      if (fact) { await wait(300); const f = document.createElement('div'); f.className = 'fact'; f.innerHTML = `<b>${fact.icon} Did you know?</b> ${esc(fact.fact)}`; L.after(f); const yg = !g.adventure && ['pre', 'early'].includes(stageId(g.profile)); g.voice?.say(yg ? `A ${fact.name} sticker!` : fact.fact, 'skye'); }   // (young: short, Age Rules)
      go.style.visibility = 'visible';
      go.focus();
    };
    box.onclick = open;
    go.onclick = () => (opened ? this.close() : open());
  }
  renderSet(m) {
    const set = SETS.find((s) => s.id === m.set);
    this.root.innerHTML = `<div class="sp-card setdone"><div class="lc-burst">${badge(set.icon, 'lake', 96)}</div><div class="lc-title">Set complete!</div>
      <div class="lc-sub">You collected every <b>${esc(set.name)}</b> sticker! Here’s a bonus.</div><div class="loot"><div class="lt coins"><span class="ic">🪙</span><b>+150</b><small>coins</small></div></div>
      <button class="sp-go">Hooray! ▸</button></div>`;
    this.root.querySelector('.sp-go').onclick = () => this.close();
    this.g.hud.sfx('fanfare'); this.confetti(90);
  }

  // =================================================================== story moments
  renderChapter(m) {
    const c = CHAPTERS[m.ch];
    this.root.innerHTML = `<div class="sp-card chapter" style="--s1:${c.sky[0]};--s2:${c.sky[1]}">
      <div class="cp-art">${vista({ seed: m.ch + 3, sky: c.sky, W: 560, H: 170 })}</div>
      <div class="cp-k">New chapter unlocked!</div>
      <div class="cp-t">${STORY_TITLE} · Chapter ${m.ch + 1}</div><div class="cp-n">${esc(c.title)}</div>
      <div class="sp-btns"><button class="sp-go">📖 Read it now!</button><button class="sp-esc ghost">Later</button></div></div>`;
    this.root.querySelector('.sp-go').onclick = () => { this.close(); this.showStory(m.ch); };
    this.root.querySelector('.sp-esc').onclick = () => { if (this.g.guide) this.g.guide.storyLater = true; this.close(); };
    this.g.hud.sfx('fanfare'); this.confetti(50);
    this.g.voice?.say(STORY_LINES.newChapter, 'skye');
  }
  renderPiece(m) {
    const S = this.S, n = S.story.found.length;
    const nextCh = S.story.ch;   // 1-based count unlocked; the next one is index S.story.ch
    const trailDone = this.g.learner.trailComplete();
    const msg = S.story.ch >= CHAPTERS.length ? '' : S.story.day === this.g.learner.day().key && !this.q.some((x) => x.type === 'chapter')
      ? 'The next chapter unlocks tomorrow. Sweet dreams, adventurer!'
      : !trailDone ? `Finish today’s Trail to unlock Chapter ${nextCh + 1}!` : '';
    this.root.innerHTML = `<div class="sp-card piece"><div class="lc-burst">${badge('✦', 'lake', 96)}</div><div class="lc-title">Song Feather piece found!</div>
      <div class="lc-sub">${STORY_LINES.foundPiece}</div>
      <div class="feathers">${Array.from({ length: 10 }, (_, i) => `<span class="${S.story.found.includes(i + 1) ? 'got' : ''} ${i + 1 === m.piece ? 'new' : ''}">🪶</span>`).join('')}</div>
      <div class="lc-sub small">${n} of 10 pieces${msg ? ` · ${msg}` : ''}</div>
      <button class="sp-go">Yay! ▸</button></div>`;
    this.root.querySelector('.sp-go').onclick = () => this.close();
    this.g.hud.sfx('fanfare'); this.confetti(60);
    this.g.voice?.say(STORY_LINES.foundPiece, 'skye');
  }
  renderDayDone() {
    const g = this.g, S = this.S, st = this.spark.streakState();
    const stickersToday = Object.values(S.stickers).filter((t) => new Date(t).toDateString() === new Date().toDateString()).length;
    const waiting = this.spark.chapterWaiting();
    const clue = this.spark.currentClue();
    const next = (S.story.ch < CHAPTERS.length ? `Tomorrow: Chapter ${S.story.ch + 1} of ${STORY_TITLE}, new daily quests${st.n ? `, and your 🔥 ${st.n + 1}-day streak` : ''}!` : 'Tomorrow: new daily quests and treasure!');
    this.root.innerHTML = `<div class="sp-card daydone"><div class="lc-burst">${badge('✓', 'gold', 96)}</div><div class="lc-title">Today’s Trail is done!</div>
      <div class="lc-sub">You are an amazing learner. The rest of today is free adventure time!</div>
      <div class="lc-tiles"><div class="tile"><small>Streak</small><b>🔥 ${st.n}</b></div><div class="tile"><small>New stickers</small><b>${stickersToday}</b></div><div class="tile"><small>Feather pieces</small><b>🪶 ${S.story.found.length}/10</b></div></div>
      ${waiting >= 0 ? `<div class="lc-sub">📖 Chapter ${waiting + 1} is ready to read right now! (Press B, then Skye’s Secret)</div>` : ''}
      ${clue ? `<div class="lc-sub">🐦 Skye can feel a feather piece near <b>${esc(clue.place)}</b>. Want to look for it?</div>` : ''}
      <div class="tomorrow">✨ ${esc(next)}</div>
      <button class="sp-go">Free adventure! ▸</button></div>`;
    this.root.querySelector('.sp-go').onclick = () => this.close();
    g.hud.sfx('fanfare'); this.confetti(80);
    g.voice?.say('You finished today’s Trail! Tweet tweet hooray! The rest of the day is free adventure time!', 'skye');
  }

  // =================================================================== the storybook
  showStory(i, opts = {}) { this.q.unshift({ type: 'story', ch: i, ...opts }); this.pump(); }
  renderStory(m) {
    const c = CHAPTERS[m.ch], g = this.g;
    const reread = this.S.story.read.includes(m.ch);
    // kindergarten / 1st grade get the short telling (Age Rules: 8 words or fewer a page)
    const Yc = c.young && !g.adventure && ['pre', 'early'].includes(stageId(g.profile)) ? c.young : null;
    const pages = [...(Yc ? Yc.lines : c.lines).map(([who, text]) => ({ who, text })), { who: 'story', text: Yc ? Yc.cliff : c.cliff, cliff: true }];
    let i = 0, tok = 0;
    this.root.innerHTML = `<div class="sp-card story" style="--s1:${c.sky[0]};--s2:${c.sky[1]}">
      <div class="st-vista">${vista({ seed: m.ch + 3, sky: c.sky, W: 760, H: 150 })}</div>
      <div class="st-head"><div><div class="st-k">${STORY_TITLE} · Chapter ${m.ch + 1}</div><div class="st-t">${esc(c.title)}</div></div>
        <button class="sp-esc x" title="Close">✕</button></div>
      <div class="st-page"></div>
      <div class="st-foot"><div class="st-dots">${pages.map(() => '<i></i>').join('')}</div>
        <button class="again ghost" title="Read it again">🔊</button><button class="sp-go" disabled>Next ▸</button></div></div>`;
    const page = this.root.querySelector('.st-page'), go = this.root.querySelector('.sp-go');
    const dots = [...this.root.querySelectorAll('.st-dots i')];
    const play = async () => {
      const p = pages[i], t = ++tok;
      const ws = [...page.querySelectorAll('.w')], cum = cumWeights(p.text);
      go.disabled = !reread;
      const unlock = setTimeout(() => { if (t === tok) go.disabled = false; }, Math.max(1500, p.text.split(/\s+/).length * 330));
      if (g.voice?.enabled) {
        if (i === 0 && g.voice.speaking) { await g.voice.idle(4000); if (t !== tok) return; }   // let Skye finish first
        await g.voice.readAlong(p.text, p.who === 'story' ? 'story' : p.who, (f) => { if (t !== tok) return; let w = cum.findIndex((x) => f <= x); if (w < 0) w = ws.length - 1; ws.forEach((x, j) => x.classList.toggle('on', j === w)); });
        if (t === tok) { ws.forEach((x) => x.classList.remove('on')); clearTimeout(unlock); go.disabled = false; }
        // young listeners: the page turns by itself once it's been read
        if (t === tok && Yc) setTimeout(() => { if (t === tok && !go.disabled) go.click(); }, 1100);
      }
    };
    const draw = () => {
      const p = pages[i], w = WHO[p.who] || WHO.story;
      page.className = 'st-page ' + (p.cliff ? 'cliff ' : '') + p.who;
      page.innerHTML = `${w.name ? `<div class="who"><span>${w.icon}</span>${esc(w.name)}</div>` : ''}<div class="txt">${words(p.text)}</div>`;
      dots.forEach((d, j) => d.classList.toggle('on', j <= i));
      go.textContent = i < pages.length - 1 ? 'Next ▸' : 'The End… for now ▸';
      g.hud.sfx(p.cliff ? 'dun' : 'page');
      play();
    };
    const end = () => {
      tok++;
      g.voice?.stop();
      this.spark.markRead(m.ch);
      // (a young player who hasn't met Wren yet goes to Wren first, not off after the feather)
      const clue = Yc && !g.quests.isDone('first_steps') ? null : this.spark.currentClue();
      const last = m.ch === CHAPTERS.length - 1;
      this.root.querySelector('.sp-card').innerHTML = `<div class="st-end">
        <div class="lc-burst">${last ? badge('♪', 'gold', 96) : badge('?', 'slate', 96)}</div>
        <div class="lc-title">${last ? 'You are a Keeper of the Song!' : 'To be continued…'}</div>
        <div class="tomorrow">✨ ${esc(Yc ? Yc.cliff : c.teaser)}</div>
        ${last ? '<div class="lc-sub">New hat for Skye: 🪶 The Song Feather. New title: Keeper of the Song.</div>' : ''}
        <div class="sp-btns">${clue ? '<button class="sp-go">🐦 Let’s find the feather piece!</button><button class="sp-esc ghost">Later</button>' : '<button class="sp-go">Okay! ▸</button>'}</div></div>`;
      g.hud.sfx(last ? 'fanfare' : 'dun');
      if (last) { this.confetti(120); this.g.guide?.wearHat('songfeather'); this.spark.wearHat('songfeather'); }
      const goBtn = this.root.querySelector('.sp-go');
      goBtn.onclick = () => this.close(() => { if (clue) this.g.guide?.leadClue(); });
      const later = this.root.querySelector('.sp-esc');
      if (later) later.onclick = () => { if (this.g.guide) this.g.guide.clueLater = true; this.close(); };
      g.voice?.say(Yc ? (last ? 'You did it!' : 'Yay! Let’s go!') : clue ? c.teaser : last ? 'You did it! You are a Keeper of the Song!' : STORY_LINES.tomorrow, 'skye');
    };
    go.onclick = () => { if (i < pages.length - 1) { i++; draw(); } else end(); };
    this.root.querySelector('.again').onclick = () => play();
    this.root.querySelector('.sp-esc').onclick = () => { tok++; this.close(); };
    draw();
  }

  // =================================================================== the Sticker Book
  openBook(tab = 'stickers') { if (this.cur) return; this.show({ type: 'book', tab }); }
  renderBook(m) {
    const S = this.S, sp = this.spark, g = this.g;
    const owned = Object.keys(S.stickers).length, total = STICKERS.length;
    const st = sp.streakState();
    const tabs = [['stickers', '📖 Stickers'], ['hats', '🎩 Skye’s Hats'], ['story', '🪶 Skye’s Secret'], ['quests', '🎯 Quests & Streak']];
    let body = '';
    if (m.tab === 'stickers') {
      body = SETS.map((set) => {
        const list = STICKERS.filter((s) => s.set === set.id), have = list.filter((s) => S.stickers[s.id]).length;
        return `<div class="bk-set"><h4>${set.icon} ${esc(set.name)} <small>${have}/${list.length}${S.sets.includes(set.id) ? ' · ✔ complete' : ''}</small></h4><div class="bk-grid">${list.map((s) => S.stickers[s.id]
          ? `<button class="stk r-${s.r} ${(S.fresh || []).includes(s.id) ? 'fresh' : ''}" data-s="${s.id}" style="--rc:${RARITY[s.r].color}"><span>${s.icon}</span><small>${esc(s.name)}</small></button>`
          : `<div class="stk locked"><span>?</span>${set.id === 'story' ? '<small>In the story</small>' : ''}</div>`).join('')}</div></div>`;
      }).join('') + '<div class="bk-fact"></div>';
    } else if (m.tab === 'hats') {
      body = `<div class="bk-hats">${HATS.map((h) => { const have = S.hats.owned.includes(h.id); return `<button class="hat ${have ? '' : 'locked'} ${S.hats.on === h.id ? 'on' : ''}" data-h="${h.id}" ${have ? '' : 'disabled'}><span>${have ? h.icon : '🔒'}</span><b>${esc(h.name)}</b><small>${have ? (S.hats.on === h.id ? 'Wearing it!' : 'Tap to wear') : esc(h.from)}</small></button>`; }).join('')}</div>`;
    } else if (m.tab === 'story') {
      const stry = S.story;
      body = `<div class="bk-story"><div class="feathers">${Array.from({ length: 10 }, (_, i) => `<span class="${stry.found.includes(i + 1) ? 'got' : ''}">🪶</span>`).join('')}</div>
        ${CHAPTERS.map((c, i) => i < stry.ch ? `<button class="chap" data-c="${i}"><span>${c.art}</span><b>Chapter ${i + 1}: ${esc(c.title)}</b><small>${stry.read.includes(i) ? 'Read it again 📖' : 'NEW! Tap to read'}</small></button>`
          : `<div class="chap locked"><span>🔒</span><b>Chapter ${i + 1}</b><small>${i === stry.ch ? (sp.currentClue() ? `Find the feather piece near ${esc(sp.currentClue().place)}, then finish a Daily Trail` : stry.day === g.learner.day().key ? 'Unlocks tomorrow!' : 'Finish today’s Trail to unlock') : 'Coming soon'}</small></div>`).join('')}</div>`;
    } else {
      const dq = sp.rollDailies();
      body = `<div class="bk-quests">
        <div class="bk-streak"><span class="fl ${st.today ? 'lit' : ''}">🔥</span><div><b>${st.n} day streak</b><small>${st.today ? 'Safe for today! Come back tomorrow.' : st.n ? 'Finish one lesson today to keep it going!' : 'Finish a lesson to start a streak!'} Best: ${S.streak.best || 0}</small>
          <small>🛡️ Flame Shields: ${S.streak.shields} of 2 (each one saves your streak for a missed day)</small></div></div>
        ${dq.list.map((q) => `<div class="lq ${q.done ? 'done' : ''}"><span class="qi">${q.done ? '✔' : DQ[q.id].icon}</span><span class="qt">${esc(sp.questText(q))}</span><span class="pb"><span style="width:${(q.n / q.goal) * 100}%"></span></span><small>${q.done ? '🎁 opened' : `${q.n}/${q.goal}`}</small></div>`).join('')}
        <p class="bk-note">Each quest opens a chest. Finish all three for a big Daily Chest! New quests every day.</p></div>`;
    }
    this.root.innerHTML = `<div class="sp-card book"><div class="bk-head"><div class="bk-title">📖 My Sticker Book <small>${owned}/${total} stickers · 🔥 ${st.n}</small></div><button class="sp-esc x" title="Close (B)">✕</button></div>
      <div class="bk-tabs">${tabs.map(([k, l]) => `<button data-t="${k}" class="${k === m.tab ? 'on' : ''}">${l}</button>`).join('')}</div><div class="bk-body">${body}</div></div>`;
    this.root.querySelector('.sp-esc').onclick = () => { S.fresh = []; this.close(); };
    this.root.querySelectorAll('.bk-tabs button').forEach((b) => (b.onclick = () => { this.cur = null; this.show({ type: 'book', tab: b.dataset.t }); }));
    this.root.querySelectorAll('.stk[data-s]').forEach((b) => (b.onclick = () => {
      const s = STICKER[b.dataset.s];
      b.classList.remove('fresh');
      const f = this.root.querySelector('.bk-fact');
      const fact = s.fact || 'A glowing piece of Grandma Azure’s Song Feather.';
      f.innerHTML = `<b>${s.icon} ${esc(s.name)}</b> ${esc(fact)}`;
      f.classList.add('on');
      g.voice?.say(fact, 'skye');
    }));
    this.root.querySelectorAll('.hat[data-h]:not(.locked)').forEach((b) => (b.onclick = () => { sp.wearHat(b.dataset.h); g.hud.sfx('chirp'); this.cur = null; this.show({ type: 'book', tab: 'hats' }); }));
    this.root.querySelectorAll('.chap[data-c]').forEach((b) => (b.onclick = () => { S.fresh = []; this.close(); this.showStory(+b.dataset.c); }));
  }

  // =================================================================== confetti
  // little faceted shards in the world's colours (gold, sage, lake, sandstone), fewer than a party popper
  confetti(n = 60, rect) {
    n = Math.round(n * 0.45);
    const cols = ['#e8b84a', '#f2d27a', '#9db08a', '#4a9cc0', '#cf6a3e'];
    const cx = rect ? rect.left + rect.width / 2 : innerWidth / 2, cy = rect ? rect.top + rect.height / 3 : innerHeight * 0.35;
    for (let k = 0; k < n; k++) {
      const p = document.createElement('i');
      const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 320;
      p.style.cssText = `left:${cx}px;top:${cy}px;background:${cols[k % cols.length]};--dx:${Math.cos(a) * v}px;--dy:${Math.sin(a) * v * 0.7 - 160}px;--r:${Math.random() * 720 - 360}deg;animation-duration:${1.1 + Math.random() * 0.9}s;clip-path:polygon(50% 0,100% 100%,0 70%);`;
      this.fx.appendChild(p);
      setTimeout(() => p.remove(), 2200);
    }
  }
}
