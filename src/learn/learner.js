// The adaptive engine: one Learner per child profile.
//   - Mastery: 3 first-try correct in a row (no hints) at a level -> level mastered, move up.
//   - Fast placement: in a skill's first 6 problems, every clean correct answer jumps a level.
//   - Step down: 2 first-try misses in a row -> drop a level (never below 0). No fail screens anywhere.
//   - Spaced review: mastered levels come back after 1, 3, 7, 21 days.
//   - Every answer is logged; reports are computed from the log + per-skill state.
import { SKILLS, SUBJECTS, SUBJECT_IDS, skillsOf, startLevel } from './curriculum.js';
import { MATH } from './gen/math.js';
import { READING } from './gen/reading.js';
import { KGEN } from './gen/k.js';
import { MATH2 } from './gen/math2.js';
import { bankGen } from './gen/banks.js';
import { rngFrom } from './gen/util.js';
import { xpForLevel, levelForXp } from '../game/skills.js';
import { emit } from '../game/events.js';
import { band, pref } from './stage.js';

const GENS = { ...MATH, ...READING, ...KGEN, ...MATH2 };
const DAY = 86400000;
const REVIEW_GAPS = [1, 3, 7, 21];
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

export function generator(skill, level) {
  return GENS[skill]?.[level] || bankGen(skill, level);
}

export function generate(skill, level, seed = (Math.random() * 2 ** 31) | 0) {
  const g = generator(skill, level);
  if (!g) throw new Error(`no generator for ${skill} L${level}`);
  const r = rngFrom(seed);
  const it = g(r);
  const lv = SKILLS[skill].levels[level];
  return { ...it, skill, level, seed, subject: SKILLS[skill].subject, std: lv.std, grade: lv.g, levelDesc: lv.desc };
}

export class Learner {
  constructor(profile) {
    this.profile = profile; // { id, name, grade, settings }
    this.s = { skills: {}, xp: {}, log: [], daily: {}, codex: [], journal: {}, markers: [], recent: [] };
    for (const s of SUBJECT_IDS) this.s.xp[s] = 0;
  }
  get grade() { return this.profile.grade ?? 2; }

  sk(id) {
    let st = this.s.skills[id];
    if (!st) {
      st = this.s.skills[id] = { lvl: startLevel(id, this.grade), streak: 0, miss: 0, n: 0, ok: 0, last: 0, mastered: {}, review: {}, hist: [] };
    }
    // never practice below the child's band (a teen who never touched this skill starts at their level)
    const lv = SKILLS[id].levels, lo = this.band.lo;
    if (lv[st.lvl].g < lo && !st.n) { const i = lv.findIndex((l) => l.g >= lo); if (i > st.lvl) st.lvl = i; }
    return st;
  }

  // ---------------------------------------------------------------- the child's band (grade-appropriate content)
  get band() { return band(this.profile); }
  // a skill belongs to this child if any of its levels sits in their band
  inBand(id) {
    if (id.startsWith('k.') && this.grade >= 2) return false;   // the picture-and-sound skills are for pre-readers
    const { lo, hi } = this.band; return SKILLS[id].levels.some((l) => l.g >= lo && l.g <= hi);
  }
  levelInBand(id, level) { const { lo, hi } = this.band, g = SKILLS[id].levels[level]?.g; return g != null && g >= lo - 0.2 && g <= hi + 0.2; }
  // swap skills that don't fit this child for ones that do, keeping the subject (and the job's role if possible)
  fit(ids, subject, role) {
    const ok = ids.filter((id) => SKILLS[id] && this.inBand(id));
    if (ok.length) return ok;
    const same = skillsOf(subject).filter((id) => this.inBand(id));
    const roled = role ? same.filter((id) => SKILLS[id].roles.includes(role)) : [];
    return roled.length ? roled : same.length ? same : ids;
  }

  // ---------------------------------------------------------------- choose
  maxLevel(id) { return SKILLS[id].levels.length - 1; }
  tooAdvanced(id) { const st = this.sk(id); return SKILLS[id].levels[st.lvl].g > this.grade + 0.95; }

