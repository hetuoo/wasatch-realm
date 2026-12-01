// Everything Skye says that has a name, place or thing in it, as templates.
// Each SENTENCE holds at most one changing part from a finite list (a town, an animal, a quest step…), so
// `tools/bake-voices.mjs` can pre-record every sentence (see allSkyeLines). At runtime the voice plays a line
// sentence by sentence from those recordings, so Skye is always heard, even with no voice server running.
// (The child's name can't be pre-recorded: lines that use it pass a name-free `spoken` version.)
import { NPCS } from '../../data/npcs.js';
import { QUESTS } from '../../data/quests.js';
import { CREATURES } from '../../game/creatures.js';
import { SPECIES } from '../../world/vegetation.js';
import { TOWNS, PEAKS } from '../../world/towns.js';
import { SUBJECTS, SUBJECT_IDS } from '../curriculum.js';
import { PASSAGES } from './passages.js';
import { FIELD_NOTES } from './science.js';
import { STICKERS } from './stickers.js';
import { item } from '../../game/items.js';
import { SHOP_KINDS } from '../../game/shops.js';
import { RECIPES } from '../../game/crafting.js';
import * as RN from './runes.js';

import { shortName } from '../world.js';
const lower = (s) => s.toLowerCase();
const an = (w) => (/^[aeiou]/i.test(w) ? 'an' : 'a');
const stoneKind = (subject) => (subject === 'social' ? 'history marker' : subject === 'science' ? 'ranger’s sign' : 'Lore Stone');
const HUNT_WHERE = {
  'Jackrabbit': 'Jackrabbits hop around the valley fields.', 'Wild turkey': 'Wild turkeys wander the valleys and foothills.', 'Mule deer': 'Mule deer graze on the foothills.',
  'Black bear': 'Black bears live in the mountain forests.', 'Bull moose': 'Bull moose wander the high forests around Brighton.',
};
export const nodeLabel = (src) => (src[0] === 'tree' ? lower(SPECIES[src[1]]?.name || 'tree') : `${src[1]} rock`);

