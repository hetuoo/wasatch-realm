// Every scripted line in the game, as { v: { voice, speed }, text } (shared by bake-voices and counting tools)
import { QUESTS } from '../src/data/quests.js';
import { YOUNG_HI } from '../src/game/dialogue.js';
import { NPCS, VILLAGER_LINES } from '../src/data/npcs.js';
import { SKYE_LINES } from '../src/learn/guide.js';
import { ROLE_TIPS } from '../src/game/dialogue.js';
import { voiceFor, lineKey, VILLAGER_F, VILLAGER_M } from '../src/learn/cast.js';
import { tts } from '../src/learn/tts.js';
import { PASSAGES } from '../src/learn/data/passages.js';
import { structure } from '../src/learn/evidence.js';
import { PROOF_LINE } from '../src/ui/reading.js';
import { CHAPTERS, STORY_LINES } from '../src/learn/data/story.js';
import { STICKERS } from '../src/learn/data/stickers.js';
import { allSkyeLines } from '../src/learn/data/skye-talk.js';
import { kLines } from '../src/learn/gen/k.js';
import { KBANK } from '../src/learn/data/kbank.js';


export function collectLines() {
const lines = [];
const add = (speaker, text, def) => { if (text && typeof text === 'string') lines.push({ v: voiceFor(speaker, def), text: tts.clean(text.replace(/^\[[^\]]*\]\s*/, '')) }); };
for (const arr of Object.values(SKYE_LINES)) for (const t of arr) add('skye', t);
for (const q0 of QUESTS) for (const q of q0.young ? [q0, { ...q0, ...q0.young }] : [q0]) {   // (+ the young version)
  for (const t of q.offer || []) add(q.giver, t);
  add(q.giver, q.accept || 'Thank you.');
  add(q.giver, 'Will you help?');
  for (const st of q.steps) {
    for (const t of st.say || []) add(st.npc || q.giver, t);
    if (st.intro) add(st.npc, st.intro);
  }
}
for (const n of NPCS) {
  for (const t of n.lines || []) add(n.id, t);
  add(n.id, 'Anything else?');
  for (const t of n.young?.lines || YOUNG_HI) add(n.id, t);   // young players' short hellos
  for (const t of ROLE_TIPS[n.role] || []) add(n.id, t);
}
// read-along passages (one file per sentence, so words can light up), their questions and every answer choice
for (const p of PASSAGES) {
  for (const st of structure(p).sentences) add('reader', st.text);
  for (const q of p.qs) { add('skye', q.q); add('skye', q.a); for (const w of q.w) add('skye', w); }
}
for (const t of [PROOF_LINE, 'Your answer is right! But that sentence doesn’t prove it. Find the sentence that does.', 'The proof is in this glowing part. Read it again.',
  'You found the right part of the story! Read it again carefully. Does it match your answer?', 'Think about the WHOLE story, not just one part. Here is how each part begins.',
  'Let’s look back. The answer is in this part of the story.', 'Read this sentence very carefully.', '🔍 You proved it!']) add('skye', t);
// Skye's Secret: every line in its character's voice (narration = 'story'), cliffhangers, teasers; sticker facts
for (const c of CHAPTERS) {
  for (const [who, t] of c.lines) add(who, t);
  add('story', c.cliff);
  add('skye', c.teaser);
  for (const [who, t] of c.young?.lines || []) add(who, t);
  if (c.young) add('story', c.young.cliff);
}
for (const t of Object.values(STORY_LINES)) add('skye', t);
for (const t of ['Yay! Let’s go!', 'You did it!']) add('skye', t);   // the young storybook's endings
for (const t of ['You finished today’s Trail! Tweet tweet hooray! The rest of the day is free adventure time!', 'You did it! You are a Keeper of the Song!']) add('skye', t);
for (const st of STICKERS) if (st.fact) add('skye', st.fact);
// every sentence Skye builds from a name/place/thing (guide + spotter), one sentence per file
for (const [who, t] of allSkyeLines()) add(who, t);
// kindergarten: every question, every picture answer (said without its picture) and every explanation
const noPic = (t) => t.replace(/^[^\p{L}\p{N}]+/u, '').trim();
for (const t of kLines()) add('skye', t);
for (const levels of Object.values(KBANK)) for (const list of levels) for (const it of list) { add('skye', it.q); add('skye', noPic(it.a)); for (const w of it.w) add('skye', noPic(w)); add('skye', it.why); }
for (const t of ['Listen again, and think about each picture.', 'Here are today’s jobs. Touch one to hear it, then pick Help now!', 'Want a hint? Tap the light bulb.']) add('skye', t);
for (const voice of [...VILLAGER_F, ...VILLAGER_M]) for (const t of VILLAGER_LINES) lines.push({ v: { voice, speed: 1.0 }, text: tts.clean(t) });
  return lines;
}
