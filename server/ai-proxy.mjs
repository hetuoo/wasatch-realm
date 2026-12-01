// Wasatch Realm — AI NPC server.
// Keeps the Anthropic API key on the server; the browser only ever talks to /api/*.
//
//   ANTHROPIC_API_KEY=... node server/ai-proxy.mjs            (dev: Vite proxies /api here)
//   node server/ai-proxy.mjs --serve dist                     (production: also serves the built game)
//   node server/ai-proxy.mjs --public --voices --serve dist   (public site: NO AI chat, NO microphone, voices only)
//
import http from 'node:http';
import { handleBackup } from './backup.mjs';
import fs from 'node:fs';
import path from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { spawn } from 'node:child_process';
import os from 'node:os';

const PORT = +(process.env.PORT || 8787);
const MODEL = process.env.NPC_MODEL || 'claude-opus-5-5';
const serveIdx = process.argv.indexOf('--serve');
const STATIC_DIR = serveIdx > 0 ? path.resolve(process.argv[serveIdx + 1] || 'dist') : null;

// Public mode: strangers' kids play here, so nothing they type or say leaves the server, and no third party hears names.
const TV_GUIDE = process.env.TV_GUIDE || 'https://hetuu.net/api/tv';
let tvCache = null;
let wxCache = null;   // real weather (/api/weather)
const ytCache = new Map(), ytHits = new Map();   // Smart TV YouTube search
const PUBLIC = process.argv.includes('--public') || process.env.PUBLIC === '1';
// ElevenLabs (Skye's natural voice) for live lines such as the player's name; recorded lines don't need it.
const EL_KEY = (() => {
  if (PUBLIC) return null;
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim();
  for (const f of [path.join(os.homedir(), '.config/wasatch/elevenlabs.key'), path.join(os.homedir(), '.config/jev/elevenlabs.key')]) { try { return fs.readFileSync(f, 'utf8').trim(); } catch {} }
  return null;
})();
const { EL_VOICES, EL_MODEL } = await import('../src/learn/cast.js');
const CB_URL = process.env.CB_URL || 'http://127.0.0.1:8790';
if (PUBLIC) console.log('[public] AI chat, tutor and microphone are OFF');

const client = new Anthropic();

// ---------------------------------------------------------------- local neural voices (Kokoro)
const TTS_URL = process.env.TTS_URL || 'http://127.0.0.1:8788';
let voicesOk = false;
async function checkVoices() {
  try { const r = await fetch(TTS_URL + '/health'); voicesOk = r.ok; } catch { voicesOk = false; }
  return voicesOk;
}
if (process.argv.includes('--voices')) {
  const py = process.env.KOKORO_PY || path.join(os.homedir(), 'kokoro/bin/python');
  if (fs.existsSync(py)) {
    // keep a voice server alive: start one if nothing answers on its port (another copy, e.g. the bake's, is fine too)
    let child = null;
    const ensure = async () => {
      if (child || (await checkVoices())) return;
      console.log('[voices] starting Kokoro voice server...');
      child = spawn(py, [path.resolve('tools/tts_server.py')], { stdio: ['ignore', 'inherit', 'inherit'] });
      child.on('exit', (c) => { child = null; voicesOk = false; console.log('[voices] voice server exited', c); });
    };
    ensure(); setInterval(ensure, 15000);
    process.on('exit', () => child?.kill());
    process.on('SIGINT', () => { child?.kill(); process.exit(0); });
  } else console.log('[voices] Kokoro not found at', py, '- the game will use the browser voice');
}
setInterval(checkVoices, 5000); checkVoices();

// ---------------------------------------------------------------- local speech-to-text (Whisper)
const STT_URL = process.env.STT_URL || 'http://127.0.0.1:8789';
let earsOk = false;
async function checkEars() { try { earsOk = (await fetch(STT_URL + '/health')).ok; } catch { earsOk = false; } return earsOk; }
if (process.argv.includes('--voices')) {
  const py = process.env.WHISPER_PY || path.join(os.homedir(), '.local/share/hetu/voice/venv/bin/python');
  if (fs.existsSync(py)) {
    console.log('[ears] starting Whisper speech-to-text...');
    const child = spawn(py, [path.resolve('tools/stt_server.py')], { stdio: ['ignore', 'inherit', 'inherit'] });
    child.on('exit', (c) => { earsOk = false; console.log('[ears] speech-to-text exited', c); });
    process.on('exit', () => child.kill());
    process.on('SIGINT', () => { child.kill(); process.exit(0); });
  } else console.log('[ears] faster-whisper not found at', py, '- Skye will use typing (or the browser\'s speech recognition)');
}
setInterval(checkEars, 5000); checkEars();
let keyOk = null; // verified at startup with a free Models API call

