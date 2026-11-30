// Character voices. Order of preference for every line:
//   1. a pre-recorded file (public/voices, made by `npm run bake-voices`) — instant, no server
//   2. live Kokoro synthesis through /api/tts (local server), sentence by sentence
//   3. the browser's built-in speech (always available)
import { voiceFor, lineKey } from './cast.js';
import { tts } from './tts.js';

export class Voice {
  constructor(game) {
    this.g = game;
    this.manifest = {};
    this.live = false;
    this.cache = new Map();
    this.audio = new Audio();
    this.token = 0;
    this.speaking = null; // speaker id while talking
    this.volume = 1;
  }

  async init() {
    try { this.manifest = await (await fetch('./voices/manifest.json')).json(); } catch { this.manifest = {}; }
    // Skye's new voice switches on once all of her lines are recorded (bake-voices writes the marker), or with ?voice=new
    const q = new URLSearchParams(location.search).get('voice');
    this.newVoice = q === 'new' || (q !== 'old' && !!this.manifest.__voices_complete);
  }
  // the voice to use for a speaker right now (the new voice, or its fallback until it's ready)
  cast(speaker, def) {
    const v = voiceFor(speaker, def);
    return v.fb && !this.newVoice ? { ...v, voice: v.fb.voice, speed: v.fb.speed, fb: null } : v;
  }
  setLive(ok) { this.live = !!ok; }
  get enabled() { return this.g.profile?.settings?.voices !== false && !this.g.hud?.muted; }

  // resolves when nobody is speaking (or after maxMs): so a line can wait its turn instead of cutting someone off
  idle(maxMs = 4000) {
    const t0 = performance.now();
    return new Promise((res) => { const tick = () => (!this.speaking || performance.now() - t0 > maxMs ? res() : setTimeout(tick, 60)); tick(); });
  }

  stop() {
    this.token++;
    try { this.audio.pause(); } catch {}
    this._end?.(false); this._end = null;
    tts.stop();
    this.speaking = null;
  }

  // Browser speech that always finishes: resolves { ok, ms }. ok=false if it ended suspiciously fast (no real voice) or timed out.
  browserSpeak(clean, opts = {}) {
    const expect = clean.length * 70;
    const t0 = performance.now();
    return new Promise((resolve) => {
      let doneFlag = false;
      const fin = (ok) => { if (doneFlag) return; doneFlag = true; clearTimeout(to); const ms = performance.now() - t0; resolve({ ok: ok && ms > expect * 0.3, ms }); };
      const to = setTimeout(() => { tts.stop(); fin(false); }, expect * 2.5 + 3000);
      if (!tts.available) return fin(false);
      tts.speakBrowser(clean, { ...opts, onEnd: () => fin(true) });
    });
  }

