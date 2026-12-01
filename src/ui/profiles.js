import { levelOf } from '../game/rider.js';
import { reportHTML, reportText } from './report.js';
import { familyCode, lastBackup, backupNow, restore } from '../net/backup.js';
import { Learner } from '../learn/learner.js';
import { SUBJECTS, SUBJECT_IDS, SKILLS, skillsOf } from '../learn/curriculum.js';
import { playReport, clock } from '../learn/playlog-report.js';
import { rankOf } from '../learn/world.js';
import { PASSAGES } from '../learn/data/passages.js';
import { STAGES, stageOf, pref, grownUp } from '../learn/stage.js';
import { RIDES } from '../game/vehicles.js';
import { PUBLIC } from '../game/ai.js';
import { portrait } from './stage3d.js';
import { openCreator } from './creator.js';

// v2 profiles / v4 saves: the fresh start before going live (2026-11-26). Older players are cleared on first load.
const KEY = 'wasatch-profiles-v2', PIN = 'wasatch-parent-pin';
export const SAVE_PREFIX = 'wasatch-realm-save-v4:';
const OLD = ['wasatch-profiles', 'wasatch-realm-save-v2', 'wasatch-realm-save-v1'], OLD_PREFIX = ['wasatch-realm-save-v3:'];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ls = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};


export function gradeLabel(g) { return g === 0 ? 'Kindergarten' : `Grade ${g}`; }

export class Profiles {
  constructor() {
    this.clearOld();
    this.list = ls.get(KEY) || [];
    this.migrate();
  }
  clearOld() {
    try {
      for (const k of OLD) localStorage.removeItem(k);
      for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && OLD_PREFIX.some((p) => k.startsWith(p))) localStorage.removeItem(k); }
    } catch {}
  }
  migrate() {
    // v2: reading support, Skye's guidance and the daily goal follow the child's stage unless a parent changed them,
    // so drop the old fixed defaults that every profile used to be created with
    let changed = false;
    for (const p of this.list) {
      const S = p.settings ||= {};
      if (S.v >= 2) continue;
      const young = (p.age ?? 8) <= 9;
      if (S.readAloud === young) delete S.readAloud;
      if (S.readMode === (young ? 'along' : 'self')) delete S.readMode;
      if (S.proof === true) delete S.proof;
      if (S.dailyPerSubject === 4) delete S.dailyPerSubject;
      if (S.guide === 'gentle') delete S.guide;
      S.v = 2; changed = true;
    }
    if (changed) this.persist();
  }
  persist() { ls.set(KEY, this.list); }
  get(id) { return this.list.find((p) => p.id === id); }
  create({ name, age, grade, outfit, role }) {
    if (role === 'parent') { age = 35; grade = 8; }
    const young = age <= 9;
    const p = {
      id: Math.random().toString(36).slice(2, 10), name: name.slice(0, 20) || 'Adventurer', age, grade, outfit, created: Date.now(),
      settings: { gentle: young, aiChat: true, voices: true, breakMinutes: 20, v: 2 },   // everything else follows the stage (learn/stage.js)
      unlocks: {},   // rides unlocked by real-life milestones (id -> when a parent confirmed it)
      rideColors: {},
    };
    if (role === 'parent') { p.role = 'parent'; p.unlocks.tacoma = Date.now(); p.settings.studyMode = 'off'; }
    this.list.push(p); this.persist();
    return p;
  }
  update(p) { const i = this.list.findIndex((x) => x.id === p.id); if (i >= 0) { this.list[i] = p; this.persist(); } }
  remove(id) { this.list = this.list.filter((p) => p.id !== id); this.persist(); ls.del(SAVE_PREFIX + id); }
  readSave(id) { return ls.get(SAVE_PREFIX + id); }
  writeSave(id, data, restoring = false) { ls.set(SAVE_PREFIX + id, restoring ? data : { ...data, savedAt: Date.now() }); }   // savedAt: newest wins in backups
  learnerFor(p) { const L = new Learner(p); L.load(this.readSave(p.id)?.learner); return L; }

  // --- parent PIN (stored as a SHA-256 hash; it keeps kids out, it is not real security)
  async hash(pin) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('wasatch:' + pin));
    return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  hasPin() { return !!ls.get(PIN); }
  async setPin(pin) { ls.set(PIN, await this.hash(pin)); }
  async checkPin(pin) { return ls.get(PIN) === (await this.hash(pin)); }
}