async function verifyKey() {
  try {
    await client.models.retrieve(MODEL);
    keyOk = true;
    console.log('[npc] API key OK — AI conversations enabled');
  } catch (e) {
    keyOk = false;
    if (e instanceof Anthropic.AuthenticationError) console.error('[npc] ANTHROPIC_API_KEY missing or invalid — AI conversations disabled (the game still works).');
    else console.error('[npc] could not verify the API key:', e.message);
  }
}
if (!process.env.NPC_MOCK && !PUBLIC) verifyKey();

// Stable world lore: identical on every request so it can be prompt-cached.
const LORE = `You voice non-player characters in "Wasatch Realm", a cozy low-poly fantasy adventure game set on the REAL terrain of Salt Lake County and Utah County, Utah, reimagined with a gentle old-world, medieval-frontier flavour (think classic fantasy RPG villages, but the places are real).

WORLD FACTS (use them naturally, never lecture):
- Towns: Salt Lake City (a walled citadel, Chancellor Maren rules), Provo (the Keep of the South Valley, home of Archivist Ingrid), Orem, Lehi (old Pony Express stop), American Fork, Pleasant Grove, Alpine, Vineyard and Saratoga Springs (fishing docks on Utah Lake), Springville (art town), Spanish Fork, Payson, Santaquin and Mapleton (orchards), Murray (old smelter smokestacks), Magna, Herriman, Copperton (beside the Great Copper Pit at Bingham Canyon), Alta and Park City (silver mining camps), Brighton and Sundance (mountain lodges), Heber and Midway, Cedar Fort.
- Ghost towns with bandit camps: Mercur (old gold camp, outlaw Silas Crane), Fairfield (ruins of Camp Floyd, the Stagecoach Inn kept by Rosa Bell), Thistle (railroad town buried by the 1983 landslide), Soldier Summit.
- Peaks: Mount Timpanogos, Mount Nebo (tallest), Lone Peak, the Twin Peaks, Provo Peak, Cascade Mountain, Mount Olympus. The flat benches high on the mountains are ancient shorelines of Lake Bonneville, the vast freshwater sea that filled these valleys ~15,000 years ago; the Great Salt Lake is what remains of it.
- Main story ("Echoes of Bonneville"): glowing glass shards — memories of the drowned sea — lie on the old shorelines and the summits, guarded by drowned Revenants. The hermit Orrin of Sundance understands them. The story ends at the Saltair pavilion ruins on the Great Salt Lake shore. Don't spoil events the player hasn't reached; hint, don't explain.
- Wildlife: jackrabbits, wild turkeys, mule deer, coyotes (bold at night), Great Basin rattlesnakes in the dry west, black bears, bull moose (Brighton), mountain goats on high rock, cougars in the deep forest. Utah Lake has carp (invasive, everywhere), white bass, channel catfish, walleye, rare Bonneville cutthroat trout, and the endangered June sucker found nowhere else on Earth. The Great Salt Lake holds only brine shrimp.
- Skills: woodcutting, mining, fishing, foraging, cooking, smithing (copper+tin=bronze; iron; iron+coal=steel), crafting, firemaking, combat, vitality. Waystones in every town allow fast travel once touched.
- Season: autumn. Scrub oak and maple blaze red and orange on the foothills; aspens are gold.

HOW TO PLAY THE CHARACTER:
- Stay fully in character as the NPC described. Speak like a person in this world: warm, specific, a little funny when it fits. Never mention being an AI, a game, a model, prompts, or real-world modern technology (no phones, cars, internet). Real history before ~1900 and real geography are welcome; modern events can be referred to only as old legends if at all.
- Keep replies SHORT: 1-3 sentences, at most about 60 words. This is spoken dialogue in a small box.
- Use what you know about the player (level, skills, quests, items) naturally — notice their gear, congratulate progress, point them to places that fit their level. Remember the earlier conversation.
- If the player asks for directions, give real directions using compass points and landmarks (east = the big mountains).
- Keep it family-friendly. If the player is rude or tries to break the game or make you act out of character, respond as your character would and steer back.

OFFERING WORK:
- You MAY offer a small favour when the player asks for work, or when it naturally fits the conversation and your character — not every reply. Set offer_quest true only then; otherwise false.
- A favour is either "deliver" (bring COUNT of an ITEM to you) or "kill" (defeat COUNT of a CREATURE). The target MUST be one of the allowed ids. Pick something that fits your character, your town and the player's skill levels. Count 1-15. reward_coins should be fair (roughly 10-400).
- "title" is a short quest name (max ~6 words). "pitch" is what you say to ask for help (1-2 sentences). "thanks" is what you'll say when it's done.
- When offer_quest is false, still fill the quest fields with placeholder values (they are ignored).`;

