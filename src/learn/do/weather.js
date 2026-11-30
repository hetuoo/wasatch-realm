import * as THREE from 'three';
// Hal's weather station in Santaquin (data and weather by doing), run by the workshop engine.
// Hal keeps a notebook: the noon temperature and the sky, every day this week. Today's reading comes from the real
// game weather and time, so it's different each time you check.
//   grade 2+  1 read the thermometer   2 add today's bar to the week's bar graph (click its height)
//             3 which day was the coldest / warmest?   4 how much warmer was one day than another?
//   K         1 what's the weather like today? (matches the real sky)   2 how many sunny days this week? (picture graph)
//             3 which day had the most... (picture graph)
// Learned as m.measure (reading a scale), m.data (bar / picture graphs), k.weather, k.count.
import { WINTER } from '../../world/winter.js';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SKY = { sun: '☀️', cloud: '☁️', rain: '🌧️', snow: '❄️' };
const SKYWORD = { sun: 'Sunny', cloud: 'Cloudy', rain: 'Rainy', snow: 'Snowy' };

// today, from the game's own sky
function today(g) {
  const sky = g.sky, wet = (WINTER ? sky.snowfall : sky.rain) > 0.3, over = (sky.weather ?? 0) > 0.55;
  // Hal's reading is always the noon one (whatever time you check it): warmest of the day, less under cloud and rain
  const t = Math.round(((WINTER ? 38 : 72) - (wet ? (WINTER ? 8 : 14) : over ? 6 : 0) + ((Math.floor(Date.now() / 864e5) * 7) % 11) - 5) / 5) * 5;   // winter noons: 25-45 °F
  return { t, sky: wet && (WINTER || t <= 32) ? 'snow' : wet ? 'rain' : over ? 'cloud' : 'sun' };
}
// Hal's notebook for the week (kept for a week of real time)
function week(g) {
  const f = g.player.flags, wk = Math.floor(Date.now() / (7 * 864e5));
  if (!f.weatherLog || f.weatherLog.wk !== wk || !!f.weatherLog.w !== WINTER) {
    const kinds = WINTER ? ['sun', 'cloud', 'snow', 'sun', 'cloud', 'snow'] : ['sun', 'sun', 'cloud', 'rain', 'sun', 'cloud'];
    const days = DAYS.map(() => { const s = kinds[Math.floor(Math.random() * 6)]; return { t: 5 * Math.round(((WINTER ? 22 : 45) + Math.random() * (WINTER ? 25 : 35) - (s === 'rain' || s === 'snow' ? 6 : 0)) / 5), sky: s }; });
    // no two days the same temperature (so "which was coldest" has one answer)
    const seen = new Set(); for (const d of days) { while (seen.has(d.t)) d.t += 5; seen.add(d.t); }
    f.weatherLog = { wk, days, w: WINTER };
  }
  return f.weatherLog.days;
}

export const WEATHER = {
  id: 'weather', icon: '📈', unit: 'Reading', skills: ['m.data', 'm.measure', 'k.weather', 'k.count'],
  title: () => 'Hal’s weather station',
  item(L, i) {
    const K = L.inBand('k.weather') && !L.inBand('m.data');
    if (K) return i === 0 ? { skill: 'k.weather', subject: 'science', level: 0, review: false } : { skill: 'k.count', subject: 'math', level: Math.min(L.sk('k.count').lvl, 1), review: false };
    return i === 0 ? { skill: 'm.measure', subject: 'math', level: 0, review: false } : { skill: 'm.data', subject: 'math', level: Math.min(L.sk('m.data').lvl, 1), review: false };
  },
  task(item, g, opts, i) {
    const days = week(g), now = today(g);
    if (item.skill === 'k.weather') return nameSky(now);
    if (item.skill === 'k.count') return i === 1 ? countSunny(days) : mostKind(days);
    if (i === 0) return thermometer(now);
    if (i === 1) return plot(days, now);
    if (i === 2) return extreme(days);
    return difference(days);
  },
  reward(g, c, first) { if (first) g.player.add('coins', 2); },
};