// ------------------------------------------------------------------ profile picker (title screen)
export function renderPicker(el, profiles, { onPick, onNew, onEdit }) {
  const kids = profiles.list.filter((p) => p.role !== 'parent'), grown = profiles.list.filter((p) => p.role === 'parent');
  const card = (p) => {
    const L = grownUp(p) ? null : profiles.learnerFor(p);
    const rides = RIDES.filter((r) => p.unlocks?.[r.id] && r.built).map((r) => r.icon).join('');
    const sv = profiles.readSave(p.id), lvl = sv?.player ? '' : '<i class="pc-new">NEW</i>';
    return `<div class="pcard ${p.role === 'parent' ? 'grown' : ''}" data-id="${p.id}" tabindex="-1">
      <button class="pc-play" data-id="${p.id}" data-say="Play as ${esc(p.name)}"><span class="pav"><img alt="" src="${portrait(p.outfit || {}, p.role === 'parent')}"></span>
      <span class="pname">${esc(p.name)}</span>
      <span class="pmeta">${p.role === 'parent' ? '👪 Grown-up' : grownUp(p) ? '🧭 Adventurer' : `${gradeLabel(p.grade)} · Scholar ${L.scholarLevel}`}</span>
      ${L && !grownUp(p) ? (() => { const tr = L.trail(), dn = tr.reduce((a, t) => a + Math.min(t.done, t.goal), 0), of = tr.reduce((a, t) => a + t.goal, 0); return `<span class="pschool ${dn >= of ? 'done' : ''}">${dn >= of ? '🏕 School done today' : `📚 School today ${dn}/${of}`}</span>`; })() : ''}
      ${rides ? `<span class="prides">${rides}</span>` : ''}${lvl}<span class="pgo">▶ Play</span></button>
      <button class="pc-edit" data-edit="${p.id}" title="Change look" data-say="Change look">✏️</button></div>`;
  };
  el.innerHTML = `<div class="plist">${kids.map(card).join('')}${grown.map(card).join('')}
    <button class="pcard new" id="pnew" data-say="New player"><span class="pav plus">＋</span><span class="pname">New player</span><span class="pmeta">Make your adventurer</span></button></div>`;
  el.querySelectorAll('.pc-play').forEach((b) => (b.onclick = () => onPick(profiles.get(b.dataset.id))));
  el.querySelectorAll('.pc-edit').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); onEdit?.(profiles.get(b.dataset.edit)); }));
  el.querySelector('#pnew').onclick = onNew;
}

// ------------------------------------------------------------------ parent dashboard
function pct(x) { return `${Math.round((x || 0) * 100)}%`; }
function mins(ms) { return Math.round(ms / 60000); }

export function plainSummary(p, L) {
  const reps = Object.keys(SKILLS).map((id) => L.skillReport(id)).filter((r) => r.started);
  if (!reps.length) return `${p.name} hasn’t answered any questions yet. The learning starts as soon as they talk to Wren outside Provo, read a notice board, or study an animal with Q.`;
  const strong = reps.filter((r) => r.acc != null && r.acc >= 0.8 && r.n >= 5).sort((a, b) => b.level - a.level).slice(0, 3);
  const weak = reps.filter((r) => r.struggling).slice(0, 3);
  const w = L.weekStats();
  const quiet = SUBJECT_IDS.filter((s) => !w.bySubj[s]);
  const parts = [];
  parts.push(`This week ${p.name} answered ${w.n} questions on ${w.days} day${w.days === 1 ? '' : 's'} (about ${mins(w.ms)} minutes of problem time), getting ${w.n ? pct(w.ok / w.n) : '0%'} right on the first try.`);
  if (strong.length) parts.push(`Going well: ${strong.map((r) => `${r.name.toLowerCase()} (now on "${r.desc}")`).join('; ')}.`);
  if (weak.length) parts.push(`Needs some help: ${weak.map((r) => `${r.name.toLowerCase()} ("${r.desc}", ${r.std.join(', ')})`).join('; ')}. The game has already stepped these down a level and adds hints; a few minutes together with real objects (coins, a clock, a ruler) would help too.`);
  if (quiet.length) parts.push(`No ${quiet.map((s) => SUBJECTS[s].school.toLowerCase()).join(' or ')} this week. The notice boards in each town always offer those subjects first when they’re behind.`);
  return parts.join(' ');
}

