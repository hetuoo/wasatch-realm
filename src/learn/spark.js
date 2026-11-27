// SPARK: the reward loop that makes learning feel like a game you want to come back to.
//   Everything here rewards EFFORT and LEARNING (clean answers, proving from the text, finishing), never guessing,
//   and nothing can be bought. The pull is "come back tomorrow" (streak, the next story chapter), not "play forever":
//   daily quests and chests are capped per day, and the day ends on a high note with a teaser for tomorrow.
//
//   Streak 🔥        - a day counts when you finish your first lesson. Flame Shields (earned, max 2) cover missed days;
//                       parents can make weekends not count. Milestones give Skye hats + shields.
//   Combo            - clean first-try answers in a row (not rushed, no hints). 3/5/10 in a row pay bonus coins.
//   Daily Quests     - 3 a day (2 learning + 1 adventure). Each pays a small chest; all three pay a Daily Chest.
//   Chests           - tap to open: coins, a NEW sticker (never a duplicate), sometimes a hat for Skye.
//   Sticker Book     - Utah facts to collect in sets (Skye reads each one aloud). Completing a set pays a bonus.
//   Skye's Secret    - a 10-chapter story, one a day: Trail done + last feather piece found = next chapter.
//   Lesson Complete  - after every lesson: XP, accuracy, combo, coins, Trail and quest bars filling up.
import * as THREE from 'three';
import { on, emit } from '../game/events.js';
import { today } from './learner.js';
import { STICKERS, STICKER, SETS, RARITY, HATS, HAT, STREAK_GIFTS } from './data/stickers.js';
import { CHAPTERS } from './data/story.js';
import { TOWNS, PEAKS } from '../world/towns.js';

const keyOf = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const dateOf = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const MAX_SHIELDS = 2;

// ---- daily quest pool. kind: learn | adv. goal(L) scales a little with the parent's daily goal.
export const DQ = {
  right: { kind: 'learn', icon: '✅', text: (n) => `Get ${n} answers right`, goal: (L, first) => first ? 5 : Math.max(6, L.dailyGoal() * 2 + rnd(0, 2)) },
  combo: { kind: 'learn', icon: '🔥', text: (n) => `Get ${n} right in a row`, goal: (L, first, S) => (S.bestCombo || 0) >= 6 ? 5 : 3 },
  proof: { kind: 'learn', icon: '🔍', text: (n) => `Prove ${n} answer${n > 1 ? 's' : ''} from a story`, goal: () => 2 },
  lore: { kind: 'learn', icon: '📜', text: () => 'Read a Lore Stone or history marker', goal: () => 1 },
  study: { kind: 'learn', icon: '🔎', text: (n) => `Study ${n} animals or plants (press Q)`, goal: () => 2 },
  errand: { kind: 'learn', icon: '📌', text: () => 'Finish a notice board errand', goal: () => 1 },
  perfect: { kind: 'learn', icon: '💯', text: () => 'Finish a lesson with no mistakes', goal: () => 1 },
  puzzle: { kind: 'learn', icon: '🎲', text: () => 'Solve a puzzle for someone in town', goal: () => 1 },
  fish: { kind: 'adv', icon: '🎣', text: (n) => `Catch ${n} fish`, goal: () => 2 },
  logs: { kind: 'adv', icon: '🪵', text: (n) => `Chop ${n} logs`, goal: (L, first) => first ? 3 : 5 },
  ore: { kind: 'adv', icon: '⛏️', text: (n) => `Mine ${n} ore`, goal: () => 3 },
  cook: { kind: 'adv', icon: '🍳', text: (n) => `Cook ${n} meals`, goal: () => 2 },
};

export class Spark {
  constructor(g) {
    this.g = g;
    this.combo = 0;            // current run of clean answers (this play session)
    this.lesson = null;        // snapshot taken when a lesson starts
    this.beacon = null;
    on('learn', (d) => this.onLearn(d));
    on('challenge', (d) => this.onLesson(d));
    on('lore', () => this.bump('lore'));
    on('study', () => this.bump('study'));
    on('errand', () => this.bump('errand'));
    on('gather', (d) => { if (d.skill === 'fishing') this.bump('fish'); else if (d.skill === 'woodcutting') this.bump('logs'); else if (d.skill === 'mining') this.bump('ore'); });
    on('craft', (d) => { if (d.skill === 'cooking') this.bump('cook', d.count || 1); });
    on('trail', () => this.onTrail());
  }

