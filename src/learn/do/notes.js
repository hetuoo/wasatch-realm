// Reading you DO (phase 2b): notes you act on, and clue hunts across the real map.
//
// NOTES (quest step type 'note'): someone hands you a note; you read it and do what it says out in the world.
// Doing the right thing IS the answer (one learner.record when it's done: first try = no wrong tries, no hints).
//   person  "Take this to the person who keeps everyone's coins safe" -> give it to the right person in Provo
//           (every named person in that town offers to take it, so you have to choose)
//   bring   "Bring me 3 apples. Not berries!" -> give the right things to the right person
//   place   "Leave the parcel by the notice board" -> any spot in town offers "leave it here", only one is right
//   order   "First pick 2 apples. Then take them to the person who sells things at the market."
// Pre-readers (kindergarten) get people notes about community helpers, read to them by Skye.
// Skye does NOT give it away: "Read the note again (L)". Hints narrow it down; after the third she leads you there.
//
// CLUES (quest step type 'clue'): a riddle about a real place ("where the lake is too salty for fish...");
// walk there and you've found it. Three in a row is a treasure hunt; the last one has a chest.
import { NPCS } from '../../data/npcs.js';
import { TOWNS, PEAKS } from '../../world/towns.js';
import { item } from '../../game/items.js';
import { T } from '../data/skye-talk.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// the people of Provo, by what they do (the notes describe the job, not the name)
const JOBS = {
  wren: { job: 'reads maps and knows every road', helper: 'shows travelers the way', title: 'the wayfinder' },
  ingrid: { job: 'looks after the old books and letters', helper: 'keeps the town’s stories', title: 'the archivist' },
  ostrander: { job: 'keeps the town safe', helper: 'keeps everyone safe', title: 'the marshal' },
  brann: { job: 'makes swords and tools at the anvil', helper: 'fixes tools', title: 'the smith' },
  hollis: { job: 'sells things at the market', helper: 'sells food and tools', title: 'the merchant' },
  pell: { job: 'keeps everyone’s coins safe', helper: 'keeps money safe', title: 'the banker' },
  juniper: { job: 'studies animals and plants', helper: 'takes care of animals', title: 'the naturalist' },
};
const PLACES = {
  waystone: { lit: 'the waystone', infer: 'the glowing stone people touch to travel far away' },
  board: { lit: 'the notice board', infer: 'the place where people pin up errands' },
  bank: { lit: 'the bank chest', infer: 'the chest where people keep their coins' },
  furnace: { lit: 'the furnace', infer: 'the hot place where ore melts into bars' },
  range: { lit: 'the cooking stove', infer: 'the place where food gets cooked' },
};
const THINGS = [['apple', 'berries'], ['berries', 'apple'], ['bread', 'apple'], ['apple', 'bread']];
const COLD = { ask: 'My fire went out and I’m freezing. Please bring me 2 of what I need to get it burning again.', ok: ['logs_pine', 'logs_dead', 'logs_oak'], n: 2, what: 'logs' };
const HUNGRY = { ask: 'I worked all day and my tummy is rumbling. Please bring me 2 of something I can eat.', ok: ['apple', 'bread', 'berries', 'scone', 'carp', 'cooked_meat'], n: 2, what: 'food' };

export class Notes {
  constructor(g) {
    this.g = g;
    this.el = document.createElement('div');
    this.el.id = 'note';
    document.body.appendChild(this.el);
    addEventListener('keydown', (e) => {
      if (e.code !== 'KeyL' || e.repeat || !g.started || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) return;
      if (this.el.classList.contains('on')) { this.hide(); return; }
      const a = this.activeNote() || this.activeClue();
      if (a && !g.challenge.open && !g.dialogue.npc) this.show(a.id);
    });
  }
  get Q() { return this.g.quests; }

