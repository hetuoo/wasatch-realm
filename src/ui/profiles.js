import { Learner } from '../learn/learner.js';
import { SUBJECTS, SUBJECT_IDS, SKILLS, skillsOf } from '../learn/curriculum.js';
import { rankOf } from '../learn/world.js';
import { PASSAGES } from '../learn/data/passages.js';
import { STAGES, stageOf, pref } from '../learn/stage.js';
import { RIDES } from '../game/vehicles.js';

const KEY = 'wasatch-profiles', PIN = 'wasatch-parent-pin';
export const SAVE_PREFIX = 'wasatch-realm-save-v3:';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ls = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

export const SHIRTS = [0x3f8f5a, 0x3f7fd0, 0xc8463a, 0x8a5ad8, 0xe0a020, 0xe06aa0, 0x3aa8a8, 0x6a6a7a];
export const HAIRS = [0x2a1a10, 0x5a3a22, 0x8a5a2a, 0xc8a060, 0xa04a20, 0x1a1a1a, 0xd8d8d8, 0x7a3aa0];
export const SKINS = [0xf4d0b0, 0xf0c09a, 0xe0a882, 0xc68a62, 0x9a6a48, 0x6a4a32];
export const HATS = [['explorer', '🤠'], ['cap', '🧢'], ['hood', '🧥'], ['bonnet', '👒'], ['wizard', '🧙'], ['none', '🙂']];
const hex = (n) => '#' + n.toString(16).padStart(6, '0');

export function gradeLabel(g) { return g === 0 ? 'Kindergarten' : `Grade ${g}`; }

export class Profiles {
  constructor() {
    this.list = ls.get(KEY) || [];
    this.migrate();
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
    const old = ls.get('wasatch-realm-save-v2');
    if (!this.list.length && old) {
      const p = this.create({ name: old.player?.name || 'Adventurer', age: 12, grade: 4, outfit: {} });
      ls.set(SAVE_PREFIX + p.id, old);
    }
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
    };
    if (role === 'parent') { p.role = 'parent'; p.unlocks.tacoma = Date.now(); p.settings.studyMode = 'off'; }
    this.list.push(p); this.persist();
    return p;
  }
  update(p) { const i = this.list.findIndex((x) => x.id === p.id); if (i >= 0) { this.list[i] = p; this.persist(); } }
  remove(id) { this.list = this.list.filter((p) => p.id !== id); this.persist(); ls.del(SAVE_PREFIX + id); }
  readSave(id) { return ls.get(SAVE_PREFIX + id); }
  writeSave(id, data) { ls.set(SAVE_PREFIX + id, data); }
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
export function renderPicker(el, profiles, { onPick, onNew }) {
  const cards = profiles.list.map((p) => {
    const L = profiles.learnerFor(p);
    const o = p.outfit || {};
    return `<button class="pcard" data-id="${p.id}">
      <span class="pav" style="background:${hex(o.tunic ?? SHIRTS[0])}"><i style="background:${hex(o.skin ?? SKINS[1])}"></i><b>${(HATS.find((h) => h[0] === o.hat) || HATS[0])[1]}</b></span>
      <span class="pname">${esc(p.name)}</span>
      <span class="pmeta">${p.role === 'parent' ? '👪 Grown-up · 🛻 Tacoma' : `${gradeLabel(p.grade)} · Scholar ${L.scholarLevel}`}</span>
    </button>`;
  }).join('');
  el.innerHTML = `<div class="plist">${cards}<button class="pcard new" id="pnew"><span class="pav plus">+</span><span class="pname">New player</span><span class="pmeta">Make an adventurer</span></button></div>`;
  el.querySelectorAll('.pcard[data-id]').forEach((b) => (b.onclick = () => onPick(profiles.get(b.dataset.id))));
  el.querySelector('#pnew').onclick = onNew;
}