function thermometer(now) {
  return {
    key: `weather:thermo:${now.t}`, answer: now.t, keypad: true, unit: '°F', slateLabel: 'Today at noon',
    say: 'First, the reading. What temperature does the thermometer show?',
    hints: ['Look where the red line stops.', 'Each big line is 10 degrees; the little lines in between are 5.', `It stops at ${now.t}: ${now.t} degrees.`],
    react: (v) => (v < now.t ? 'Look again: the red goes higher than that.' : 'Hmm, the red doesn’t go that high.'),
    mount(el) {
      el.innerHTML = `<div class="wx-thermo"><div class="wx-tube"><i style="--k:${(now.t - 20) / 80}"></i></div><div class="wx-scale">${[100, 90, 80, 70, 60, 50, 40, 30, 20].map((n) => `<b>${n}</b>`).join('')}</div><div class="wx-sky">${SKY[now.sky]}<small>${SKYWORD[now.sky]} today</small></div></div>`;
      return { help: () => el.querySelector('.wx-tube').classList.add('mark'), solve: (d) => { el.querySelector('.wx-tube').classList.add('mark'); d(); } };
    },
  };
}
// the week's bar graph (today's bar is the one you set)
function graph(el, days, opts = {}) {
  const max = 100, rows = [100, 80, 60, 40, 20, 0];
  el.innerHTML = `<div class="wx-graph"><div class="wx-y">${rows.map((n) => `<b>${n || ''}</b>`).join('')}</div><div class="wx-bars">${days.map((d, i) => `<div class="wx-col" data-i="${i}"><i class="${opts.today === i ? 'today' : ''}" style="--h:${d.t == null ? 0 : d.t / max}"></i><span>${d.sky ? SKY[d.sky] : ''}</span><b>${d.day}</b></div>`).join('')}</div></div>`;
  return el;
}
function plot(days, now) {
  const all = [...days.map((d, i) => ({ ...d, day: DAYS[i] })), { t: null, sky: now.sky, day: 'Today' }];
  return {
    key: `weather:plot:${now.t}`, answer: now.t, go: '✏️ Draw it',
    say: `Now add today to the graph: ${now.t} degrees. Click the Today column at the right height.`,
    hints: ['Find the numbers on the left side of the graph.', `${now.t} is between ${Math.floor(now.t / 20) * 20} and ${Math.floor(now.t / 20) * 20 + 20}.`, `Make the bar reach ${now.t}.`],
    react: (v) => (v < now.t ? 'That bar is too short.' : 'That bar is too tall.'),
    empty: 'Click the Today column to draw its bar.',
    mount(el) {
      graph(el, all, { today: 6 });
      let v = null;
      const col = el.querySelectorAll('.wx-col')[6], bar = col.querySelector('i');
      const set = (t) => { v = Math.max(0, Math.min(100, Math.round(t / 5) * 5)); bar.style.setProperty('--h', v / 100); bar.dataset.v = v; };
      col.onclick = (e) => { const r = col.querySelector('i').parentElement.getBoundingClientRect(), top = r.top, bottom = r.bottom - 34; set(((bottom - e.clientY) / (bottom - top)) * 100); };
      el.insertAdjacentHTML('beforeend', `<div class="wx-fine"><button data-d="-5">▼ 5</button><button data-d="5">▲ 5</button></div>`);
      el.querySelectorAll('.wx-fine button').forEach((b) => (b.onclick = () => set((v ?? 0) + +b.dataset.d)));
      return { value: () => v, solve: (d) => { set(now.t); d(); }, setTest: set };
    },
  };
}
function extreme(days) {
  const cold = Math.random() < 0.5, idx = days.reduce((b, d, i) => ((cold ? d.t < days[b].t : d.t > days[b].t) ? i : b), 0);
  const all = days.map((d, i) => ({ ...d, day: DAYS[i] }));
  return {
    key: `weather:${cold ? 'cold' : 'warm'}:${idx}`, answer: idx, go: '✔ That day',
    say: `Which day this week was the ${cold ? 'coldest' : 'warmest'}? Click it on the graph.`,
    hints: [`The ${cold ? 'coldest' : 'warmest'} day has the ${cold ? 'shortest' : 'tallest'} bar.`, 'Compare the tops of the bars.', `${DAYS[idx]}: ${days[idx].t} degrees.`],
    react: () => 'Compare the bars again.',
    mount(el) {
      graph(el, all);
      let v = null;
      el.querySelectorAll('.wx-col').forEach((c) => (c.onclick = () => { v = +c.dataset.i; el.querySelectorAll('.wx-col').forEach((x) => x.classList.toggle('on', x === c)); }));
      return { value: () => v, solve: (d) => { v = idx; el.querySelectorAll('.wx-col')[idx].classList.add('on', 'right'); d(); } };
    },
  };
}
function difference(days) {
  const s = [...days.keys()].sort((a, b) => days[a].t - days[b].t), lo = s[1], hi = s[4], diff = days[hi].t - days[lo].t;
  return {
    key: `weather:diff:${lo}-${hi}`, answer: diff, keypad: true, unit: '°F', slateLabel: 'Warmer by',
    say: `How many degrees warmer was ${DAYS[hi]} than ${DAYS[lo]}?`,
    hints: [`Find the two bars: ${DAYS[hi]} and ${DAYS[lo]}.`, `${DAYS[hi]} was ${days[hi].t}, ${DAYS[lo]} was ${days[lo].t}. Count up from ${days[lo].t}.`, `${days[hi].t} − ${days[lo].t} = ${diff} degrees.`],
    mount(el) { graph(el, days.map((d, i) => ({ ...d, day: DAYS[i] }))); [lo, hi].forEach((i) => el.querySelectorAll('.wx-col')[i].classList.add('pick')); },
  };
}
// kindergarten
function nameSky(now) {
  const opts = ['sun', 'cloud', 'rain', 'snow'], answer = opts.indexOf(now.sky);
  let v = null;
  return {
    key: `weather:sky:${now.sky}`, answer, go: '✔ That one', speak: 'Look up at the sky. What is the weather like today?',
    say: 'Look up at the sky! What’s the weather like today?',
    hints: ['Look up at the sky above you.', 'Is the sun shining? Are there clouds? Is it raining?', `It’s ${SKYWORD[now.sky].toLowerCase()} today.`],
    mount(el) {
      el.innerHTML = `<div class="wx-pick">${opts.map((o, i) => `<button data-i="${i}"><span>${SKY[o]}</span>${SKYWORD[o]}</button>`).join('')}</div>`;
      el.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => { v = +b.dataset.i; el.querySelectorAll('[data-i]').forEach((x) => x.classList.toggle('on', x === b)); }));
      return { value: () => v, solve: (d) => { v = answer; el.querySelector(`[data-i="${answer}"]`).classList.add('right'); d(); } };
    },
  };
}
function picto(el, days) {
  el.innerHTML = `<div class="wx-picto">${days.map((d, i) => `<div><b>${DAYS[i]}</b><span>${SKY[d.sky]}</span></div>`).join('')}</div>`;
}
function countSunny(days) {
  const n = days.filter((d) => d.sky === 'sun').length;
  return {
    key: `weather:sunny:${n}`, answer: n, keypad: true, slateLabel: 'Sunny days', speak: 'How many sunny days were there this week? Count the suns!',
    say: 'Hal drew the sky every day this week. How many sunny days were there? Count the suns!',
    hints: ['Count only the suns ☀️.', 'Touch each sun as you count it.', `There were ${n} sunny days.`],
    mount(el) { picto(el, days); },
  };
}
function mostKind(days) {
  const kinds = ['sun', 'cloud', WINTER ? 'snow' : 'rain'], counts = kinds.map((k) => days.filter((d) => d.sky === k).length), best = counts.indexOf(Math.max(...counts));
  const tie = counts.filter((c) => c === counts[best]).length > 1;
  let v = null;
  return {
    key: `weather:most:${kinds[best]}`, answer: best, check: (x) => counts[x] === Math.max(...counts), go: '✔ That one', speak: 'What kind of day did we have the most of this week?',
    say: 'What kind of weather did we have the MOST this week?',
    hints: ['Count each kind: suns, clouds, rain.', counts.map((c, i) => `${SKY[kinds[i]]} ${c}`).join(', '), tie ? 'Two kinds tie! Either is right.' : `${SKYWORD[kinds[best]]}: ${counts[best]} days.`],
    mount(el) {
      picto(el, days);
      el.insertAdjacentHTML('beforeend', `<div class="wx-pick">${kinds.map((k, i) => `<button data-i="${i}"><span>${SKY[k]}</span>${SKYWORD[k]}</button>`).join('')}</div>`);
      el.querySelectorAll('.wx-pick [data-i]').forEach((b) => (b.onclick = () => { v = +b.dataset.i; el.querySelectorAll('.wx-pick [data-i]').forEach((x) => x.classList.toggle('on', x === b)); }));
      return { value: () => v, solve: (d) => { v = best; el.querySelector(`.wx-pick [data-i="${best}"]`).classList.add('right'); d(); } };
    },
  };
}