export const T = {
  // ---- greetings (the name is shown, not spoken)
  hi: 'Tweet tweet!',
  iAmSkye: 'I’m Skye, your guide.',
  welcomeBack: 'Welcome back, friend!',
  stillToLearn: 'We still have a little learning to do today. Let’s go!',
  allDone: 'You already finished today’s Trail. Free adventure time!',
  // ---- leading
  follow: 'Follow me!',
  step: (text) => `${text}.`,
  fishing: 'Let’s go fishing!',
  foundNode: (label) => `I found ${an(label)} ${label}!`,
  braveFood: 'Be brave, and bring food!',
  seeOne: 'I see one!',
  needItems: (n, itemName) => `We need ${n} ${lower(itemName)}.`,
  farTrip: 'That’s far! Let’s fly there with the waystones.',
  flyYoung: 'That’s far! Hold on. Let’s fly!',
  waystoneFrom: (town) => `First, touch the waystone in ${town}.`,
  waystoneTo: (town) => `Then pick ${town} on the map.`,
  restOfWay: 'Now follow me the rest of the way!',
  mentor: (subject) => `${shortName(NPCS.find((n) => n.id === SUBJECTS[subject].mentor)?.name || 'Someone')} has a ${SUBJECTS[subject].path} adventure for you! Let’s go!`,
  stone: (subject, title) => `There’s a glowing ${stoneKind(subject)} called ${title}.`,
  letsRead: 'Let’s read it!',
  studyCreature: (name) => `I see ${an(name)} ${lower(name)} nearby! Let’s study it.`,
  studyPlant: (name) => `See that ${lower(name)}? Let’s study it!`,
  puzzle: (npcName) => `${shortName(npcName)} loves puzzles. Let’s go say hi!`,
  board: (town) => `Let’s check the notice board in ${town}!`,
  boardPath: (subject) => `It always has ${SUBJECTS[subject].path} errands.`,
  quiz: (subject) => `Let’s do a quick ${SUBJECTS[subject].path} quiz right here!`,
  giver: (npcName) => `${shortName(npcName)} needs a hero! Let’s go see what’s up.`,
  climb: (peak) => `Let’s climb ${peak}! The view from the top is amazing.`,
  explore: (town) => `Have you been to ${town}? Let’s go explore!`,
  fishIdea: 'Want to go fishing? I know a great spot!',
  // ---- pointing things out
  pointStone: (subject) => `Ooh, look! A ${stoneKind(subject)}! Walk up to it and press E to read it.`,
  pointStudy: (name) => `Look, ${an(name)} ${lower(name)}! Press Q near it to study it.`,
  pointQuest: (npcName) => `${shortName(npcName)} has a quest for you! Press E to talk.`,
  pointNode: (label, verb) => `There’s ${an(label)} ${label}! Press E to ${verb} it.`,
  pointFish: 'This looks like a great fishing spot! Press E at the water to fish.',
  pointFeather: 'Do you see that beam of light? That’s a piece of my Song Feather!',
  pointBoard: 'That’s a notice board! Townsfolk post errands there. Press E to read it.',
  danger: (name) => `Careful! ${an(name) === 'an' ? 'An' : 'A'} ${lower(name)} is close by! Press F to fight, or run away!`,
  hurt: 'You’re hurt! Open your pack with I and eat some food.',
  town: (town) => `Welcome to ${town}!`,
  summit: (peak) => `We made it to the top of ${peak}! Look how far you can see!`,
  almost: 'We’re almost there!',
  longWay: 'It’s a long way. Hold Shift to run faster!',
  thisWay: 'This way! Follow me!',
  skyeLight: 'Okay! I’ll keep quiet. Press N when you want me.',
  skyeMedium: 'Okay! I’ll only speak up when it matters.',
  skyeHeavy: 'Okay! I’ll read everything with you!',
  scoutHi: 'I’m Skye, your scout. I’ll stay out of your way. Press N anytime and I’ll show you where to go.',
  dusk: 'It’s getting dark! Animals get braver at night, so stay close to town.',
  dawn: 'Good morning! The sun is up. What a great day for an adventure!',
  swim: 'Splash! You’re swimming. Let’s head back to the shore!',
  didYouKnow: 'Did you know?',
  meetWren: 'First, let’s meet my friend Wren! She’ll show you how adventurers live out here.',
  meetWrenY: 'Let’s meet my friend Wren!',   // (kindergarten / 1st grade: Age Rules)
  bonusQuiz: 'Want a bonus quiz for extra coins?',
  lightFire: 'Open your pack with I, then click on your logs to light a fire!',
  studyAny: 'Walk near any animal or plant and press Q to study it!',
  station: (name) => `Let’s go to the ${name}!`,
  inTown: (town) => `It’s in ${town}.`,
  caughtUp: 'We’re all caught up! Go explore anywhere you like.',
  arriveNode: 'Here! Press E to gather it.',
  arrivePlace: 'We’re here!',
  arriveWaystone: 'Touch the waystone with E, then pick the town on the map!',
  arriveCreature: 'There it is! Click or press F to fight. Be careful!',
  // ---- planning (learn/planner.js): working backwards from what a quest needs
  nothingToCook: 'We don’t have anything to cook yet!',
  nothingToMake: 'We don’t have the materials yet!',
  needMore: 'We need a little more first.',
  haveWhatWeNeed: 'Now we have what we need!',
  useFire: 'There’s a campfire right here. Let’s cook on it!',
  rangeFar: 'The cooking range is far away. Let’s make a campfire instead!',
  inBank: 'You have some in your bank! Let’s go get it.',
  levelLow: 'You need a higher level for that one. Let’s practice first!',
  needTool: (tool) => `First we need ${an(tool)} ${tool}.`,
  huntFor: (name) => `I see ${an(name)} ${lower(name)}! Let’s hunt it.`,
  huntWhere: (name) => `${HUNT_WHERE[name] || 'Let’s go hunting.'}`,
  dropsIt: (itemName) => `It drops ${itemName}.`,
  shopSells: (shop) => `The ${shop} sells what we need.`,
  arriveShop: 'Here’s the shop! Walk in and trade.',
  arriveBank: 'Here’s the bank chest! Press E to open it.',
  arriveCook: 'Press E at the fire to cook.',
  arriveStation: (verb) => `Here! Press E to ${verb}.`,
  // ---- the shop counter (learn/do/counter.js)
  cuBiggest: 'Start with the biggest coins, then count on.',
  cuQuarters: 'Start with quarters if you can.',
  cuBills: 'Count the dollar bills first, then the coins.',
  cuAltogether: 'Altogether means add them up.',
  cuCountUp: 'Count up from the price to what they paid.',
  cuLetsLook: 'Let’s look again.',
  cuCountWithMe: 'Let’s count it together!',
  cuStreak: 'Three happy customers in a row! You’re a natural shopkeeper!',
  // ---- science by doing (learn/do/rescue.js, garden.js)
  rsFound: (b) => `A lost ${b}! It's following you. Take it home!`,
  rsWhere: 'Where does it live? Take it there, then press E by it to let it go.',
  rsAsk: 'Not here! Press E by the baby and ask me where it lives.',
  rsThink: (b) => `Think about it: what does a ${b} need? Food, water, and a safe place to hide.`,
  gdWait: 'Our seedlings are growing! Go have fun, and come back to Juniper soon.',
  // ---- notes you act on, clue hunts (learn/do/notes.js)
  ntRead: 'What does the note say? Press L to read it again.',
  ntClue: 'Where does the clue point? Press L to read it again.',
  ntReread: 'Read it again slowly. Every word matters!',
  ntLead: 'Let’s go together. Follow me!',
  ntTryHint: 'Want a hint? Press L and tap the light bulb.',
  // ---- the rune doors (learn/do/runes.js): every prompt is said out loud
  rnFindLetter: (L) => `Find the letter ${L}.`,
  rnStartsWith: (L) => `Which picture starts with ${L}?`,
  rnVowel: (w) => `Which letter is missing in ${w}?`,
  rnReadWord: 'Read the word on the door. Which picture is it?',
  rnSameSound: (w) => `Which picture starts with the same sound as ${w}?`,
  rnSight: (w) => `Find the word ${w}.`,
  rnSpell: (w) => `Spell the word ${w}.`,
  rnCompound: (w) => `Put two words together to make ${w}.`,
  rnMeaning: (m) => `Build the word that means ${m}.`,
  rnTap: 'Tap the runes first, then open the door!',
  rnDone: 'The archive is open! You read the runes!',
  // ---- smarter Skye
  oneTrip: 'We can get everything in one trip!',
  tryAnother: 'Hmm, that isn’t working. Let’s try another way!',
  // ---- workshops (learn/do/workshop.js)
  wsEmpty: 'Give it a try first. Then press the green button!',
  wsStreak: 'Three in a row! You’re a natural!',
  orGrow: 'Your trees are in the ground! Come back in a few days to see them grow.',
  // ---- Bigfoot country (game/bigfoot-country.js, game/boss.js)
  bfKnockBack: 'Did you hear that?! Something knocked back!',
  bfThatWay: 'It came from that way!',
  bfClose: 'He’s right here somewhere. Be ready!',
  bfGlimpse: 'Shhh! Look! Over there, between the trees!',
  bfGolden: 'A golden boulder! Hit it with F just before it lands to knock it back at him!',
  bfVanish: 'Where did he go?! Listen... and watch for the red circle!',
  bfPhoto: 'Bertie is going to flip when he sees this!',
  // ---- food before fights
  hurtNoFood: 'You’re hurt, and we don’t have any food!',
  backAway: 'Back away from the fight first!',
  noFoodFight: 'We have no food with us. Maybe skip this fight!',
  foodBeforeFight: 'Before we fight, let’s pack some food!',
  letsGetFood: 'Let’s get some food.',
  gotFood: 'Now we have food! If you get hurt, press I and click it to eat.',
  fightAnyway: 'Okay, brave adventurer! Let’s go.',
  idle: ['Press N and I’ll show you where to go next!', 'I love flying with you!', 'Want to see your stickers? Press B!', 'Let’s go find something fun to do!'],
};