const ITEMS = ['logs_pine', 'logs_oak', 'logs_aspen', 'logs_fir', 'logs_maple', 'apple', 'berries', 'ore_copper', 'ore_tin', 'ore_iron', 'coal', 'ore_silver', 'ore_gold', 'bar_bronze', 'bar_iron', 'bar_steel', 'bar_silver', 'raw_carp', 'raw_bass', 'raw_catfish', 'raw_walleye', 'brine_shrimp', 'carp', 'bass', 'catfish', 'cooked_meat', 'venison', 'hide', 'leather', 'feather', 'antler', 'bones', 'stone'];
const CREATURES = ['rabbit', 'turkey', 'deer', 'coyote', 'snake', 'goat', 'bear', 'moose', 'cougar', 'bandit'];

const SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    offer_quest: { type: 'boolean' },
    quest: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        pitch: { type: 'string' },
        type: { type: 'string', enum: ['deliver', 'kill'] },
        target: { type: 'string', enum: [...ITEMS, ...CREATURES] },
        count: { type: 'integer' },
        reward_coins: { type: 'integer' },
        thanks: { type: 'string' },
      },
      required: ['title', 'pitch', 'type', 'target', 'count', 'reward_coins', 'thanks'],
      additionalProperties: false,
    },
  },
  required: ['reply', 'offer_quest', 'quest'],
  additionalProperties: false,
};

const clip = (s, n) => String(s ?? '').slice(0, n);

function buildUserMessage(b) {
  const npc = b.npc || {}, p = b.player || {}, w = b.world || {};
  const transcript = (Array.isArray(b.history) ? b.history : []).slice(-12)
    .map((h) => `${h.role === 'npc' ? clip(npc.name, 60) : 'Player'}: ${clip(h.text, 400)}`).join('\n');
  return `YOU ARE: ${clip(npc.name, 80)} of ${clip(npc.town, 40)}${npc.role ? ` (${clip(npc.role, 30)})` : ''}.
CHARACTER: ${clip(npc.persona, 700)}

THE PLAYER: ${clip(p.summary, 900)}
${p.canOfferQuest ? '' : 'You already gave this player a favour that is not finished — do NOT offer another (offer_quest must be false).'}

SCENE: ${clip(w.scene, 300)}
${b.kid ? `IMPORTANT: The player is a child, about ${+b.kid.age || 8} years old (school grade ${+b.kid.grade || 2}). Use short, simple sentences and words a ${+b.kid.age || 8}-year-old reads easily. Be warm and encouraging. Never ask for personal information (real name, address, school, age, photos) and never suggest meeting anyone. Keep everything gentle and age-appropriate. If they mention something sad or unsafe in real life, kindly suggest they talk to a grown-up they trust.` : ''}

CONVERSATION SO FAR:
${transcript || '(none yet)'}

The player now says: "${clip(b.message, 300)}"

Respond in character as ${clip(npc.name, 80)}.`;
}

// tiny per-IP rate limit
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > 20;
}

const MOCK = !!process.env.NPC_MOCK; // canned replies, no API calls — for testing the UI
if (MOCK) keyOk = true;

