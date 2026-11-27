// Reading generators: phonics/spelling, word parts, word meanings, comprehension.
import { choice } from './util.js';
import { PASSAGES } from '../data/passages.js';
import { PASSAGES2 } from '../data/passages2.js';

// [word, picture, misspellings]
const SPELL = [
  // long vowels: silent e and vowel teams
  [['cake', '🎂', ['caek', 'kak', 'cack']], ['boat', '⛵', ['bote', 'boet', 'bowt']], ['kite', '🪁', ['kight', 'kit', 'kiet']], ['rain', '🌧️', ['rane', 'rayn', 'ran']], ['tree', '🌳', ['tre', 'trea', 'trey']], ['snail', '🐌', ['snale', 'snayl', 'snal']], ['bike', '🚲', ['bik', 'biek', 'byke']], ['goat', '🐐', ['gote', 'goet', 'gowt']], ['leaf', '🍃', ['leef', 'lefe', 'lef']], ['cube', '🧊', ['kube', 'cub', 'cuebe']], ['seed', '🌱', ['sead', 'sede', 'sed']], ['rope', '🪢', ['roap', 'rop', 'roep']]],
  // diphthongs and vowel teams oi oy ou ow au aw oo
  [['coin', '🪙', ['coyn', 'cone', 'koin']], ['boy', '👦', ['boi', 'boye', 'bow']], ['cloud', '☁️', ['clowd', 'clod', 'cluod']], ['cow', '🐄', ['cou', 'caw', 'coe']], ['saw', '🪚', ['sau', 'sow', 'soa']], ['moon', '🌙', ['mune', 'mon', 'moun']], ['book', '📖', ['buk', 'bouk', 'boke']], ['owl', '🦉', ['oul', 'aul', 'olw']], ['mouse', '🐭', ['mows', 'mous', 'mose']], ['toy', '🧸', ['toi', 'toye', 'tow']], ['paw', '🐾', ['pau', 'poa', 'pow']], ['spoon', '🥄', ['spune', 'spon', 'spoun']]],
  // ph gh ch tch dge
  [['phone', '📞', ['fone', 'phon', 'foan']], ['laugh', '😂', ['laff', 'lagh', 'lauf']], ['watch', '⌚', ['wach', 'woch', 'watsh']], ['bridge', '🌉', ['brij', 'bridj', 'bridg']], ['match', '🔥', ['mach', 'matsh', 'macth']], ['badge', '📛', ['baj', 'badj', 'bage']], ['graph', '📊', ['graf', 'graff', 'grapf']], ['chef', '🍳', ['shef', 'cheff', 'shefe']], ['ditch', '🕳️', ['dich', 'ditsh', 'didge']], ['fudge', '🍫', ['fuj', 'fudj', 'fuge']]],
  // silent letters, soft c and g
  [['knee', '🦵', ['nee', 'kne', 'knea']], ['knot', '🪢', ['not', 'knott', 'nott']], ['write', '✍️', ['rite', 'wright', 'writ']], ['lamb', '🐑', ['lam', 'lahm', 'lamm']], ['thumb', '👍', ['thum', 'thumm', 'tumb']], ['comb', '🪮', ['coam', 'kome', 'com']], ['wrist', '🤚', ['rist', 'wirst', 'wrisst']], ['knife', '🔪', ['nife', 'knif', 'kniff']], ['city', '🏙️', ['sity', 'citty', 'sitee']], ['giant', '🧌', ['jiant', 'gient', 'jyant']], ['ice', '🧊', ['ise', 'iss', 'yce']], ['page', '📄', ['paje', 'payge', 'pag']]],
];
const SPELL_HINTS = [
  [`Long vowels often have a silent e at the end, or two vowels together.`, `In a vowel team, the first vowel usually says its name.`],
  [`Listen for the vowel sound in the middle.`, `oi/oy say "oy", ou/ow can say "ow", au/aw say "aw", oo says "oo".`],
  [`Some letter teams make surprising sounds.`, `ph and gh can say "f". After a short vowel, "ch" is often spelled tch, and "j" is spelled dge.`],
  [`Some letters are silent: k in kn, w in wr, b in mb.`, `c sounds like s before e, i or y. g can sound like j before e, i or y.`],
];
const SYLL = [['rabbit', 2], ['canyon', 2], ['mountain', 2], ['pancake', 2], ['butterfly', 3], ['banana', 3], ['elephant', 3], ['waterfall', 3], ['adventure', 3], ['avalanche', 3], ['dinosaur', 3], ['honeybee', 3], ['caterpillar', 4], ['watermelon', 4], ['Timpanogos', 4], ['helicopter', 4], ['blanket', 2], ['pumpkin', 2], ['bicycle', 3], ['porcupine', 3]];
const TRICKY = [['because', ['becuz', 'becaus', 'beacuse']], ['friend', ['frend', 'freind', 'frind']], ['said', ['sed', 'sayd', 'siad']], ['people', ['peeple', 'pepol', 'peopel']], ['could', ['cud', 'cood', 'coud']], ['enough', ['enuf', 'enuff', 'enogh']], ['beautiful', ['butiful', 'beutiful', 'beatiful']], ['again', ['agen', 'agian', 'ugain']], ['answer', ['anser', 'ansewr', 'ancer']], ['busy', ['bizzy', 'buzy', 'bisy']], ['eight', ['ate', 'eigt', 'aight']], ['island', ['iland', 'eyeland', 'islend']], ['through', ['thru', 'throo', 'throgh']], ['different', ['diffrent', 'diferent', 'diffirent']]];

