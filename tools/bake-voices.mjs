// Pre-records every scripted line in its character's voice -> public/voices/*.mp3 + manifest.json
//   Kokoro voices locally; el_* voices (Skye) through ElevenLabs (key: ELEVENLABS_API_KEY or ~/.config/wasatch/elevenlabs.key)
//   npm run bake-voices [-- --el-only] [-- --limit=N]   (starts the Kokoro server itself if needed; safe to re-run, skips done lines)
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, execFileSync } from 'node:child_process';
import { collectLines } from './voice-lines.mjs';
import { lineKey, EL_VOICES, EL_MODEL } from '../src/learn/cast.js';
const OUT = path.resolve('public/voices');
const TTS = process.env.TTS_URL || 'http://127.0.0.1:8788';
fs.mkdirSync(OUT, { recursive: true });
const manPath = path.join(OUT, 'manifest.json');
const manifest = fs.existsSync(manPath) ? JSON.parse(fs.readFileSync(manPath, 'utf8')) : {};

const lines = collectLines();
// options: --el-only (just the ElevenLabs voices)  --limit=N (record at most N lines this run, e.g. a sample)
const ARG = (k) => process.argv.find((a) => a.startsWith(k));
const LIMIT = +(ARG('--limit=')?.split('=')[1] || Infinity);
const isEl = (l) => l.v.voice.startsWith('el_');
const seen = new Set();
let todo = lines.filter((l) => { const k = lineKey(l.v.voice, l.v.speed, l.text); if (manifest[k] || seen.has(k)) return false; seen.add(k); return true; });
const elLeft = todo.filter(isEl).length;
if (process.argv.includes('--el-only')) todo = todo.filter(isEl);
console.log(`${lines.length} lines, ${todo.length} still to record (${elLeft} in ElevenLabs voices${elLeft ? ', ~' + todo.filter(isEl).reduce((a, l) => a + l.text.length, 0) + ' characters' : ''})`);
todo = todo.slice(0, LIMIT);
const EL_KEY = process.env.ELEVENLABS_API_KEY || (() => { for (const f of ['.config/wasatch/elevenlabs.key', '.config/jev/elevenlabs.key']) { try { return fs.readFileSync(path.join(os.homedir(), f), 'utf8').trim(); } catch {} } return null; })();
async function elevenWav(l) {
  const el = EL_VOICES[l.v.voice];
  if (!EL_KEY) throw new Error('no ElevenLabs key (ELEVENLABS_API_KEY)');
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${el.id}?output_format=pcm_24000`, {
      method: 'POST', headers: { 'xi-api-key': EL_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ text: l.text, model_id: EL_MODEL, voice_settings: { ...el.settings, speed: l.v.speed } }),
    });
    if (r.status === 429) { await new Promise((res) => setTimeout(res, 2000 * (attempt + 1))); continue; }
    if (!r.ok) throw new Error('ElevenLabs ' + r.status + ' ' + (await r.text()).slice(0, 120));
    return { pcm: Buffer.from(await r.arrayBuffer()) };
  }
  throw new Error('ElevenLabs busy');
}

// ---- make sure the voice server is up
async function up() { try { return (await fetch(TTS + '/health')).ok; } catch { return false; } }
let child = null;
if (todo.some((l) => !isEl(l)) && !(await up())) {
  const py = process.env.KOKORO_PY || path.join(os.homedir(), 'kokoro/bin/python');
  console.log('starting voice server...');
  child = spawn(py, ['tools/tts_server.py'], { stdio: ['ignore', 'ignore', 'inherit'] });
  for (let i = 0; i < 120 && !(await up()); i++) await new Promise((r) => setTimeout(r, 1000));
}

let n = 0;
const t0 = Date.now();
async function record(l) {
  const key = lineKey(l.v.voice, l.v.speed, l.text);
  try {
    const file = key + '.mp3';
    if (isEl(l)) {
      const { pcm } = await elevenWav(l);
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', 'pipe:0', '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,apad=pad_dur=0.08', '-codec:a', 'libmp3lame', '-q:a', '5', path.join(OUT, file)], { input: pcm });
    } else {
      const r = await fetch(TTS + '/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: l.text, voice: l.v.voice, speed: l.v.speed }) });
      if (!r.ok) throw new Error('status ' + r.status);
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', 'pipe:0', '-ac', '1', '-codec:a', 'libmp3lame', '-q:a', '7', path.join(OUT, file)], { input: Buffer.from(await r.arrayBuffer()) });
    }
    manifest[key] = file;
    if (++n % 10 === 0) { fs.writeFileSync(manPath, JSON.stringify(manifest)); console.log(`${n}/${todo.length}  (${Math.round((Date.now() - t0) / 1000)}s)`); }
  } catch (e) { console.log('skip', l.v.voice, l.text.slice(0, 40), e.message); if (/40[13]/.test(e.message)) process.exit(1); }
}
// ElevenLabs lines three at a time (their limit is per account), Kokoro lines one at a time
const el = todo.filter(isEl), ko = todo.filter((l) => !isEl(l));
await Promise.all([0, 1, 2].map(async (w) => { for (let i = w; i < el.length; i += 3) await record(el[i]); }));
for (const l of ko) await record(l);
// Skye's new voice goes live in the game once every ElevenLabs line is recorded
const stillEl = lines.filter((l) => isEl(l) && !manifest[lineKey(l.v.voice, l.v.speed, l.text)]).length;
if (!stillEl) manifest.__el_complete = 1; else delete manifest.__el_complete;
console.log(stillEl ? `${stillEl} ElevenLabs lines still to record (Skye keeps her old voice until they're done; preview with ?voice=new)` : 'all ElevenLabs lines recorded: Skye uses her new voice');
fs.writeFileSync(manPath, JSON.stringify(manifest));
const size = fs.readdirSync(OUT).reduce((a, f) => a + fs.statSync(path.join(OUT, f)).size, 0);
console.log(`done: ${Object.keys(manifest).length} lines recorded, ${(size / 1e6).toFixed(1)} MB`);
child?.kill();
process.exit(0);