  // ------------------------------------------------------------------ writing a note / a clue
  onStepStart(id, st, s) {
    if (st.type === 'note') { s.note = this.write(st, id); s.misses = 0; s.hints = 0; setTimeout(() => this.show(id), 700); }
    if (st.type === 'clue') { s.clue = this.riddle(st, id); s.hints = 0; setTimeout(() => this.show(id), 700); }
  }
  write(st, questId) {
    const L = this.g.learner, giver = this.Q.def(questId).giver, from = NPCS.find((n) => n.id === giver)?.name.split(' ').pop() || 'a friend';
    const K = L.inBand('k.helpers') && !L.inBand('r.comp');
    const skill = K ? 'k.helpers' : 'r.comp';
    const level = Math.min(L.sk(skill).lvl, K ? 0 : 4);
    const people = Object.keys(JOBS).filter((id) => id !== giver);
    const who = pick(people), J = JOBS[who];
    let n;
    if (K) n = { kind: 'person', target: who, text: `Please take this to the helper who ${J.helper}. Thank you! – ${from}`, hint2: `It’s someone in Provo who ${J.helper}.` };
    else if (level === 0) {
      const k = pick(['person', 'bring', 'place']);
      if (k === 'person') n = { kind: 'person', target: who, text: `Please take this parcel to ${J.title} in Provo. – ${from}`, hint2: `Look for ${J.title}. Their job is written on their sign.` };
      else if (k === 'bring') { const [it] = pick(THINGS), c = 2 + (Math.random() * 2 | 0); n = { kind: 'bring', target: giver, items: [it], n: c, text: `Please bring me ${c} ${plural(c, it)}. – ${from}`, hint2: `${from} wants ${c} ${plural(c, it)}.` }; }
      else { const p = pick(Object.keys(PLACES)); n = { kind: 'place', target: p, town: 'Provo', text: `Please leave this parcel by ${PLACES[p].lit} in Provo. – ${from}`, hint2: `Find ${PLACES[p].lit} in Provo.` }; }
    } else if (level === 1) {
      const k = pick(['person', 'infer', 'place']);
      if (k === 'person') n = { kind: 'person', target: who, text: `Please take this to the person who ${J.job}. They’ve been waiting all week! – ${from}`, hint2: `Who ${J.job}? Think about what each person in Provo does.` };
      else if (k === 'place') { const p = pick(Object.keys(PLACES)); n = { kind: 'place', target: p, town: 'Provo', text: `Meet me at ${PLACES[p].infer} in Provo, and leave the parcel there. – ${from}`, hint2: `${PLACES[p].infer[0].toUpperCase() + PLACES[p].infer.slice(1)}... what is that called?` }; }
      else { const w = pick([COLD, HUNGRY]); n = { kind: 'bring', target: giver, items: w.ok, n: w.n, text: `${w.ask} – ${from}`, hint2: `Why does ${from} need help? What would fix that? It’s ${w.what}.` }; }
    } else if (level === 2) {
      const [it] = pick(THINGS), c = 2;
      n = { kind: 'order', target: who, items: [it], n: c, text: `First, get ${c} ${plural(c, it)}. Then take them to the person who ${J.job}. – ${from}`, hint2: `Two parts: ${c} ${plural(c, it)} first, then the person who ${J.job}.` };
    } else {
      const [it, not] = pick(THINGS), c = 3;
      n = { kind: 'bring', target: giver, items: [it], n: c, not, text: `I already have plenty of ${plural(2, not)}, so please don’t bring those. What I really need is ${c} ${plural(c, it)}. Bring them to me as fast as you can! – ${from}`, hint2: `Read it again: what does ${from} already have, and what do they REALLY need?` };
    }
    return { ...n, skill, level, from };
  }
  riddle(st, questId) {
    const used = new Set(Object.values(this.Q.state).map((s) => s?.clue?.place).filter(Boolean));
    const p = this.g.controller.pos;
    // never a place you're already standing in (no puzzle), and not one done earlier in this hunt
    const opts = RIDDLES.filter((r) => { const w = this.where(r); return !used.has(r.place) && w && dist(w, p) > w.r + 60 && !(this.solvedPlaces ||= new Set()).has(r.place); });
    // nearest first, so a hunt is a trip, not a cross-country march
    const r = opts.sort((a, b) => dist(this.where(a), p) - dist(this.where(b), p))[Math.min(opts.length - 1, Math.random() * 2 | 0)];
    const L = this.g.learner, skill = L.inBand('ss.utah') ? 'ss.utah' : 'r.comp';
    return { place: r.place, text: r.text, hint2: r.hint, name: r.name, last: !!st.last, skill, level: L.sk(skill).lvl };
  }
  where(r) {
    if (r.town) { const t = TOWNS.find((x) => x.name === r.town); return t ? { x: t.x, z: t.z, r: t.r + 10 } : null; }
    if (r.peak) { const k = PEAKS.find((x) => x.name === r.peak); return k ? { x: k.x, z: k.z, r: 40 } : null; }
    if (r.quest) { const q = this.Q.place(r.quest); return q ? { x: q.x, z: q.z, r: 30 } : null; }
    return null;
  }

