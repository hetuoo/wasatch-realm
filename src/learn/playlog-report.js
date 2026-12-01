// Turns the play log (learner.s.diary, learn/playlog.js) plus the answer log (learner.s.log) into play sessions told in
// plain words: what they did, and the trouble spots (lines cut off, walking away mid-sentence, tapping through talk,
// long talk before they could do anything, steps they were stuck on, stretches away, activities quit, misses in a row).
// No DOM here: the parent dashboard (ui/profiles.js) and tools/playlog.mjs both use it.
import { SKILLS } from './curriculum.js';

const GAP = 15 * 60000;
const clock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const dur = (s) => (s >= 90 ? `${Math.round(s / 60)} min` : `${s} s`);
const q = (s) => `“${s}”`;
const ACT = { counter: 'Hollis’s stall', forge: 'Brann’s forge', bridge: 'the footbridge', orchard: 'Hal’s orchard', runes: 'the rune doors', garden: 'the garden', weather: 'the weather station', museum: 'the museum', council: 'the town council', holidays: 'the holiday calendar', kitchen: 'cooking', rescue: 'Lost and Found' };
const act = (a) => ACT[a] || a || 'an activity';

export function sessions(diary = []) {
  const out = [];
  for (const e of diary) {
    const cur = out[out.length - 1];
    if (!cur || e.k === 'start' || e.t - cur.to > GAP) out.push({ from: e.t, to: e.t, ev: [e] });
    else { cur.ev.push(e); cur.to = e.t; }
  }
  return out;
}

