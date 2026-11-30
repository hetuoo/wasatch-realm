// The radio in your 4-wheelers: one internet station per decade, the number is the decade (4 = the 40s ... 9 = the
// 90s, 0 = the 2000s, 1 = the 2010s, 2 = rap right now; 3 or the same number again = off).
// Picked 2026-11-29 by listening to 33 stations at once for 25 minutes and logging every track: the most American
// music for the era, and the fewest ad breaks. The 0N stations (radionetz.de) played no ads at all; 181.FM took one
// short break in 25 min; the 1940s station's "ad breaks" are vintage 1940s radio adverts (part of the charm).
// No ad-free 2010s stream played mostly American music, so 1 is the cleanest 2010s one (some European hits).
// Grown-up players (16+) get an uncensored current-rap station on 2; kids get 181 The Beat's clean edits.
// The sound comes from the ride: full in the cab, quieter and muffled when you walk away, paused when you're far.
// Online, everyone near someone's 4-wheeler hears its radio the same way (riding along = in the cab, full sound;
// walking by = muffled). Kids always hear the clean version of station 2, whoever's driving.
export const STATIONS = [
  { key: 4, era: '40s', name: '1940s Radio', sub: 'Glenn Miller, the Mills Brothers and big band, with vintage 1940s adverts', url: 'https://cast2.asurahosting.com/proxy/1940sradio/stream' },
  { key: 5, era: '50s', name: '50s on Radio', sub: 'Elvis, Little Richard, Buddy Holly, Sam Cooke · no ads (0N)', url: 'https://0n-50s.radionetz.de/0n-50s.mp3' },
  { key: 6, era: '60s', name: '60s on Radio', sub: 'Motown, Ray Charles, James Brown, Elvis · no ads (0N)', url: 'https://0n-60s.radionetz.de/0n-60s.mp3' },
  { key: 7, era: '70s', name: 'Super 70s', sub: 'Eagles, Frampton, Santana, Queen (181.FM, USA)', url: 'https://listen.181fm.com/181-70s_128k.mp3' },
  { key: 8, era: '80s', name: '80s on Radio', sub: 'Huey Lewis, Whitney, Diana Ross, DeBarge · no ads (0N)', url: 'https://0n-80s.radionetz.de/0n-80s.mp3' },
  { key: 9, era: '90s', name: 'Star 90s', sub: 'Janet, TLC, Mariah, Third Eye Blind (181.FM, USA)', url: 'https://listen.181fm.com/181-star90s_128k.mp3' },
  { key: 0, era: '2000s', name: 'Heart 00s', sub: 'Britney, Kelly Clarkson, Aaliyah, Kelis', url: 'https://media-ssl.musicradio.com/Heart00sMP3' },
  { key: 1, era: '2010s', name: '2010s on Radio', sub: 'Katy Perry, Alicia Keys and the 2010s · no ads (0N)', url: 'https://0n-2010s.radionetz.de/0n-2010s.mp3' },
  { key: 2, era: 'Rap now', name: '181 The Beat', sub: 'today’s hip hop: Lil Uzi Vert, Tyga, Nicki (clean edits, 181.FM, USA)', url: 'https://listen.181fm.com/181-beat_128k.mp3',
    grown: { name: 'TRAP.radio', sub: 'new rap and trap: Drake, Gunna, A$AP Rocky (uncensored)', url: 'https://trapradio.streamingmedia.it/play' } },
];
const HEAR = 38;          // units: beyond this a parked truck's radio is silent
const PAUSE = 70;         // ...and beyond this the stream stops (no data used for nothing)

// one playing stream: an <audio> and, when the station allows it, a WebAudio chain for the muffle
class Speaker {
  constructor(radio) { this.radio = radio; this.el = null; this.web = null; this.playing = -1; }
  // start streaming station i (or stop, i < 0). Try WebAudio first (muffling when you're outside the truck);
  // a station that won't allow that still plays, just without the muffle.
  stream(i, quiet = false) {
    this.stop();
    this.playing = i;
    if (i < 0) return;
    const R = this.radio;
    const go = (web) => {
      const el = new Audio();
      if (web) el.crossOrigin = 'anonymous';
      el.preload = 'none';
      el.src = R.pick(i).url;
      el.volume = 0;
      this.el = el;
      if (web) {
        try {
          const ac = (R.g.hud.audio ||= new AudioContext());
          if (ac.state === 'suspended') ac.resume();
          const src = ac.createMediaElementSource(el), lp = ac.createBiquadFilter(), gain = ac.createGain();
          lp.type = 'lowpass'; lp.frequency.value = 20000; gain.gain.value = 0;
          src.connect(lp).connect(gain).connect(ac.destination);
          el.volume = 1;
          this.web = { src, lp, gain, ac };
        } catch { this.web = null; }
      }
      el.onerror = () => {
        if (this.el !== el) return;
        if (web) { this.stop(); this.playing = i; go(false); }        // CORS refused: plain playback
        else { if (!quiet) R.g.hud.chat(`📻 ${R.pick(i).name} isn’t answering right now. Try another number.`, 'warn'); this.stop(); }
      };
      el.play().catch(() => {});
    };
    go(true);
  }
  stop() {
    if (this.el) { const el = this.el; this.el = null; el.onerror = null; try { el.pause(); el.removeAttribute('src'); el.load(); } catch {} }
    if (this.web) { try { this.web.src.disconnect(); this.web.gain.disconnect(); } catch {} this.web = null; }
    this.playing = -1;
  }
  // d = how far the listener is from the ride (0 inside); v = the radio volume setting (0 when muted)
  level(d, inside, v) {
    if (!this.el) return;
    const near = inside ? 1 : Math.max(0, 1 - d / HEAR) ** 1.6 * 0.85;
    if (this.web) {
      const t = this.web.ac.currentTime;
      this.web.gain.gain.setTargetAtTime(v * near, t, 0.15);
      this.web.lp.frequency.setTargetAtTime(inside ? 20000 : 1400, t, 0.2);   // through the truck's walls
    } else this.el.volume = Math.max(0, Math.min(1, v * near));
  }
}

