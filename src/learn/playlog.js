// The play log: a plain diary of what a kid did and what happened to them, so a parent (and whoever tunes the game)
// can see where it didn't work for them: lines cut off, walking away mid-sentence, tapping through talk, steps they
// were stuck on, stretches where they stopped playing, activities they quit. Stored in the save (learner.s.diary), so
// it goes along with the family backup. Read by ui/profiles.js (Play log) and tools/playlog.mjs, via playlog-report.js.
import { on } from '../game/events.js';
import { stageOf } from './stage.js';

const MAX = 3000, cut = (s, n = 90) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

export class PlayLog {
  constructor(g) {
    this.g = g; this.taps = 0; this.steps = new Map(); this.awayAt = 0; this.started = null; this.talk = null; this.story = null; this.lastLead = ''; this.qStart = {};
    this.hookVoice(); this.hookDialogue(); this.hookActivities(); this.hookStory();
    on('quest', (d) => this.onQuest(d));
    on('death', () => this.add('die', { at: this.where() }));
    // taps and keys while someone is talking (a kid trying to hurry the talk along)
    const tap = (e) => { this.inputT = performance.now(); if (e.repeat) return; const g = this.g; if (g.voice?.speaking && (g.dialogue?.npc || g.sparkUI?.showing)) this.taps++; };
    addEventListener('pointerdown', tap, true); addEventListener('keydown', tap, true);
    setInterval(() => this.tick(), 1000);
  }

  get list() { const L = this.g.learner; if (!L || !this.g.profile) return null; return (L.s.diary ||= []); }
  add(k, o = {}) {
    const d = this.list; if (!d) return null;
    const e = { t: Date.now(), k, ...o }; d.push(e);
    if (d.length > MAX) d.splice(0, d.length - MAX);
    return e;
  }
  who(id) { if (id === 'skye') return 'Skye'; const n = this.g.npcs?.list.find((x) => x.def.id === id); return n ? n.def.name : id; }
  qt(id) { return this.g.quests?.def(id)?.title || id; }
  where() {
    const g = this.g;
    if (g.dialogue?.npc) return `talking with ${g.dialogue.npc.def.name}`;
    if (g.sparkUI?.showing) return 'the storybook';
    if (g.workshop?.active) return `an activity (${g.workshop._pl?.a || 'workshop'})`;
    if (g.counter?.active) return 'Hollis’s stall';
    if (g.challenge?.open) return 'question cards';
    if (g.ui?.modalOpen) return 'a menu or sign';
    if (g.hud?.mapOpen) return 'the map';
    if (g.room) return 'indoors';
    return 'walking around';
  }

  // ------------------------------------------------------------------ hooks
  hookVoice() {
    const v = this.g.voice; if (!v) return;
    const say = v.say.bind(v);
    v.say = async (text, speaker = 'skye', opts = {}) => {
      if (!text || !v.enabled) return say(text, speaker, opts);
      // r: said because the kid just did something (hover-to-hear, a tap on a toy, a snack): their play, not talk at them
      const kid = opts.hover || (performance.now() - (this.inputT || -1e9) < 800 && String(text).trim().split(/\s+/).length <= 4);   // a short reaction right after a tap
      const e = this.add('say', { w: this.who(speaker), x: cut(text), ...(kid ? { r: 1 } : {}) }), t0 = performance.now();
      const p = say(text, speaker, opts), tok = v.token;
      await p;
      if (e) { e.h = Math.round(performance.now() - t0); if (v.token !== tok) e.c = 1; }   // a newer line or a stop() took the voice: cut off
      return p;
    };
  }
  hookDialogue() {
    const D = this.g.dialogue; if (!D) return;
    const open = D.open.bind(D), close = D.close.bind(D), offer = D.offer.bind(D);
    D.open = (npc) => { this.endTalk(); this.taps = 0; this.talk = { id: npc.def.id, t: Date.now(), e: this.add('talk', { w: npc.def.name }) }; return open(npc); };
    D.close = () => { const early = !!(D.npc && this.g.voice?.speaking === D.npc.def.id); const r = close(); this.endTalk(early); return r; };
    D.offer = (q) => { this.add('offer', { q: q.id, qt: q.title }); return offer(q); };
  }
  endTalk(early = false) {
    const T = this.talk; if (!T) return; this.talk = null;
    if (T.e) { T.e.s = Math.round((Date.now() - T.t) / 1000); if (early) T.e.early = 1; if (this.taps) T.e.tp = this.taps; }
    this.taps = 0;
  }
  hookActivities() {
    const g = this.g;
    for (const [obj, name] of [[g.workshop, null], [g.counter, 'counter']]) {
      if (!obj) continue;
      const start = obj.start.bind(obj), finish = obj.finish.bind(obj);
      obj.start = (o = {}) => { obj._pl = { t: Date.now(), a: name || o.kind }; this.add('acts', { a: name || o.kind }); return start(o); };
      obj.finish = (complete) => { const s = obj._pl; obj._pl = null; if (s) this.add('act', { a: s.a, ok: complete ? 1 : 0, s: Math.round((Date.now() - s.t) / 1000), n: obj.done ?? obj.served ?? 0 }); return finish(complete); };
    }
    const C = g.challenge;
    if (C) {
      const start = C.start.bind(C), close = C.close.bind(C);
      C.start = (o = {}) => { C._pl = Date.now(); return start(o); };
      C.close = (finished) => { if (C._pl) this.add('card', { ok: finished ? 1 : 0, s: Math.round((Date.now() - C._pl) / 1000), src: C.source || '' }); C._pl = null; return close(finished); };
    }
    const G = g.guide;
    if (G?.go) { const go = G.go.bind(G); G.go = (n, o) => { const x = cut(n?.text, 70); if (x && x !== this.lastLead) { this.lastLead = x; this.add('lead', { x }); } this.leadT = Date.now(); return go(n, o); }; }
  }
  hookStory() {
    const S = this.g.sparkUI; if (!S) return;
    const close = S.close.bind(S);
    S.close = (after) => { if (this.story) { const s = this.story; this.story = null; this.add('storyx', { ch: s.ch, s: Math.round((Date.now() - s.t) / 1000), ...(this.taps ? { tp: this.taps } : {}) }); this.taps = 0; } return close(after); };
  }

