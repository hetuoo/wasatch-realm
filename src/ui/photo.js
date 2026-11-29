// Photos: at a big moment (Bigfoot sitting down after the fight) the game offers "📸 Take a photo" (P or the button).
// The picture is the game view itself, grabbed right after a frame is drawn (main.js calls afterRender), shrunk to a
// small JPEG and kept per player in this browser (localStorage, the last 12), shown as a polaroid with a caption.
const KEY = (id) => `wasatch-photos-${id}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class Photos {
  constructor(g) {
    this.g = g;
    this.el = document.createElement('div');
    this.el.id = 'photo';
    document.body.appendChild(this.el);
    this.want = null;      // { caption } while a shot is waiting for the next frame
    this.offerUntil = 0;
    addEventListener('keydown', (e) => {
      if (e.code !== 'KeyP' || e.repeat || !this.offering()) return;
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      this.snap(); e.preventDefault();
    });
  }
  offering() { return performance.now() < this.offerUntil; }
  // show the "take a photo" button for a few seconds
  offer(subject, caption = 'Me and Bigfoot', secs = 8) {
    this.caption = caption;
    this.offerUntil = performance.now() + secs * 1000;
    this.el.className = 'offer';
    this.el.innerHTML = `<button class="ph-take">📸 Take a photo with him <kbd>P</kbd></button>`;
    this.el.querySelector('.ph-take').onclick = () => this.snap();
    clearTimeout(this.hideT);
    this.hideT = setTimeout(() => { if (this.el.className === 'offer') this.el.className = ''; }, secs * 1000);
  }
  snap() {
    this.offerUntil = 0;
    this.el.className = '';
    this.want = { caption: this.caption };
    this.g.hud.sfx('tick');
  }
  // main.js, right after the frame is drawn (the canvas still holds it)
  afterRender(canvas) {
    if (!this.want) return;
    const w = this.want; this.want = null;
    try {
      const W = 420, H = Math.round(W * canvas.height / canvas.width);
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      c.getContext('2d').drawImage(canvas, 0, 0, W, H);
      const url = c.toDataURL('image/jpeg', 0.72);
      const shot = { url, caption: w.caption, when: new Date().toLocaleDateString() };
      this.save(shot);
      this.show(shot);
    } catch (e) { console.warn('photo failed', e); }
  }
  save(shot) {
    const id = this.g.profile?.id || 'guest';
    try {
      const list = JSON.parse(localStorage.getItem(KEY(id)) || '[]');
      list.push(shot);
      while (list.length > 12) list.shift();
      localStorage.setItem(KEY(id), JSON.stringify(list));
    } catch {}
  }
  list() { try { return JSON.parse(localStorage.getItem(KEY(this.g.profile?.id || 'guest')) || '[]'); } catch { return []; } }
  show(shot) {
    const flash = document.createElement('div'); flash.className = 'ph-flash'; document.body.appendChild(flash);
    setTimeout(() => flash.remove(), 500);
    this.el.className = 'show';
    this.el.innerHTML = `<div class="ph-card"><img src="${shot.url}" alt=""><div class="ph-cap">${esc(shot.caption)}<small>${esc(shot.when)}</small></div><button class="ph-ok">Keep it! ✔</button></div>`;
    this.el.querySelector('.ph-ok').onclick = () => { this.el.className = ''; this.g.relock?.(); };
    document.exitPointerLock?.();
    setTimeout(() => this.g.guide?.say(this.g.guideTalk?.T?.bfPhoto || 'Bertie is going to FLIP when he sees this!', { hold: 5000, now: true }), 900);
  }
}