  get L() { return this.g.learner; }
  get ui() { return this.g.sparkUI; }
  get S() {
    const s = this.L.s;
    if (!s.spark) s.spark = { streak: { n: 0, best: 0, last: null, shields: 0, days: [] }, dq: null, stickers: {}, fresh: [], hats: { owned: ['none'], on: 'none' }, story: { ch: 0, read: [], found: [], day: null }, chests: 0, bestCombo: 0, welcome: false, sets: [] };
    return s.spark;
  }

  // called once the child's profile is loaded and the game has started
  start() {
    this.combo = 0;
    this.rollDailies();
    this.refreshBeacon();
    this.g.guide?.wearHat(this.S.hats.on);
    this.ui?.renderBar();
  }

  // =================================================================== streak
  weekendsFree() { return this.L.profile.settings?.streakDays === 'weekdays'; }
  streakState() {
    const st = this.S.streak, t = today();
    if (st.last === t) return { n: st.n, today: true, alive: true };
    if (!st.last) return { n: 0, today: false, alive: false };
    const need = this.missedDays(st.last);
    return { n: st.n, today: false, alive: need <= st.shields, atRisk: true, needShields: need };
  }
  // required days missed between the last streak day and today (exclusive of both)
  missedDays(lastKey) {
    const d = dateOf(lastKey); d.setDate(d.getDate() + 1);
    const end = dateOf(today());
    let miss = 0;
    while (d < end) { const wd = d.getDay(); if (!(this.weekendsFree() && (wd === 0 || wd === 6))) miss++; d.setDate(d.getDate() + 1); }
    return miss;
  }
  tickStreak() {
    const st = this.S.streak, t = today();
    if (st.last === t) return null;
    const out = { from: st.n, used: 0, gifts: [] };
    if (!st.last) st.n = 1;
    else {
      const miss = this.missedDays(st.last);
      if (miss === 0) st.n++;
      else if (miss <= st.shields) { st.shields -= miss; out.used = miss; st.n++; }
      else { out.lost = st.n; st.n = 1; }
    }
    st.last = t;
    st.best = Math.max(st.best || 0, st.n);
    st.days = [...(st.days || []), t].slice(-60);
    out.n = st.n;
    const gift = STREAK_GIFTS[st.n];
    if (gift) {
      if (gift.hat) { if (this.grantHat(gift.hat)) out.gifts.push({ type: 'hat', id: gift.hat }); }
      if (gift.shield) { const before = st.shields; st.shields = Math.min(MAX_SHIELDS, st.shields + gift.shield); if (st.shields > before) out.gifts.push({ type: 'shield' }); }
    }
    return out;
  }

