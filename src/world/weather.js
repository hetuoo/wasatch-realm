// Real time and real weather (g.realWx). The sky follows the real Utah clock (America/Denver), with today's real
// sunrise and sunset mapped onto the sky's look, and the real weather in Utah Valley from /api/weather (server, from
// Open-Meteo, refreshed every 10 min): cloud cover, rain, snow, wind. A chip by the clock shows it ("☁️ 46°F").
// ?hour=N or ?weather=0..1 still lock things for tests; ?realtime=0 goes back to the fast 24-minute day.
const ICON = (c, day) => c === 0 ? (day ? '☀️' : '🌙') : c <= 2 ? (day ? '🌤️' : '☁️') : c === 3 ? '☁️' : c <= 48 ? '🌫️' : c <= 57 ? '🌦️' : c <= 67 ? '🌧️' : c <= 77 ? '🌨️' : c <= 82 ? '🌧️' : c <= 86 ? '🌨️' : '⛈️';
const WORDS = (c) => c === 0 ? 'clear' : c <= 2 ? 'partly cloudy' : c === 3 ? 'cloudy' : c <= 48 ? 'foggy' : c <= 57 ? 'drizzly' : c <= 67 ? 'rainy' : c <= 77 ? 'snowy' : c <= 82 ? 'showers' : c <= 86 ? 'snow showers' : 'stormy';
const hm = (iso) => { const m = /T(\d\d):(\d\d)/.exec(iso || ''); return m ? +m[1] + +m[2] / 60 : null; };

export class RealWeather {
  constructor(g) {
    this.g = g; this.data = null;
    const q = new URLSearchParams(location.search);
    this.on = q.get('realtime') !== '0' && !q.get('hour');
    this.wxOn = q.get('realtime') !== '0' && q.get('weather') == null && q.get('season') == null;   // a forced season (tests) keeps its own weather
    if (this.wxOn) { this.fetch(); setInterval(() => this.fetch(), 10 * 60 * 1000); }
  }
  async fetch() {
    try { const r = await fetch('/api/weather', { cache: 'no-store' }); const j = await r.json(); if (j.ok) { const was = this.data; this.data = j; this.apply(); this.announce(was); } } catch {}
  }
  // the real clock in Utah, hours 0..24
  utahHour() {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
    return +p.hour + +p.minute / 60 + +p.second / 3600;
  }
  // the sky's keyframes put sunrise at 6:00 and sunset at 19:25: stretch today's real day and night onto them
  skyHour(real) {
    const sr = hm(this.data?.sunrise) ?? this.approxSun(true), ss = hm(this.data?.sunset) ?? this.approxSun(false);
    if (real >= sr && real <= ss) return 6 + ((real - sr) / (ss - sr)) * 13.25;
    const night = 24 - (ss - sr), into = (real - ss + 24) % 24;
    return (19.25 + (into / night) * 10.75) % 24;
  }
  approxSun(rise) {   // without the server: a sine through the year for Utah (Dec ~7:50/17:00, Jun ~5:55/21:00)
    const d = new Date(), doy = (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5, k = Math.cos(((doy + 10) / 365) * Math.PI * 2);
    return rise ? 6.9 + 0.95 * k : 18.95 - 2.0 * k;
  }
  apply() {
    const s = this.g.sky, d = this.data; if (!s || !d) return;
    const c = d.code ?? 0, snowy = (c >= 71 && c <= 77) || c === 85 || c === 86 || (d.snow || 0) > 0;
    const wet = (d.rain || 0) > 0.05 || (d.precip || 0) > 0.05 || (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95;
    s.realWx = {
      cover: Math.min(0.97, 0.12 + (d.cloud ?? 40) / 100 * 0.72 + (wet || snowy ? 0.2 : 0)),
      rain: wet && !snowy ? Math.min(1, 0.45 + (d.rain || d.precip || 0) * 0.6) : 0,
      snow: snowy ? Math.min(1, 0.5 + (d.snow || 0) * 0.8) : 0,
      fog: c === 45 || c === 48, wind: d.windMph || 0,
    };
    this.chip();
  }
  chip() {
    const d = this.data; let el = document.getElementById('wxchip');
    if (!el) { el = document.createElement('div'); el.id = 'wxchip'; (document.getElementById('clock') || document.body).after(el); }   // under the clock
    if (!d) { el.style.display = 'none'; return; }
    el.style.display = '';
    el.innerHTML = `${ICON(d.code, d.isDay)} <b>${Math.round(d.tempF)}°F</b><small>${WORDS(d.code)}${d.windMph > 15 ? ' · windy' : ''}</small>`;
    el.title = `Real weather in Utah Valley right now: ${WORDS(d.code)}, ${Math.round(d.tempF)}°F (feels ${Math.round(d.feelsF)}°F), wind ${Math.round(d.windMph)} mph`;
    el.dataset.say = `It's ${Math.round(d.tempF)} degrees and ${WORDS(d.code)} outside`;
  }
  // Skye says what it's like outside (for real!) the first time, and when it changes to rain or snow
  announce(was) {
    const d = this.data, g = this.g; if (!g.started || !g.profile) { this.pendingHello = true; return; }
    const w = WORDS(d.code), changed = was && WORDS(was.code) !== w && /rain|snow|storm|shower|drizz/.test(w);
    if (!was || changed) setTimeout(() => {   // only when nothing else is going on (never over a character, the storybook or a lesson)
      const G = g.guide; if (!G || G.othersTalking?.() || g.voice?.speaking || g.sparkUI?.showing || g.ui?.modalOpen || g.dialogue?.npc || g.adv?.cur || !g.quests?.isDone?.('first_steps')) return;
      G.say(changed ? `Look! It's ${w} outside for real!` : `It's ${Math.round(d.tempF)} degrees outside for real!`, { spot: true });
    }, 20000);
  }
  windy() { return Math.max(0.3, Math.min(2, (this.data?.windMph ?? 8) / 10)); }
}