async function npcTalk(body) {
  if (MOCK) {
    const wantsWork = /work|job|help|quest|task/i.test(body.message || '');
    return {
      reply: wantsWork ? `Work? Aye — the coyotes have been at my door all week. (mock reply from ${clip(body.npc?.name, 40)})` : `Well met, traveler. (mock reply from ${clip(body.npc?.name, 40)} — run without NPC_MOCK for real conversation)`,
      quest: wantsWork && body.player?.canOfferQuest ? { title: 'Yips in the Night', pitch: 'Drive off three coyotes for me?', type: 'kill', target: 'coyote', count: 3, reward_coins: 90, thanks: 'Quiet nights again. Bless you.' } : null,
    };
  }
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 2000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: [{ type: 'text', text: LORE, cache_control: { type: 'ephemeral' } }],
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{ role: 'user', content: buildUserMessage(body) }],
  });
  if (response.stop_reason === 'refusal') return { reply: '(They frown and shake their head, saying nothing.)', quest: null };
  const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  let data;
  try { data = JSON.parse(text); } catch { return { reply: '(They seem lost in thought.)', quest: null }; }
  return { reply: clip(data.reply, 600), quest: data.offer_quest && body.player?.canOfferQuest ? data.quest : null };
}

const TUTOR_SYSTEM = `You are Owl, a gentle tutor inside a children's adventure game. A child just missed a practice question twice.
Explain the idea in a NEW way (different from the hints they already saw), in 1-3 short sentences a young child can read.
Use a concrete picture: objects to count, a story, a step-by-step nudge. Encourage them.
NEVER state the final answer, and never list the answer among options. Never mention being an AI. Output only the explanation text.`;

async function tutor(b) {
  if (MOCK) return { text: 'Try breaking it into smaller steps. Picture real things you can count, and go one step at a time. You can do this!' };
  const k = b.kid || {};
  const msg = `Child: about ${+k.age || 8} years old, grade ${+k.grade || 2}.
Skill: ${clip(b.skill, 120)}
Question: ${clip(b.prompt, 500)}
${b.passage ? `Reading passage:\n${clip(b.passage, 1500)}\n` : ''}Hints already shown: ${(Array.isArray(b.hints) ? b.hints : []).map((h) => clip(h, 200)).join(' | ')}
Correct answer (DO NOT REVEAL IT): ${clip(b.answer, 100)}`;
  const response = await client.beta.messages.create({
    model: MODEL, max_tokens: 1500, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    system: [{ type: 'text', text: TUTOR_SYSTEM, cache_control: { type: 'ephemeral' } }],
    output_config: { effort: 'low' },
    messages: [{ role: 'user', content: msg }],
  });
  if (response.stop_reason === 'refusal') return { text: null };
  let text = response.content.filter((x) => x.type === 'text').map((x) => x.text).join('').trim();
  // guard: never let the answer slip through
  const ans = String(b.answer || '').trim().toLowerCase();
  if (ans && ans.length > 0 && text.toLowerCase().includes(ans) && ans.length > 2) text = 'Let\u2019s slow down and take it one small step at a time. Look at each part of the question again. You can do it!';
  return { text: clip(text, 500) };
}

// ---------------------------------------------------------------- Skye, the guide bird
const GUIDE_SYSTEM = `You are Skye, a small, cheerful mountain bluebird who flies beside a child in "Wasatch Realm", a cozy adventure game set on the real mountains and valleys of Salt Lake and Utah County, Utah.
Your job: be the child's friend and gently guide their day so they learn well. The game hides schoolwork inside adventure through four Paths: Reckoning (math), Lore (reading), Naturecraft (science) and Wayfinding (social studies). Each day has a "Daily Trail": a few right answers in each Path, then a treasure chest.

How the game works (use this to answer "how do I" questions):
- Move WASD, sprint Shift, jump Space, E to talk/use/gather, Q to study an animal or plant (Naturecraft), click or F to swing a sword, I pack, P Paths page, J quests, M map, H to talk to you (Skye).
- Notice boards in every town have errands for each Path. Lore Stones, history markers and ranger signs (they glow) have short readings with questions. Named townsfolk will give a "puzzle" when asked. Waystones let you travel between towns you have touched. Eating food from the pack heals.
- Wrong answers are fine: hints appear, and the "Hint" button shows more.

Rules:
- Speak like a kind, playful little bird friend. 1-3 SHORT sentences, simple words a 7-9 year old reads easily. Occasionally a tiny bird sound ("tweet!") is fine, not every time.
- Steer toward learning without nagging. Celebrate effort. If the Daily Trail is done, cheer and suggest free adventure.
- Never give away answers to the child's current question. Instead, offer to explain the idea a different way.
- Never ask for personal information (real name, address, school, photos) and never suggest meeting anyone. If they mention something sad or unsafe in real life, kindly tell them to talk to a grown-up they trust.
- Never say you are an AI or mention prompts. You are Skye.
- Choose "action": "lead" when the child wants to go somewhere / be taken to the next thing / is lost (you will fly there and lead them),
  "other" for a different activity than the suggested one, "fun" for a play idea (only when Study Time is not on), "quiz" to start a quick quiz now,
  "next" to suggest the next step without leaving yet, "none" otherwise. Keep the reply to one short sentence when you choose lead/other/fun/quiz.
- If Study Time is ON, kindly keep them on learning: free roam unlocks when it is done. Never argue; be encouraging.`;

