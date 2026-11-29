// The Tacoma's radio: one real internet station per era, like car radio presets. 1-8 picks a station, 0 turns it off
// (G is the Gear panel). All American (181.FM in Waynesboro, Virginia; GotRadio; WALM), all HTTPS audio/mpeg that
// allow the in-game muffle (CORS). Each was checked by sampling what it was playing (2026-11-29): there's no good
// American 2010s-only stream, so the last preset is 2010s hits and today's top 40 together.
// The sound comes from the truck: full in the cab, quieter and muffled when you walk away, paused when you're far.
// Riding along online, you hear whatever the driver has on.
export const STATIONS = [
  { era: '40s', name: 'Classic Vinyl HD', sub: 'big band, swing and crooners (WALM, USA)', url: 'https://icecast.walmradio.com:8443/classic' },
  { era: '50s', name: 'GotRadio The 50s', sub: 'Elvis, doo-wop and early rock and roll', url: 'https://pureplay.cdnstream1.com/6005_128.mp3' },
  { era: '60s', name: 'Good Time Oldies', sub: 'girl groups, surf, Motown and the British Invasion (181.FM)', url: 'https://listen.181fm.com/181-goodtime_128k.mp3' },
  { era: '70s', name: 'Super 70s', sub: 'soft rock, disco and soul (181.FM)', url: 'https://listen.181fm.com/181-70s_128k.mp3' },
  { era: '80s', name: 'Awesome 80s', sub: 'synth pop, rock and new wave (181.FM)', url: 'https://listen.181fm.com/181-awesome80s_128k.mp3' },
  { era: '90s', name: 'Star 90s', sub: 'pop, R&B and alternative (181.FM)', url: 'https://listen.181fm.com/181-star90s_128k.mp3' },
  { era: '2000s', name: 'Party 181', sub: 'the hits of the 2000s (181.FM)', url: 'https://listen.181fm.com/181-party_128k.mp3' },
  { era: '2010s–Now', name: 'Power 181', sub: '2010s hits and today’s top 40 (181.FM)', url: 'https://listen.181fm.com/181-power_128k.mp3' },
];
const HEAR = 38;          // units: beyond this a parked truck's radio is silent
const PAUSE = 70;         // ...and beyond this the stream stops (no data used for nothing)

export class Radio {
  constructor(g) {
    this.g = g;
    this.ch = -1;                       // my truck's station (-1 = off)
    this.playing = -1;                  // what's actually streaming right now
    this.el = null; this.web = null;    // <audio> and, when the station allows it, its WebAudio chain
    try { this.vol = parseFloat(localStorage.getItem('wasatch-radio-vol') ?? '0.7'); } catch { this.vol = 0.7; }
    try { const c = parseInt(localStorage.getItem('wasatch-radio-ch') ?? '-1', 10); this.last = Number.isFinite(c) ? Math.min(c, STATIONS.length - 1) : -1; } catch { this.last = -1; }
    addEventListener('keydown', (e) => {
      if (!g.started || e.repeat || (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) return;
      const m = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
      if (!m || g.challenge?.open || g.dialogue?.npc || g.ui?.modal) return;   // numbers answer questions / pick replies there
      if (!g.garage.cur || g.garage.cur.spec.kind !== 'truck') return;
      const n = +m[1];
      if (n > STATIONS.length) return;
      this.set(n === 0 ? -1 : n - 1);
      e.preventDefault();
    });
  }
  next() { this.set(this.ch + 1 >= STATIONS.length ? -1 : this.ch + 1); }   // the touch button: up the dial, then off
  set(ch) {
    this.ch = ch;
    if (ch >= 0) { this.last = ch; try { localStorage.setItem('wasatch-radio-ch', String(ch)); } catch {} }
    const s = STATIONS[ch];
    this.g.garage.pop?.(s ? `📻 ${s.era} · ${s.name}` : '📻 Radio off');
    this.g.hud.sfx?.('blip');
  }
  setVolume(v) { this.vol = v; try { localStorage.setItem('wasatch-radio-vol', String(v)); } catch {} }
  get station() { return STATIONS[this.ch] || null; }

  // start streaming station i (or stop, i < 0). Try WebAudio first (muffling when you're outside the truck);
  // a station that won't allow that still plays, just without the muffle.
  stream(i) {
    this.stop();
    this.playing = i;
    if (i < 0) return;
    const go = (web) => {
      const el = new Audio();
      if (web) el.crossOrigin = 'anonymous';
      el.preload = 'none';
      el.src = STATIONS[i].url;
      el.volume = 0;
      this.el = el;
      if (web) {
        try {
          const ac = (this.g.hud.audio ||= new AudioContext());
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
        else { this.g.hud.chat(`📻 ${STATIONS[i].name} isn’t answering right now. Press G for the next one.`, 'warn'); this.stop(); }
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

  update(dt) {
    const g = this.g;
    // where's the radio, what's on, and are we in the cab?
    let ch = -1, pos = null, inside = false;
    if (g.passenger) {
      const r = g.net.remotes.get(g.passenger.id);
      if (r) { ch = r.radio ?? -1; pos = r.pos; inside = true; }
    } else {
      const truck = g.garage.rides?.get('tacoma');
      if (truck && this.ch >= 0) { ch = this.ch; pos = truck.pos; inside = g.garage.cur === truck; }
    }
    const p = g.controller.pos, d = pos ? (inside ? 0 : Math.hypot(pos.x - p.x, pos.z - p.z) + Math.abs(pos.y - p.y) * 0.5) : 1e9;
    const want = ch >= 0 && d < PAUSE && !g.room ? ch : -1;
    if (want !== this.playing) this.stream(want);
    if (!this.el) return;
    const near = inside ? 1 : Math.max(0, 1 - d / HEAR) ** 1.6 * 0.85;
    const v = g.hud.muted || g.paused?.() ? 0 : this.vol * near;
    if (this.web) {
      const t = this.web.ac.currentTime;
      this.web.gain.gain.setTargetAtTime(v, t, 0.15);
      this.web.lp.frequency.setTargetAtTime(inside ? 20000 : 1400, t, 0.2);   // through the truck's walls
    } else this.el.volume = Math.max(0, Math.min(1, v));
  }
}
