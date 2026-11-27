// Who speaks with which Kokoro voice. Shared by the game and tools/bake-voices.mjs.
// Kokoro voice ids: af_* / am_* = American female / male, bf_* / bm_* = British.
export const CAST = {
  // Skye (and the narrators who share her voice): Chatterbox, free and local (tools/chatterbox_server.py), cloned from a
  // clip of her Kokoro voice so she still sounds like herself, just natural. Recorded ahead of time by bake-voices.
  // `fb` is the old Kokoro voice, used until every new line has been recorded (and for live lines on a CPU-only server).
  skye: { voice: 'cb_skye', speed: 1.0, pitch: 1.35, fb: { voice: 'af_heart', speed: 1.06 } },
  reader: { voice: 'cb_skye', speed: 0.92, pitch: 1.05, fb: { voice: 'af_heart', speed: 0.9 } },   // read-along narrator: Skye, a little slower
  wren: { voice: 'af_bella', speed: 1.05, pitch: 1.1 },
  ingrid: { voice: 'bf_emma', speed: 0.98, pitch: 1.0 },
  ostrander: { voice: 'am_onyx', speed: 0.95, pitch: 0.8 },
  brann: { voice: 'am_fenrir', speed: 1.0, pitch: 0.85 },
  hollis: { voice: 'am_puck', speed: 1.06, pitch: 1.0 },
  pell: { voice: 'bm_george', speed: 0.96, pitch: 0.9 },
  juniper: { voice: 'af_sky', speed: 1.05, pitch: 1.2 },
  delphine: { voice: 'af_sarah', speed: 1.0, pitch: 1.0 },
  marta: { voice: 'bf_isabella', speed: 0.97, pitch: 0.95 },
  abel: { voice: 'am_santa', speed: 1.0, pitch: 0.85 },
  ezra: { voice: 'bm_lewis', speed: 0.92, pitch: 0.8 },
  holloway: { voice: 'af_river', speed: 0.98, pitch: 1.0 },
  orrin: { voice: 'bm_fable', speed: 0.92, pitch: 0.85 },
  cyrus: { voice: 'am_echo', speed: 1.04, pitch: 1.0 },
  lupe: { voice: 'af_kore', speed: 1.0, pitch: 1.0 },
  hal: { voice: 'am_eric', speed: 0.95, pitch: 0.95 },
  wade: { voice: 'am_michael', speed: 0.96, pitch: 0.9 },
  tomas: { voice: 'am_liam', speed: 1.02, pitch: 1.0 },
  maren: { voice: 'bf_alice', speed: 0.97, pitch: 1.0 },
  slc_merchant: { voice: 'af_jessica', speed: 1.04, pitch: 1.05 },
  slc_banker: { voice: 'bm_daniel', speed: 0.98, pitch: 0.95 },
  gus: { voice: 'am_onyx', speed: 1.08, pitch: 0.9 },
  ruth: { voice: 'af_sarah', speed: 1.05, pitch: 1.0 },
  dana: { voice: 'af_nova', speed: 1.04, pitch: 1.0 },
  odessa: { voice: 'bf_lily', speed: 0.9, pitch: 0.9 },
  josiah: { voice: 'am_adam', speed: 0.96, pitch: 0.9 },
  nell: { voice: 'af_aoede', speed: 1.06, pitch: 1.1 },
  thaddeus: { voice: 'bm_george', speed: 0.94, pitch: 0.85 },
  hattie: { voice: 'af_kore', speed: 1.1, pitch: 1.15 },
  rosa: { voice: 'af_alloy', speed: 1.0, pitch: 1.0 },
  // Skye's Secret (the daily story)
  story: { voice: 'cb_skye', speed: 0.95, pitch: 1.05, fb: { voice: 'af_heart', speed: 0.94 } },   // narrator: Skye's voice, storytelling pace
  magnus: { voice: 'am_puck', speed: 1.12, pitch: 1.15 },   // the show-off magpie
  azure: { voice: 'bf_lily', speed: 0.9, pitch: 1.0 },      // Skye's grandmother
};
const VILLAGER_F = ['af_nicole', 'af_sarah'];
const VILLAGER_M = ['am_eric', 'am_michael'];

export function voiceFor(speaker, def) {
  if (CAST[speaker]) return { id: speaker, ...CAST[speaker] };
  // villagers: stable voice from their id, guessed from how they look
  const female = def?.outfit && (def.outfit.skirt || def.outfit.hairStyle === 'long' || def.outfit.hairStyle === 'bun');
  const pool = female ? VILLAGER_F : VILLAGER_M;
  let h = 0; for (const c of String(speaker)) h = (h * 31 + c.charCodeAt(0)) | 0;
  return { id: speaker, voice: pool[Math.abs(h) % pool.length], speed: 1.0, pitch: female ? 1.1 : 0.9 };
}

// Stable key for a spoken line (used for the pre-recorded voice files)
// Voices that aren't Kokoro: cb_* = Chatterbox (local), el_* = ElevenLabs (cloud, needs a paid quota; unused for now)
export const isNewVoice = (v) => /^(cb|el)_/.test(v);
// ElevenLabs voices by our name -> their voice id + how they should sound
export const EL_VOICES = {
  el_jessica: { id: 'cgSgspJ2msm6clMCkdW9', settings: { stability: 0.4, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true } },   // bright, warm, playful
};
export const EL_MODEL = 'eleven_multilingual_v2';

export function lineKey(voice, speed, text) {
  let h = 0x811c9dc5;
  const s = `${voice}|${speed.toFixed(2)}|${text}`;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return voice + '_' + (h >>> 0).toString(36) + '_' + s.length.toString(36);
}
export { VILLAGER_F, VILLAGER_M };
