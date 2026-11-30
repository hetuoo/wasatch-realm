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

// The age rules (Claude Doc "Wasatch Realm: Age Rules"): what every part of the game must fit for each stage.
//   lineWords   most words in one line of dialogue      lines    most lines before the player gets to act
//   steps       most steps in one quest                  choices  most answers to pick from
//   buttons     most buttons on an activity screen       collect  most things to gather in one step
//   craft       crafting allowed in quests (false / 'simple' / true)        combat  fighting quests allowed
//   read        false = nothing to read (all spoken), 'follow' = short words shown and spoken, true = reads
export const RULES = {
  pre: { lineWords: 8, lines: 2, steps: 3, choices: 3, buttons: 3, collect: 5, craft: false, combat: false, read: false },
  early: { lineWords: 12, lines: 3, steps: 4, choices: 3, buttons: 4, collect: 10, craft: 'simple', combat: false, read: 'follow' },
  kid: { lineWords: 18, lines: 4, steps: 5, choices: 4, buttons: 6, collect: 20, craft: true, combat: true, read: 'along' },
  tween: { lineWords: 30, lines: 6, steps: 8, choices: 4, buttons: 8, collect: 99, craft: true, combat: true, read: true },
  teen: { lineWords: 40, lines: 8, steps: 10, choices: 4, buttons: 10, collect: 99, craft: true, combat: true, read: true },
  adult: { lineWords: 40, lines: 8, steps: 10, choices: 4, buttons: 10, collect: 99, craft: true, combat: true, read: true },
};
export function rules(p) { return RULES[stageId(p)]; }

// Everyone plays in one world. Under 16 you're a student: a little school each day with Skye (the Daily Trail), then the
// whole realm is free. 16 and up (and the parent player) you're an adventurer: no school layer, your own name online,
// typed chat and push-to-talk voice with other 16+ players.
export const GROWN_AGE = 16;
export function grownUp(p) { return p?.role === 'parent' || (p?.age ?? 8) >= GROWN_AGE; }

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

// How much Skye does (Settings → Skye): light = quiet text bubbles, no reading aloud (grown-ups, teens, Adventure);
// medium = she speaks her own important lines; heavy = everything read aloud and lots of chatter (young kids).
export const SKYE_LEVELS = {
  light: { skyeTalk: 'quiet', readAloud: false, autoNext: false, hook: false, countdown: 0 },
  medium: { skyeTalk: 'some', readAloud: false, autoNext: false },
  heavy: { skyeTalk: 'chatty', readAloud: true },
};
export function skyeLevel(p) {
  const v = p?.settings?.skye;
  if (SKYE_LEVELS[v]) return v;
  const st = stageId(p);
  if (grownUp(p) || st === 'adult' || st === 'teen') return 'light';
  return st === 'tween' ? 'medium' : 'heavy';
}

// A setting the parent chose, or the Skye level's value (when one was chosen, or for Adventure), or the stage's default
export function pref(p, key) {
  const v = p?.settings?.[key];
  if (v !== undefined && v !== null && v !== '') return v;
  const st = stageId(p);
  if (p?.settings?.skye || grownUp(p)) {
    const L = SKYE_LEVELS[skyeLevel(p)];
    // children who can't read yet always hear the questions, whatever Skye's level
    if (key in L && !(key === 'readAloud' && (st === 'pre' || st === 'early'))) return L[key];
  }
  return STAGES[st][key];
}

// the grade band a child's practice comes from (the adaptive engine moves within it)
export function band(p) {
  const g = p?.grade ?? 2;
  return { lo: g <= 0 ? -1 : g - 1.6, hi: g + 1.2 };
}