  // ------------------------------------------------------------------ what's active
  activeNote() { for (const id of this.Q.active()) { const st = this.Q.curStep(id), s = this.Q.state[id]; if (st?.type === 'note' && s.note) return { id, st, s, n: s.note }; } return null; }
  activeClue() { for (const id of this.Q.active()) { const st = this.Q.curStep(id), s = this.Q.state[id]; if (st?.type === 'clue' && s.clue) return { id, st, s, n: s.clue }; } return null; }

  // ------------------------------------------------------------------ the paper
  show(id) {
    const g = this.g, s = this.Q.state[id], n = s?.note || s?.clue;
    if (!n) return;
    const clue = !!s.clue && !s.note;
    this.showing = id;
    this.el.className = 'on' + (clue ? ' clue' : '');
    this.el.innerHTML = `<div class="nt-paper"><div class="nt-head">${clue ? '🗺️ A clue' : `📜 A note from ${esc(n.from)}`}</div>
      <p class="nt-text">${esc(n.text)}</p>
      <div class="nt-btns"><button class="nt-hear">🔊 Read it to me</button><button class="nt-hint">💡 Hint</button><button class="nt-ok">Got it ✔ <kbd>L</kbd></button></div>
      <small>Press L any time to read it again.</small></div>`;
    document.exitPointerLock?.();
    this.el.querySelector('.nt-hear').onclick = () => g.guide?.say(n.text.replace(/ – .*$/, ''), { hold: 9000, now: true });
    this.el.querySelector('.nt-hint').onclick = () => this.hint(id);
    this.el.querySelector('.nt-ok').onclick = () => this.hide();
    // pre-readers: Skye reads it straight away
    if (n.skill?.startsWith('k.')) setTimeout(() => g.guide?.say(n.text.replace(/ – .*$/, ''), { hold: 9000, now: true }), 300);
  }
  hide() { this.el.className = ''; this.showing = null; this.g.relock?.(); }
  get open() { return this.el.classList.contains('on'); }
  hint(id) {
    const g = this.g, s = this.Q.state[id], n = s.note || s.clue;
    s.hints = (s.hints || 0) + 1;
    const T2 = g.guideTalk?.T || {};
    if (s.hints === 1) { this.el.querySelector('.nt-text')?.classList.add('lit'); g.guide?.say(T2.ntReread || 'Read it again slowly. Every word matters!', { hold: 5000, now: true }); }
    else if (s.hints === 2) g.guide?.say(n.hint2, { hold: 7000, now: true });
    else { g.guide?.say(T2.ntLead || 'Let’s go together. Follow me!', { hold: 5000, now: true }); this.hide(); const t = this.targetOf(id); if (t) g.guide?.go({ ...t, why: 'quest', quest: id }, { now: true }); }
  }
  // where the answer is (Skye only goes there after the third hint)
  targetOf(id) {
    const g = this.g, s = this.Q.state[id];
    if (s.clue) { const w = this.where(RIDDLES.find((r) => r.place === s.clue.place)); return w && { kind: 'place', x: w.x, z: w.z, text: s.clue.name, say: T.follow }; }
    const n = s.note;
    if (n.kind === 'place') { const st = g.crafting.stations.find((x) => x.type === n.target && x.town.name === n.town); return st && { kind: 'station', x: st.x, z: st.z, text: `Leave the parcel by ${PLACES[n.target].lit}`, say: T.follow }; }
    const npc = g.npcs.byId[n.target];
    return npc && { kind: 'npc', npc, x: npc.pos.x, z: npc.pos.z, text: `Take it to ${npc.def.name}`, say: T.follow };
  }

