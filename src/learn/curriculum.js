// =============================================================================
// The curriculum map. Four school subjects become four adventurer "Paths".
// Every skill is a ladder of levels; every level is tagged with a grade (for
// placement) and the Utah Core standard codes it practices (for the parent view).
// Sources: reference/utah-grade-2-3-standards.md
// =============================================================================

export const SUBJECTS = {
  math: { path: 'Reckoning', school: 'Math', icon: '⚖️', color: '#f0b429', mentor: 'hollis', blurb: 'The trader’s and builder’s art: counting, coins, measuring, making things add up.' },
  reading: { path: 'Lore', school: 'Reading', icon: '📜', color: '#a77bff', mentor: 'ingrid', blurb: 'The scribe’s art: reading old letters, signs, journals and riddles.' },
  science: { path: 'Naturecraft', school: 'Science', icon: '🍃', color: '#4fc06b', mentor: 'juniper', blurb: 'The ranger’s art: knowing the land, the weather and every living thing.' },
  social: { path: 'Wayfinding', school: 'Social Studies', icon: '🧭', color: '#3fa8d8', mentor: 'wren', blurb: 'The wayfinder’s art: maps, directions, history and how people live together.' },
};
export const SUBJECT_IDS = Object.keys(SUBJECTS);

// L(grade, [codes], description)
const L = (g, std, desc) => ({ g, std, desc });