// one session -> { from, to, mins, lines: [{t, text, warn?, dim?}], trouble: [text], good: [text] }
export function tell(sess, answers = [], name = 'They') {
  const lines = [], trouble = [], good = [], ev = sess.ev;
  const L = (t, text, o = {}) => lines.push({ t, text, ...o });
  const cutOff = [], early = [], longTalk = [];
  let taps = 0, run = null;
  const endRun = () => { if (run && (run.n >= 4 || run.ms > 30000)) longTalk.push(run); run = null; };
  for (const e of ev) {
    if (e.k !== 'say' || e.r) endRun();   // the kid doing something ends a run of talk
    switch (e.k) {
      case 'start': L(e.t, `Started playing${e.st ? ` (${e.st})` : ''}.`); break;
      case 'say': {
        if (e.r) { L(e.t, `${e.w}: ${q(e.x)} (after a tap)`, { dim: true }); break; }   // their own play: not talk, and cutting it off is fine
        if (!run) run = { n: 0, ms: 0, who: new Set(), t: e.t };
        run.n++; run.ms += e.h || 0; run.who.add(e.w);
        L(e.t, `${e.w}: ${q(e.x)}${e.c ? ' ✂ cut off' : ''}`, { dim: !e.c, warn: !!e.c });
        if (e.c) cutOff.push(e);
        break;
      }
      case 'talk': {
        const bits = [`Talked with ${e.w}${e.s != null ? ` (${dur(e.s)})` : ''}`];
        if (e.early) { bits.push(`left before ${e.w.split(' ').pop()} finished`); early.push(e); }
        if (e.tp) { bits.push(`tapped ${e.tp} time${e.tp > 1 ? 's' : ''} while they talked`); taps += e.tp; }
        L(e.t, bits.join(' · ') + '.', { warn: !!(e.early || e.tp >= 3) });
        break;
      }
      case 'offer': L(e.t, `Was offered ${q(e.qt)}.`); break;
      case 'yes': L(e.t, `Took the quest ${q(e.qt)}.`); break;
      case 'no': L(e.t, `Said “Not now” to ${q(e.qt)}.`, { warn: true }); trouble.push(`Said “Not now” to ${q(e.qt)}.`); break;
      case 'step': L(e.t, `Did a step of ${q(e.qt)}${e.s ? ` in ${dur(e.s)}` : ''}. Next: ${e.x || 'done'}.`); break;
      case 'qd': L(e.t, `🎉 Finished ${q(e.qt)}${e.m ? ` (${e.m} min)` : ''}.`); good.push(`Finished ${q(e.qt)}.`); break;
      case 'stuck': {
        const t = `Stuck ${e.m} min on ${q(e.x)} (${e.qt})${e.at && e.at !== 'walking around' ? `, in ${e.at}` : ''}${e.lead ? `. Skye was leading to: ${e.lead}` : ''}.`;
        L(e.t, t, { warn: true }); trouble.push(t); break;
      }
      case 'away': { const t = `Stopped playing for ${e.m} min (on screen: ${e.at}).`; L(e.t, t, { warn: true }); trouble.push(t); break; }
      case 'acts': L(e.t, `Started ${act(e.a)}.`); break;
      case 'act': {
        if (e.ok) { L(e.t, `Finished ${act(e.a)} (${dur(e.s)}).`); good.push(`Finished ${act(e.a)}.`); }
        else { const t = `Left ${act(e.a)} before the end (${e.n} done, ${dur(e.s)}).`; L(e.t, t, { warn: true }); trouble.push(t); }
        break;
      }
      case 'card': if (!e.ok) { const t = `Closed question cards from ${e.src || 'someone'} before finishing (${dur(e.s)}).`; L(e.t, t, { warn: true }); trouble.push(t); } else L(e.t, `Answered question cards from ${e.src || 'someone'} (${dur(e.s)}).`); break;
      case 'story': L(e.t, `Storybook opened (chapter ${(e.ch || 0) + 1}).`); break;
      case 'storyx': { if (e.tp) taps += e.tp; L(e.t, `Storybook closed after ${dur(e.s)}${e.tp ? ` · tapped ${e.tp} times while it read` : ''}.`, { warn: e.tp >= 3 }); break; }
      case 'lead': L(e.t, `Skye led the way: ${e.x}`, { dim: true }); break;
      case 'die': { const t = `Got knocked out (${e.at || 'outside'}).`; L(e.t, t, { warn: true }); trouble.push(t); break; }
      default: break;
    }
  }
  endRun();
  // answers given during the session: right first try, and 3+ misses in a row on one skill
  const ans = answers.filter((a) => a.t >= sess.from - 60000 && a.t <= sess.to + 60000);
  if (ans.length) {
    const ok = ans.filter((a) => a.ok).length;
    good.push(`Answered ${ans.length} question${ans.length > 1 ? 's' : ''}, ${ok} right on the first try.`);
    let streak = 0, last = null;
    for (const a of ans) {
      if (!a.ok && a.sk === last) streak++; else streak = a.ok ? 0 : 1;
      last = a.sk;
      if (streak === 3) trouble.push(`Missed 3 in a row on ${SKILLS[a.sk]?.name || a.sk}.`);
    }
    const rushed = ans.filter((a) => a.r).length;
    if (rushed >= 3) trouble.push(`${rushed} answers were picked in under 1.5 s (guessing?).`);
  }
  if (cutOff.length) trouble.unshift(`${cutOff.length} line${cutOff.length > 1 ? 's were' : ' was'} cut off before finishing: ${[...new Set(cutOff.map((e) => `${e.w} ${q(e.x)}`))].slice(0, 3).join('; ')}${cutOff.length > 3 ? '…' : ''}.`);
  if (early.length) trouble.unshift(`Walked away ${early.length} time${early.length > 1 ? 's' : ''} while someone was still talking (${[...new Set(early.map((e) => e.w))].join(', ')}).`);
  if (taps >= 3) trouble.unshift(`Tapped ${taps} times while someone was talking (wanted it to go faster?).`);
  for (const r of longTalk) trouble.push(`Long talk at ${clock(r.t)}: ${r.n} lines in a row (${dur(Math.round(r.ms / 1000))}) from ${[...r.who].join(' and ')} before ${name} could do anything.`);
  const mins = Math.max(1, Math.round((sess.to - sess.from) / 60000));
  return { from: sess.from, to: sess.to, mins, lines, trouble, good };
}

export function playReport(learnerState, { name = 'They', days = 14 } = {}) {
  const diary = learnerState?.diary || [], answers = learnerState?.log || [];
  const since = Date.now() - days * 864e5;
  return sessions(diary.filter((e) => e.t >= since)).reverse().map((s) => tell(s, answers, name));
}

export { clock };
