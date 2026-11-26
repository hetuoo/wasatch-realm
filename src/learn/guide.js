// Skye — a little mountain bluebird who flies with the child, plans their learning day,
// leads the way, nudges gently, and answers questions (AI when the server is on, built-in otherwise).
import * as THREE from 'three';
import { GeoBuilder, mat } from '../util/geo.js';
import { SUBJECTS, SUBJECT_IDS, SKILLS } from './curriculum.js';
import { FIELD_NOTES } from './data/science.js';
import { CREATURES } from '../game/creatures.js';
import { SPECIES } from '../world/vegetation.js';
import { on, emit } from '../game/events.js';
import { shortName } from './world.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pick = (a) => a[(Math.random() * a.length) | 0];
const MIN = 60000;

// Fixed lines (these get pre-recorded by `npm run bake-voices`)
export const SKYE_LINES = {
  praise: ['Tweet! You did it!', 'Wow, great thinking!', 'You’re getting so good at this!', 'That was awesome! High five! Well, high wing.', 'Look at you go!'],
  tryHard: ['That one was tricky, and you kept going. That’s what real adventurers do!', 'Mistakes help our brains grow. You figured it out!'],
  nudge: ['Psst! Want to do something fun together?', 'Tweet tweet! I have an idea for us!', 'Hey, adventurer! Ready for our next stop?'],
  arrive: ['Here it is! Press E.', 'We made it! Press E to start.'],
  arriveStudy: ['There it is! Press Q to study it.'],
  breakTime: ['You’ve been learning a lot! Time for a brain break. Go explore, fish, or climb a mountain!'],
  trailDone: ['You finished today’s Trail! Tweet tweet hooray! The rest of the day is free adventure time!'],
  lost: ['Follow me! I’ll fly ahead and show you the way.'],
  dunno: ['Hmm, I’m just a little bird! Try asking me what to do next, or ask a grown-up.'],
};

function buildBird() {
  const root = new THREE.Group();
  const M = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x3a7aff, emissiveIntensity: 0.15 });
  const C = (h) => new THREE.Color(h);
  const part = (fn) => { const b = new GeoBuilder(); fn(b); const m = new THREE.Mesh(b.build(), M); m.castShadow = true; return m; };
  const body = new THREE.Group();
  root.add(body);
  body.add(part((b) => {
    b.add(new THREE.IcosahedronGeometry(0.2, 1), mat(0, 0, 0, 0, 1, 0.9, 1.25), C(0x5aaaf0));
    b.add(new THREE.IcosahedronGeometry(0.15, 1), mat(0, -0.05, 0.06, 0, 1, 0.8, 1.1), C(0xdcefff));
    b.add(new THREE.IcosahedronGeometry(0.14, 1), mat(0, 0.14, 0.17), C(0x4f9ef0));
    b.add(new THREE.ConeGeometry(0.035, 0.11, 4), mat(0, 0.13, 0.32, 0, 1, 1, 1, Math.PI / 2), C(0x2a2a30));
    for (const s of [-1, 1]) {
      b.add(new THREE.IcosahedronGeometry(0.03, 0), mat(s * 0.08, 0.17, 0.27), C(0x111111));
      b.add(new THREE.IcosahedronGeometry(0.011, 0), mat(s * 0.088, 0.18, 0.295), C(0xffffff));
    }
    b.add(new THREE.BoxGeometry(0.14, 0.02, 0.22), mat(0, 0.02, -0.28, 0, 1, 1, 1, 0.3), C(0x3a7ad0));
  }));
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group();
    w.position.set(s * 0.15, 0.05, 0);
    w.add(part((b) => b.add(new THREE.BoxGeometry(0.3, 0.025, 0.2), mat(s * 0.15, 0, -0.02, 0, 1, 1, 1, 0, s * 0.1), C(0x3f8fe0))));
    body.add(w);
    return w;
  });
  // soft glow when Skye has something to say
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0, depthWrite: false }));
  root.add(glow);
  const light = new THREE.PointLight(0x9fd8ff, 0, 6, 1.6);
  root.add(light);
  return { root, body, wings, glow, light, mat: M };
}

