// Who is playing? One place that turns a child's grade (and age) into how the whole game behaves.
//   pre    Kindergarten, not reading yet: everything is spoken, answers are pictures, Skye leads every step.
//   early  1st grade, starting to read: everything still read aloud, pictures help, Skye leads.
//   kid    2nd-3rd grade: reads with support (read-along stories, "prove it"), Skye guides and celebrates.
//   tween  4th-5th grade: reads on their own; Skye helps when asked and points out what matters.
//   teen   6th grade and up: Skye is a quiet scout; no countdowns, no hand-holding, harder content.
// Parents can override any of the derived settings in the dashboard; unset settings follow the stage.
export const STAGES = {
  pre: { readAloud: true, readMode: 'listen', label: 'Pre-reader (Kindergarten)', reader: 'none', listen: true, maxChoices: 3, proof: false, passages: 'listen', autoNext: true, skyeTalk: 'chatty', hook: true, countdown: 3.2, guide: 'focused', dailyPerSubject: 2, hints: 'gentle' },
  early: { readAloud: true, readMode: 'listen', label: 'Early reader (1st grade)', reader: 'early', listen: true, maxChoices: 3, proof: false, passages: 'listen', autoNext: true, skyeTalk: 'chatty', hook: true, countdown: 3.2, guide: 'focused', dailyPerSubject: 3, hints: 'gentle' },
  kid: { readAloud: true, readMode: 'along', label: 'Reader with support (2nd-3rd)', reader: 'support', listen: false, maxChoices: 4, proof: true, passages: 'along', autoNext: true, skyeTalk: 'chatty', hook: true, countdown: 3.2, guide: 'gentle', dailyPerSubject: 4, hints: 'normal' },
  tween: { readAloud: false, readMode: 'self', label: 'Independent reader (4th-5th)', reader: 'fluent', listen: false, maxChoices: 4, proof: true, passages: 'self', autoNext: false, skyeTalk: 'some', hook: true, countdown: 0, guide: 'gentle', dailyPerSubject: 5, hints: 'normal' },
  adult: { readAloud: false, readMode: 'self', label: 'Grown-up (parent player)', reader: 'fluent', listen: false, maxChoices: 4, proof: false, passages: 'self', autoNext: false, skyeTalk: 'quiet', hook: false, countdown: 0, guide: 'gentle', dailyPerSubject: 3, hints: 'brief' },
  teen: { readAloud: false, readMode: 'self', label: 'Teen (6th grade and up)', reader: 'fluent', listen: false, maxChoices: 4, proof: true, passages: 'self', autoNext: false, skyeTalk: 'quiet', hook: false, countdown: 0, guide: 'gentle', dailyPerSubject: 5, hints: 'brief' },
};

export function stageId(p) {
  const g = p?.grade ?? 2, age = p?.age ?? 8;
  if (p?.role === 'parent') return 'adult';
  if (p?.settings?.reader === 'none') return g >= 1 ? 'early' : 'pre';
  if (g <= 0) return age >= 7 ? 'early' : 'pre';
  if (g === 1) return 'early';
  if (g <= 3) return 'kid';
  if (g <= 5) return age >= 12 ? 'teen' : 'tween';
  return 'teen';
}
export function stageOf(p) { const id = stageId(p); return { id, ...STAGES[id] }; }

// A setting the parent chose, or the stage's default for it
export function pref(p, key) {
  const v = p?.settings?.[key];
  if (v !== undefined && v !== null && v !== '') return v;
  return STAGES[stageId(p)][key];
}

// the grade band a child's practice comes from (the adaptive engine moves within it)
export function band(p) {
  const g = p?.grade ?? 2;
  return { lo: g <= 0 ? -1 : g - 1.6, hi: g + 1.2 };
}
