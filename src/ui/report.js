// The weekly report for parents: one week (Monday to Sunday, local time) of one kid's learning, in plain words.
// Built from what the game already logs (every answer, with skill, level, first try, hints, time and where it
// happened) plus the play time the learner tracks per day. weekOffset 0 = this week, 1 = last week, ...
import { SKILLS, SUBJECTS, SUBJECT_IDS } from '../learn/curriculum.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pct = (x) => `${Math.round((x || 0) * 100)}%`;
const hm = (ms) => { const m = Math.round(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m} min`; };
const DAY = 864e5;
const ACT = { counter: 'Hollis’s stall', forge: 'Brann’s forge', bridge: 'the footbridge', orchard: 'Hal’s orchard', runes: 'the rune doors', note: 'notes to act on', clue: 'treasure riddles', rescue: 'Lost and Found', garden: 'the garden', weather: 'the weather station', map: 'map challenges', museum: 'the museum', council: 'the town council' };
// where to practise a skill by doing (for the tip)
const DO = { 'm.money': 'running Hollis’s stall in Provo', 'm.multdiv': 'filling orders at Brann’s forge', 'm.place': 'building the footbridge with Brann', 'm.measure': 'the footbridge or Hal’s weather station', 'm.data': 'Hal’s weather station in Santaquin', 'm.shapes': 'planting Hal’s orchard', 'm.patterns': 'planting Hal’s orchard', 'r.phonics': 'Ingrid’s rune doors', 'r.words': 'Ingrid’s rune doors', 'k.letters': 'Ingrid’s rune doors', 'k.sounds': 'Ingrid’s rune doors', 'r.comp': 'Hollis’s delivery notes', 'ss.maps': 'Wren’s Off the Map challenge', 'ss.econ': 'Marshal Ostrander’s town council', 'ss.civics': 'Marshal Ostrander’s town council', 'ss.history': 'Ingrid’s museum', 's.living': 'Juniper’s Lost and Found', 'k.living': 'Juniper’s Lost and Found', 'k.weather': 'Hal’s weather station' };

export function weekStart(off = 0) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - off * 7); return d.getTime(); }
const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

export function weeklyReport(p, L, off = 0) {
  const t0 = weekStart(off), t1 = t0 + 7 * DAY, first = (p.name || 'They').split(' ')[0];
  const log = L.s.log.filter((l) => l.t >= t0 && l.t < t1), prev = L.s.log.filter((l) => l.t >= t0 - 7 * DAY && l.t < t0);
  let play = 0; for (const [k, v] of Object.entries(L.s.play || {})) { const [y, m, d] = k.split('-').map(Number), t = new Date(y, m - 1, d).getTime(); if (t >= t0 && t < t1) play += v; }
  const n = log.length, ok = log.reduce((a, l) => a + l.ok, 0), probMs = log.reduce((a, l) => a + (l.ms || 0), 0), days = new Set(log.map((l) => dayKey(l.t))).size;
  const hands = log.filter((l) => l.d), byAct = {};
  for (const l of hands) (byAct[l.d] ||= { n: 0, ok: 0 }), byAct[l.d].n++, byAct[l.d].ok += l.ok;
  const bySubj = {};
  for (const l of log) { const s = SKILLS[l.sk]?.subject; if (!s) continue; const b = (bySubj[s] ||= { n: 0, ok: 0 }); b.n++; b.ok += l.ok; }
  // levels mastered this week (the learner stamps the time a level is mastered)
  const mastered = [];
  for (const [id, st] of Object.entries(L.s.skills)) for (const [lv, t] of Object.entries(st.mastered || {})) if (t >= t0 && t < t1 && SKILLS[id]) mastered.push({ id, lv: +lv, name: SKILLS[id].name, desc: SKILLS[id].levels[lv]?.desc, std: SKILLS[id].levels[lv]?.std || [] });
  // struggles: skills with 5+ answers this week and under half right first try
  const per = {};
  for (const l of log) { const b = (per[l.sk] ||= { n: 0, ok: 0, h: 0, lv: l.lv }); b.n++; b.ok += l.ok; b.h += l.h || 0; b.lv = l.lv; }
  const hard = Object.entries(per).filter(([, b]) => b.n >= 5 && b.ok / b.n < 0.5).map(([id, b]) => ({ id, ...b, name: SKILLS[id]?.name, desc: SKILLS[id]?.levels[b.lv]?.desc })).sort((a, b) => a.ok / a.n - b.ok / b.n).slice(0, 3);
  const rushed = log.filter((l) => l.r).length;
  // the tip: practise the hardest thing by doing it, else stretch the quietest subject
  const quiet = SUBJECT_IDS.filter((s) => !bySubj[s]);
  let tip = '';
  if (hard[0]) tip = `${first} found ${hard[0].name.toLowerCase()} hard this week ("${hard[0].desc}"). ${DO[hard[0].id] ? `Try sitting with them for ${DO[hard[0].id]}: it’s the same skill, done with their hands.` : 'Sit with them for a few of those questions and ask them to explain their thinking out loud.'}`;
  else if (quiet.length && n) tip = `No ${quiet.map((s) => SUBJECTS[s].school.toLowerCase()).join(' or ')} this week. The notice boards offer the subject they’re behind in first.`;
  else if (rushed > 5) tip = `${rushed} answers were rushed (picked in under 1.5 seconds). Those don’t count toward mastery; a word about slowing down would help.`;
  else if (n) tip = `A solid week. Ask ${first} to show you something they built: the orchard rows, the footbridge, or a town project in Provo.`;
  return { t0, t1, first, n, ok, days, play, probMs, hands: hands.length, byAct, bySubj, mastered, hard, rushed, tip, prevN: prev.length, prevOk: prev.reduce((a, l) => a + l.ok, 0) };
}

export function reportHTML(p, L, off = 0) {
  const R = weeklyReport(p, L, off), fmtD = (t) => new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' });
  const range = `${fmtD(R.t0)} – ${fmtD(R.t1 - DAY)}`;
  const tabs = [0, 1, 2, 3].map((k) => `<button class="${k === off ? 'on' : ''}" data-week="${k}">${k === 0 ? 'This week' : k === 1 ? 'Last week' : `${k} weeks ago`}</button>`).join('');
  if (!R.n && !R.play) return `<h3>📅 Weekly report</h3><div class="rp-tabs">${tabs}</div><p class="dfoot">Nothing played ${off ? 'that' : 'this'} week (${range}).</p>`;
  const delta = R.prevN ? Math.round(((R.n - R.prevN) / R.prevN) * 100) : null;
  const subj = SUBJECT_IDS.map((s) => { const b = R.bySubj[s]; return `<div class="rp-subj" style="--subj:${SUBJECTS[s].color}"><span>${SUBJECTS[s].icon} ${SUBJECTS[s].school}</span><i style="width:${b ? Math.min(100, (b.n / Math.max(...Object.values(R.bySubj).map((x) => x.n))) * 100) : 0}%"></i><em>${b ? `${b.n} · ${pct(b.ok / b.n)} first try` : 'none'}</em></div>`; }).join('');
  const acts = Object.entries(R.byAct).sort((a, b) => b[1].n - a[1].n).map(([k, b]) => `${ACT[k] || k} (${b.n})`).join(', ');
  return `<h3>📅 Weekly report</h3><div class="rp-tabs">${tabs}<button class="ghost" data-copy="1">📋 Copy</button></div>
    <div class="rp">
      <p class="rp-head"><b>${esc(range)}.</b> ${esc(R.first)} played ${R.days} day${R.days === 1 ? '' : 's'}${R.play ? ` for ${hm(R.play)}` : ''} and answered <b>${R.n} questions</b>, <b>${R.n ? pct(R.ok / R.n) : '0%'}</b> right on the first try${R.n ? ` (${hm(R.probMs)} of thinking time)` : ''}.${delta != null ? ` That’s ${delta >= 0 ? `${delta}% more` : `${-delta}% fewer`} than the week before.` : ''}</p>
      <div class="rp-subjs">${subj}</div>
      ${R.mastered.length ? `<p><b>🎓 Mastered:</b> ${R.mastered.map((m) => `${esc(m.name)}: “${esc(m.desc)}” <small>(${m.std.join(', ')})</small>`).join('; ')}.</p>` : '<p><b>🎓 Mastered:</b> nothing new this week; mastery takes three right in a row with no hints.</p>'}
      ${R.hard.length ? `<p><b>🧗 Found hard:</b> ${R.hard.map((h) => `${esc(h.name)}: “${esc(h.desc)}” (${h.ok} of ${h.n} first try)`).join('; ')}. The game has already stepped these down a level.</p>` : ''}
      ${R.hands ? `<p><b>🛠️ Learning by doing:</b> ${R.hands} of the answers were hands-on: ${esc(acts)}.</p>` : ''}
      ${R.tip ? `<p class="rp-tip"><b>💡 This week’s tip:</b> ${esc(R.tip)}</p>` : ''}
    </div>`;
}
export function reportText(p, L, off = 0) {
  const d = document.createElement('div'); d.innerHTML = reportHTML(p, L, off);
  d.querySelectorAll('.rp-tabs').forEach((e) => e.remove());
  return `Wasatch Realm: ${p.name}\n` + [...d.querySelectorAll('h3, p, .rp-subj')].map((e) => (e.classList.contains('rp-subj') ? [...e.children].map((c) => c.textContent).filter(Boolean).join(': ') : e.textContent).replace(/\s+/g, ' ').trim()).join('\n');
}
