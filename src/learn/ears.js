// Talking to Skye: hold V (or the 🎤 button) and speak. Audio goes to local Whisper via /api/stt.
// Falls back to the browser's speech recognition if the Whisper server isn't running.
export class Ears {
  constructor(game) {
    this.g = game;
    this.whisper = false;
    this.rec = null;
    this.listening = false;
    this.onText = null;
    addEventListener('keydown', (e) => {
      if (e.code !== 'KeyV' || e.repeat || !this.g.started) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (this.g.challenge?.open) return;
      this.start();
    });
    addEventListener('keyup', (e) => { if (e.code === 'KeyV') this.stop(); });
  }

  get available() { return this.whisper || !!(window.SpeechRecognition || window.webkitSpeechRecognition); }

  setStatus(on, text) {
    this.listening = on;
    document.getElementById('skye')?.classList.toggle('listening', on);
    const ind = document.getElementById('listening');
    if (ind) { ind.style.display = on || text ? 'block' : 'none'; ind.textContent = text || '🎤 Listening… let go of V when you’re done'; }
  }

  async start() {
    if (this.listening) return;
    this.g.voice?.stop();
    if (this.whisper) {
      try {
        this.stream ||= await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported(t)) || '';
        const rec = new MediaRecorder(this.stream, type ? { mimeType: type } : undefined);
        const chunks = [];
        rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        rec.onstop = () => this.send(new Blob(chunks, { type: rec.mimeType }));
        rec.start();
        this.rec = rec;
        this.t0 = performance.now();
        this.setStatus(true);
        this.maxT = setTimeout(() => this.stop(), 12000);
        return;
      } catch {
        this.whisper = false;
        this.g.guide?.say('I can’t hear you. Ask a grown-up to allow the microphone, or type to me with H!');
        return;
      }
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { this.g.guide?.say('Talking isn’t ready on this computer, but you can press H and type to me!'); return; }
    try {
      const r = new SR(); r.lang = 'en-US'; r.interimResults = false;
      r.onresult = (e) => { const t = e.results[0][0].transcript; this.setStatus(false); if (t) this.deliver(t); };
      r.onerror = () => { this.setStatus(false); this.g.guide?.say('I couldn’t hear that. Try typing to me with H!'); };
      r.onend = () => this.setStatus(false);
      r.start();
      this.sr = r;
      this.setStatus(true, '🎤 Listening…');
    } catch { this.setStatus(false); }
  }

  stop() {
    clearTimeout(this.maxT);
    if (this.rec && this.rec.state === 'recording') {
      if (performance.now() - this.t0 < 350) { this.rec.onstop = null; this.rec.stop(); this.rec = null; this.setStatus(false); return; }
      this.rec.stop(); this.rec = null;
      this.setStatus(true, '🐦 Thinking…');
    } else if (this.sr) { try { this.sr.stop(); } catch {} this.sr = null; }
  }

  async send(blob) {
    try {
      const ctl = new AbortController(); setTimeout(() => ctl.abort(), 15000);
      const r = await fetch('./api/stt', { method: 'POST', body: blob, signal: ctl.signal });
      const j = await r.json();
      this.setStatus(false);
      if (j.text && j.text.replace(/[^a-z]/gi, '').length > 1) this.deliver(j.text);
      else this.g.guide?.say('Hmm, I didn’t catch that. Hold V and try again!', { hold: 4000 });
    } catch {
      this.setStatus(false);
      this.g.guide?.say('My ears are sleepy. Try typing to me with H!', { hold: 4000 });
    }
  }

  deliver(text) {
    const guide = this.g.guide;
    if (!guide) return;
    guide.toggleChat(true);
    guide.ask(text.trim());
  }
}
