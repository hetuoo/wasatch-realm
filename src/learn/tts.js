// Read-aloud using the browser's built-in speech (no files, works offline where voices exist).
const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}]/gu;

export const tts = {
  enabled: true,
  rate: 0.95,
  voice: null,
  available: typeof window !== 'undefined' && 'speechSynthesis' in window,
  pickVoice() {
    if (!this.available) return null;
    const vs = speechSynthesis.getVoices().filter((v) => /^en(-|_|$)/i.test(v.lang));
    const pref = ['Google US English', 'Samantha', 'Microsoft Aria', 'Microsoft Jenny', 'Microsoft Zira', 'Karen', 'Moira', 'Daniel'];
    this.voice = pref.map((p) => vs.find((v) => v.name.includes(p))).find(Boolean) || vs.find((v) => /en-US/i.test(v.lang)) || vs[0] || null;
    return this.voice;
  },
  clean(text) {
    return String(text)
      .replace(EMOJI, ' ')
      .replace(/☐/g, ' box ')
      .replace(/(\d)\s*×\s*(\d)/g, '$1 times $2').replace(/×/g, ' times ')
      .replace(/(\d)\s*÷\s*(\d)/g, '$1 divided by $2').replace(/÷/g, ' divided by ')
      .replace(/−/g, ' minus ').replace(/(\d)\s*\+\s*(\d)/g, '$1 plus $2')
      .replace(/= \?/g, 'equals what?').replace(/\?\s*\//g, 'what over ')
      .replace(/(\d+)¢/g, '$1 cents').replace(/\$(\d+)\.(\d\d)/g, (m, d, c) => `${d} dollars${+c ? ' and ' + +c + ' cents' : ''}`)
      .replace(/\b(\d)\/(\d)\b/g, (m, a, b) => `${a} ${{ 2: 'half', 3: 'third', 4: 'fourth', 6: 'sixth', 8: 'eighth' }[b] || 'over ' + b}${a !== '1' ? 's' : ''}`)
      .replace(/a\.m\./g, 'A M').replace(/p\.m\./g, 'P M')
      .replace(/\s+/g, ' ').trim();
  },
  route: null, // set by the game: sends speech to the neural voice system
  speak(text, opts = {}) {
    if (this.route) return this.route(text, opts);
    return this.speakBrowser(text, opts);
  },
  speakBrowser(text, { interrupt = true, pitch = 1.05, rate, onEnd, onBoundary } = {}) {
    if (!this.enabled || !this.available || !text) { onEnd?.(); return; }
    try {
      if (interrupt) speechSynthesis.cancel();
      if (!this.voice) this.pickVoice();
      const u = new SpeechSynthesisUtterance(this.clean(text));
      if (this.voice) u.voice = this.voice;
      u.rate = rate || this.rate; u.pitch = pitch;
      if (onEnd) { u.onend = onEnd; u.onerror = onEnd; }
      if (onBoundary) u.onboundary = (e) => onBoundary(e.charIndex);
      speechSynthesis.speak(u);
    } catch { onEnd?.(); }
  },
  stop() { try { if (this.available) speechSynthesis.cancel(); } catch {} },
};
if (tts.available) speechSynthesis.onvoiceschanged = () => tts.pickVoice();