const phonics = [0, 1, 2, 3].map((lv) => (r) => {
  const [w, pic, bad] = r.pick(SPELL[lv]);
  return {
    prompt: `${pic}  Which spelling is right?`, say: `Which spelling is right for ${w}?`, noReadChoices: true,
    visual: { type: 'emoji', text: pic },
    answer: choice(r, { text: w }, bad.map((b) => ({ text: b })), 4, (o) => o.text),
    hints: [SPELL_HINTS[lv][0], SPELL_HINTS[lv][1], `It's spelled ${w.split('').join('-')}.`],
  };
});
phonics.push((r) => {
  const [w, n] = r.pick(SYLL);
  return { prompt: `How many syllables are in "${w}"?`, say: `How many syllables are in ${w}?`, answer: choice(r, n, [n - 1, n + 1, n + 2].filter((x) => x > 0)), hints: [`A syllable is a beat. Clap as you say it.`, `Every syllable has a vowel sound. Say it slowly.`, `${w}: ${n} beats.`] };
});
phonics.push((r) => {
  const [w, bad] = r.pick(TRICKY);
  return { prompt: `Which word is spelled correctly?`, say: `Which is the right way to spell ${w}?`, noReadChoices: true, answer: choice(r, { text: w }, bad.map((b) => ({ text: b })), 4, (o) => o.text), hints: [`This is a tricky word. It doesn't follow the usual rules.`, `Picture how it looks in a book.`, `It's spelled ${w.split('').join('-')}.`] };
});