  sentences(text) {
    const parts = text.match(/[^.!?…]+[.!?…]+["'”’)]*|[^.!?…]+$/g) || [text];
    const out = [];
    for (const p of parts.map((s) => s.trim()).filter(Boolean)) {
      if (out.length && (out[out.length - 1].length < 25 || p.length < 12)) out[out.length - 1] += ' ' + p;
      else out.push(p);
    }
    return out;
  }

  async fetchLive(text, v) {
    const key = lineKey(v.voice, v.speed, text);
    if (this.cache.has(key)) return this.cache.get(key);
    const p = (async () => {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 12000);
      try {
        const r = await fetch('./api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, voice: v.voice, speed: v.speed, fb: v.fb }), signal: ctl.signal });
        if (!r.ok) throw new Error('tts');
        return URL.createObjectURL(await r.blob());
      } catch { this.cache.delete(key); return null; } finally { clearTimeout(t); }
    })();
    this.cache.set(key, p);
    return p;
  }

  play(url, tok) {
    return new Promise((resolve) => {
      if (tok !== this.token) return resolve(false);
      const a = this.audio;
      a.src = url; a.volume = this.volume;
      this._end = resolve;
      a.onended = () => { this._end = null; resolve(true); };
      a.onerror = () => { this._end = null; resolve(false); };
      a.play().catch(() => resolve(false));
    });
  }

  // Speak a line as `speaker` (an NPC id, 'skye', or a villager id). Resolves when finished.
  async say(text, speaker = 'skye', { def, interrupt = true, onEnd } = {}) {
    if (!text) return;
    if (!this.enabled) { onEnd?.(); return; }
    if (interrupt) this.stop();
    const tok = ++this.token;
    const v = this.cast(speaker, def);
    const clean = tts.clean(text);
    this.speaking = speaker;
    const done = () => { if (tok === this.token) this.speaking = null; onEnd?.(); };
    // Play the line as runs of pre-recorded sentences (longest match first); anything not recorded
    // (a child's name, a brand-new line) goes to the live neural voice, or the browser voice as a last resort.
    for (const seg of this.plan(clean, v)) {
      if (tok !== this.token) return;
      if (seg.file) { await this.play(`./voices/${seg.file}`, tok); continue; }
      if (this.live) {
        const url = await this.fetchLive(seg.text, v);
        if (tok !== this.token) return;
        if (url) { await this.play(url, tok); continue; }
      }
      await this.browserSpeak(seg.text, { pitch: v.pitch, rate: tts.rate * v.speed });
    }
    done();
  }

  // a recorded file for this line; while previewing the new voice, lines it hasn't recorded yet use the old recording
  baked(v, text) { return this.manifest[lineKey(v.voice, v.speed, text)] || (v.fb ? this.manifest[lineKey(v.fb.voice, v.fb.speed, text)] : undefined); }
  // [{file} | {text}] covering the whole line, preferring the longest recorded runs of sentences
  plan(clean, v) {
    const whole = this.baked(v, clean);
    if (whole) return [{ file: whole }];
    const parts = (clean.match(/[^.!?…]+[.!?…]+["'”’)]*|[^.!?…]+$/g) || [clean]).map((x) => x.trim()).filter(Boolean);
    const out = [];
    for (let i = 0; i < parts.length;) {
      let hit = null, j = parts.length;
      for (; j > i; j--) { hit = this.baked(v, parts.slice(i, j).join(' ')); if (hit) break; }
      if (hit) { out.push({ file: hit }); i = j; continue; }
      const last = out[out.length - 1];
      if (last?.text) last.text += ' ' + parts[i]; else out.push({ text: parts[i] });
      i++;
    }
    return out;
  }

  // ---------------------------------------------------------------- read-along
  urlFor(text, speaker) {
    const v = this.cast(speaker), clean = tts.clean(text);
    const baked = this.baked(v, clean);
    if (baked) return Promise.resolve(`./voices/${baked}`);
    return this.live ? this.fetchLive(clean, v) : Promise.resolve(null);
  }
  prefetch(text, speaker = 'reader') { if (this.enabled) this.urlFor(text, speaker); }

  // Read ONE sentence and report progress 0..1 while it plays (drives word-by-word highlighting).
  // Resolves 'done' when it was really heard to the end, 'stopped' if interrupted, 'silent' if no voice could play.
  async readAlong(text, speaker = 'reader', onProgress) {
    if (!this.enabled) return 'silent';
    this.stop();
    const tok = ++this.token;
    const v = this.cast(speaker), clean = tts.clean(text);
    this.speaking = speaker;
    const url = await this.urlFor(text, speaker);
    if (tok !== this.token) return 'stopped';
    let ok;
    if (url) {
      let raf = 0;
      const tick = () => { const a = this.audio; if (a.duration) onProgress?.(Math.min(1, a.currentTime / a.duration)); raf = requestAnimationFrame(tick); };
      raf = requestAnimationFrame(tick);
      ok = await this.play(url, tok);
      cancelAnimationFrame(raf);
    } else {
      ok = (await this.browserSpeak(clean, { pitch: v.pitch, rate: tts.rate * 0.88, onBoundary: (ci) => onProgress?.(ci / clean.length) })).ok;
    }
    if (tok !== this.token) return 'stopped';
    this.speaking = null;
    onProgress?.(1);
    return ok ? 'done' : 'silent';
  }
}