  // =================================================================== daily quests
  rollDailies() {
    const t = today(), S = this.S;
    if (S.dq?.key === t) return S.dq;
    const first = !S.streak.last;   // the very first day: easy quests, so the first chest comes fast
    const seed = [...(this.L.profile.id + t)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
    let r = Math.abs(seed);
    const pickFrom = (arr) => { r = (r * 1103515245 + 12345) & 0x7fffffff; return arr.splice(r % arr.length, 1)[0]; };
    let learn, adv;
    if (first) { learn = ['right', 'lore']; adv = ['logs']; }
    else {
      const lp = Object.keys(DQ).filter((k) => DQ[k].kind === 'learn' && k !== (S.dq?.list?.[0]?.id));
      learn = [pickFrom(lp), pickFrom(lp)];
      adv = [pickFrom(Object.keys(DQ).filter((k) => DQ[k].kind === 'adv'))];
    }
    S.dq = { key: t, list: [...learn, ...adv].map((id) => ({ id, goal: DQ[id].goal(this.L, first, S), n: 0, done: false })), all: false };
    return S.dq;
  }
  questText(q) { return DQ[q.id].text(q.goal); }
  bump(id, n = 1) {
    const dq = this.rollDailies();
    let changed = false;
    for (const q of dq.list) {
      if (q.id !== id || q.done) continue;
      q.n = Math.min(q.goal, q.n + n); changed = true;
      if (q.n >= q.goal) {
        q.done = true;
        this.queueChest('quest', { reason: `Daily quest done: ${this.questText(q)}` });
        this.ui?.questToast(q);
      }
    }
    if (changed && !dq.all && dq.list.every((q) => q.done)) {
      dq.all = true;
      this.queueChest('daily', { reason: 'All three daily quests done!' });
    }
    if (changed) this.ui?.renderBar();
  }
  setMax(id, v) {   // quests measured as "best so far today" (combo)
    const dq = this.rollDailies();
    for (const q of dq.list) if (q.id === id && !q.done && v > q.n) this.bump(id, Math.min(v, q.goal) - q.n);
  }

  // =================================================================== answers + combo
  onLearn(d) {
    const res = d.res;
    if (res.firstTry) this.bump('right');
    if (res.proof === 1) this.bump('proof');
    const clean = res.firstTry && !res.hints && !res.rushed;
    if (clean) {
      this.combo++;
      if (this.lesson) this.lesson.best = Math.max(this.lesson.best, this.combo);
      this.S.bestCombo = Math.max(this.S.bestCombo || 0, this.combo);
      this.setMax('combo', this.combo);
      let bonus = 0;
      if (this.combo === 3) bonus = 3; else if (this.combo === 5) bonus = 5; else if (this.combo === 10) bonus = 10; else if (this.combo > 10 && this.combo % 5 === 0) bonus = 10;
      if (bonus) this.g.player.add('coins', bonus);
      this.ui?.comboFx(this.combo, bonus);
    } else {
      if (this.combo >= 3) this.ui?.comboFx(0, 0, this.combo);
      this.combo = 0;
    }
  }

  // =================================================================== lessons
  lessonStart(opts) {
    this.lesson = {
      coins: this.g.player.coins, best: 0, ctx: opts.ctx || '', n: opts.items?.length || 0,
      trail: this.L.trail().map((t) => ({ ...t })), dq: this.rollDailies().list.map((q) => ({ ...q })), comboAt: this.combo,
    };
  }
  onLesson({ results, ctx }) {
    const ls = this.lesson || { coins: this.g.player.coins, best: 0, trail: this.L.trail(), dq: this.rollDailies().list.map((q) => ({ ...q })) };
    this.lesson = null;
    if (results.firstTry === results.total && results.total >= 2) this.bump('perfect');
    if (ctx === 'puzzle') this.bump('puzzle');
    const streak = this.tickStreak();
    const data = {
      results, ctx, best: ls.best, combo: this.combo,
      coins: Math.max(0, this.g.player.coins - ls.coins),
      trailBefore: ls.trail, trailAfter: this.L.trail(),
      dqBefore: ls.dq, dqAfter: this.rollDailies().list.map((q) => ({ ...q })),
      streak, streakN: this.S.streak.n,
    };
    this.ui?.lessonComplete(data);
    this.ui?.renderBar();
  }

  // =================================================================== chests
  queueChest(kind, info = {}) { this.ui?.queue({ type: 'chest', kind, ...info }); }
  // roll + apply the contents. kind: quest | daily | trail | welcome
  openChest(kind) {
    const S = this.S, out = [];
    S.chests = (S.chests || 0) + 1;
    const coins = kind === 'quest' ? rnd(10, 25) : kind === 'daily' ? rnd(40, 70) : kind === 'trail' ? 50 : 25;
    this.g.player.add('coins', coins);
    out.push({ type: 'coins', n: coins });
    if (kind === 'welcome') {
      if (this.grantHat('party')) out.push({ type: 'hat', id: 'party' });
      const s = this.rollSticker('common'); if (s) out.push({ type: 'sticker', id: s, new: true });
      S.streak.shields = Math.max(S.streak.shields, 1); out.push({ type: 'shield' });
      return out;
    }
    if (kind === 'trail') {
      const treats = ['scone', 'trail_stew', 'venison', 'cutthroat'];
      const t = treats[(Math.random() * treats.length) | 0];
      this.g.player.add(t, 2); out.push({ type: 'item', id: t, n: 2 });
    }
    // stickers: guaranteed in daily/trail chests; quest chests roll (with a pity counter so the wait is never long)
    S.pity = (S.pity || 0) + 1;
    const want = kind === 'daily' || kind === 'trail' || Math.random() < 0.4 || S.pity >= 3;
    if (want) { const s = this.rollSticker(); if (s) { out.push({ type: 'sticker', id: s, new: true }); S.pity = 0; } }
    const hatChance = kind === 'daily' ? 0.2 : kind === 'trail' ? 0.12 : 0.05;
    if (Math.random() < hatChance) {
      const left = HATS.filter((h) => h.chest && !S.hats.owned.includes(h.id));
      if (left.length) { const h = left[(Math.random() * left.length) | 0]; this.grantHat(h.id); out.push({ type: 'hat', id: h.id }); }
    }
    return out;
  }
  rollSticker(force) {
    const S = this.S;
    const left = STICKERS.filter((s) => !s.story && !S.stickers[s.id]);
    if (!left.length) return null;
    let pool = left;
    if (force) pool = left.filter((s) => s.r === force).length ? left.filter((s) => s.r === force) : left;
    const tot = pool.reduce((a, s) => a + RARITY[s.r].weight, 0);
    let x = Math.random() * tot;
    const s = pool.find((p) => (x -= RARITY[p.r].weight) < 0) || pool[0];
    this.grantSticker(s.id);
    return s.id;
  }
  grantSticker(id) {
    const S = this.S;
    if (S.stickers[id]) return false;
    S.stickers[id] = Date.now();
    S.fresh = [...(S.fresh || []), id];
    // finished a set?
    const set = STICKER[id].set;
    if (!S.sets.includes(set) && STICKERS.filter((s) => s.set === set).every((s) => S.stickers[s.id])) {
      S.sets.push(set);
      this.g.player.add('coins', 150);
      this.ui?.queue({ type: 'set', set });
    }
    return true;
  }
  grantHat(id) {
    const H = this.S.hats;
    if (H.owned.includes(id)) return false;
    H.owned.push(id);
    return true;
  }
  wearHat(id) {
    if (!this.S.hats.owned.includes(id)) return;
    this.S.hats.on = id;
    this.g.guide?.wearHat(id);
  }

  // =================================================================== Skye's Secret
  // chapter index (0-based) waiting to be read, or -1
  chapterWaiting() { const st = this.S.story; return st.ch > 0 && !st.read.includes(st.ch - 1) ? st.ch - 1 : -1; }
  // the clue of the newest read chapter, if not yet found
  currentClue() {
    const st = this.S.story;
    const i = st.ch - 1;
    if (i < 0 || !st.read.includes(i)) return null;
    const c = CHAPTERS[i].clue;
    if (!c || st.found.includes(c.piece)) return null;
    const pos = this.placeFor(c.place, c.piece);
    return pos ? { ...c, ...pos, chapter: i } : null;
  }
  unlockFirst() { const st = this.S.story; if (st.ch === 0) st.ch = 1; }
  // Trail done today + newest clue found + no chapter unlocked yet today -> next chapter
  maybeUnlock() {
    const st = this.S.story, t = today();
    if (st.ch === 0 || st.ch >= CHAPTERS.length || st.day === t) return false;
    if (!this.L.trailComplete()) return false;
    if (!st.read.includes(st.ch - 1)) return false;
    const c = CHAPTERS[st.ch - 1].clue;
    if (c && !st.found.includes(c.piece)) return false;
    st.ch++; st.day = t;
    this.ui?.queue({ type: 'chapter', ch: st.ch - 1 });
    return true;
  }
  markRead(i) {
    if (this.g.guide) this.g.guide.storyLater = false;
    const st = this.S.story;
    if (i === 0 && !this.S.welcomeChest) { this.S.welcomeChest = true; this.queueChest('welcome', { reason: 'A gift from Skye, for being her new friend!' }); }
    if (!st.read.includes(i)) {
      st.read.push(i);
      const gift = CHAPTERS[i].gift;
      if (gift && !st.found.includes(gift)) { st.found.push(gift); this.grantSticker(`feather${gift}`); }
      if (i === CHAPTERS.length - 1) { this.grantHat('songfeather'); this.g.player.flags.title = 'Keeper of the Song'; }
    }
    this.refreshBeacon();
    this.ui?.renderBar();
  }
  foundPiece(clue) {
    const st = this.S.story;
    if (st.found.includes(clue.piece)) return;
    st.found.push(clue.piece);
    this.grantSticker(`feather${clue.piece}`);
    this.refreshBeacon();
    this.ui?.queue({ type: 'piece', piece: clue.piece });
    emit('clue', { piece: clue.piece });
    this.maybeUnlock();
  }
  onTrail() {
    this.queueChest('trail', { reason: 'Daily Trail complete!' });
    this.maybeUnlock();
    this.ui?.queue({ type: 'dayDone' });
  }

  // a walkable spot near a town or landmark (stable per piece)
  placeFor(name, piece) {
    this._place ||= {};
    if (this._place[piece]) return this._place[piece];
    const T = this.g.terrain, C = this.g.colliders;
    const p = TOWNS.find((t) => t.name === name) || PEAKS.find((t) => t.name === name);
    if (!p || p.x == null) return null;
    let best = null;
    for (let ring = 6; ring < 60 && !best; ring += 3) {
      for (let a = 0; a < 6.283; a += 0.35) {
        const x = p.x + Math.cos(a + piece) * ring, z = p.z + Math.sin(a + piece) * ring;
        const y = T.heightAt(x, z);
        const k = T.idx?.(Math.round(T.gx(x)), Math.round(T.gz(z)));
        if (k != null && T.water?.[k]) continue;
        if (C.blocks(x, y + 0.5, z, y)) continue;
        if (T.road && k != null && T.road[k]) { best = { x, z }; break; }
        if (!best && ring > 20) best = { x, z };
      }
    }
    best ||= { x: p.x + 8, z: p.z + 8 };
    this._place[piece] = best;
    return best;
  }

  // ---- the glowing feather piece in the world (a beam of light you can see from far away)
  refreshBeacon() {
    const clue = this.currentClue();
    if (this.beacon && (!clue || this.beacon.piece !== clue.piece)) { this.g.scene.remove(this.beacon.root); this.beacon = null; }
    if (!clue || this.beacon) return;
    const root = new THREE.Group();
    const feather = new THREE.Group();
    const vane = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), new THREE.MeshBasicMaterial({ color: 0x8fe3ff }));
    vane.scale.set(0.35, 1, 0.08);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    shaft.position.y = -0.1;
    feather.add(vane, shaft);
    feather.rotation.z = 0.35;
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 10), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.25, depthWrite: false }));
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 80, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    beam.position.y = 40;
    const light = new THREE.PointLight(0x8fe3ff, 6, 14, 1.5);
    root.add(feather, halo, beam, light);
    const y = this.g.terrain.heightAt(clue.x, clue.z);
    root.position.set(clue.x, y + 1.4, clue.z);
    this.g.scene.add(root);
    this.beacon = { root, feather, halo, beam, piece: clue.piece, clue, y };
  }

  update(dt, t) {
    const b = this.beacon;
    if (!b) return;
    b.feather.rotation.y += dt * 2;
    b.root.position.y = b.y + 1.4 + Math.sin(t * 2) * 0.2;
    b.halo.material.opacity = 0.2 + Math.sin(t * 4) * 0.08;
    const p = this.g.controller.pos;
    if (!this.g.challenge.open && Math.hypot(p.x - b.clue.x, p.z - b.clue.z) < 3.2 && Math.abs(p.y - b.y) < 6) this.foundPiece(b.clue);
  }
}

export { STICKERS, STICKER, SETS, RARITY, HATS, HAT, CHAPTERS };