export function renderNewProfile(el, { onCreate, onCancel, parent = false }) {
  const st = { tunic: SHIRTS[1], hair: HAIRS[1], skin: SKINS[1], hat: parent ? 'cap' : 'explorer', beard: false };
  const sw = (name, arr) => `<div class="sw" data-k="${name}">${arr.map((c) => `<button style="background:${hex(c)}" data-v="${c}" class="${st[name] === c ? 'on' : ''}"></button>`).join('')}</div>`;
  el.innerHTML = `<div class="pnew">
    ${parent ? '<h3 style="margin:0 0 6px">👪 Your grown-up character</h3><p class="note" style="margin:0 0 8px">Parents play as themselves and start with a 2025 Tacoma. Rides for the kids unlock when they do the real thing (you confirm it in this dashboard).</p>' : ''}
    <label>Name <input id="np-name" maxlength="20" placeholder="${parent ? 'Your name (or Mom, Dad…)' : 'Adventurer name'}" autocomplete="off"></label>
    <div class="row2" ${parent ? 'style="display:none"' : ''}><label>Age <select id="np-age">${[4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((a) => `<option ${a === 8 ? 'selected' : ''}>${a}</option>`).join('')}</select></label>
    <label>School grade <select id="np-grade">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((g) => `<option value="${g}" ${g === 2 ? 'selected' : ''}>${gradeLabel(g)}</option>`).join('')}</select></label></div>
    <div class="note" id="np-note" ${parent ? 'style="display:none"' : ''}></div>
    <div class="look"><div>Shirt ${sw('tunic', SHIRTS)}</div><div>Hair ${sw('hair', HAIRS)}</div><div>Skin ${sw('skin', SKINS)}</div>
    <div>Hat <div class="sw hats" data-k="hat">${HATS.map(([h, e]) => `<button data-v="${h}" class="${st.hat === h ? 'on' : ''}">${e}</button>`).join('')}</div></div>
    ${parent ? '<div>Beard <div class="sw hats" data-k="beard"><button data-v="0" class="on">🙂</button><button data-v="1">🧔</button></div></div>' : ''}</div>
    <div class="btnrow"><button id="np-cancel" class="ghost">Back</button><button id="np-ok" class="go">Create ✔</button></div></div>`;
  const note = () => {
    const g = +el.querySelector('#np-grade').value;
    el.querySelector('#np-note').textContent = g < 2 ? 'Heads up: the lessons here are built for grades 2–3. Younger players will get the easiest levels; Questworld is made for kindergarten.' : g > 3 ? 'The lessons here cover grades 2–3. Older players will move through them quickly and can enjoy the adventure.' : 'Lessons follow the Utah Core for this grade and adapt as they play.';
  };
  el.querySelector('#np-age').onchange = (e) => { const a = +e.target.value; el.querySelector('#np-grade').value = Math.max(0, Math.min(8, a - 6)); note(); };
  el.querySelector('#np-grade').onchange = note; note();
  el.querySelectorAll('.sw').forEach((box) => box.querySelectorAll('button').forEach((b) => (b.onclick = () => {
    const k = box.dataset.k; st[k] = k === 'hat' ? b.dataset.v : k === 'beard' ? b.dataset.v === '1' : +b.dataset.v;
    box.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
  })));
  el.querySelector('#np-cancel').onclick = onCancel;
  el.querySelector('#np-ok').onclick = () => {
    const name = el.querySelector('#np-name').value.trim() || 'Adventurer';
    onCreate({ name, age: +el.querySelector('#np-age').value, grade: +el.querySelector('#np-grade').value, outfit: { ...st }, ...(parent ? { role: 'parent' } : {}) });
  };
  setTimeout(() => el.querySelector('#np-name').focus(), 50);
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

export function renderDashboard(el, profiles, { onClose, onChanged }) {
  let sel = profiles.list[0]?.id;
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
        ${ridesHTML(p)}
        <div class="dnote"><b>Summary.</b> ${esc(plainSummary(p, L))}</div>
        <div class="dsubs">${subjCards}</div>
        <div class="dmeta">Codex pages read: ${L.s.codex.length}/${PASSAGES.length} · Field journal entries: ${Object.keys(L.s.journal).length} · Daily goal: ${S.dailyPerSubject} correct per subject${(() => { const sp = L.s.spark; return sp ? ` · 🔥 Streak: ${sp.streak.n} days (best ${sp.streak.best || 0}) · Stickers: ${Object.keys(sp.stickers).length} · Skye’s Secret: chapter ${sp.story.ch} of 10, ${sp.story.found.length} feather pieces` : ''; })()}</div>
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
          <label>School grade <select id="ds-grade">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((g) => `<option value="${g}" ${g === p.grade ? 'selected' : ''}>${gradeLabel(g)}</option>`).join('')}</select></label>
          <label>Reads on their own? <select id="ds-reader"><option value="" ${!S.reader ? 'selected' : ''}>Decide from their grade</option><option value="none" ${S.reader === 'none' ? 'selected' : ''}>Not yet: read everything aloud, picture answers</option></select></label>
          <p class="dfoot" style="margin:2px 0 6px">Right now ${esc(p.name)} plays as: <b>${esc(stageOf(p).label)}</b>. The settings below start from that; anything you change here stays changed.</p>
          <label>Daily goal per subject <select id="ds-goal">${[2, 3, 4, 5, 6, 8, 10].map((n) => `<option ${n === +pref(p, 'dailyPerSubject') ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <label><input type="checkbox" id="ds-read" ${pref(p, 'readAloud') ? 'checked' : ''}> Read questions aloud</label>
          <label>Reading passages <select id="ds-rmode"><option value="listen" ${pref(p, 'readMode') === 'listen' ? 'selected' : ''}>Just listen (Skye reads and turns the pages)</option><option value="along" ${pref(p, 'readMode') === 'along' ? 'selected' : ''}>Listen &amp; read along (words light up)</option><option value="self" ${pref(p, 'readMode') === 'self' ? 'selected' : ''}>Read it myself (words read on tap)</option></select></label>
          <label><input type="checkbox" id="ds-proof" ${pref(p, 'proof') ? 'checked' : ''}> "Prove it": tap the sentence that shows the answer</label>
          <label><input type="checkbox" id="ds-gentle" ${S.gentle ? 'checked' : ''}> Gentle adventure (fewer animals attack, less damage)</label>
          <label><input type="checkbox" id="ds-ai" ${S.aiChat ? 'checked' : ''}> Allow AI conversations (characters and Skye)</label>
          <label><input type="checkbox" id="ds-voices" ${S.voices !== false ? 'checked' : ''}> Character voices</label>
          <label>Skye\u2019s guidance <select id="ds-guide"><option value="gentle" ${pref(p, 'guide') !== 'focused' ? 'selected' : ''}>Gentle (nudges every few minutes)</option><option value="focused" ${pref(p, 'guide') === 'focused' ? 'selected' : ''}>Focused (keeps them on track)</option></select></label>
          <label><input type="checkbox" id="ds-auto" ${pref(p, 'autoNext') ? 'checked' : ''}> Skye moves on to the next thing by herself (3-second countdown, "Not now" pauses her)</label>
          <label>Skye talks <select id="ds-talk"><option value="chatty" ${pref(p, 'skyeTalk') === 'chatty' ? 'selected' : ''}>a lot (points things out, fun facts)</option><option value="some" ${pref(p, 'skyeTalk') === 'some' ? 'selected' : ''}>sometimes</option><option value="quiet" ${pref(p, 'skyeTalk') === 'quiet' ? 'selected' : ''}>only when it matters (danger, new places)</option></select></label>
          <label>Streak counts <select id="ds-streak"><option value="all" ${S.streakDays !== 'weekdays' ? 'selected' : ''}>every day</option><option value="weekdays" ${S.streakDays === 'weekdays' ? 'selected' : ''}>school days only (weekends never break it)</option></select></label>
          <label>Brain break after <select id="ds-break">${[10, 15, 20, 30, 45].map((n) => `<option value="${n}" ${n === (S.breakMinutes || 20) ? 'selected' : ''}>${n} minutes</option>`).join('')}</select> of learning</label>
        </div>
        <h3>📚 Study Time (school first, then free roam)</h3>
        <p class="dfoot" style="margin-top:0">During Study Time Skye leads ${esc(p.name)} from one learning stop to the next. Gathering, fishing, crafting and shops wait
          (quests Skye is leading to still work, and they can always defend themselves). When the goals below are met, free roam unlocks for the rest of the day.
          ${(() => { const d = L.s.daily || {}; return d.key ? `Today so far: <b>${Math.floor((d.active || 0) / 60000)} learning minutes</b>${L.trailComplete() ? ', Daily Trail done' : ''}${d.unlocked ? ', free roam unlocked' : ''}.` : ''; })()}</p>
        <div class="dset">
          <label>Study Time <select id="ds-study">
            <option value="off" ${(S.studyMode || 'off') === 'off' ? 'selected' : ''}>Off (play freely, Skye just guides)</option>
            <option value="daily" ${S.studyMode === 'daily' ? 'selected' : ''}>Every time they play, until goals are met</option>
            <option value="schedule" ${S.studyMode === 'schedule' ? 'selected' : ''}>Only during school hours (below)</option></select></label>
          <label>School hours <input type="time" id="ds-from" value="${(S.schedule || {}).start || '09:00'}"> to <input type="time" id="ds-to" value="${(S.schedule || {}).end || '11:00'}"></label>
          <label>On ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => `<input type="checkbox" class="ds-day" data-d="${i}" ${((S.schedule || {}).days || [1, 2, 3, 4, 5]).includes(i) ? 'checked' : ''}>${d}`).join(' ')}</label>
          <label><input type="checkbox" id="ds-utrail" ${S.unlockTrail !== false ? 'checked' : ''}> Unlock needs today\u2019s Daily Trail finished</label>
          <label>Unlock needs <select id="ds-umin">${[0, 15, 30, 45, 60, 90, 120].map((n) => `<option value="${n}" ${n === (S.unlockMinutes ?? 60) ? 'selected' : ''}>${n ? n + ' minutes' : 'no minimum'}</option>`).join('')}</select> of active learning</label>
        </div>
        <div class="dbtns"><button id="ds-export">⬇ Export progress (JSON)</button><button id="ds-reset" class="danger">Reset ${esc(p.name)}’s learning</button><button id="ds-del" class="danger">Delete player</button><button id="ds-pin">Change PIN</button></div>
        <p class="dfoot">Everything is stored on this device only. Standards: Utah Core (Math 2016 file, ELA May 2023, SEEd June 2023, Social Studies Dec 2022). Grade bars count the skill levels tagged to that grade that have been mastered (3 right in a row, no hints).</p>
      </div></div>`;
    el.querySelector('.x').onclick = onClose;
    el.querySelectorAll('.dtabs button[data-id]').forEach((b) => (b.onclick = () => { sel = b.dataset.id; draw(); }));
    el.querySelector('#ds-addparent').onclick = () => {
      const box = document.createElement('div'); box.className = 'dash'; el.innerHTML = ''; el.appendChild(box);
      renderNewProfile(box, { parent: true, onCancel: draw, onCreate: (data) => { const np = profiles.create(data); sel = np.id; draw(); onChanged?.(np); } });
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
      if (g !== p.grade || rd !== p.settings.reader) { p.grade = g; p.settings.reader = rd; profiles.update(p); onChanged?.(p); draw(); return; }
      p.grade = g;
      Object.assign(p.settings, {
        dailyPerSubject: +el.querySelector('#ds-goal').value, readAloud: el.querySelector('#ds-read').checked, readMode: el.querySelector('#ds-rmode').value, proof: el.querySelector('#ds-proof').checked,
        gentle: el.querySelector('#ds-gentle').checked, aiChat: el.querySelector('#ds-ai').checked,
        voices: el.querySelector('#ds-voices').checked, guide: el.querySelector('#ds-guide').value, breakMinutes: +el.querySelector('#ds-break').value, autoNext: el.querySelector('#ds-auto').checked, skyeTalk: el.querySelector('#ds-talk').value, streakDays: el.querySelector('#ds-streak').value,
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
    el.querySelector('#ds-pin').onclick = async () => {
      const pin = prompt('New 4-digit parent PIN:');
      if (pin && /^\d{4}$/.test(pin)) { await profiles.setPin(pin); alert('PIN changed.'); }
    };
  };
  draw();
}

function ridesHTML(p) {
  const U = p.unlocks || {};
  const rows = RIDES.filter((r) => p.role !== 'parent' || r.id === 'tacoma').map((r) => {
    const got = U[r.id];
    return `<div class="drow ${got ? 'got' : ''}"><span class="gr-ic">${r.icon}</span><div><b>${r.name}</b>${r.built ? '' : ' <small>(the ride itself arrives in a coming update)</small>'}<br><small>${esc(r.milestone)}</small></div>
      ${got ? `<span class="st done">✔ Unlocked ${new Date(got).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span><button class="ghost" data-relock="${r.id}">Undo</button>` : `<button data-unlock="${r.id}">✔ They did it for real</button>`}</div>`;
  }).join('');
  return `<h3 style="margin-top:0">🏁 Rides: unlocked in real life</h3>
    <p class="dfoot" style="margin-top:0">${p.role === 'parent' ? 'Your own rides. You start with the Tacoma.' : `When ${esc(p.name)} does one of these for real, confirm it here and the ride shows up in their garage (R or Shift+R in the game). Nothing can be bought.`}</p>
    <div class="drides">${rows}</div>`;
}

export async function pinGate(profiles, el) {
  return new Promise((resolve) => {
    const make = !profiles.hasPin();
    el.innerHTML = `<div class="pin"><h2>👪 Parents</h2><p>${make ? 'Create a 4-digit PIN to keep the parent area private.' : 'Enter your parent PIN.'}</p>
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
