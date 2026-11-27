// Pre-records every scripted line in its character's Kokoro voice -> public/voices/*.mp3 + manifest.json
//   npm run bake-voices        (starts the voice server itself if needed; safe to re-run, skips done lines)
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, execFileSync } from 'node:child_process';
import { QUESTS } from '../src/data/quests.js';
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

const OUT = path.resolve('public/voices');
const TTS = process.env.TTS_URL || 'http://127.0.0.1:8788';
fs.mkdirSync(OUT, { recursive: true });
const manPath = path.join(OUT, 'manifest.json');
const manifest = fs.existsSync(manPath) ? JSON.parse(fs.readFileSync(manPath, 'utf8')) : {};

// ---- collect (speaker, text)
const lines = [];
const add = (speaker, text, def) => { if (text && typeof text === 'string') lines.push({ v: voiceFor(speaker, def), text: tts.clean(text.replace(/^\[[^\]]*\]\s*/, '')) }); };
for (const arr of Object.values(SKYE_LINES)) for (const t of arr) add('skye', t);
for (const q of QUESTS) {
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
}
for (const t of Object.values(STORY_LINES)) add('skye', t);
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
const todo = lines.filter((l) => !manifest[lineKey(l.v.voice, l.v.speed, l.text)]);
console.log(`${lines.length} lines, ${todo.length} still to record`);

// ---- make sure the voice server is up
async function up() { try { return (await fetch(TTS + '/health')).ok; } catch { return false; } }
let child = null;
if (!(await up())) {
  const py = process.env.KOKORO_PY || path.join(os.homedir(), 'kokoro/bin/python');
  console.log('starting voice server...');
  child = spawn(py, ['tools/tts_server.py'], { stdio: ['ignore', 'ignore', 'inherit'] });
  for (let i = 0; i < 120 && !(await up()); i++) await new Promise((r) => setTimeout(r, 1000));
}

let n = 0;
const t0 = Date.now();
for (const l of todo) {
  const key = lineKey(l.v.voice, l.v.speed, l.text);
  try {
    const r = await fetch(TTS + '/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: l.text, voice: l.v.voice, speed: l.v.speed }) });
    if (!r.ok) throw new Error('status ' + r.status);
    const wav = Buffer.from(await r.arrayBuffer());
    const file = key + '.mp3';
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', 'pipe:0', '-ac', '1', '-codec:a', 'libmp3lame', '-q:a', '7', path.join(OUT, file)], { input: wav });
    manifest[key] = file;
    if (++n % 10 === 0) { fs.writeFileSync(manPath, JSON.stringify(manifest)); console.log(`${n}/${todo.length}  (${Math.round((Date.now() - t0) / 1000)}s)`); }
  } catch (e) { console.log('skip', l.v.voice, l.text.slice(0, 40), e.message); }
}
fs.writeFileSync(manPath, JSON.stringify(manifest));
const size = fs.readdirSync(OUT).reduce((a, f) => a + fs.statSync(path.join(OUT, f)).size, 0);
console.log(`done: ${Object.keys(manifest).length} lines recorded, ${(size / 1e6).toFixed(1)} MB`);
child?.kill();
process.exit(0);