// ------------------------------------------------------------------ word parts
const COMPOUNDS = [['snow', 'shoe', 'snowshoe', 'a shoe for walking on snow'], ['camp', 'fire', 'campfire', 'a fire at a camp'], ['water', 'fall', 'waterfall', 'water falling down a cliff'], ['sun', 'flower', 'sunflower', 'a flower that follows the sun'], ['rain', 'coat', 'raincoat', 'a coat for rain'], ['bee', 'hive', 'beehive', 'a home for bees'], ['horse', 'shoe', 'horseshoe', 'a shoe for a horse'], ['back', 'pack', 'backpack', 'a pack you carry on your back'], ['moon', 'light', 'moonlight', 'light from the moon'], ['star', 'fish', 'starfish', 'a sea animal shaped like a star'], ['fire', 'fly', 'firefly', 'a bug that glows'], ['black', 'smith', 'blacksmith', 'a person who makes things from iron']];
const PREFIX = [
  ['un', 'happy', 'not happy'], ['un', 'safe', 'not safe'], ['un', 'lock', 'open the lock'], ['un', 'kind', 'not kind'], ['un', 'tie', 'take the knot out'], ['un', 'fair', 'not fair'],
  ['re', 'fill', 'fill again'], ['re', 'build', 'build again'], ['re', 'read', 'read again'], ['re', 'pack', 'pack again'], ['re', 'paint', 'paint again'],
  ['pre', 'heat', 'heat before'], ['pre', 'view', 'look at before'], ['pre', 'pay', 'pay before'],
];
const SUFFIX = [
  ['hope', 'ful', 'full of hope'], ['help', 'ful', 'full of help'], ['color', 'ful', 'full of color'], ['fear', 'less', 'without fear'], ['home', 'less', 'without a home'], ['care', 'less', 'without care'],
  ['farm', 'er', 'a person who farms'], ['teach', 'er', 'a person who teaches'], ['fast', 'est', 'faster than all the others'], ['tall', 'est', 'taller than all the others'], ['slow', 'ly', 'in a slow way'], ['quiet', 'ly', 'in a quiet way'],
];
const MORE = [['dis', 'agree', 'not agree', 'pre'], ['dis', 'like', 'not like', 'pre'], ['mis', 'spell', 'spell wrong', 'pre'], ['mis', 'place', 'put in the wrong place', 'pre'], ['break', 'able', 'can be broken', 'suf'], ['wash', 'able', 'can be washed', 'suf'], ['kind', 'ness', 'being kind', 'suf'], ['dark', 'ness', 'being dark', 'suf'], ['dis', 'appear', 'stop being seen', 'pre'], ['fair', 'ness', 'being fair', 'suf']];

const words = [
  (r) => {
    const [a, b, w, mean] = r.pick(COMPOUNDS);
    if (r.chance(0.5)) return { prompt: `${a} + ${b} = ?`, say: `Put together ${a} and ${b}.`, answer: choice(r, { text: w }, r.shuffle(COMPOUNDS).filter((c) => c[2] !== w).slice(0, 3).map((c) => ({ text: c[2] })), 4, (o) => o.text), hints: [`A compound word is two small words stuck together.`, `Say "${a}" then "${b}" fast.`, `${a} + ${b} = ${w}`] };
    return { prompt: `What does "${w}" probably mean?`, answer: choice(r, { text: mean }, r.shuffle(COMPOUNDS).filter((c) => c[2] !== w).slice(0, 3).map((c) => ({ text: c[3] })), 4, (o) => o.text), hints: [`Split it into two words.`, `${w} = ${a} + ${b}.`, `A ${w} is ${mean}.`] };
  },
  (r) => {
    const [p, base, mean] = r.pick(PREFIX), w = p + base;
    return { prompt: `What does "${w}" mean?`, answer: choice(r, { text: mean }, r.shuffle(PREFIX).filter((x) => x[2] !== mean).slice(0, 3).map((x) => ({ text: x[2] })), 4, (o) => o.text), hints: [`Find the prefix at the start: "${p}-".`, `un- means not or the opposite. re- means again. pre- means before.`, `${w} means ${mean}.`] };
  },
  (r) => {
    const [base, s, mean] = r.pick(SUFFIX), w = base + s;
    if (r.chance(0.5)) return { prompt: `What does "${w}" mean?`, answer: choice(r, { text: mean }, r.shuffle(SUFFIX).filter((x) => x[2] !== mean).slice(0, 3).map((x) => ({ text: x[2] })), 4, (o) => o.text), hints: [`Find the suffix at the end: "-${s}".`, `-ful means full of. -less means without. -er can mean a person who. -est means more than all the others. -ly means in a ___ way.`, `${w} means ${mean}.`] };
    return { prompt: `Which word means "${mean}"?`, answer: choice(r, { text: w }, [{ text: base + (s === 'ful' ? 'less' : s === 'less' ? 'ful' : s === 'er' ? 'ly' : s === 'est' ? 'er' : 'ful') }, { text: base }, { text: base + 'ing' }], 4, (o) => o.text), hints: [`Which ending matches the meaning?`, `-ful = full of, -less = without, -er = a person who or more, -est = more than all, -ly = in a ___ way.`, `"${mean}" is ${w}.`] };
  },
  (r) => {
    const [a, b, mean, kind] = r.pick(MORE), w = a + b;
    return { prompt: `What does "${w}" mean?`, answer: choice(r, { text: mean }, r.shuffle(MORE).filter((x) => x[2] !== mean).slice(0, 3).map((x) => ({ text: x[2] })), 4, (o) => o.text), hints: [kind === 'pre' ? `Look at the start: "${a}-".` : `Look at the end: "-${b}".`, `dis- means not, mis- means wrongly, -able means can be, -ness means being.`, `${w} means ${mean}.`] };
  },
];