export const SKILLS = {
  // ------------------------------------------------------------------ MATH
  'm.addsub': {
    subject: 'math', name: 'Adding & subtracting', icon: '➕', roles: ['merchant', 'quest', 'any'],
    levels: [
      L(1.5, ['1.OA.6'], 'Add and subtract within 20'),
      L(2.0, ['2.OA.2'], 'Make-a-ten facts within 20, fast'),
      L(2.2, ['2.NBT.5'], 'Two-digit plus or minus one-digit, within 100'),
      L(2.5, ['2.NBT.5', '2.OA.1'], 'Two-digit plus or minus two-digit, within 100'),
      L(2.7, ['2.OA.1'], 'Word problems within 100, missing numbers anywhere'),
      L(2.8, ['2.NBT.7', '3.NBT.2'], 'Add and subtract within 1,000'),
      L(3.0, ['2.NBT.6'], 'Add up to four two-digit numbers'),
    ],
  },
  'm.place': {
    subject: 'math', name: 'Place value', icon: '🧱', roles: ['smith', 'banker', 'any'],
    levels: [
      L(1.5, ['1.NBT.2'], 'Tens and ones'),
      L(2.0, ['2.NBT.1'], 'Hundreds, tens and ones'),
      L(2.2, ['2.NBT.3'], 'Number names and expanded form'),
      L(2.4, ['2.NBT.4'], 'Compare three-digit numbers with >, =, <'),
      L(2.6, ['2.NBT.8'], 'Add or take away 10 or 100 in your head'),
      L(3.0, ['3.NBT.1'], 'Round to the nearest 10 or 100'),
    ],
  },
  'm.patterns': {
    subject: 'math', name: 'Skip counting, odd & even, arrays', icon: '🔢', roles: ['farmer', 'any'],
    levels: [
      L(2.0, ['2.NBT.2'], 'Skip-count by 5s and 10s'),
      L(2.1, ['2.NBT.2'], 'Skip-count by 100s and within 1,000'),
      L(2.3, ['2.OA.3'], 'Odd or even (to 20)'),
      L(2.5, ['2.OA.4', '2.G.2'], 'Arrays up to 5 by 5 as repeated addition'),
      L(3.2, ['3.OA.9'], 'Find the pattern in a number table'),
    ],
  },
  'm.multdiv': {
    subject: 'math', name: 'Multiplying & dividing', icon: '✖️', roles: ['smith', 'farmer', 'cook', 'any'],
    levels: [
      L(2.8, ['3.OA.1'], 'Equal groups of 2, 5 and 10'),
      L(3.0, ['3.OA.1', '3.OA.7'], 'Multiply by 0 to 5'),
      L(3.2, ['3.OA.7'], 'All facts up to 10 × 10'),
      L(3.3, ['3.OA.2', '3.OA.6'], 'Share equally: division facts'),
      L(3.4, ['3.OA.4'], 'Find the missing number: 8 × ? = 48'),
      L(3.5, ['3.OA.3'], 'Multiply and divide word problems'),
      L(3.6, ['3.NBT.3'], 'Multiply by 10s: 6 × 40'),
      L(3.7, ['3.OA.8'], 'Two-step word problems'),
    ],
  },
  'm.money': {
    subject: 'math', name: 'Coins & money', icon: '🪙', roles: ['merchant', 'banker', 'any'],
    levels: [
      L(1.8, ['2.MD.8'], 'Count pennies, nickels and dimes'),
      L(2.0, ['2.MD.8'], 'Count coins with quarters (under a dollar)'),
      L(2.3, ['2.MD.8'], 'Dollars and cents with $ and ¢'),
      L(2.6, ['2.MD.8', '2.OA.1'], 'Money word problems and making change'),
    ],
  },
  'm.time': {
    subject: 'math', name: 'Telling time', icon: '🕰️', roles: ['quest', 'any'],
    levels: [
      L(1.6, ['1.MD.3'], 'Time to the hour and half hour'),
      L(2.0, ['2.MD.7'], 'Time to the nearest 5 minutes'),
      L(2.3, ['2.MD.7'], 'a.m. or p.m.?'),
      L(3.0, ['3.MD.1'], 'Time to the minute'),
      L(3.2, ['3.MD.1'], 'How much time passed? (minutes)'),
    ],
  },
  'm.measure': {
    subject: 'math', name: 'Measuring', icon: '📏', roles: ['smith', 'builder', 'any'],
    levels: [
      L(2.0, ['2.MD.1'], 'Measure length with a ruler'),
      L(2.2, ['2.MD.4'], 'How much longer?'),
      L(2.4, ['2.MD.3'], 'Pick the right unit: inches, feet, cm, meters'),
      L(2.6, ['2.MD.5', '2.MD.6'], 'Length word problems and number lines'),
      L(3.2, ['3.MD.2'], 'Grams, kilograms, liters, milliliters'),
    ],
  },
  'm.data': {
    subject: 'math', name: 'Graphs & data', icon: '📊', roles: ['fisher', 'farmer', 'any'],
    levels: [
      L(2.0, ['2.MD.10'], 'Read a picture graph'),
      L(2.3, ['2.MD.10'], 'Bar graphs: how many more, how many in all'),
      L(3.2, ['3.MD.3'], 'Scaled graphs: each square stands for more than one'),
    ],
  },
  'm.fractions': {
    subject: 'math', name: 'Fractions', icon: '🥧', roles: ['cook', 'farmer', 'any'],
    levels: [
      L(2.2, ['2.G.3'], 'Halves, thirds and fourths (equal shares)'),
      L(2.9, ['3.NF.1'], 'Name unit fractions: 1/b'),
      L(3.1, ['3.NF.1'], 'Name fractions: a/b'),
      L(3.3, ['3.NF.2'], 'Fractions on a number line'),
      L(3.5, ['3.NF.3'], 'Equal fractions: 1/2 = 2/4'),
      L(3.6, ['3.NF.3'], 'Compare fractions with the same top or bottom'),
    ],
  },
  'm.shapes': {
    subject: 'math', name: 'Shapes, area & perimeter', icon: '🔷', roles: ['builder', 'smith', 'any'],
    levels: [
      L(2.0, ['2.G.1'], 'Name shapes by sides and corners'),
      L(2.3, ['2.G.2'], 'Rows and columns of squares'),
      L(3.0, ['3.MD.6'], 'Area by counting squares'),
      L(3.2, ['3.MD.7'], 'Area = length × width'),
      L(3.4, ['3.MD.8'], 'Perimeter'),
    ],
  },

  // ------------------------------------------------------------------ READING
  'r.phonics': {
    subject: 'reading', name: 'Word sounds & spelling', icon: '🔤', roles: ['lore', 'any'],
    levels: [
      L(1.8, ['2.R.3a'], 'Long vowels: silent e and vowel teams'),
      L(2.0, ['2.R.3i'], 'oi, oy, ou, ow, au, aw, oo'),
      L(2.2, ['2.R.3f', '2.R.3g'], 'ph, gh, ch, tch, dge'),
      L(2.4, ['2.R.3h'], 'Silent letters: kn, wr, mb; soft c and g'),
      L(2.6, ['2.R.3a', '3.R.3b'], 'Syllables in longer words'),
      L(3.0, ['3.R.3e', '2.R.3k'], 'Tricky words: spell it right'),
    ],
  },
  'r.words': {
    subject: 'reading', name: 'Word parts', icon: '🧩', roles: ['lore', 'any'],
    levels: [
      L(2.0, ['2.R.3e', '2.R.9c'], 'Compound words'),
      L(2.3, ['2.R.3d', '2.R.9b'], 'Prefixes: un-, re-, pre-'),
      L(2.6, ['2.R.3d', '2.R.9b'], 'Suffixes: -ful, -less, -er, -est, -ly'),
      L(3.0, ['3.R.3c', '3.R.9b'], 'More prefixes and suffixes: dis-, mis-, -able, -ness'),
    ],
  },
  'r.vocab': {
    subject: 'reading', name: 'Word meanings', icon: '💬', roles: ['lore', 'any'],
    levels: [
      L(2.0, ['2.R.9a'], 'Figure out a word from the sentence'),
      L(2.4, ['2.R.9'], 'Words with two meanings'),
      L(2.7, ['2.R.8'], 'Feeling words and sense words'),
      L(3.2, ['3.R.8'], 'Similes and metaphors'),
    ],
  },
  'r.comp': {
    subject: 'reading', name: 'Reading for meaning', icon: '📖', roles: ['lore', 'quest'],
    // levels here pick passage difficulty and question type
    levels: [
      L(2.0, ['2.R.5'], 'Who, what, where, when'),
      L(2.3, ['2.R.5', '2.R.7'], 'Why and how; how characters feel'),
      L(2.7, ['2.R.6', '2.R.10'], 'Main idea and order of events'),
      L(3.1, ['3.R.5', '3.R.6'], 'Main idea and details; prove it from the text'),
      L(3.4, ['3.R.7', '3.R.8'], 'Cause and effect; describe the character'),
    ],
  },

  // ------------------------------------------------------------------ SCIENCE
  's.earth': {
    subject: 'science', name: 'Changing land & water', icon: '⛰️', roles: ['ranger', 'miner', 'any'],
    levels: [
      L(2.0, ['2.1.1'], 'Landforms: canyon, valley, lake, floodplain'),
      L(2.3, ['2.1.2'], 'Fast changes and slow changes'),
      L(2.6, ['2.1.3'], 'Stopping wind and water from wearing land away'),
    ],
  },
  's.living': {
    subject: 'science', name: 'Habitats & living things', icon: '🦌', roles: ['ranger', 'fisher', 'any'],
    levels: [
      L(2.0, ['2.2.1'], 'Who lives where'),
      L(2.3, ['2.2.2'], 'Body parts that help them survive'),
      L(2.6, ['2.2.3'], 'Spreading seeds and pollinating'),
      L(2.8, ['2.2.4'], 'Copying nature to solve problems'),
    ],
  },
  's.matter': {
    subject: 'science', name: 'Materials & heat', icon: '🔥', roles: ['smith', 'cook', 'any'],
    levels: [
      L(2.0, ['2.3.1'], 'Sort materials by properties'),
      L(2.3, ['2.3.2'], 'Pick the right material for the job'),
      L(2.6, ['2.3.4'], 'Heating and cooling: can it change back?'),
    ],
  },
  's.weather': {
    subject: 'science', name: 'Weather & climate', icon: '🌦️', roles: ['ranger', 'farmer', 'any'],
    levels: [
      L(2.8, ['3.1.1'], 'Weather in each season'),
      L(3.1, ['3.1.2'], 'Climates around the world'),
      L(3.4, ['3.1.3'], 'Staying safe from weather hazards'),
    ],
  },
  's.life': {
    subject: 'science', name: 'Life cycles & traits', icon: '🐣', roles: ['ranger', 'farmer', 'any'],
    levels: [
      L(2.9, ['3.2.1'], 'Life cycles'),
      L(3.1, ['3.2.2', '3.2.3'], 'Traits from parents and from the environment'),
      L(3.3, ['3.2.4', '3.2.5'], 'Traits that help living things survive'),
    ],
  },
  's.forces': {
    subject: 'science', name: 'Forces & magnets', icon: '🧲', roles: ['smith', 'any'],
    levels: [
      L(2.9, ['3.3.1'], 'Balanced and unbalanced forces'),
      L(3.1, ['3.3.2', '3.3.3'], 'Patterns of motion; gravity'),
      L(3.3, ['3.3.4', '3.3.5'], 'Magnets and static electricity'),
    ],
  },

  // ------------------------------------------------------------------ SOCIAL STUDIES
  'ss.maps': {
    subject: 'social', name: 'Maps & directions', icon: '🗺️', roles: ['guide', 'any'],
    levels: [
      L(1.8, ['2.2.2'], 'North, south, east and west'),
      L(2.1, ['2.2.2'], 'The 8-point compass rose'),
      L(2.3, ['2.2.2'], 'Map title, key and symbols'),
      L(2.5, ['2.2.2'], 'Grid maps: find the square'),
      L(2.7, ['2.2.1'], 'Continents, oceans, poles and the equator'),
      L(2.9, ['2.2.1', '3.2.1'], 'Utah’s neighbors; town, state, country, continent'),
    ],
  },
  'ss.utah': {
    subject: 'social', name: 'Utah: land & symbols', icon: '🐝', roles: ['lore', 'guide', 'any'],
    levels: [
      L(2.0, ['2.1.4'], 'Utah’s nickname, motto and symbols'),
      L(2.3, ['2.2.3'], 'Utah’s mountains, lakes and canyons'),
      L(2.6, ['2.2.4', '2.2.5'], 'How people change the land: dams, canals, roads'),
      L(2.8, ['2.2.6'], 'Natural resources and taking care of them'),
    ],
  },
  'ss.history': {
    subject: 'social', name: 'History & heroes', icon: '🏛️', roles: ['lore', 'quest', 'any'],
    levels: [
      L(2.0, ['2.1.1'], 'Long ago and today; putting events in order'),
      L(2.3, ['2.1.1', '2.1.2'], 'Primary sources'),
      L(2.5, ['2.1.4', '2.1.5'], 'People behind symbols and landmarks'),
      L(2.7, ['2.3.6'], 'Holidays and why we celebrate'),
      L(2.9, ['2.1.3'], 'The Declaration of Independence'),
    ],
  },
  'ss.civics': {
    subject: 'social', name: 'Community & government', icon: '⚖️', roles: ['guard', 'lore', 'any'],
    levels: [
      L(2.0, ['2.3.1', '2.3.2'], 'Good community members, rights and responsibilities'),
      L(2.4, ['2.3.4', '2.3.5'], 'What a town government does; leaders'),
      L(3.0, ['3.1.2', '3.1.3', '3.1.5'], 'The Constitution and three branches'),
      L(3.2, ['3.1.1', '3.1.4'], 'Kinds of government; First Amendment rights'),
      L(3.4, ['3.3.5', '3.3.6'], 'Voting and taxes'),
    ],
  },
  'ss.econ': {
    subject: 'social', name: 'Money choices & work', icon: '🧺', roles: ['merchant', 'banker', 'any'],
    levels: [
      L(1.8, ['1.4.1'], 'Needs and wants'),
      L(2.0, ['2.4.4'], 'Goods and services; producers and consumers'),
      L(2.3, ['2.4.1'], 'Why save?'),
      L(2.6, ['2.4.2'], 'Scarcity and choices'),
      L(2.8, ['2.4.5'], 'Making, moving and selling goods'),
    ],
  },
};

export const skillsOf = (subject) => Object.keys(SKILLS).filter((k) => SKILLS[k].subject === subject);

// Starting level for a skill given the child's grade (decimal: 2.0 = start of 2nd grade).
// We start a little below grade level and let fast placement move them up quickly.
export function startLevel(skillId, grade) {
  const lv = SKILLS[skillId].levels;
  let best = 0;
  for (let i = 0; i < lv.length; i++) if (lv[i].g <= grade - 0.3) best = i;
  return best;
}

// Standards covered at a grade, for the parent report
export function standardsForGrade(grade) {
  const out = new Map();
  for (const [id, s] of Object.entries(SKILLS)) s.levels.forEach((l, i) => {
    for (const code of l.std) if (code.startsWith(String(grade) + '.')) {
      if (!out.has(code)) out.set(code, []);
      out.get(code).push({ skill: id, level: i });
    }
  });
  return out;
}