export class Guide {
  constructor(g) {
    this.g = g;
    this.bird = buildBird();
    g.scene.add(this.bird.root);
    this.pos = new THREE.Vector3();
    this.t = 0;
    this.cool = 0;           // cooldown for unprompted messages (seconds)
    this.lastLearn = Date.now();
    this.learnSince = 0;     // ms of learning since the last break
    this.breakSaid = false;
    this.target = null;      // where Skye is leading
    this.hist = [];
    this.attention = 0;      // glow while Skye has something to say
    this.el = document.getElementById('skye');
    this.bubble = document.getElementById('skye-bubble');
    this.chatEl = document.getElementById('skye-chat');
    this.el.querySelector('.portrait').onclick = () => this.toggleChat();
    addEventListener('keydown', (e) => {
      if (e.target && e.target.tagName === 'INPUT') return;
      if (e.code === 'KeyH' && this.g.started && !this.g.challenge.open) this.toggleChat();
    });
    on('learn', (d) => { this.lastLearn = Date.now(); this.learnSince += d.res.ms || 0; });
    on('challenge', (d) => this.afterChallenge(d));
    on('trail', () => setTimeout(() => this.say(SKYE_LINES.trailDone[0], { buttons: [{ label: 'Yay! 🎉', fn: () => this.hide() }] }), 2500));
  }

  get L() { return this.g.learner; }
  get settings() { return this.g.profile?.settings || {}; }
  get focused() { return this.settings.guide === 'focused'; }
  get name() { return this.g.profile?.name || 'adventurer'; }

  // ------------------------------------------------------------------ the day's plan
  remaining() {
    const tr = this.L.trail();
    return tr.filter((t) => t.done < t.goal).sort((a, b) => a.done / a.goal - b.done / b.goal);
  }
  trailText() {
    return this.L.trail().map((t) => `${SUBJECTS[t.subject].path} ${t.done} of ${t.goal}`).join(', ');
  }
  struggling() {
    return Object.keys(SKILLS).map((id) => this.L.skillReport(id)).filter((r) => r.struggling);
  }