// The play log: each play session in plain words, trouble spots first (learn/playlog.js, learn/playlog-report.js)
export function playHTML(p, L) {
  const S = playReport(L.s, { name: p.name, days: 14 });
  if (!S.length) return `<h3>📝 Play log</h3><p class="dfoot" style="margin-top:0">Nothing logged yet. Every play session shows up here: what ${esc(p.name)} did, and where the game didn’t work for them (lines cut off, walking away mid-sentence, stuck on a step, stopping to play).</p>`;
  const day = (t) => { const d = new Date(t), n = new Date(); const y = new Date(n - 864e5); return d.toDateString() === n.toDateString() ? 'Today' : d.toDateString() === y.toDateString() ? 'Yesterday' : d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }); };
  const one = (s, i) => `<details class="plog" ${i === 0 ? 'open' : ''}><summary><b>${day(s.from)}, ${clock(s.from)}–${clock(s.to)}</b> · ${s.mins} min ·
      ${s.trouble.length ? `<span class="st warn">${s.trouble.length} trouble spot${s.trouble.length > 1 ? 's' : ''}</span>` : '<span class="st done">went smoothly</span>'}</summary>
    ${s.trouble.length ? `<ul class="ptrouble">${s.trouble.map((t) => `<li>⚠️ ${esc(t)}</li>`).join('')}</ul>` : ''}
    ${s.good.length ? `<ul class="pgood">${s.good.map((t) => `<li>✔ ${esc(t)}</li>`).join('')}</ul>` : ''}
    <details class="pall"><summary>Everything that happened (${s.lines.length})</summary><table class="dtable log">${s.lines.map((l) => `<tr class="${l.warn ? 'pw' : l.dim ? 'pd' : ''}"><td>${clock(l.t)}</td><td>${esc(l.text)}</td></tr>`).join('')}</table></details>
  </details>`;
  return `<h3>📝 Play log</h3><p class="dfoot" style="margin-top:0">The last two weeks of play, newest first. ⚠️ marks the spots where the game didn’t work well for ${esc(p.name)}: tell Claude about them and they get fixed.</p>
    <style>.plog{margin:6px 0;padding:6px 10px;border:1px solid #0002;border-radius:8px}.plog summary{cursor:pointer}.ptrouble,.pgood{margin:6px 0 4px 18px;padding:0}.ptrouble li{color:#b5461f}.pgood li{color:#2f7a3f}.pall{margin-top:4px}.dtable tr.pw td{color:#b5461f}.dtable tr.pd td{opacity:.6}</style>
    ${S.slice(0, 12).map(one).join('')}`;
}

// Learning by doing: how each hands-on activity is going (answers tagged with the activity they came from)
const ACTS = {
  counter: ['🪙', 'Hollis’s stall', 'counting money, making change'], forge: ['⚒️', 'Brann’s forge', 'multiplying and dividing'],
  bridge: ['🌉', 'The footbridge', 'place value, measuring'], orchard: ['🌳', 'Hal’s orchard', 'arrays, area, perimeter'],
  runes: ['🔮', 'The rune doors', 'letters, sounds, spelling, word parts'], note: ['📜', 'Notes to act on', 'reading for meaning'],
  clue: ['🗺️', 'Treasure riddles', 'Utah places, inference'], rescue: ['🐾', 'Lost and Found', 'where animals live'],
  garden: ['🌱', 'Sun and shade garden', 'experiments, measuring'], weather: ['📈', 'Weather station', 'graphs, reading a thermometer'],
  map: ['🧭', 'Map challenges', 'directions, grids'], museum: ['🏛️', 'Museum timeline', 'Utah history in order'], council: ['🗳️', 'Town council', 'needs, wants, trade-offs'],
};
export function doingHTML(L) {
  const by = {};
  for (const l of L.s.log) if (l.d) (by[l.d] ||= []).push(l);
  const rows = Object.entries(by).sort((a, b) => b[1].at(-1).t - a[1].at(-1).t).map(([k, ls]) => {
    const A = ACTS[k] || ['✨', k, ''], ok = ls.filter((l) => l.ok).length, wk = ls.filter((l) => l.t > Date.now() - 7 * 864e5).length;
    const helped = ls.filter((l) => l.h >= 3).length;
    return `<tr><td>${A[0]}</td><td><b>${esc(A[1])}</b><br><small>${esc(A[2])}</small></td><td>${ls.length}</td><td>${pct(ok / ls.length)}</td><td>${wk}</td><td>${helped ? `${helped} with Skye’s help` : '—'}</td><td><small>${new Date(ls.at(-1).t).toLocaleDateString([], { month: 'short', day: 'numeric' })}</small></td></tr>`;
  }).join('');
  if (!rows) return `<h3>🛠️ Learning by doing</h3><p class="dfoot" style="margin-top:0">Nothing hands-on yet. Try Hollis’s stall, Brann’s forge, Ingrid’s rune doors or Juniper’s Lost and Found.</p>`;
  return `<h3>🛠️ Learning by doing</h3><p class="dfoot" style="margin-top:0">School work done with their hands in the world, not on question cards. Same skills, same standards.</p>
    <table class="dtable"><tr><th></th><th>Activity</th><th>Answers</th><th>Right first try</th><th>This week</th><th>Worked through</th><th>Last</th></tr>${rows}</table>`;
}

