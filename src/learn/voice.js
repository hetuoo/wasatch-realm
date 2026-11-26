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
  }
  setLive(ok) { this.live = !!ok; }
  get enabled() { return this.g.profile?.settings?.voices !== false && !this.g.hud?.muted; }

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
        const r = await fetch('./api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, voice: v.voice, speed: v.speed }), signal: ctl.signal });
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
    const v = voiceFor(speaker, def);
    const clean = tts.clean(text);
    this.speaking = speaker;
    const done = () => { if (tok === this.token) this.speaking = null; onEnd?.(); };
    // 1. pre-recorded
    const baked = this.manifest[lineKey(v.voice, v.speed, clean)];
    if (baked) { await this.play(`./voices/${baked}`, tok); return done(); }
    // 2. live neural voice, a sentence at a time (next one is synthesized while this one plays)
    if (this.live) {
      const parts = this.sentences(clean);
      let next = this.fetchLive(parts[0], v);
      for (let i = 0; i < parts.length; i++) {
        const url = await next;
        if (tok !== this.token) return;
        if (i + 1 < parts.length) next = this.fetchLive(parts[i + 1], v);
        if (!url) { // server hiccup: finish this line with the browser voice
          await this.browserSpeak(parts.slice(i).join(' '), { pitch: v.pitch });
          return done();
        }
        const ok = await this.play(url, tok);
        if (!ok && tok !== this.token) return;
      }
      return done();
    }
    // 3. browser voice
    await this.browserSpeak(clean, { pitch: v.pitch, rate: tts.rate * v.speed });
    done();
  }

  // ---------------------------------------------------------------- read-along
  urlFor(text, speaker) {
    const v = voiceFor(speaker), clean = tts.clean(text);
    const baked = this.manifest[lineKey(v.voice, v.speed, clean)];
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
    const v = voiceFor(speaker), clean = tts.clean(text);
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
