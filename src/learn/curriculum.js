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

// =============================================================================
// KINDERGARTEN and 1st grade (pre-readers): everything is spoken, answers are pictures.
// Sources: reference/utah-k-standards.md
// =============================================================================
Object.assign(SKILLS, {
  'k.count': { subject: 'math', name: 'Counting', icon: '🔢', roles: ['merchant', 'farmer', 'any'], levels: [
    L(0.0, ['K.CC.5'], 'Count up to 5 things'), L(0.3, ['K.CC.4', 'K.CC.5'], 'Count up to 10 things'),
    L(0.6, ['K.CC.5'], 'Count up to 20 things'), L(0.9, ['K.CC.3'], 'Find the number that matches the group') ] },
  'k.compare': { subject: 'math', name: 'More and fewer', icon: '⚖️', roles: ['merchant', 'any'], levels: [
    L(0.1, ['K.CC.6'], 'Which group has more?'), L(0.4, ['K.CC.6'], 'More, fewer or the same'), L(0.8, ['K.CC.7'], 'Which number is bigger?') ] },
  'k.addsub': { subject: 'math', name: 'Adding and taking away', icon: '➕', roles: ['merchant', 'cook', 'any'], levels: [
    L(0.4, ['K.OA.1', 'K.OA.5'], 'Put together within 5 (pictures)'), L(0.7, ['K.OA.1', 'K.OA.5'], 'Take away within 5 (pictures)'),
    L(1.0, ['K.OA.2'], 'Story problems within 10'), L(1.3, ['K.OA.5'], 'Number facts within 5') ] },
  'k.shapes': { subject: 'math', name: 'Shapes and places', icon: '🔺', roles: ['smith', 'any'], levels: [
    L(0.1, ['K.G.2'], 'Name the shape'), L(0.4, ['K.G.1'], 'Above, below, beside'), L(0.8, ['K.G.3'], 'Flat or solid?') ] },
  'k.letters': { subject: 'reading', name: 'Letters and sounds', icon: '🔤', roles: ['lore', 'any'], levels: [
    L(0.0, ['K.R.3a'], 'Letter names'), L(0.3, ['K.R.3a'], 'Which picture starts with this letter?'),
    L(0.6, ['K.R.3b'], 'Short vowel sounds'), L(0.9, ['K.R.3d'], 'Read a short word and find its picture') ] },
  'k.sounds': { subject: 'reading', name: 'Hearing sounds in words', icon: '👂', roles: ['lore', 'any'], levels: [
    L(0.1, ['K.R.2a'], 'Clap the syllables'), L(0.4, ['K.R.2b'], 'Same first sound'), L(0.7, ['K.R.2b'], 'Same last sound'),
    L(1.0, ['K.R.2c'], 'Put two words together') ] },
  'k.sight': { subject: 'reading', name: 'Sight words', icon: '👀', roles: ['lore', 'any'], levels: [
    L(0.5, ['K.R.3e'], 'Find a sight word'), L(0.9, ['K.R.3e'], 'Find a sight word (more words)') ] },
  'k.weather': { subject: 'science', name: 'Weather and sun', icon: '🌤️', roles: ['ranger', 'farmer', 'any'], levels: [
    L(0.0, ['K.1.1'], 'Name the weather'), L(0.4, ['K.1.2'], 'Dress and act for the weather'), L(0.7, ['K.1.3', 'K.1.4'], 'Sun and shade') ] },
  'k.living': { subject: 'science', name: 'Living things', icon: '🐞', roles: ['ranger', 'fisher', 'naturalist', 'any'], levels: [
    L(0.0, ['K.2.1'], 'What living things need'), L(0.4, ['K.2.2'], 'Where animals live'), L(0.8, ['K.2.3', 'K.2.4'], 'Living things change their homes') ] },
  'k.push': { subject: 'science', name: 'Pushes and pulls', icon: '🛷', roles: ['smith', 'any'], levels: [
    L(0.2, ['K.3.1'], 'Push or pull?'), L(0.6, ['K.3.1', 'K.3.2'], 'Big push, little push, which way') ] },
  'k.history': { subject: 'social', name: 'Long ago and families', icon: '🕯️', roles: ['lore', 'any'], levels: [
    L(0.0, ['K.1.1'], 'Long ago and today'), L(0.4, ['K.1.2'], 'People we remember'), L(0.7, ['K.1.3'], 'How families help') ] },
  'k.maps': { subject: 'social', name: 'Maps and places', icon: '🗺️', roles: ['guide', 'any'], levels: [
    L(0.0, ['K.2.3'], 'Mountain, lake, river, road'), L(0.4, ['K.2.1', 'K.2.2'], 'Maps and globes'), L(0.7, ['K.2.4'], 'Left, right, between') ] },
  'k.helpers': { subject: 'social', name: 'Helpers and rules', icon: '🚒', roles: ['guard', 'any'], levels: [
    L(0.0, ['K.3.3'], 'Community helpers'), L(0.4, ['K.3.1', 'K.3.2'], 'Rules and kindness'), L(0.7, ['K.3.4'], 'Flag, eagle and beehive') ] },
  'k.needs': { subject: 'social', name: 'Needs and wants', icon: '🧺', roles: ['merchant', 'banker', 'any'], levels: [
    L(0.0, ['K.4.1'], 'Needs and wants'), L(0.4, ['K.4.2', 'K.4.3'], 'Work, saving and sharing') ] },
});