  // ------------------------------------------------------------------ doing it
  // people: everyone named in Provo offers to take the parcel; the giver takes the things you were asked to bring
  dialogueOptions(npc) {
    const a = this.activeNote();
    if (!a) return [];
    const n = a.n, id = npc.def.id;
    if ((n.kind === 'person' || n.kind === 'order') && npc.def.named && npc.def.town === 'Provo' && id !== this.Q.def(a.id).giver)
      return [{ label: `📜 Give ${n.from}’s parcel`, fn: () => this.tryGive(a, npc) }];
    if (n.kind === 'bring' && id === n.target) return [{ label: `📜 Give what the note asked for`, fn: () => this.tryGive(a, npc) }];
    return [];
  }
  tryGive(a, npc) {
    const g = this.g, P = g.player, n = a.n, id = npc.def.id;
    const short = npc.def.name.split(' ').pop();
    const has = (n.items || []).find((it) => P.has(it, n.n));
    if (n.kind === 'bring') {
      if (!has) return this.miss(a, n.not && P.has(n.not, 1) ? `${n.not === 'apple' ? 'Apples' : item(n.not).name}? I said I have plenty of those!` : `That’s not what I asked for. Read my note again?`, npc);
      P.remove(has, n.n);
      return this.done(a, npc, `${item(has).name}! Just what I needed. Thank you!`);
    }
    if (id !== n.target) return this.miss(a, `Hmm, I don’t think this is for me. Read the note again?`, npc);
    if (n.kind === 'order' && !has) return this.miss(a, `This is for me, but the note says to bring something first!`, npc, true);
    if (has) P.remove(has, n.n);
    return this.done(a, npc, `For me? From ${n.from}! Thank you, ${short === 'Wren' ? 'traveler' : 'friend'}.`);
  }
  // places: any station in the note's town offers "leave it here"
  candidates(x, z, out) {
    const a = this.activeNote();
    if (!a || a.n.kind !== 'place') return;
    for (const st of this.g.crafting.stations) {
      if (st.town.name !== a.n.town || Math.hypot(st.x - x, st.z - z) > 3.4) continue;
      out.push({ d: 0.5, label: '📜 Leave the parcel here', run: () => (st.type === a.n.target ? this.done(a, null, 'You leave the parcel right where the note said.') : this.miss(a, 'Hmm, is this the place the note said? Read it again.')) });
      break;
    }
  }
  miss(a, line, npc, notWrongPerson = false) {
    const g = this.g;
    a.s.misses = (a.s.misses || 0) + 1;
    g.hud.sfx('miss');
    if (npc) g.dialogue.say(line, [{ label: '📜 Read the note again', fn: () => { g.dialogue.close(); this.show(a.id); } }, { label: 'OK', fn: () => g.dialogue.close() }]);
    else g.hud.chat(line, 'warn');
    if (a.s.misses >= 2 && !a.s.hints) g.guide?.say(g.guideTalk?.T?.ntTryHint || 'Want a hint? Press L and tap the light bulb.', { hold: 5000 });
  }
  done(a, npc, line) {
    const g = this.g, n = a.n, s = a.s;
    const first = !s.misses && !s.hints;
    g.learner.record({ skill: n.skill, subject: n.skill.startsWith('k.helpers') ? 'social' : 'reading', level: n.level, review: false, prompt: `note:${n.kind}:${n.target}` },
      { firstTry: first, attempts: (s.misses || 0) + 1, hints: s.hints || 0, ms: 60000, ctx: 'quest:' + a.id });
    g.player.add('coins', first ? 15 : 6);
    g.hud.sfx('get');
    if (npc) g.dialogue.say(line, [{ label: 'You’re welcome!', fn: () => g.dialogue.close() }]);
    else g.hud.chat(line, 'good');
    g.hud.chat(first ? `📜 You read it right the first time! +15 coins` : `📜 Delivered! +6 coins`, 'good');
    s.note = null;
    g.guide?.stopLeading?.();
    this.Q.advance(a.id);
  }
  // clues: found when you get there
  update() {
    const a = this.activeClue();
    if (!a) return;
    const r = RIDDLES.find((x) => x.place === a.n.place), w = r && this.where(r), p = this.g.controller.pos;
    if (!w || Math.hypot(w.x - p.x, w.z - p.z) > w.r) return;
    const g = this.g, s = a.s, first = !s.hints;
    g.learner.record({ skill: a.n.skill, subject: a.n.skill === 'ss.utah' ? 'social' : 'reading', level: a.n.level, review: false, prompt: `clue:${a.n.place}` },
      { firstTry: first, attempts: 1, hints: s.hints || 0, ms: 60000, ctx: 'quest:' + a.id });
    g.hud.showBanner(a.n.last ? '🎁 Treasure found!' : '🗺️ Clue solved!', a.n.name);
    g.hud.sfx(a.n.last ? 'fanfare' : 'get');
    g.player.add('coins', a.n.last ? 120 : first ? 20 : 8);
    if (a.n.last) g.hud.chat('You dig where the clues led... a chest full of old Bonneville silver! +120 coins', 'good');
    (this.solvedPlaces ||= new Set()).add(a.n.place);
    s.clue = null;
    g.guide?.stopLeading?.();
    this.Q.advance(a.id);
  }
}
const plural = (n, it) => { const w = item(it).name.toLowerCase(); return n > 1 && !/s$/.test(w) ? w + 's' : w; };
const dist = (a, p) => (a ? Math.hypot(a.x - p.x, a.z - p.z) : 1e9);