const MAX_OTHERS = 2;     // at most this many other players' radios streaming at once (the nearest)

export class Radio {
  constructor(g) {
    this.g = g;
    this.ch = -1;                       // my truck's station (-1 = off)
    this.mine = new Speaker(this);      // my truck's radio
    this.others = new Map();            // other players' rides: id -> Speaker
    this.truck = null;                  // which of my rides the radio is in (the 4-wheeler driven last)
    try { this.vol = parseFloat(localStorage.getItem('wasatch-radio-vol') ?? '0.7'); } catch { this.vol = 0.7; }
    try { const c = parseInt(localStorage.getItem('wasatch-radio-ch') ?? '-1', 10); this.last = Number.isFinite(c) ? Math.min(c, STATIONS.length - 1) : -1; } catch { this.last = -1; }
    addEventListener('keydown', (e) => {
      if (!g.started || e.repeat || (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) return;
      const m = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
      if (!m || g.challenge?.open || g.dialogue?.npc || g.ui?.modal) return;   // numbers answer questions / pick replies there
      if (!g.garage.cur || g.garage.cur.spec.kind !== 'truck') return;
      // the number is the decade: 8 = the 80s, 0 = the 2000s, 1 = the 2010s, 2 = rap right now. 3 (or the same
      // number again) turns it off.
      const n = +m[1], i = STATIONS.findIndex((s) => s.key === n);
      if (i < 0 && n !== 3) return;
      this.set(i < 0 || i === this.ch ? -1 : i);
      e.preventDefault();
    });
  }
  get playing() { return this.mine.playing; }
  get el() { return this.mine.el; }
  next() { this.set(this.ch + 1 >= STATIONS.length ? -1 : this.ch + 1); }   // the touch button: up the dial, then off
  set(ch) {
    this.ch = ch;
    if (ch >= 0) { this.last = ch; try { localStorage.setItem('wasatch-radio-ch', String(ch)); } catch {} }
    const s = this.pick(ch);
    this.g.garage.pop?.(s ? `📻 ${s.era} · ${s.name}` : '📻 Radio off');
    this.g.hud.sfx?.('blip');
  }
  setVolume(v) { this.vol = v; try { localStorage.setItem('wasatch-radio-vol', String(v)); } catch {} }
  // the station as THIS player hears it (grown-ups get the uncensored rap station on 2)
  pick(i) { const s = STATIONS[i]; return s && s.grown && this.g.adventure ? { ...s, ...s.grown } : s; }
  get station() { return this.pick(this.ch) || null; }
  stop() { this.mine.stop(); for (const sp of this.others.values()) sp.stop(); this.others.clear(); }

  update(dt) {
    const g = this.g, p = g.controller.pos;
    const v = g.hud.muted || g.paused?.() ? 0 : this.vol;
    const dist = (pos) => Math.hypot(pos.x - p.x, pos.z - p.z) + Math.abs(pos.y - p.y) * 0.5;
    // my own radio: in whichever 4-wheeler I drove last
    const cur = g.garage.cur, four = (r) => r && r.spec.kind === 'truck';
    const truck = four(cur) ? cur : four(g.garage.rides?.get(g.garage.last)) ? g.garage.rides.get(g.garage.last) : g.garage.rides?.get('tacoma');
    this.truck = truck || null;
    let ch = -1, d = 1e9, inside = false;
    if (truck && this.ch >= 0 && !g.passenger) { ch = this.ch; inside = cur === truck; d = inside ? 0 : dist(truck.pos); }
    const want = ch >= 0 && d < PAUSE && !g.room ? ch : -1;
    if (want !== this.mine.playing) this.mine.stream(want);
    this.mine.level(d, inside, v);

    // everyone else's: riding along in their truck = in the cab; otherwise heard from wherever their truck is
    const near = [];
    for (const r of g.net?.remotes?.values() || []) {
      const at = r.radioAt?.();
      if (!at || r.radio < 0 || r.radio >= STATIONS.length) continue;
      const ins = !!g.passenger && g.passenger.id === r.id && !r.radioParked;
      const dd = ins ? 0 : dist(at);
      if (dd < PAUSE && !g.room) near.push({ id: r.id, ch: r.radio, d: dd, inside: ins });
    }
    near.sort((a, b) => a.d - b.d).length = Math.min(near.length, MAX_OTHERS);
    for (const [id, sp] of this.others) if (!near.some((n) => n.id === id)) { sp.stop(); this.others.delete(id); }
    for (const n of near) {
      let sp = this.others.get(n.id);
      if (!sp) this.others.set(n.id, (sp = new Speaker(this)));
      if (sp.playing !== n.ch) sp.stream(n.ch, true);
      sp.level(n.d, n.inside, v);
    }
  }
}