// ------------------------------------------------------------------ word meanings
const CONTEXT = [
  ['The trail was so steep that we climbed on our hands and feet.', 'steep', 'going sharply up', ['flat and easy', 'wet and muddy', 'long and dark']],
  ['The tired hikers were famished, so they ate every bite of supper.', 'famished', 'very hungry', ['very sleepy', 'very cold', 'very full']],
  ['The cave was so murky that we could not see our own hands.', 'murky', 'dark and hard to see in', ['bright and sunny', 'warm and dry', 'loud and busy']],
  ['Wren gazed at the lake for a long time without blinking.', 'gazed', 'looked for a long time', ['ran quickly', 'shouted loudly', 'swam far']],
  ['The baby deer was timid and hid behind its mother.', 'timid', 'shy and scared', ['brave and bold', 'big and strong', 'fast and loud']],
  ['After the storm, the river was swift and carried logs away.', 'swift', 'fast', ['slow', 'empty', 'frozen']],
  ['Brann was exhausted after working at the forge all night.', 'exhausted', 'very tired', ['very happy', 'very hungry', 'very cold']],
  ['The pioneers built a sturdy cabin that stood for a hundred years.', 'sturdy', 'strong', ['tiny', 'shaky', 'pretty']],
  ['The moose was enormous, taller than the lodge door.', 'enormous', 'very big', ['very small', 'very fast', 'very old']],
  ['Hal was delighted when his trees gave twice as many apples.', 'delighted', 'very happy', ['very angry', 'very scared', 'very bored']],
  ['The ancient stone was older than any town in the valley.', 'ancient', 'very old', ['brand new', 'very soft', 'very shiny']],
  ['We trudged through the deep snow, one heavy step at a time.', 'trudged', 'walked slowly and heavily', ['skipped happily', 'flew', 'slid quickly']],
];
const MULTI = [
  ['The dog’s bark woke the whole lodge.', 'bark', 'the sound a dog makes', 'the outside of a tree'],
  ['Moss grew on the bark of the old pine.', 'bark', 'the outside of a tree', 'the sound a dog makes'],
  ['Marta caught a fish with a brand new hook.', 'caught', 'pulled out of the water', 'got sick with'],
  ['The bat flew out of the cave at sunset.', 'bat', 'a flying animal', 'a stick for hitting a ball'],
  ['Hal swung the bat and hit the apple off the post.', 'bat', 'a stick for hitting a ball', 'a flying animal'],
  ['The miner found a rock with a gold ring around it.', 'ring', 'a circle shape', 'the sound of a bell'],
  ['Please wait while I ring the town bell.', 'ring', 'make a bell sound', 'a circle shape'],
  ['We sat on the bank of the river to eat lunch.', 'bank', 'the land beside a river', 'a place that keeps money'],
  ['Pell keeps the coins safe in the bank.', 'bank', 'a place that keeps money', 'the land beside a river'],
  ['The fox has a long, fluffy tail.', 'tail', 'the end of an animal’s body', 'a story'],
  ['A light breeze moved the aspen leaves.', 'light', 'soft and gentle', 'the opposite of dark'],
  ['Turn on the light so we can read.', 'light', 'something that makes it bright', 'not heavy'],
];
const FEEL = [
  ['Hal’s hands shook and his heart pounded as the bear came closer.', 'How does Hal feel?', 'scared', ['bored', 'sleepy', 'silly']],
  ['Ruth stomped her foot and her face turned red when the coyotes took another chicken.', 'How does Ruth feel?', 'angry', ['calm', 'proud', 'sleepy']],
  ['Wren jumped up and down and cheered when she reached the summit.', 'How does Wren feel?', 'excited', ['sad', 'worried', 'grumpy']],
  ['Tomas sat alone and sighed. His friends had left without him.', 'How does Tomas feel?', 'lonely', ['excited', 'angry', 'brave']],
  ['Nell stood tall and walked toward the noise, even though it was dark.', 'How does Nell feel?', 'brave', ['bored', 'silly', 'sleepy']],
];
const SENSE = [['The bacon sizzled and popped in the pan.', 'hearing'], ['The snow crunched under our boots.', 'hearing'], ['The lake sparkled like a thousand diamonds.', 'sight'], ['The bread smelled warm and sweet.', 'smell'], ['The moss was soft and squishy under my hand.', 'touch'], ['The apple tasted sweet and juicy.', 'taste'], ['Bright red and gold leaves covered the hills.', 'sight'], ['Smoke from the campfire tickled my nose.', 'smell']];
const FIG = [
  ['The lake was as smooth as glass.', 'The lake was very calm and flat', ['The lake was made of glass', 'The lake was broken', 'The lake was cold']],
  ['Brann is as strong as an ox.', 'Brann is very strong', ['Brann looks like an ox', 'Brann eats grass', 'Brann is slow']],
  ['The snow was a white blanket over the town.', 'Snow covered the whole town', ['Someone put a blanket on the town', 'The town was warm', 'The snow was cozy to sleep in']],
  ['Wren ran like the wind down the trail.', 'Wren ran very fast', ['Wren blew around', 'Wren was cold', 'Wren ran slowly']],
  ['The stars were diamonds in the night sky.', 'The stars were bright and sparkly', ['The stars were rocks', 'Someone lost diamonds', 'The sky was falling']],
  ['Hal’s apples were as red as fire.', 'The apples were very red', ['The apples were hot', 'The apples were burning', 'The apples were rotten']],
  ['The old miner’s voice was a rusty gate.', 'His voice sounded rough and creaky', ['He was made of metal', 'He opened a gate', 'His voice was very sweet']],
  ['The baby deer was as quiet as a mouse.', 'The deer made almost no sound', ['The deer was small and gray', 'The deer ate cheese', 'The deer was scared of mice']],
];
const vocab = [
  (r) => {
    const [sent, w, mean, wrong] = r.pick(CONTEXT);
    return { prompt: `"${sent}"\n\nWhat does "${w}" mean?`, answer: choice(r, { text: mean }, wrong.map((t) => ({ text: t })), 4, (o) => o.text), hints: [`Read the whole sentence. The other words give clues.`, `Find the part of the sentence that explains "${w}".`, `"${w}" means ${mean}.`] };
  },
  (r) => {
    const [sent, w, mean, other] = r.pick(MULTI);
    return { prompt: `"${sent}"\n\nIn this sentence, "${w}" means...`, answer: choice(r, { text: mean }, [{ text: other }], 2, (o) => o.text), hints: [`"${w}" has more than one meaning.`, `Which meaning makes sense in THIS sentence?`, `Here "${w}" means ${mean}.`] };
  },
  (r) => {
    if (r.chance(0.5)) { const [sent, q, a, w] = r.pick(FEEL); return { prompt: `"${sent}"\n\n${q}`, answer: choice(r, { text: a }, w.map((t) => ({ text: t })), 4, (o) => o.text), hints: [`Look at what the character does with their body.`, `Which words show the feeling?`, `The character feels ${a}.`] }; }
    const [sent, sense] = r.pick(SENSE);
    return { prompt: `"${sent}"\n\nWhich sense do these words use?`, answer: choice(r, { text: sense }, ['sight', 'hearing', 'smell', 'taste', 'touch'].map((t) => ({ text: t })), 4, (o) => o.text), hints: [`Our five senses: sight, hearing, smell, taste, touch.`, `Would you see it, hear it, smell it, taste it or feel it?`, `It uses ${sense}.`] };
  },
  (r) => {
    const [sent, mean, w] = r.pick(FIG);
    return { prompt: `"${sent}"\n\nWhat does this mean?`, answer: choice(r, { text: mean }, w.map((t) => ({ text: t })), 4, (o) => o.text), hints: [`This compares two things. It doesn't mean it exactly.`, `What do the two things have in common?`, `It means: ${mean}.`] };
  },
];