  onQuest(d) {
    const Q = this.g.quests, s = Q.state[d.id];
    if (d.status === 'started') { this.qStart[d.id] = Date.now(); this.add('yes', { q: d.id, qt: this.qt(d.id) }); this.steps.set(d.id, { step: 0, t: Date.now(), act: 0, warned: 0 }); }
    else if (d.status === 'step') {
      const was = this.steps.get(d.id), st = Q.curStep(d.id);
      this.add('step', { q: d.id, qt: this.qt(d.id), n: s?.step, ...(was ? { s: Math.round((Date.now() - was.t) / 1000) } : {}), x: cut(st?.text, 70) });
      this.steps.set(d.id, { step: s?.step, t: Date.now(), act: 0, warned: 0 });
    } else if (d.status === 'done') {
      const st = this.qStart[d.id]; this.add('qd', { q: d.id, qt: this.qt(d.id), ...(st ? { m: Math.round((Date.now() - st) / 60000) } : {}) }); this.steps.delete(d.id);
    }
  }
  declined(q) { this.add('no', { q: q.id, qt: q.title }); }

  // ------------------------------------------------------------------ every second
  tick() {
    const g = this.g;
    if (!g.started || !g.profile || !g.learner) return;
    if (this.started !== g.profile.id) {
      this.started = g.profile.id;
      this.add('start', { st: stageOf(g.profile).label, n: g.profile.name });
      for (const id of g.quests.active()) this.steps.set(id, { step: g.quests.state[id].step, t: Date.now(), act: 0, warned: 0 });
    }
    if (g.sparkUI?.showing && !this.story) { this.story = { t: Date.now(), ch: g.learner.s.spark?.story?.ch ?? 0 }; this.add('story', { ch: this.story.ch }); this.taps = 0; }
    const idle = document.hidden ? 1e9 : performance.now() - (g._lastInput || 0);
    // stopped playing: two minutes with no input (or the tab hidden); logged once they come back, with what was on screen
    if (idle > 120000 && !this.awayAt) { this.awayAt = Date.now() - Math.min(idle, 120000); this.awayWhere = this.where(); }
    if (idle < 5000 && this.awayAt) { const m = Math.round((Date.now() - this.awayAt) / 60000); if (m >= 2) this.add('away', { m, at: this.awayWhere }); this.awayAt = 0; }
    // stuck: a quest step with 4 (then 10) minutes of real play and no progress
    if (idle < 60000) for (const id of g.quests.active()) {
      const s = this.steps.get(id) || { step: g.quests.state[id].step, t: Date.now(), act: 0, warned: 0 };
      if (s.step !== g.quests.state[id].step) { s.step = g.quests.state[id].step; s.act = 0; s.warned = 0; s.t = Date.now(); }
      s.act += 1; this.steps.set(id, s);
      const lim = [240, 600][s.warned];
      if (lim && s.act >= lim) { s.warned++; this.add('stuck', { q: id, qt: this.qt(id), x: cut(g.quests.curStep(id)?.text, 70), m: Math.round(s.act / 60), at: this.where(), ...(this.lastLead && this.leadT >= s.t ? { lead: this.lastLead } : {}) }); }
    }
  }
}