// =============================================================================
// GRADES 4-8 (independent readers and teens).
// Sources: reference/utah-grade-4-8-standards.md
// =============================================================================
Object.assign(SKILLS, {
  'm.bigops': { subject: 'math', name: 'Big-number arithmetic', icon: '🧮', roles: ['merchant', 'banker', 'any'], levels: [
    L(3.8, ['4.NBT.4'], 'Add and subtract multi-digit numbers'), L(4.0, ['4.NBT.5'], 'Multiply up to 4 digits by 1 digit'),
    L(4.3, ['4.NBT.6'], 'Divide with remainders'), L(4.8, ['5.NBT.5'], 'Multiply multi-digit numbers'), L(5.4, ['6.NS.2', '6.NS.4'], 'Long division; factors and multiples') ] },
  'm.frac2': { subject: 'math', name: 'Fraction operations', icon: '🥧', roles: ['cook', 'merchant', 'any'], levels: [
    L(4.0, ['4.NF.1', '4.NF.2'], 'Equivalent and compare fractions'), L(4.4, ['4.NF.3'], 'Add and subtract like fractions'),
    L(4.8, ['4.NF.4'], 'Whole number times a fraction'), L(5.2, ['5.NF.1'], 'Add and subtract unlike fractions'),
    L(5.6, ['5.NF.4', '5.NF.7'], 'Multiply fractions'), L(6.2, ['6.NS.1'], 'Divide fractions') ] },
  'm.decimals': { subject: 'math', name: 'Decimals', icon: '🔟', roles: ['merchant', 'banker', 'any'], levels: [
    L(4.6, ['4.NF.6', '4.NF.7'], 'Tenths and hundredths'), L(5.0, ['5.NBT.3', '5.NBT.4'], 'Compare and round decimals'),
    L(5.4, ['5.NBT.7'], 'Add, subtract and multiply decimals'), L(6.0, ['6.NS.3'], 'Divide decimals') ] },
  'm.ratio': { subject: 'math', name: 'Ratios and percents', icon: '📊', roles: ['merchant', 'banker', 'cook', 'any'], levels: [
    L(6.0, ['6.RP.1', '6.RP.2'], 'Ratios and unit rates'), L(6.4, ['6.RP.3'], 'Percent of a number'),
    L(7.0, ['7.RP.2', '7.RP.3'], 'Proportions, discounts and tax'), L(7.4, ['7.RP.3'], 'Percent change') ] },
  'm.integers': { subject: 'math', name: 'Negative numbers', icon: '🌡️', roles: ['ranger', 'any'], levels: [
    L(6.2, ['6.NS.5', '6.NS.7'], 'Negative numbers and absolute value'), L(6.8, ['7.NS.1'], 'Add and subtract integers'),
    L(7.1, ['7.NS.2'], 'Multiply and divide integers'), L(7.5, ['7.NS.3', '6.EE.1'], 'Order of operations with integers') ] },
  'm.algebra': { subject: 'math', name: 'Expressions and equations', icon: '🟰', roles: ['smith', 'banker', 'any'], levels: [
    L(5.6, ['5.OA.1', '6.EE.1'], 'Order of operations and exponents'), L(6.2, ['6.EE.2'], 'Evaluate expressions'),
    L(6.6, ['6.EE.7'], 'One-step equations'), L(7.3, ['7.EE.4'], 'Two-step equations'),
    L(8.0, ['8.EE.7'], 'Variables on both sides'), L(8.4, ['8.EE.5', '8.F.3'], 'Slope and y = mx + b'), L(8.7, ['8.EE.8'], 'Systems of two equations') ] },
  'm.geo2': { subject: 'math', name: 'Geometry', icon: '📐', roles: ['smith', 'any'], levels: [
    L(4.2, ['4.MD.3'], 'Area and perimeter'), L(5.0, ['5.MD.5'], 'Volume of boxes'), L(6.0, ['6.G.1'], 'Area of triangles'),
    L(7.0, ['7.G.4'], 'Circles'), L(7.4, ['7.G.5'], 'Angle facts'), L(8.2, ['8.G.7'], 'The Pythagorean theorem'), L(8.6, ['8.G.9'], 'Cylinders, cones and spheres') ] },
  'm.stats': { subject: 'math', name: 'Data, chance and powers', icon: '🎲', roles: ['any'], levels: [
    L(6.2, ['6.SP.5'], 'Mean, median, mode and range'), L(7.2, ['7.SP.5', '7.SP.7'], 'Probability'),
    L(7.6, ['7.SP.8'], 'Compound probability'), L(8.0, ['8.EE.1', '8.EE.2'], 'Exponent rules and roots'), L(8.3, ['8.EE.3', '8.EE.4'], 'Scientific notation') ] },
  'r.vocab2': { subject: 'reading', name: 'Word power', icon: '🗝️', roles: ['lore', 'any'], levels: [
    L(3.8, ['4.R.9'], 'Context clues'), L(4.4, ['4.R.9', '5.R.9'], 'Greek and Latin roots'), L(5.0, ['5.R.8'], 'Idioms and figurative language'),
    L(6.0, ['6.R.8'], 'Connotation: positive or negative?'), L(7.0, ['7.R.9', '8.R.9'], 'Roots and precise words') ] },
  'r.comp2': { subject: 'reading', name: 'Close reading', icon: '🔎', roles: ['lore', 'quest'], levels: [
    L(4.0, ['4.R.5', '4.R.7'], 'Details and evidence'), L(5.0, ['5.R.5', '5.R.6'], 'Theme and main idea'),
    L(6.0, ['6.R.5'], 'Inference with evidence'), L(7.0, ['7.R.10', '7.R.11'], 'Structure and author’s purpose'), L(8.0, ['8.R.5', '8.R.6'], 'Best evidence; central idea') ] },
  's.space': { subject: 'science', name: 'Earth and space', icon: '🌍', roles: ['ranger', 'miner', 'any'], levels: [
    L(4.0, ['4.4.1', '4.4.2'], 'Stars, day and night, the seasons'), L(5.0, ['5.1.1', '5.1.2', '5.1.3'], 'Earth’s systems, water and erosion'),
    L(6.0, ['6.1.1', '6.1.2'], 'Moon phases, eclipses, gravity'), L(7.0, ['7.2.1', '7.2.2'], 'The rock cycle and plate tectonics') ] },
  's.energy': { subject: 'science', name: 'Energy, waves and forces', icon: '⚡', roles: ['smith', 'any'], levels: [
    L(4.0, ['4.2.1', '4.2.3'], 'Energy and speed; energy moving'), L(4.4, ['4.3.1', '4.3.2'], 'Waves and light'),
    L(7.0, ['7.1.1', '7.1.2'], 'Net force and Newton’s laws'), L(7.4, ['7.1.4', '7.1.5'], 'Magnetism, electricity, gravity'),
    L(8.0, ['8.2.1', '8.2.2'], 'Kinetic and potential energy') ] },
  's.matter2': { subject: 'science', name: 'Matter and chemistry', icon: '⚗️', roles: ['smith', 'cook', 'any'], levels: [
    L(5.0, ['5.2.1', '5.2.3', '5.2.4'], 'Particles, new substances, mass is conserved'), L(6.0, ['6.2.1', '6.2.2'], 'Atoms, molecules and states of matter'),
    L(8.0, ['8.1.1', '8.1.2'], 'Chemical reactions') ] },
  's.life2': { subject: 'science', name: 'Life science', icon: '🧬', roles: ['ranger', 'naturalist', 'fisher', 'any'], levels: [
    L(4.0, ['4.1.1', '4.1.3'], 'Body structures and fossils'), L(5.0, ['5.3.1', '5.3.3'], 'Photosynthesis and decomposers'),
    L(6.0, ['6.4.2', '6.4.3'], 'Food webs and relationships'), L(7.0, ['7.3.1', '7.3.2'], 'Cells and body systems'),
    L(7.5, ['7.4.1', '7.5.2'], 'Genes, traits and natural selection'), L(8.0, ['8.3.1'], 'Photosynthesis and respiration') ] },
  's.climate': { subject: 'science', name: 'Weather, climate and resources', icon: '🌎', roles: ['ranger', 'farmer', 'any'], levels: [
    L(6.0, ['6.3.1', '6.3.2'], 'Water cycle and air pressure'), L(6.5, ['6.3.3', '6.3.4'], 'Climate and the greenhouse effect'),
    L(8.0, ['8.4.1', '8.4.2'], 'Natural resources and human impact') ] },
  'ss.utah4': { subject: 'social', name: 'Utah Studies', icon: '🏜️', roles: ['lore', 'guide', 'any'], levels: [
    L(3.8, ['4.1.1', '4.1.2'], 'Utah’s geography'), L(4.0, ['4.2.1', '4.2.3'], 'Utah’s first peoples'), L(4.3, ['4.2.4', '4.3.1'], 'Explorers and settlers'),
    L(4.6, ['4.3.4', '4.3.7'], 'Railroads and statehood'), L(4.9, ['4.4.1', '4.5.1'], 'Utah’s government today') ] },
  'ss.us': { subject: 'social', name: 'Founding the United States', icon: '🦅', roles: ['lore', 'guard', 'any'], levels: [
    L(5.0, ['5.1.3', '5.1.4'], 'Exploration and colonies'), L(5.3, ['5.2.2', '5.2.3'], 'The Revolution and the Declaration'),
    L(5.6, ['5.3.1', '5.3.3'], 'The Constitution and the three branches') ] },
  'ss.utah7': { subject: 'social', name: 'Utah Studies (deep dive)', icon: '⛰️', roles: ['lore', 'guide', 'any'], levels: [
    L(6.6, ['UT 1.1', 'UT 1.5'], 'Ancient and Native peoples'), L(7.0, ['UT 2.1', 'UT 2.2', 'UT 2.4'], 'Migration and conflict'),
    L(7.3, ['UT 2.6', 'UT 2.7'], 'Railroads, mining and statehood'), L(7.6, ['UT 3.1', 'UT 4.1'], 'Constitution, wars and the 20th century'),
    L(7.9, ['UT 4.5', 'UT 5.3', 'UT 5.4'], 'Resources, economy and growth') ] },
});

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