// ------------------------------------------------------------------ comprehension
const COMP_TYPES = [
  ['detail', 'when'], ['detail', 'when', 'why', 'feel', 'vocab'], ['main', 'order', 'detail', 'why', 'feel'],
  ['main', 'evidence', 'why', 'order', 'vocab'], ['cause', 'trait', 'evidence', 'main'],
];
export function passageFor(level, r, avoid = []) {
  const maxG = [2.3, 2.6, 2.9, 3.2, 3.5][level];
  let pool = PASSAGES.filter((p) => p.g <= maxG && !avoid.includes(p.id));
  if (!pool.length) pool = PASSAGES.filter((p) => p.g <= maxG);
  return r.pick(pool);
}
export function passageItem(p, qi, r) {
  const q = p.qs[qi];
  return {
    prompt: q.q, visual: { type: 'passage', title: p.title, text: p.text, id: p.id },
    answer: choice(r, { text: q.a }, q.w.map((t) => ({ text: t })), 4, (o) => o.text),
    hints: [`Look back at the passage. The answer is in there.`, q.t === 'main' ? `What is the WHOLE passage about, not just one part?` : q.t === 'why' || q.t === 'cause' ? `Find the part that tells the reason. Words like "because" and "so" help.` : q.t === 'order' ? `Find the words first, next, then, finally.` : q.t === 'infer' ? `The answer isn’t stated directly. What do the clues add up to?` : q.t === 'theme' ? `What lesson or big idea does the whole text show?` : q.t === 'structure' ? `Look at how the text is put together: time order, cause and effect, compare?` : q.t === 'purpose' ? `Why did the author include this? What does it add?` : q.t === 'evidence' ? `Which detail PROVES the idea, not just mentions the topic?` : `Read the part about ${q.q.split(' ').slice(-3).join(' ').replace('?', '')} again.`, `The answer is: ${q.a}.`],
    qtype: q.t, qi,
  };
}
const comp = [0, 1, 2, 3, 4].map((lv) => (r) => {
  const p = passageFor(lv, r);
  const types = COMP_TYPES[lv];
  let idx = p.qs.map((q, i) => (types.includes(q.t) ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) idx = p.qs.map((_, i) => i);
  return passageItem(p, r.pick(idx), r);
});

// ------------------------------------------------------------------ close reading (grades 4-8): the deeper passages
const COMP2_TYPES = [['detail', 'cause', 'feel'], ['main', 'theme', 'cause', 'vocab'], ['infer', 'evidence', 'cause'], ['structure', 'purpose', 'infer'], ['evidence', 'main', 'theme', 'purpose']];
export function passage2For(level, r, avoid = []) {
  const maxG = [4.6, 5.6, 6.6, 7.5, 9][level];
  let pool = PASSAGES2.filter((p) => p.g <= maxG && !avoid.includes(p.id));
  if (!pool.length) pool = PASSAGES2.filter((p) => p.g <= maxG);
  return r.pick(pool);
}
const comp2 = [0, 1, 2, 3, 4].map((lv) => (r) => {
  const p = passage2For(lv, r);
  let idx = p.qs.map((q, i) => (COMP2_TYPES[lv].includes(q.t) ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) idx = p.qs.map((_, i) => i);
  return passageItem(p, r.pick(idx), r);
});

export const READING = { 'r.phonics': phonics, 'r.words': words, 'r.vocab': vocab, 'r.comp': comp, 'r.comp2': comp2 };