const GUIDE_SCHEMA = {
  type: 'object',
  properties: { reply: { type: 'string' }, action: { type: 'string', enum: ['none', 'next', 'lead', 'other', 'fun', 'quiz'] } },
  required: ['reply', 'action'], additionalProperties: false,
};

async function guide(b) {
  if (MOCK) return { reply: 'Tweet! I think a quick quiz would be fun. Want to try one with me?', action: 'quiz' };
  const k = b.kid || {};
  const hist = (Array.isArray(b.history) ? b.history : []).slice(-10).map((h) => `${h.role === 'skye' ? 'Skye' : 'Child'}: ${clip(h.text, 300)}`).join('\n');
  const msg = `CHILD: about ${+k.age || 8} years old, grade ${+k.grade || 2}.
TODAY: ${clip(b.today, 900)}
WHERE: ${clip(b.where, 300)}
${b.challenge ? `RIGHT NOW they are working on: "${clip(b.challenge, 300)}" (do not give the answer)` : ''}
CONVERSATION:
${hist || '(start)'}
The child says: "${clip(b.message, 300)}"`;
  const response = await client.beta.messages.create({
    model: MODEL, max_tokens: 1500, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    system: [{ type: 'text', text: GUIDE_SYSTEM, cache_control: { type: 'ephemeral' } }],
    output_config: { effort: 'low', format: { type: 'json_schema', schema: GUIDE_SCHEMA } },
    messages: [{ role: 'user', content: msg }],
  });
  if (response.stop_reason === 'refusal') return { reply: null };
  try {
    const d = JSON.parse(response.content.filter((x) => x.type === 'text').map((x) => x.text).join(''));
    return { reply: clip(d.reply, 400), action: d.action === 'show' ? 'lead' : d.action };
  } catch { return { reply: null }; }
}

const MIME = { '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.bin': 'application/octet-stream', '.d16': 'application/octet-stream', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };

const readBody = (req) => new Promise((resolve, reject) => {
  let raw = '';
  req.on('data', (c) => { raw += c; if (raw.length > 30_000) req.destroy(); });
  req.on('end', () => resolve(raw));
  req.on('error', reject);
});

// Public: each visitor gets a small budget of live voice lines (recorded lines are plain files), and at most two
// lines are spoken at once, so nobody can tie up this PC by asking it to talk all day.
const ttsUse = new Map(); let ttsBusy = 0;
setInterval(() => ttsUse.clear(), 60_000);
const clientIp = (req) => String(req.headers['cf-connecting-ip'] || req.socket.remoteAddress || '');