export function renderDashboard(el, profiles, { onClose, onChanged }) {
  let sel = profiles.list[0]?.id, wk = 0;
  const draw = () => {
    const p = profiles.get(sel);
    if (!p) { el.innerHTML = `<div class="dash"><div class="dhead"><h2>Parent dashboard</h2><button class="x">✕</button></div><p>No players yet. Create one on the title screen.</p></div>`; el.querySelector('.x').onclick = onClose; return; }
    const L = profiles.learnerFor(p);
    const w = L.weekStats();
    const subjCards = SUBJECT_IDS.map((s) => {
      const S = SUBJECTS[s], lvl = L.pathLevel(s), b = w.bySubj[s] || { n: 0, ok: 0, ms: 0 };
      return `<div class="dsub" style="--subj:${S.color}">
        <div class="dst">${S.icon} <b>${S.school}</b> <span>in game: ${S.path} ${lvl} · ${rankOf(lvl)}</span></div>
        <div class="dbar"><label>Grade 2 standards</label><i style="width:${pct(L.gradeProgress(s, 2))}"></i><em>${pct(L.gradeProgress(s, 2))}</em></div>
        <div class="dbar"><label>Grade 3 standards</label><i style="width:${pct(L.gradeProgress(s, 3))}"></i><em>${pct(L.gradeProgress(s, 3))}</em></div>
        <div class="dwk">This week: ${b.n} questions · ${b.n ? pct(b.ok / b.n) : '—'} first try · ${mins(b.ms)} min</div>
      </div>`;
    }).join('');
    const rows = SUBJECT_IDS.flatMap((s) => skillsOf(s).map((id) => {
      const r = L.skillReport(id);
      const status = !r.started ? '<span class="st new">Not started</span>' : r.struggling ? '<span class="st warn">Needs help</span>' : r.level >= r.levels - 1 && r.mastered.includes(r.level) ? '<span class="st done">Mastered</span>' : '<span class="st go">Practicing</span>';
      return `<tr><td>${SUBJECTS[s].icon}</td><td><b>${esc(r.name)}</b><br><small>${esc(r.desc)}</small></td><td>${r.level + 1}/${r.levels}</td><td><small>${r.std.join(', ')}</small></td><td>${r.acc == null ? '—' : pct(r.acc)}</td><td>${r.n}</td><td>${status}</td></tr>`;
    })).join('');
    const log = L.s.log.slice(-15).reverse().map((l) => `<tr><td>${new Date(l.t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</td><td>${esc(SKILLS[l.sk]?.name || l.sk)} (L${l.lv + 1})</td><td>${l.ok ? '✔ first try' : `✖ ${l.a} tries`}${l.pf === 1 ? ' 🔍 proved' : l.pf === 0 ? ' · proof needed help' : ''}${l.r ? ' ⚡ rushed' : ''}</td><td>${l.h ? l.h + ' hint' + (l.h > 1 ? 's' : '') : ''}</td><td>${Math.round(l.ms / 1000)}s</td><td><small>${esc(l.c)}</small></td></tr>`).join('');
    const S = p.settings;
    el.innerHTML = `<div class="dash">
      <div class="dhead"><h2>👪 Parent dashboard</h2>
        <div class="dtabs">${profiles.list.map((x) => `<button data-id="${x.id}" class="${x.id === sel ? 'on' : ''}">${x.role === 'parent' ? '👪 ' : ''}${esc(x.name)}</button>`).join('')}<button id="ds-addparent" title="Make a character for yourself">＋ 👪 Parent player</button></div>
        <button class="x">✕</button></div>
      <div class="dbody">
        ${reportHTML(p, L, wk)}
        ${backupHTML()}
        ${ridesHTML(p)}
        <div class="dnote"><b>Summary.</b> ${esc(plainSummary(p, L))}</div>
        ${playHTML(p, L)}
        <div class="dsubs">${subjCards}</div>
        <div class="dmeta">Codex pages read: ${L.s.codex.length}/${PASSAGES.length} · Field journal entries: ${Object.keys(L.s.journal).length} · Daily goal: ${S.dailyPerSubject} correct per subject${(() => { const sp = L.s.spark; return sp ? ` · 🔥 Streak: ${sp.streak.n} days (best ${sp.streak.best || 0}) · Stickers: ${Object.keys(sp.stickers).length} · Skye’s Secret: chapter ${sp.story.ch} of 10, ${sp.story.found.length} feather pieces` : ''; })()}</div>
        ${doingHTML(L)}
        <h3>Skills</h3>
        <table class="dtable"><tr><th></th><th>Skill (current level)</th><th>Level</th><th>Utah standards</th><th>Recent accuracy</th><th>Answered</th><th>Status</th></tr>${rows}</table>
        <h3>Recent answers</h3>
        ${(() => {
          const pf = L.s.log.filter((l) => l.pf != null), rushed = L.s.log.filter((l) => l.r).length, n = L.s.log.length;
          if (!pf.length && !rushed) return '';
          const proved = pf.filter((l) => l.pf === 1).length;
          return `<p class="dfoot" style="margin:4px 0 8px"><b>Close reading:</b> ${pf.length ? `proved ${proved} of ${pf.length} reading answers from the text on the first tap (${Math.round((proved / pf.length) * 100)}%)` : 'no proof questions yet'}.
            ${rushed ? `${rushed} of ${n} answers were rushed (picked within 1.5 s); those don't count toward mastery.` : 'No rushed answers.'}
            ${(L.s.careful || []).length ? `⭐ Careful Reader on ${(L.s.careful || []).length} passage${(L.s.careful || []).length > 1 ? 's' : ''}.` : ''}</p>`;
        })()}
        <table class="dtable log"><tr><th>When</th><th>Skill</th><th>Result</th><th>Hints</th><th>Time</th><th>Where</th></tr>${log || '<tr><td colspan="6">Nothing yet.</td></tr>'}</table>
        <h3>Settings for ${esc(p.name)}</h3>
        <div class="dset">
          ${p.role === 'parent' ? '' : `<label>Age <select id="ds-age">${[4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18].map((a) => `<option value="${a}" ${a === p.age ? 'selected' : ''}>${a === 18 ? '18+' : a}${a === 16 ? ' (adventurer: no school, voice chat)' : ''}</option>`).join('')}</select></label>`}
          <label>School grade <select id="ds-grade">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((g) => `<option value="${g}" ${g === p.grade ? 'selected' : ''}>${gradeLabel(g)}</option>`).join('')}</select></label>
          <label>Reads on their own? <select id="ds-reader"><option value="" ${!S.reader ? 'selected' : ''}>Decide from their grade</option><option value="none" ${S.reader === 'none' ? 'selected' : ''}>Not yet: read everything aloud, picture answers</option></select></label>
          <p class="dfoot" style="margin:2px 0 6px">Right now ${esc(p.name)} plays as: <b>${esc(stageOf(p).label)}</b>. The settings below start from that; anything you change here stays changed.</p>
          <label>Daily goal per subject <select id="ds-goal">${[2, 3, 4, 5, 6, 8, 10].map((n) => `<option ${n === +pref(p, 'dailyPerSubject') ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <label><input type="checkbox" id="ds-read" ${pref(p, 'readAloud') ? 'checked' : ''}> Read questions aloud</label>
          <label>Reading passages <select id="ds-rmode"><option value="listen" ${pref(p, 'readMode') === 'listen' ? 'selected' : ''}>Just listen (Skye reads and turns the pages)</option><option value="along" ${pref(p, 'readMode') === 'along' ? 'selected' : ''}>Listen &amp; read along (words light up)</option><option value="self" ${pref(p, 'readMode') === 'self' ? 'selected' : ''}>Read it myself (words read on tap)</option></select></label>
          <label><input type="checkbox" id="ds-proof" ${pref(p, 'proof') ? 'checked' : ''}> "Prove it": tap the sentence that shows the answer</label>
          ${p.role === 'parent' ? '' : `<label>YouTube on the house TVs <select id="ds-yt">${[['', 'Decide from their age (K/1st: picture tiles only)'], ['tiles', 'Picture tiles only (Bluey, Peppa, songs…)'], ['search', 'Tiles + search (titles filtered)'], ['off', 'Off']].map(([v, l]) => `<option value="${v}" ${(S.ytMode || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`}
          <label><input type="checkbox" id="ds-gentle" ${S.gentle ? 'checked' : ''}> Gentle adventure (fewer animals attack, less damage)</label>
          ${PUBLIC ? '<p class="dfoot" style="margin:2px 0 6px">💬 AI conversations are switched off on this site. Characters and Skye use their written lines.</p><input type="checkbox" id="ds-ai" hidden>' : `<label><input type="checkbox" id="ds-ai" ${S.aiChat ? 'checked' : ''}> Allow AI conversations (characters and Skye)</label>`}
          <label><input type="checkbox" id="ds-voices" ${S.voices !== false ? 'checked' : ''}> Character voices</label>
          <label>Skye\u2019s guidance <select id="ds-guide"><option value="gentle" ${pref(p, 'guide') !== 'focused' ? 'selected' : ''}>Gentle (nudges every few minutes)</option><option value="focused" ${pref(p, 'guide') === 'focused' ? 'selected' : ''}>Focused (keeps them on track)</option></select></label>
          <label><input type="checkbox" id="ds-auto" ${pref(p, 'autoNext') ? 'checked' : ''}> Skye moves on to the next thing by herself (3-second countdown, "Not now" pauses her)</label>
          <label>Skye talks <select id="ds-talk"><option value="chatty" ${pref(p, 'skyeTalk') === 'chatty' ? 'selected' : ''}>a lot (points things out, fun facts)</option><option value="some" ${pref(p, 'skyeTalk') === 'some' ? 'selected' : ''}>sometimes</option><option value="quiet" ${pref(p, 'skyeTalk') === 'quiet' ? 'selected' : ''}>only when it matters (danger, new places)</option></select></label>
          <label>Streak counts <select id="ds-streak"><option value="all" ${S.streakDays !== 'weekdays' ? 'selected' : ''}>every day</option><option value="weekdays" ${S.streakDays === 'weekdays' ? 'selected' : ''}>school days only (weekends never break it)</option></select></label>
          <label>Brain break after <select id="ds-break">${[10, 15, 20, 30, 45].map((n) => `<option value="${n}" ${n === (S.breakMinutes || 20) ? 'selected' : ''}>${n} minutes</option>`).join('')}</select> of learning</label>
        </div>
        ${grownUp(p) ? `<h3>🧭 Adventurer (16+)</h3><p class="dfoot" style="margin-top:0">${esc(p.name)} plays without the school layer. Online they show their own name and can type and use push-to-talk voice (hold Z) with other players 16 and older. Younger players never see their typed messages or hear voice.</p>` : `
        <h3>📚 School before play</h3>
        <p class="dfoot" style="margin-top:0">Everyone plays in one world. Each day ${esc(p.name)} does a little school first: Skye leads from one lesson to the next, and
          rides, gathering, fishing, crafting and shops wait (quests Skye leads to still work, and they can always defend themselves). When today's goal is met,
          the whole realm is free for the rest of the day. They see their progress in the <b>School today</b> card and with <b>P</b> (My progress).
          ${(() => { const tr = L.trail(), dn = tr.reduce((a, t) => a + Math.min(t.done, t.goal), 0), of = tr.reduce((a, t) => a + t.goal, 0), d = L.s.daily || {}; return `Today so far: <b>${dn} of ${of} lessons</b>, ${Math.floor((d.active || 0) / 60000)} learning minutes${d.unlocked ? ', <b>free adventure unlocked</b>' : ''}.`; })()}</p>
        <div class="dset">
          <label>School before play <select id="ds-study">
            <option value="daily" ${(S.studyMode || 'daily') === 'daily' ? 'selected' : ''}>Every day, until today's goal is met</option>
            <option value="schedule" ${S.studyMode === 'schedule' ? 'selected' : ''}>Only during school hours (below)</option>
            <option value="off" ${S.studyMode === 'off' ? 'selected' : ''}>Off (play freely; Skye still guides)</option></select></label>
          <label>School hours <input type="time" id="ds-from" value="${(S.schedule || {}).start || '09:00'}"> to <input type="time" id="ds-to" value="${(S.schedule || {}).end || '11:00'}"></label>
          <label>On ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => `<input type="checkbox" class="ds-day" data-d="${i}" ${((S.schedule || {}).days || [1, 2, 3, 4, 5]).includes(i) ? 'checked' : ''}>${d}`).join(' ')}</label>
          <label><input type="checkbox" id="ds-utrail" ${S.unlockTrail !== false ? 'checked' : ''}> Today's goal includes the Daily Trail (the daily goal per subject above, in all four subjects)</label>
          <label>…and at least <select id="ds-umin">${[0, 15, 30, 45, 60, 90, 120].map((n) => `<option value="${n}" ${n === (S.unlockMinutes ?? 0) ? 'selected' : ''}>${n ? n + ' minutes' : 'no minimum'}</option>`).join('')}</select> of active learning</label>
        </div>`}
        <div class="dbtns"><button id="ds-export">⬇ Export progress (JSON)</button><button id="ds-reset" class="danger">Reset ${esc(p.name)}’s learning</button><button id="ds-del" class="danger">Delete player</button><button id="ds-pin">Change PIN</button><button id="ds-wipe" class="danger">Start over: delete every player</button></div>
        <p class="dfoot">Everything is stored on this device only. Standards: Utah Core (Math 2016 file, ELA May 2023, SEEd June 2023, Social Studies Dec 2022). Grade bars count the skill levels tagged to that grade that have been mastered (3 right in a row, no hints).</p>
      </div></div>`;
    el.querySelector('.x').onclick = onClose;
    el.querySelectorAll('.dtabs button[data-id]').forEach((b) => (b.onclick = () => { sel = b.dataset.id; wk = 0; draw(); }));
    el.querySelector('#bk-now')?.addEventListener('click', async (e) => { e.target.textContent = 'Backing up…'; const r = await backupNow(profiles); e.target.textContent = r.ok ? '✔ Backed up' : 'Failed: ' + (r.why || 'try again'); setTimeout(draw, 1500); });
    el.querySelector('#bk-show')?.addEventListener('click', (e) => { el.querySelector('#bk-code').textContent = familyCode(); e.target.remove(); });
    el.querySelector('#bk-restore')?.addEventListener('click', async () => {
      const code = el.querySelector('#bk-in').value.trim(), msg = el.querySelector('#bk-msg');
      if (!code) { msg.textContent = 'Type the family code from the other computer.'; return; }
      msg.textContent = 'Restoring…';
      const r = await restore(profiles, code);
      msg.textContent = r.ok ? `Restored. ${r.added.length ? `Added: ${r.added.join(', ')}. ` : ''}${r.updated.length ? `Brought up to date: ${r.updated.join(', ')}.` : ''}${!r.added.length && !r.updated.length ? 'Everything here was already up to date.' : ''}` : r.why || 'That didn’t work.';
      if (r.ok) { onChanged?.(); setTimeout(draw, 2500); }
    });
    el.querySelectorAll('[data-week]').forEach((b) => (b.onclick = () => { wk = +b.dataset.week; draw(); }));
    el.querySelectorAll('[data-copy]').forEach((b) => (b.onclick = () => { navigator.clipboard?.writeText(reportText(p, L, wk)).then(() => (b.textContent = '✔ Copied'), () => (b.textContent = 'Copy failed')); }));
    el.querySelector('#ds-addparent').onclick = () => {
      openCreator({ parent: true, onCancel: draw, onDone: (data) => { const np = profiles.create(data); sel = np.id; draw(); onChanged?.(np); } });
    };
    // real-life unlocks: a grown-up confirms the milestone, the ride appears in that player's garage
    el.querySelectorAll('[data-unlock]').forEach((b) => (b.onclick = () => {
      const r = RIDES.find((x) => x.id === b.dataset.unlock);
      if (!confirm(`Did ${p.name} really do this?\n\n${r.icon} ${r.milestone}\n\nThis unlocks the ${r.name} in their garage.`)) return;
      (p.unlocks ||= {})[r.id] = Date.now(); profiles.update(p); onChanged?.(p); draw();
    }));
    el.querySelectorAll('[data-relock]').forEach((b) => (b.onclick = () => {
      if (!confirm('Lock this ride again?')) return;
      delete p.unlocks[b.dataset.relock]; profiles.update(p); onChanged?.(p); draw();
    }));
    const saveSet = () => {
      // a new grade (or reader setting) moves the child to another stage: apply just that, then show the new defaults
      const g = +el.querySelector('#ds-grade').value, rd = el.querySelector('#ds-reader').value || undefined;
      const ag = el.querySelector('#ds-age') ? +el.querySelector('#ds-age').value : p.age;
      if (ag !== p.age) { p.age = ag; profiles.update(p); onChanged?.(p, true); draw(); return; }
      if (g !== p.grade || rd !== p.settings.reader) { p.grade = g; p.settings.reader = rd; profiles.update(p); onChanged?.(p); draw(); return; }
      p.grade = g;
      Object.assign(p.settings, {
        dailyPerSubject: +el.querySelector('#ds-goal').value, readAloud: el.querySelector('#ds-read').checked, readMode: el.querySelector('#ds-rmode').value, proof: el.querySelector('#ds-proof').checked,
        gentle: el.querySelector('#ds-gentle').checked, aiChat: el.querySelector('#ds-ai').checked,
        ytMode: el.querySelector('#ds-yt')?.value || p.settings.ytMode,
        voices: el.querySelector('#ds-voices').checked, guide: el.querySelector('#ds-guide').value, breakMinutes: +el.querySelector('#ds-break').value, autoNext: el.querySelector('#ds-auto').checked, skyeTalk: el.querySelector('#ds-talk').value, streakDays: el.querySelector('#ds-streak').value,
      });
      if (el.querySelector('#ds-study')) Object.assign(p.settings, {
        studyMode: el.querySelector('#ds-study').value, unlockTrail: el.querySelector('#ds-utrail').checked, unlockMinutes: +el.querySelector('#ds-umin').value,
        schedule: { start: el.querySelector('#ds-from').value || '09:00', end: el.querySelector('#ds-to').value || '11:00', days: [...el.querySelectorAll('.ds-day')].filter((c) => c.checked).map((c) => +c.dataset.d) },
      });
      p.settings.reader = el.querySelector('#ds-reader').value || undefined;
      // anything equal to the stage's default is removed, so it keeps following the stage (e.g. when the grade changes)
      const st = STAGES[stageOf(p).id];
      for (const k of ['dailyPerSubject', 'readAloud', 'readMode', 'proof', 'guide', 'autoNext', 'skyeTalk']) if (p.settings[k] === st[k]) delete p.settings[k];
      profiles.update(p); onChanged?.(p);
    };
    el.querySelectorAll('.dset select, .dset input').forEach((i) => (i.onchange = saveSet));
    el.querySelector('#ds-export').onclick = () => {
      const blob = new Blob([JSON.stringify({ profile: p, learner: L.toJSON() }, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${p.name}-progress.json`; a.click();
    };
    el.querySelector('#ds-reset').onclick = () => {
      if (!confirm(`Reset all of ${p.name}'s learning progress? Their adventure (items, quests) stays.`)) return;
      const sv = profiles.readSave(p.id) || {}; delete sv.learner; profiles.writeSave(p.id, sv); draw(); onChanged?.(p, true);
    };
    el.querySelector('#ds-del').onclick = () => {
      if (!confirm(`Delete ${p.name} completely? This cannot be undone.`)) return;
      profiles.remove(p.id); sel = profiles.list[0]?.id; draw(); onChanged?.(p, true);
    };
    el.querySelector('#ds-wipe').onclick = () => {
      if (!confirm('Delete EVERY player and all their progress on this device? This cannot be undone.')) return;
      for (const x of [...profiles.list]) profiles.remove(x.id);
      onChanged?.(p, true);
    };
    el.querySelector('#ds-pin').onclick = async () => {
      const pin = prompt('New 4-digit parent PIN:');
      if (pin && /^\d{4}$/.test(pin)) { await profiles.setPin(pin); alert('PIN changed.'); }
    };
  };
  draw();
}

function backupHTML() {
  const at = lastBackup();
  return `<h3>☁️ Backups</h3><div class="rp">
    <p>Every player's progress on this computer is backed up to the game server automatically, every few minutes. ${at ? `Last backup: <b>${new Date(at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</b>.` : 'No backup yet.'} <button id="bk-now">Back up now</button></p>
    <p><b>Family code:</b> <code id="bk-code">••••-••••-••••</code> <button class="ghost" id="bk-show">Show</button><br><small>Write it down somewhere safe. On another computer (or after clearing this browser), enter it below to bring every player back. Anyone with the code can load your family's saves, so keep it private.</small></p>
    <p><b>Restore onto this computer:</b> <input id="bk-in" placeholder="XXXX-XXXX-XXXX" maxlength="16" autocomplete="off" style="text-transform:uppercase"> <button id="bk-restore">Restore</button> <span id="bk-msg"></span></p></div>`;
}

function ridesHTML(p) {
  const U = p.unlocks || {}, R = p.rider || { xp: 0 }, lv = levelOf(R.xp || 0);
  const rows = RIDES.map((r) => {
    const got = U[r.id], earned = !got && !r.coins && lv >= r.lvl;
    return `<div class="drow ${got || earned ? 'got' : ''}"><span class="gr-ic">${r.icon}</span><div><b>${r.name}</b> <small>Tier ${r.tier}</small><br><small>Earned at rider level ${r.lvl}${r.coins ? ` + ${r.coins} coins` : ''}</small></div>
      ${earned ? '<span class="st done">✔ Earned</span>' : got ? `<span class="st done">✔ Unlocked ${new Date(got).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span><button class="ghost" data-relock="${r.id}">Take back</button>` : `<button data-unlock="${r.id}">🎁 Gift it</button>`}</div>`;
  }).join('');
  return `<h3 style="margin-top:0">🏁 Rides: earned by riding</h3>
    <p class="dfoot" style="margin-top:0">${esc(p.name)} is <b>rider level ${lv}</b> (${Math.floor(R.xp || 0)} XP). Rides are earned by riding: off-road, tricks and riding with friends earn faster, and motor rides cost coins too. You can gift one here to skip the grind (a reward for something done in real life, say).</p>
    <div class="drides">${rows}</div>`;
}

export async function pinGate(profiles, el, why = '') {
  return new Promise((resolve) => {
    const make = !profiles.hasPin();
    el.innerHTML = `<div class="pin"><h2>👪 Parents</h2><p>${why ? esc(why) + ' ' : ''}${make ? 'Create a 4-digit PIN to keep the parent area private.' : 'Enter your parent PIN.'}</p>
      <input id="pin-in" type="password" inputmode="numeric" maxlength="4" autocomplete="off"><div class="err"></div>
      <div class="btnrow"><button class="ghost" id="pin-x">Cancel</button><button class="go" id="pin-ok">${make ? 'Set PIN' : 'Open'}</button></div></div>`;
    const inp = el.querySelector('#pin-in');
    setTimeout(() => inp.focus(), 50);
    const go = async () => {
      const v = inp.value;
      if (!/^\d{4}$/.test(v)) { el.querySelector('.err').textContent = 'Use 4 digits.'; return; }
      if (make) { await profiles.setPin(v); resolve(true); }
      else if (await profiles.checkPin(v)) resolve(true);
      else { el.querySelector('.err').textContent = 'That PIN doesn’t match.'; inp.value = ''; }
    };
    el.querySelector('#pin-ok').onclick = go;
    inp.onkeydown = (e) => { if (e.key === 'Enter') go(); };
    el.querySelector('#pin-x').onclick = () => resolve(false);
  });
}