const SENT = /[^.!?…]+[.!?…]+["'”’)]*|[^.!?…]+$/g;
// Every pre-recordable sentence Skye can say (for tools/bake-voices.mjs): [speaker, text]
export function allSkyeLines() {
  const out = [];
  const add = (t) => { if (typeof t === 'string') for (const p of t.match(SENT) || []) out.push(['skye', p.trim()]); };
  for (const v of Object.values(T)) { if (typeof v === 'string') add(v); else if (Array.isArray(v)) v.forEach(add); }
  for (const q of QUESTS) for (const st of [...q.steps, ...(q.young?.steps || [])]) if (st.text) { add(T.step(st.text)); if (st.count && st.item) add(T.needItems(st.count, item(st.item).name)); }
  for (const s of SUBJECT_IDS) { add(T.mentor(s)); add(T.boardPath(s)); add(T.quiz(s)); }
  for (const p of PASSAGES) add(T.stone(p.subject, p.title));
  for (const s of ['reading', 'social', 'science']) add(T.pointStone(s));
  for (const [id, c] of Object.entries(CREATURES)) { if (FIELD_NOTES[id]) { add(T.studyCreature(c.name)); add(T.pointStudy(c.name)); } if (c.behavior === 'aggressive' || c.behavior === 'boss' || c.behavior === 'neutral') add(T.danger(c.name)); }
  for (const [id, sp] of Object.entries(SPECIES)) { add(T.studyPlant(sp.name)); add(T.pointStudy(sp.name)); }
  for (const id of Object.keys(FIELD_NOTES)) if (SPECIES[id]) add(T.pointStudy(SPECIES[id].name));
  for (const n of NPCS) { add(T.puzzle(n.name)); add(T.giver(n.name)); add(T.pointQuest(n.name)); }
  for (const n of ['furnace', 'anvil', 'cooking range', 'workbench', 'notice board']) add(T.station(n));
  for (const tw of TOWNS) { add(T.inTown(tw.name)); add(T.board(tw.name)); add(T.waystoneFrom(tw.name)); add(T.waystoneTo(tw.name)); add(T.explore(tw.name)); add(T.town(tw.name)); }
  for (const pk of PEAKS) { add(T.climb(pk.name)); add(T.summit(pk.name)); }
  for (const src of [['tree', 'pine'], ['tree', 'oak'], ['tree', 'aspen'], ['tree', 'fir'], ['tree', 'maple'], ['tree', 'dead'], ['tree', 'fruit'], ['tree', 'bush'], ['rock', 'stone'], ['rock', 'copper'], ['rock', 'tin'], ['rock', 'iron'], ['rock', 'coal'], ['rock', 'silver'], ['rock', 'gold']]) {
    const l = nodeLabel(src); add(T.foundNode(l)); add(T.pointNode(l, src[0] === 'tree' ? 'chop' : 'mine'));
  }
  for (const [, c] of Object.entries(CREATURES)) { add(T.huntFor(c.name)); add(T.huntWhere(c.name)); }
  for (const id of new Set(RECIPES.flatMap((r) => Object.keys(r.in)))) add(T.dropsIt(lower(item(id).name)));
  for (const t of ['fishing rod', 'axe', 'pickaxe']) add(T.needTool(t));
  for (const k of Object.values(SHOP_KINDS)) add(T.shopSells(k.name));
  for (const v of ['smelt', 'smith', 'cook', 'craft']) add(T.arriveStation(v));
  for (const b of ['bunny', 'fawn', 'bear cub', 'goat kid']) { add(T.rsFound(b)); add(T.rsThink(b)); }
  for (const L of RN.LETTERS) { add(T.rnFindLetter(L)); add(T.rnStartsWith(L)); }
  for (const w of Object.keys(RN.PICS)) { add(T.rnSameSound(w)); add(T.rnSpell(w)); add(T.rnCompound(w)); }
  for (const w of RN.CVC) add(T.rnVowel(w));
  for (const w of RN.SIGHT.flat()) add(T.rnSight(w));
  for (const lv of RN.SPELL) for (const x of lv) add(T.rnSpell(Array.isArray(x) ? x[2] : x));
  for (const set of RN.AFFIX) for (const x of set) add(T.rnMeaning(x[2]));
  for (const s of STICKERS) if (s.fact) add(s.fact);   // "Did you know?" + a fact
  return out;
}