const server = http.createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url, 'http://x'); } catch { res.writeHead(400); return res.end(); }
  if (url.pathname === '/api/backup' || url.pathname === '/api/restore') { if ((await handleBackup(req, res, url, clientIp(req))) !== false) return; }
  if (url.pathname === '/api/tts' && req.method === 'POST') {
    if (PUBLIC) {
      const ip = clientIp(req), n = (ttsUse.get(ip) || 0) + 1;
      ttsUse.set(ip, n);
      if (n > 12 || ttsBusy >= 2) { res.writeHead(429); return res.end(); }
    }
    ttsBusy++;
    res.on('close', () => ttsBusy--);
    try {
      const j = JSON.parse(await readBody(req));
      const text = String(j.text || '').slice(0, PUBLIC ? 200 : 600);
      const el = EL_VOICES[j.voice];
      // Chatterbox (local, natural): only live when it runs on a GPU; on a CPU a line takes ~15 s, so use Kokoro instead
      if (/^cb_/.test(j.voice)) {
        try {
          const h = await (await fetch(CB_URL + '/health', { signal: AbortSignal.timeout(800) })).json();
          if (h.device === 'cuda') {
            const r = await fetch(CB_URL + '/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, voice: j.voice, speed: j.speed }), signal: AbortSignal.timeout(9000) });
            if (r.ok) { const buf = Buffer.from(await r.arrayBuffer()); res.writeHead(200, { 'content-type': 'audio/wav', 'content-length': buf.length, 'cache-control': 'public, max-age=31536000' }); return res.end(buf); }
          }
        } catch {}
      }
      if (el && EL_KEY) {
        const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${el.id}?output_format=mp3_44100_96`, {
          method: 'POST', headers: { 'xi-api-key': EL_KEY, 'content-type': 'application/json' },
          body: JSON.stringify({ text, model_id: 'eleven_flash_v2_5', voice_settings: { ...el.settings, speed: Math.min(1.2, Math.max(0.7, +j.speed || 1)) } }),
        });
        if (r.ok) {
          const buf = Buffer.from(await r.arrayBuffer());
          res.writeHead(200, { 'content-type': 'audio/mpeg', 'content-length': buf.length, 'cache-control': 'public, max-age=31536000' });
          return res.end(buf);
        }
        console.error('[tts] ElevenLabs', r.status);
      }
      // Kokoro (local): the line's own voice, or the fallback voice for an ElevenLabs speaker
      const kv = el || /^cb_/.test(j.voice) ? j.fb : j;
      if (!kv?.voice) throw new Error('no voice');
      const r = await fetch(TTS_URL + '/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, voice: kv.voice, speed: kv.speed }) });
      if (!r.ok) throw new Error('tts ' + r.status);
      const buf = Buffer.from(await r.arrayBuffer());
      res.writeHead(200, { 'content-type': 'audio/wav', 'content-length': buf.length, 'cache-control': 'public, max-age=31536000' });
      return res.end(buf);
    } catch { res.writeHead(503); return res.end(); }
  }
  if (PUBLIC && /^\/api\/(stt|guide|npc|tutor)$/.test(url.pathname)) { res.writeHead(403, { 'content-type': 'application/json' }); return res.end('{}'); }
  if (url.pathname === '/api/stt' && req.method === 'POST') {
    const chunks = []; let size = 0;
    req.on('data', (c) => { size += c.length; if (size > 3_000_000) req.destroy(); else chunks.push(c); });
    req.on('end', async () => {
      try {
        const r = await fetch(STT_URL + '/stt', { method: 'POST', body: Buffer.concat(chunks) });
        const j = await r.json();
        res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ text: String(j.text || '').slice(0, 300) }));
      } catch { res.writeHead(503, { 'content-type': 'application/json' }); res.end('{"text":""}'); }
    });
    return;
  }
  if (url.pathname === '/api/guide' && req.method === 'POST') {
    const ip = req.socket.remoteAddress || '?';
    if (limited(ip)) { res.writeHead(429); return res.end('{}'); }
    try {
      const out = await guide(JSON.parse(await readBody(req)));
      res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(out));
    } catch (e) {
      console.error('[guide]', e.message);
      res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{"reply":null}');
    }
  }
  // hetu tv's channel guide (hetuu.net/api/tv), for the TVs in the family home. Fetched here because hetuu.net
  // doesn't allow other sites to read it from the browser; cached a few minutes (it changes only when channels do).
  // The shows themselves stream straight from archive.org to the viewer, like on the hetu tv page.
  // Real weather for the realm (src/world/weather.js): Open-Meteo's current conditions for the middle of the map
  // (Utah Valley; a fixed public location, nothing about the player is sent). Cached 10 minutes, so every player in the
  // family sees the same sky. Falls back to the last good reading, or { ok: false } (the game then drifts on its own).
  if (url.pathname === '/api/weather' && req.method === 'GET') {
    try {
      if (!wxCache || Date.now() - wxCache.t > 10 * 60 * 1000) {
        const q = 'latitude=40.30&longitude=-111.70&current=temperature_2m,apparent_temperature,weather_code,cloud_cover,precipitation,rain,showers,snowfall,wind_speed_10m,wind_direction_10m,is_day&daily=sunrise,sunset&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America%2FDenver&forecast_days=1';
        const r = await fetch('https://api.open-meteo.com/v1/forecast?' + q, { signal: AbortSignal.timeout(15000) });
        if (!r.ok) throw new Error('weather ' + r.status);
        const j = await r.json(), c = j.current || {};
        wxCache = { t: Date.now(), j: { ok: true, at: c.time, tempF: c.temperature_2m, feelsF: c.apparent_temperature, code: c.weather_code, cloud: c.cloud_cover, precip: c.precipitation, rain: (c.rain || 0) + (c.showers || 0), snow: c.snowfall, windMph: c.wind_speed_10m, windDir: c.wind_direction_10m, isDay: c.is_day, sunrise: j.daily?.sunrise?.[0], sunset: j.daily?.sunset?.[0] } };
      }
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      return res.end(JSON.stringify(wxCache.j));
    } catch (e) {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      return res.end(JSON.stringify(wxCache ? { ...wxCache.j, stale: true } : { ok: false, why: String(e.message || e) }));
    }
  }
  // Smart TV YouTube search (src/world/tv.js): yt-dlp's search (no Google key needed), run with the query as one
  // argument (no shell). Cached 30 min. kid=1: titles with words a kid shouldn't see are dropped (the parent can also
  // limit kids to Family Picks on the dashboard).
  if (url.pathname === '/api/yt/search' && req.method === 'GET') {
    const q = String(url.searchParams.get('q') || '').replace(/[^\p{L}\p{N} '&!?.,:-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
    const kid = url.searchParams.get('kid') === '1';
    const json = (o) => { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
    if (!q) return json({ ok: false, items: [] });
    const ip = clientIp(req), now = Date.now(); ytHits.set(ip, (ytHits.get(ip) || []).filter((t) => now - t < 60000)); if (ytHits.get(ip).length > 20) return json({ ok: false, why: 'Too many searches. Wait a minute.', items: [] }); ytHits.get(ip).push(now);
    const key = (kid ? 'k:' : 'a:') + q.toLowerCase(), hit = ytCache.get(key);
    if (hit && now - hit.t < 30 * 60 * 1000) return json({ ok: true, items: hit.items });
    try {
      const { execFile } = await import('child_process');
      const out = await new Promise((resolve, reject) => execFile('/usr/bin/python3', ['-m', 'yt_dlp', `ytsearch24:${q}`, '--flat-playlist', '-J', '--no-warnings'], { timeout: 25000, maxBuffer: 8e6 }, (e, so) => (e ? reject(e) : resolve(so))));
      const BAD = /\b(horror|scary|creepy|gore|blood|kill|killer|murder|dead|death|gun|shoot|sexy|sex|kiss|prank|fight|war|zombie|demon|devil|nightmare|terror|creepypasta|huggy|wuggy|poppy playtime|fnaf|five nights|skibidi|exe|jumpscare|crime|drunk|beer|vape|swear|nsfw|18\+|adult)\b/i;
      const items = (JSON.parse(out).entries || []).filter((e) => e?.id && /^[\w-]{11}$/.test(e.id) && !(kid && BAD.test(`${e.title} ${e.channel || ''}`))).slice(0, 18)
        .map((e) => ({ id: e.id, title: String(e.title || '').slice(0, 100), ch: String(e.channel || e.uploader || '').slice(0, 60), dur: e.duration || 0, live: e.live_status === 'is_live' || !e.duration }));
      ytCache.set(key, { t: now, items }); if (ytCache.size > 300) ytCache.delete(ytCache.keys().next().value);
      return json({ ok: true, items });
    } catch (e) { return json({ ok: false, why: 'YouTube didn’t answer. Try again.', items: [] }); }
  }
  if (url.pathname === '/api/tv' && req.method === 'GET') {
    try {
      if (!tvCache || Date.now() - tvCache.t > 5 * 60 * 1000) {
        const r = await fetch(TV_GUIDE, { signal: AbortSignal.timeout(25000) });
        if (!r.ok) throw new Error('guide ' + r.status);
        const j = await r.json();
        tvCache = { t: Date.now(), j: { title: j.title, epoch: j.epoch, channels: j.channels.map((c) => ({ slug: c.slug, name: c.name, about: c.about, cycle: c.cycle, segments: c.segments })) } };
      }
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      return res.end(JSON.stringify({ ...tvCache.j, now: Date.now() / 1000 }));
    } catch (e) {
      if (tvCache) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ ...tvCache.j, now: Date.now() / 1000, stale: true })); }
      res.writeHead(502, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ error: 'hetu tv is off the air right now' }));
    }
  }
  if (url.pathname === '/api/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    await checkVoices(); await checkEars();
    return res.end(JSON.stringify({ ok: !PUBLIC && keyOk === true, model: MODEL, voices: voicesOk || !!EL_KEY, el: !!EL_KEY, ears: !PUBLIC && earsOk, public: PUBLIC, reason: PUBLIC ? 'public site: AI chat is off' : keyOk === false ? 'no valid API key on the server' : undefined }));
  }
  if (url.pathname === '/api/npc' && req.method === 'POST') {
    const ip = req.socket.remoteAddress || '?';
    if (limited(ip)) { res.writeHead(429); return res.end('{"reply":"(They need a moment to catch their breath.)"}'); }
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 20_000) req.destroy(); });
    req.on('end', async () => {
      try {
        const out = await npcTalk(JSON.parse(raw));
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify(out));
      } catch (e) {
        if (e instanceof Anthropic.RateLimitError) console.error('[npc] rate limited');
        else if (e instanceof Anthropic.AuthenticationError) console.error('[npc] bad or missing ANTHROPIC_API_KEY');
        else if (e instanceof Anthropic.APIError) console.error(`[npc] API error ${e.status}:`, e.message);
        else console.error('[npc]', e.message);
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ reply: '(They seem distracted and don’t answer.)', quest: null }));
      }
    });
    return;
  }
  if (url.pathname === '/api/tutor' && req.method === 'POST') {
    const ip = req.socket.remoteAddress || '?';
    if (limited(ip)) { res.writeHead(429); return res.end('{}'); }
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 20_000) req.destroy(); });
    req.on('end', async () => {
      try {
        const out = await tutor(JSON.parse(raw));
        res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(out));
      } catch (e) {
        console.error('[tutor]', e.message);
        res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"text":null}');
      }
    });
    return;
  }
  if (STATIC_DIR) {
    let fp;
    try { fp = path.join(STATIC_DIR, decodeURIComponent(url.pathname)); } catch { res.writeHead(400); return res.end(); }
    if (fp !== STATIC_DIR && !fp.startsWith(STATIC_DIR + path.sep)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(fp) && fs.statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
    if (fs.existsSync(fp)) {
      // hashed build files and recorded voices never change under the same name; the page itself always revalidates
      const forever = /^\/(assets|voices|data(-x\d)?)\//.test(url.pathname) && !fp.endsWith('.json');   // manifests change
      // map files have a gzipped twin made by tools/deploy.sh: send that when the browser takes gzip (3-400x smaller)
      const gz = /\.(bin|d16)$/.test(fp) && /\bgzip\b/.test(req.headers['accept-encoding'] || '') && fs.existsSync(fp + '.gz') ? fp + '.gz' : null;
      res.writeHead(200, { 'content-type': MIME[path.extname(fp)] || 'application/octet-stream', 'content-length': fs.statSync(gz || fp).size,
        'cache-control': forever ? 'public, max-age=604800' : 'no-cache', 'x-content-type-options': 'nosniff',
        ...(gz ? { 'content-encoding': 'gzip', vary: 'accept-encoding' } : {}) });
      if (req.method === 'HEAD') return res.end();
      return fs.createReadStream(gz || fp).on('error', () => res.destroy()).pipe(res);
    }
  }
  res.writeHead(404); res.end();
});

// online play: /mp WebSocket (school world for everyone, password free-roam world with proximity voice)
const { attachMultiplayer } = await import('./mp.mjs');
attachMultiplayer(server);

server.listen(PORT, () => console.log(`Wasatch Realm AI server on http://localhost:${PORT}  (model ${MODEL})${STATIC_DIR ? '  serving ' + STATIC_DIR : ''}`));