// ---------------------------------------------------------------------------- the station by Hal, in the world
export function buildStation(g) {
  const hal = g.npcs?.byId?.hal;
  if (!hal || g._wxStation) return;
  const T = g.terrain, home = hal.home;
  let dx = home.x - hal.town.x, dz = home.z - hal.town.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  const x = home.x - dz * 3 + dx * 1.5, z = home.z + dx * 3 + dz * 1.5, y = T.heightAt(x, z);
  const grp = new THREE.Group(), white = new THREE.MeshLambertMaterial({ color: 0xf2f0e8 }), dark = new THREE.MeshLambertMaterial({ color: 0x5a4a3a }), red = new THREE.MeshLambertMaterial({ color: 0xd84a3a });
  const add = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.castShadow = true; grp.add(o); return o; };
  for (const s of [-1, 1]) for (const t of [-1, 1]) add(new THREE.BoxGeometry(0.08, 1.2, 0.08), dark, s * 0.35, 0.6, t * 0.3);
  add(new THREE.BoxGeometry(0.9, 0.7, 0.75), white, 0, 1.5, 0);                                     // the louvered thermometer box
  add(new THREE.BoxGeometry(1.0, 0.06, 0.85), white, 0, 1.88, 0);
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 8), white, 1.1, 0.25, 0);                          // rain gauge
  add(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 5), dark, -1.0, 1.3, 0);                           // wind vane pole
  const vane = add(new THREE.BoxGeometry(0.06, 0.18, 0.7), red, -1.0, 2.65, 0); vane.rotation.y = 0.6;
  grp.position.set(x, y, z);
  g.scene.add(grp); g._wxStation = grp;
}