  // Pick the best next activity: the Path most behind today, then the closest fun way to do it.
  suggest(subjectWanted) {
    const g = this.g, p = g.controller.pos;
    const rem = this.remaining();
    if (!rem.length && !subjectWanted) return null;
    const subject = subjectWanted || (rem.length > 1 && rem[0].subject === this.lastSubject ? rem[1].subject : rem[0].subject);
    const S = SUBJECTS[subject];
    const d = (x, z) => Math.hypot(x - p.x, z - p.z);
    const c = [];
    // 1. an active Path quest for this subject
    for (const id of g.quests.active()) {
      const q = g.quests.def(id), st = g.quests.curStep(id);
      if (q.path !== subject || !st) continue;
      const pos = g.quests.objectiveFor?.(id);
      if (pos) c.push({ kind: 'quest', score: d(pos.x, pos.z) * 0.5, x: pos.x, z: pos.z, text: `${st.text}`, say: `Let's keep going on ${q.title}! ${st.text}.` });
    }
    // 2. subject-specific things in the world
    if (subject === 'reading' || subject === 'social') {
      for (const s of g.world.stones) {
        if (this.L.s.codex.includes(s.passage.id)) continue;
        if (subject === 'social' && s.passage.subject !== 'social') continue;
        const dd = d(s.x, s.z);
        if (dd < 600) c.push({ kind: 'stone', score: dd, x: s.x, z: s.z, text: `Read the ${s.passage.subject === 'social' ? 'history marker' : 'Lore Stone'}: "${s.passage.title}"`, say: `There's a glowing ${s.passage.subject === 'social' ? 'history marker' : 'Lore Stone'} not far from here. It's called ${s.passage.title}. Want to read it?` });
      }
    }
    if (subject === 'science') {
      for (const cr of g.creatures.list) {
        if (!cr.alive || cr.def.boss || !FIELD_NOTES[cr.defId] || g.world.studied(cr.defId)) continue;
        const dd = d(cr.pos.x, cr.pos.z);
        if (dd < 160) c.push({ kind: 'study', score: dd * 0.7, creature: cr, x: cr.pos.x, z: cr.pos.z, text: `Study the ${CREATURES[cr.defId].name.toLowerCase()} (press Q near it)`, say: `I see a ${CREATURES[cr.defId].name.toLowerCase()} nearby! Let's study it for your field journal.` });
      }
      if (!c.length) {
        const n = this.nearestUnstudiedPlant(p.x, p.z);
        if (n) c.push({ kind: 'study', score: d(n.x, n.z), x: n.x, z: n.z, text: `Study the ${SPECIES[n.type].name.toLowerCase()} (press Q near it)`, say: `See that ${SPECIES[n.type].name.toLowerCase()}? Let's study it!` });
      }
    }
    // 3. a townsperson with a puzzle that fits
    const roles = { math: ['merchant', 'smith', 'banker', 'cook'], reading: ['lore', 'sage'], science: ['naturalist', 'fisher', 'sage'], social: ['guide', 'guard', 'lore'] }[subject];
    for (const n of g.npcs.list) {
      if (!n.def.named || !roles.includes(n.def.role) || g.world.puzzleLeft(n) <= 0) continue;
      const dd = d(n.pos.x, n.pos.z);
      if (dd < 400) c.push({ kind: 'npc', npc: n, score: dd * 1.2 + 30, x: n.pos.x, z: n.pos.z, text: `Ask ${n.def.name} for a puzzle`, say: `${shortName(n.def.name)} loves ${S.path} puzzles. Let's go say hi!` });
    }
    // 4. the nearest notice board
    for (const st of g.crafting.stations) {
      if (st.type !== 'board') continue;
      const dd = d(st.x, st.z);
      if (dd < 500) c.push({ kind: 'board', score: dd * 1.3 + 40, x: st.x, z: st.z, town: st.town, text: `Read the ${st.town.name} notice board 📌`, say: `The notice board in ${st.town.name} always has ${S.path} errands. Let's check it!` });
    }
    c.sort((a, b) => a.score - b.score);
    const best = c[0];
    const quiz = { kind: 'quiz', subject, text: `Quick ${S.path} quiz with Skye`, say: `Want me to give you a quick ${S.path} quiz right here?` };
    if (!best || best.score > 420) return quiz;
    return { ...best, subject };
  }