// riddles about real places (each one also teaches something true about the land)
export const RIDDLES = [
  { place: 'saltair', quest: 'saltair_sand', name: 'The Great Salt Lake shore', text: 'I am a lake so salty that no fish can live in me. Only tiny brine shrimp swim in my water. Find my sandy shore.', hint: 'The saltiest lake in the land is at the north-west edge of the map.' },
  { place: 'tcave', quest: 'tcave', name: 'Timpanogos Cave', text: 'I am a cave hidden high on a mountain above American Fork. My walls sparkle with crystals. Find my door.', hint: 'Look on the mountain above American Fork.' },
  { place: 'mills', quest: 'lehi_mills', name: 'Lehi Roller Mills', text: 'In my town, an old mill has ground wheat into flour since 1906. Find the mill.', hint: 'The town with the old flour mill is Lehi.' },
  { place: 'vineyard', town: 'Vineyard', name: 'Vineyard, on Utah Lake', text: 'I am a fresh-water lake, not salty at all, where the rare June sucker fish lives. Find the town on my eastern shore with the fishing dock.', hint: 'Utah Lake is the fresh one. The dock town is Vineyard.' },
  { place: 'santaquin', town: 'Santaquin', name: 'Santaquin orchards', text: 'In my town, apples grow in neat rows and frost is the farmers’ enemy. Find the orchard village at the south end of the valley.', hint: 'The orchard village is Santaquin.' },
  { place: 'kamas', town: 'Kamas', name: 'Kamas', text: 'In my town lives a hunter who has looked for Bigfoot for forty years. Find the town at the gateway to the Uinta mountains.', hint: 'Bertie the Bigfoot hunter lives in Kamas.' },
  { place: 'slc', town: 'Salt Lake City', name: 'Salt Lake City', text: 'I am the biggest city in the land and the capital of Utah. Find me in the north of the valley.', hint: 'The capital is Salt Lake City.' },
  { place: 'mercur', town: 'Mercur', name: 'Mercur ghost town', text: 'Miners once found gold here, but now my houses are empty. I am a ghost town in the western hills.', hint: 'The gold-mining ghost town is Mercur.' },
  { place: 'copperton', town: 'Copperton', name: 'Copperton', text: 'Near me, people dug a giant pit into the mountain to find copper. Find the town named after that metal.', hint: 'The copper town is Copperton.' },
  { place: 'springville', town: 'Springville', name: 'Springville', text: 'I am a town full of painters and art, just south of Provo. Find me.', hint: 'The art town south of Provo is Springville.' },
  { place: 'timp', peak: 'Mount Timpanogos', name: 'Mount Timpanogos', text: 'I am the great mountain above the valley. People say I look like a sleeping woman. Climb close to my top.', hint: 'The sleeping-woman mountain is Mount Timpanogos.' },
];