  pickSkill(subject, ctx = {}) {
    let ids = this.fit(ctx.skills || skillsOf(subject), subject, ctx.role);
    ids = ids.filter((id) => generator(id, this.sk(id).lvl));
    const ready = ids.filter((id) => !this.tooAdvanced(id));
    if (ready.length) ids = ready;
    const now = Date.now();
    const w = ids.map((id) => {
      const st = this.sk(id), def = SKILLS[id];
      let wt = 1;
      if (st.n < 3) wt += 1.5;
      if (this.dueReview(id) !== null) wt += 2;
      wt += Math.min(2, (now - (st.last || 0)) / DAY);
      if (ctx.role && def.roles.includes(ctx.role)) wt *= 2.5;
      if (this.s.recent.slice(-3).includes(id)) wt *= 0.3; // variety
      return wt;
    });
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < ids.length; i++) { r -= w[i]; if (r <= 0) return ids[i]; }
    return ids[0];
  }

  dueReview(id) {
    const st = this.sk(id), now = Date.now();
    let best = null;
    for (const [lv, rv] of Object.entries(st.review)) if (rv.due <= now && +lv < st.lvl) best = +lv;
    return best;
  }

  // next item for a subject (or a fixed skill), adapted to this child
  next(subjectOrSkill, ctx = {}) {
    let skill = SKILLS[subjectOrSkill] ? subjectOrSkill : this.pickSkill(subjectOrSkill, ctx);
    if (!this.inBand(skill)) skill = this.pickSkill(SKILLS[skill].subject, { ...ctx, skills: [skill] });
    const st = this.sk(skill);
    let level = st.lvl;
    const rv = this.dueReview(skill);
    let review = false;
    if (rv !== null && Math.random() < 0.35) { level = rv; review = true; }
    if (ctx.level != null) level = Math.min(ctx.level, this.maxLevel(skill));
    // avoid repeating a passage we just read
    let item = null;
    for (let tries = 0; tries < 6; tries++) {
      item = generate(skill, level);
      const key = item.visual?.type === 'passage' ? 'p:' + item.visual.id + item.prompt : item.prompt;
      if (!this.s.recent.includes(key)) { this.s.recent.push(key); break; }
    }
    this.s.recent.push(skill);
    if (this.s.recent.length > 40) this.s.recent.splice(0, this.s.recent.length - 40);
    item.review = review;
    return item;
  }

  // ---------------------------------------------------------------- record
  // res: { firstTry: bool, attempts, hints, ms, ctx }
  record(item, res) {
    try { globalThis.game?.projects?.work(res); } catch {}   // town projects: right-first-try answers are days of work
    const st = this.sk(item.skill);
    const clean = res.firstTry && !res.hints && !res.rushed;   // a rushed (guessed) answer doesn't build mastery
    const now = Date.now();
    st.n++; st.last = now;
    if (res.firstTry) st.ok++;
    st.hist.push(clean ? 1 : res.firstTry ? 0.5 : 0);
    if (st.hist.length > 12) st.hist.shift();
    const out = { xp: 0, leveled: false, dropped: false, mastered: null };

    if (item.review) {
      const rv = st.review[item.level];
      if (rv) {
        if (clean) { rv.step = Math.min(rv.step + 1, REVIEW_GAPS.length - 1); rv.due = now + REVIEW_GAPS[rv.step] * DAY; }
        else { rv.step = 0; rv.due = now + DAY; }
      }
    } else if (item.level === st.lvl) {
      if (clean) {
        st.streak++; st.miss = 0;
        const placing = st.n <= 6 && st.lvl < this.maxLevel(item.skill);
        if (st.streak >= 3 || placing) {
          st.mastered[st.lvl] = now;
          st.review[st.lvl] = { step: 0, due: now + REVIEW_GAPS[0] * DAY };
          out.mastered = st.lvl;
          if (st.lvl < this.maxLevel(item.skill)) { st.lvl++; out.leveled = true; }
          st.streak = 0;
        }
      } else if (!res.firstTry) {
        st.streak = 0; st.miss++;
        if (st.miss >= 2 && st.lvl > 0) { st.lvl--; st.miss = 0; out.dropped = true; }
      } else { st.streak = 0; } // right on the first try but used a hint: no streak, no penalty
    }

    // XP: generous for clean answers, still something for finishing with help
    const base = 30 + item.level * 8;
    out.xp = Math.round(base * (clean ? 1 : res.firstTry ? 0.6 : res.hints >= 3 ? 0.25 : 0.4));
    const subj = item.subject;
    const before = this.pathLevel(subj);
    this.s.xp[subj] += out.xp;
    const after = this.pathLevel(subj);
    out.pathLevel = after;
    if (after > before) out.pathUp = after;

    // daily trail
    const d = this.day();
    if (res.firstTry) d.c[subj] = (d.c[subj] || 0) + 1;
    d.n++;
    d.ms += res.ms || 0;

    this.s.log.push({ t: now, sk: item.skill, lv: item.level, ok: res.firstTry ? 1 : 0, h: res.hints || 0, a: res.attempts || 1, ms: Math.round(res.ms || 0), c: res.ctx || '', rv: item.review ? 1 : 0, ...(res.rushed ? { r: 1 } : {}), ...(res.act ? { d: res.act } : {}), ...(res.proof != null ? { pf: res.proof } : {}) });
    if (this.s.log.length > 4000) this.s.log.splice(0, this.s.log.length - 4000);
    emit('learn', { item, res, out, subject: subj });
    return out;
  }

  pathLevel(subject) { return levelForXp(this.s.xp[subject] || 0); }
  pathProgress(subject) {
    const l = this.pathLevel(subject);
    const a = xpForLevel(l), b = xpForLevel(l + 1);
    return l >= 99 ? 1 : ((this.s.xp[subject] || 0) - a) / (b - a);
  }
  get scholarLevel() { return Math.floor(SUBJECT_IDS.reduce((a, s) => a + this.pathLevel(s), 0) / SUBJECT_IDS.length); }

  // ---------------------------------------------------------------- daily trail
  day() {
    const k = today();
    if (this.s.daily.key !== k) this.s.daily = { key: k, c: {}, n: 0, ms: 0, chest: false };
    return this.s.daily;
  }
  dailyGoal() { return +pref(this.profile, 'dailyPerSubject') || 4; }
  trail() {
    const d = this.day(), goal = this.dailyGoal();
    return SUBJECT_IDS.map((s) => ({ subject: s, done: Math.min(goal, d.c[s] || 0), goal }));
  }
  trailComplete() { return this.trail().every((t) => t.done >= t.goal); }

  // ---------------------------------------------------------------- reports (parent view)
  skillReport(id) {
    const st = this.sk(id), def = SKILLS[id];
    const recent = this.s.log.filter((l) => l.sk === id).slice(-20);
    const acc = recent.length ? recent.reduce((a, l) => a + l.ok, 0) / recent.length : null;
    return {
      id, name: def.name, icon: def.icon, subject: def.subject, level: st.lvl, levels: def.levels.length,
      desc: def.levels[st.lvl].desc, std: def.levels[st.lvl].std, grade: def.levels[st.lvl].g,
      mastered: Object.keys(st.mastered).map(Number), n: st.n, acc, struggling: recent.length >= 6 && acc < 0.5,
      started: st.n > 0,
    };
  }
  // share of the grade's standard-levels mastered, per subject
  gradeProgress(subject, grade) {
    let total = 0, done = 0;
    for (const id of skillsOf(subject)) {
      const st = this.sk(id);
      SKILLS[id].levels.forEach((l, i) => {
        if (Math.floor(l.g) !== grade) return;
        total++;
        if (st.mastered[i]) done++;
      });
    }
    return total ? done / total : 0;
  }
  weekStats() {
    const since = Date.now() - 7 * DAY;
    const L = this.s.log.filter((l) => l.t >= since);
    const bySubj = {};
    for (const l of L) {
      const s = SKILLS[l.sk]?.subject;
      if (!s) continue;
      const b = (bySubj[s] ||= { n: 0, ok: 0, ms: 0 });
      b.n++; b.ok += l.ok; b.ms += l.ms;
    }
    const days = new Set(L.map((l) => new Date(l.t).toDateString())).size;
    return { n: L.length, ok: L.reduce((a, l) => a + l.ok, 0), ms: L.reduce((a, l) => a + l.ms, 0), days, bySubj };
  }

  toJSON() { return this.s; }
  load(o) {
    if (!o) return;
    this.s = { ...this.s, ...o };
    for (const s of SUBJECT_IDS) if (this.s.xp[s] == null) this.s.xp[s] = 0;
  }
}

export { SUBJECTS };