  nearestUnstudiedPlant(px, pz) {
    let best = null, bd = 120;
    for (const n of this.g.veg.nodes) {
      if (n.kind !== 'tree' || !n.alive || !FIELD_NOTES[n.type] || this.g.world.studied(n.type)) continue;
      if (Math.abs(n.x - px) > bd || Math.abs(n.z - pz) > bd) continue;
      const d = Math.hypot(n.x - px, n.z - pz);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  // ------------------------------------------------------------------ talking
  say(text, { buttons = [], speak = true, hold = 9000 } = {}) {
    this.attention = 1;
    this.bubble.innerHTML = `<div class="txt">${esc(text)}</div>${buttons.length ? `<div class="bb">${buttons.map((b, i) => `<button data-i="${i}">${esc(b.label)}</button>`).join('')}</div>` : ''}`;
    this.bubble.classList.add('on');
    this.bubble.querySelectorAll('button').forEach((b) => (b.onclick = () => { const f = buttons[+b.dataset.i].fn; this.hide(); f?.(); }));
    if (speak) this.g.voice.say(text, 'skye');
    clearTimeout(this.hideT);
    this.hideT = setTimeout(() => this.hide(), buttons.length ? hold * 2 : hold);
    this.g.hud.sfx('chirp');
  }
  hide() { this.bubble.classList.remove('on'); this.attention = 0; }

  offer(sug, intro) {
    if (!sug) return;
    this.lastSubject = sug.subject;
    const btns = [];
    if (sug.kind === 'quiz') btns.push({ label: 'Quiz me! ❓', fn: () => this.quiz(sug.subject) }, { label: 'Something else', fn: () => this.offer(this.suggest(this.otherSubject(sug.subject))) });
    else btns.push({ label: 'Show me the way 🧭', fn: () => this.lead(sug) }, { label: 'Quiz me here ❓', fn: () => this.quiz(sug.subject) });
    btns.push({ label: 'Later', fn: () => { this.cool = this.focused ? 90 : 180; } });
    this.say(`${intro ? intro + ' ' : ''}${sug.say}`, { buttons: btns });
  }
  otherSubject(s) { const r = this.remaining().map((t) => t.subject).filter((x) => x !== s); return r[0] || SUBJECT_IDS.find((x) => x !== s); }

  lead(sug) {
    this.target = sug;
    this.arrived = false;
    this.say(pick(SKYE_LINES.lost), { hold: 4000 });
  }

  quiz(subject) {
    const g = this.g;
    this.target = null;
    g.challenge.start({
      items: g.world.itemsFor(subject, 3), source: 'Skye’s quick quiz', sourceIcon: '🐦', ctx: 'skye',
      intro: 'Three quick ones. You’ve got this!',
      onDone: (res) => { const coins = 6 + res.firstTry * 3; g.player.add('coins', coins); g.hud.chat(`Skye found ${coins} shiny coins for you!`, 'good'); },
    });
  }

  afterChallenge(d) {
    if (!this.g.started) return;
    const { results } = d;
    this.target = null;
    setTimeout(() => {
      if (this.g.challenge.open || this.g.dialogue.npc) return;
      const tough = results.firstTry < results.total;
      const praise = tough ? pick(SKYE_LINES.tryHard) : pick(SKYE_LINES.praise);
      if (this.learnSince > (this.settings.breakMinutes || 20) * MIN && !this.breakSaid) {
        this.breakSaid = true; this.learnSince = 0;
        this.say(`${praise} ${SKYE_LINES.breakTime[0]}`, { buttons: [{ label: 'Okay! 🌲', fn: () => { this.cool = 300; } }] });
        return;
      }
      const sug = this.suggest();
      if (sug) this.offer(sug, praise);
      else this.say(praise);
      this.cool = this.focused ? 60 : 120;
    }, 900);
  }

  // first hello of the session
  greet() {
    const rem = this.remaining();
    const struggling = this.struggling()[0];
    let intro = `Tweet! Hi ${this.name}! I'm Skye.`;
    if (this.L.s.log.length) intro = `Tweet tweet! Welcome back, ${this.name}!`;
    if (!rem.length) { this.say(`${intro} You already finished today's Trail. Let's go adventure!`); return; }
    const goal = rem.map((r) => SUBJECTS[r.subject].path).join(', ');
    let line = `${intro} On today's Trail we still need: ${goal}.`;
    if (struggling) line += ` I'll help with ${struggling.name.toLowerCase()} too.`;
    this.offer(this.suggest(), line);
    this.cool = 120;
  }

  // ------------------------------------------------------------------ chat
  toggleChat(open) {
    const show = open ?? !this.chatEl.classList.contains('on');
    this.chatEl.classList.toggle('on', show);
    if (!show) { if (!this.g.ui.inMenus) this.g.controller.lock(); return; }
    document.exitPointerLock?.();
    this.hide();
    this.renderChat();
    setTimeout(() => this.chatEl.querySelector('input')?.focus(), 50);
  }

  renderChat(pending) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const log = this.hist.slice(-8).map((h) => `<div class="m ${h.role}">${h.role === 'skye' ? '🐦 ' : ''}${esc(h.text)}</div>`).join('') || `<div class="m skye">🐦 Hi ${esc(this.name)}! Ask me anything, or tap a button.</div>`;
    this.chatEl.innerHTML = `
      <div class="ch"><b>🐦 Skye</b><span>${esc(this.trailText())}</span><button class="x">✕</button></div>
      <div class="log">${log}${pending ? '<div class="m skye typing">🐦 …</div>' : ''}</div>
      <div class="quick">
        <button data-q="What should I do next?">What next? 🗺️</button>
        <button data-q="Where do I go?">Show me the way 🧭</button>
        <button data-q="How am I doing today?">How am I doing? ⭐</button>
        <button data-q="Quiz me!">Quiz me! ❓</button>
      </div>
      <form class="ask"><input maxlength="200" placeholder="Ask Skye anything…" autocomplete="off">${SR && !this.noMic ? '<button type="button" class="mic" title="Talk">🎤</button>' : ''}<button>Ask</button></form>`;
    this.chatEl.querySelector('.x').onclick = () => this.toggleChat(false);
    this.chatEl.querySelectorAll('.quick button').forEach((b) => (b.onclick = () => this.ask(b.dataset.q)));
    const f = this.chatEl.querySelector('form');
    f.onsubmit = (e) => { e.preventDefault(); const v = f.querySelector('input').value.trim(); if (v) this.ask(v); };
    const mic = this.chatEl.querySelector('.mic');
    if (mic) mic.onclick = () => {
      try {
        const r = new SR(); r.lang = 'en-US'; r.interimResults = false;
        mic.classList.add('on');
        r.onresult = (e) => { mic.classList.remove('on'); const t = e.results[0][0].transcript; if (t) this.ask(t); };
        r.onend = () => mic.classList.remove('on');
        r.onerror = (e) => {
          mic.classList.remove('on');
          if (['network', 'not-allowed', 'service-not-allowed', 'audio-capture'].includes(e.error)) {
            this.noMic = true; mic.remove();
            this.hist.push({ role: 'skye', text: 'I can\u2019t hear on this computer, but you can type to me!' });
            this.renderChat();
          }
        };
        r.start();
      } catch { this.noMic = true; mic.remove(); }
    };
    const lg = this.chatEl.querySelector('.log'); lg.scrollTop = lg.scrollHeight;
  }

  async ask(q) {
    this.hist.push({ role: 'kid', text: q });
    this.renderChat(true);
    let reply = null, action = 'none';
    const local = this.localAnswer(q);
    // built-in answers handle the common, important questions instantly; the AI handles the rest
    if (local.sure || !this.g.ai.enabled || this.settings.aiChat === false) ({ reply, action } = local);
    else {
      const r = await this.askAI(q);
      if (r?.reply) { reply = r.reply; action = r.action || 'none'; } else ({ reply, action } = local);
    }
    this.hist.push({ role: 'skye', text: reply });
    if (this.hist.length > 30) this.hist.splice(0, this.hist.length - 30);
    this.renderChat();
    this.g.voice.say(reply, 'skye');
    this.g.hud.sfx('chirp');
    if (action === 'quiz') setTimeout(() => { this.toggleChat(false); this.quiz(this.suggest()?.subject || this.remaining()[0]?.subject || 'math'); }, 1500);
    if (action === 'show' || action === 'next') {
      const s = this.suggest();
      if (s && s.kind !== 'quiz') { this.target = s; this.arrived = false; if (action === 'show') setTimeout(() => this.toggleChat(false), 1600); }
    }
  }

  async askAI(q) {
    const g = this.g, p = g.controller.pos;
    const s = this.suggest();
    const body = {
      message: q, history: this.hist.slice(-10), kid: g.ai.kid(),
      today: `Daily Trail: ${this.trailText()}. Path levels: ${SUBJECT_IDS.map((x) => `${SUBJECTS[x].path} ${this.L.pathLevel(x)}`).join(', ')}. Needs help with: ${this.struggling().map((r) => r.name).join(', ') || 'nothing in particular'}. Suggested next: ${s ? s.text : 'free adventure (trail done)'}. Active quests: ${g.quests.active().map((id) => g.quests.def(id).title).join('; ') || 'none'}.`,
      where: `${g.hud.lastRegion}, ${g.sky.clockText()}. Health ${g.player.hp}/${g.player.maxHp}. Coins ${g.player.coins}.`,
      challenge: g.challenge.open ? g.challenge.cur?.it.prompt : null,
    };
    try {
      const ctl = new AbortController(); setTimeout(() => ctl.abort(), 25000);
      const r = await fetch('./api/guide', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
      return await r.json();
    } catch { return null; }
  }

  // Built-in answers: always available, instant, and they can trigger actions.
  localAnswer(q) {
    const t = q.toLowerCase();
    const has = (...w) => w.some((x) => t.includes(x));
    const s = this.suggest();
    if (has('quiz', 'practice', 'test me', 'question for me')) return { reply: 'Tweet! Here comes a quick quiz!', action: 'quiz', sure: true };
    if (has('where', 'lost', 'show me', 'which way', 'way there')) return s && s.kind !== 'quiz' ? { reply: `${s.text}. Follow me, I’ll fly ahead!`, action: 'show', sure: true } : { reply: 'Let’s do a quiz right here, no walking needed!', action: 'quiz', sure: true };
    if (has('what should', 'what next', 'what do i do', 'bored', 'what now', 'next')) return s ? { reply: s.say, action: 'next', sure: true } : { reply: 'You finished today’s Trail! Go explore, fish, or find a mountain to climb!', action: 'none', sure: true };
    if (has('how am i', 'doing', 'progress', 'trail')) {
      const rem = this.remaining();
      return { reply: rem.length ? `Today’s Trail: ${this.trailText()}. ${rem.length === 1 ? 'Just one Path left!' : `${rem.length} Paths to go.`} You’re doing great!` : 'You finished today’s whole Trail! Amazing!', action: 'none', sure: true };
    }
    const howto = [
      [['chop', 'tree', 'wood', 'log'], 'Walk up to a tree and press E. You need an axe in your pack.'],
      [['mine', 'ore', 'rock', 'pickaxe'], 'Walk up to a rock and press E. The colorful rocks have ore inside!'],
      [['fish'], 'Find rippling water by Utah Lake, stand on the shore, and press E. You need a fishing rod.'],
      [['fight', 'attack', 'sword', 'monster'], 'Click or press F to swing your sword. If you get hurt, eat food from your pack!'],
      [['heal', 'health', 'hurt', 'eat', 'hungry'], 'Press I to open your pack, then click on food to eat it.'],
      [['travel', 'waystone', 'teleport', 'fast'], 'Touch the glowing waystone in each town. Then you can travel between them from any waystone!'],
      [['pet', 'fox', 'duck', 'bunny'], 'Naturalist Juniper in Provo gives a pet friend to adventurers who study animals!'],
      [['coin', 'money', 'buy', 'shop', 'rich'], 'Do errands from notice boards and puzzles from townsfolk to earn coins. Save them in the bank to earn interest!'],
      [['map'], 'Press M to see the whole map. North is up!'],
      [['study', 'animal', 'journal'], 'Walk near an animal or plant and press Q to study it.'],
      [['quest', 'story'], 'Press J to see your quests. Look for townsfolk with a yellow mark over their head!'],
      [['smelt', 'bar', 'forge', 'furnace', 'smith'], 'Bring copper and tin ore to a furnace to make bronze. Then use an anvil to make tools!'],
    ];
    for (const [words, ans] of howto) if (has(...words)) return { reply: ans, action: 'none', sure: true };
    if (has('hi', 'hello', 'hey')) return { reply: `Hi ${this.name}! Tweet! Want to know what to do next?`, action: 'none', sure: false };
    if (has('help') && this.g.challenge.open) return { reply: 'Tap the light bulb for a hint. I’ll explain it a new way if you get stuck twice!', action: 'none', sure: true };
    return { reply: SKYE_LINES.dunno[0], action: 'none', sure: false };
  }

  // ------------------------------------------------------------------ per frame
  targetPos() {
    const t = this.target;
    if (!t) return null;
    if (t.creature) { if (!t.creature.alive) { this.target = null; return null; } return { x: t.creature.pos.x, z: t.creature.pos.z }; }
    if (t.npc) return { x: t.npc.pos.x, z: t.npc.pos.z };
    return { x: t.x, z: t.z };
  }
  objective() {
    const tp = this.targetPos();
    if (!tp) return null;
    return { title: '🐦 Skye’s trail', text: this.target.text, pos: { ...tp, y: this.g.terrain.heightAt(tp.x, tp.z), r: 4 }, main: false, guide: true };
  }

  update(dt) {
    const g = this.g;
    if (!g.started || !g.profile) { this.bird.root.visible = false; return; }
    this.bird.root.visible = true;
    this.t += dt;
    this.cool = Math.max(0, this.cool - dt);
    const c = g.controller, p = c.pos;
    // ---- where to fly
    const tp = this.targetPos();
    let want;
    if (tp) {
      const dx = tp.x - p.x, dz = tp.z - p.z, d = Math.hypot(dx, dz);
      if (d < 5 && !this.arrived) {
        this.arrived = true;
        this.say(this.target.kind === 'study' ? SKYE_LINES.arriveStudy[0] : pick(SKYE_LINES.arrive), { hold: 5000 });
        if (this.target.kind === 'npc') setTimeout(() => { if (this.target?.kind === 'npc') this.target = null; }, 20000);
      }
      const lead = Math.min(7, d * 0.5);
      want = new THREE.Vector3(p.x + (dx / (d || 1)) * lead, 0, p.z + (dz / (d || 1)) * lead);
      want.y = Math.max(g.terrain.heightAt(want.x, want.z), p.y) + 2.6 + Math.sin(this.t * 3) * 0.2;
    } else {
      // perch beside the right shoulder, a little behind
      const f = c.facing, right = { x: -Math.cos(f), z: Math.sin(f) };
      want = new THREE.Vector3(p.x + right.x * 0.9 - Math.sin(f) * 0.4, p.y + 2.25 + Math.sin(this.t * 2.1) * 0.12, p.z + right.z * 0.9 - Math.cos(f) * 0.4);
    }
    if (this.pos.lengthSq() === 0 || this.pos.distanceTo(want) > 40) this.pos.copy(want);
    this.pos.lerp(want, 1 - Math.exp(-dt * (tp ? 3 : 6)));
    const B = this.bird;
    B.root.position.copy(this.pos);
    // face where it's going, or the camera when talking
    const look = g.voice.speaking === 'skye' || this.attention ? g.camera.position : (tp ? new THREE.Vector3(tp.x, this.pos.y, tp.z) : this.pos.clone().add(new THREE.Vector3(Math.sin(c.facing), 0, Math.cos(c.facing))));
    const yaw = Math.atan2(look.x - this.pos.x, look.z - this.pos.z);
    B.root.rotation.y += Math.atan2(Math.sin(yaw - B.root.rotation.y), Math.cos(yaw - B.root.rotation.y)) * (1 - Math.exp(-dt * 6));
    const flap = (g.voice.speaking === 'skye' ? 22 : tp ? 16 : 9);
    B.wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * Math.sin(this.t * flap) * 0.7));
    B.body.rotation.x = g.voice.speaking === 'skye' ? Math.sin(this.t * 14) * 0.08 : 0;
    const glowTarget = this.attention ? 0.35 + Math.sin(this.t * 5) * 0.15 : 0;
    B.glow.material.opacity += (glowTarget - B.glow.material.opacity) * (1 - Math.exp(-dt * 6));
    B.light.intensity = B.glow.material.opacity * 8;
    // portrait animation
    this.el.classList.toggle('talking', g.voice.speaking === 'skye');
    this.el.classList.toggle('alert', !!this.attention);

    // ---- gentle nudges when the child drifts
    const busy = g.challenge.open || g.dialogue.npc || g.ui.modalOpen || g.dead || g.combat.inCombatT > 0 || this.chatEl.classList.contains('on');
    if (busy || this.cool > 0 || this.target) return;
    const idle = (Date.now() - this.lastLearn) / 1000;
    const limit = this.focused ? 120 : 240;
    if (idle > limit && this.remaining().length) {
      this.offer(this.suggest(), pick(SKYE_LINES.nudge));
      this.cool = limit;
    }
  }
}
