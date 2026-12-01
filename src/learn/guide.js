// Skye — a little mountain bluebird who flies with the child.
//   * knows the single best "next thing" at any moment (tutorial, any quest step, learning, fun)
//   * "Lead me" (N, the Next card, or just saying "take me to the next thing"): flies there, using waystones for long trips
//   * paces the day: praise, brain breaks, gentle nudges, celebrates the Daily Trail
//   * MOMENTUM: when anything finishes (a lesson, a quest step, a feather piece) she counts down 3-2-1 on the Next card
//     and flies to the next thing by herself ("Not now" pauses her). Parents can turn this off.
//   * wears the hat the child picks in the Sticker Book; tells "Skye's Secret" and leads to its feather pieces
//   * Study Time (parent mode): leads automatically and holds side activities until the day's milestones are met
//   * answers questions: built-in answers + Claude when the server is on; talk with V (Whisper) or type with H
import * as THREE from 'three';
import { GeoBuilder, mat } from '../util/geo.js';
import { SUBJECTS, SUBJECT_IDS, SKILLS } from './curriculum.js';
import { FIELD_NOTES } from './data/science.js';
import { CREATURES } from '../game/creatures.js';
import { SPECIES } from '../world/vegetation.js';
import { TOWNS, PEAKS } from '../world/towns.js';
import { item } from '../game/items.js';
import { on } from '../game/events.js';
import { shortName } from './world.js';
import { STORY_LINES } from './data/story.js';
import { T, nodeLabel } from './data/skye-talk.js';
import { STICKERS } from './data/stickers.js';
import { Nav, project, pointAt } from './nav.js';
import { pref, stageOf, skyeLevel } from './stage.js';
import { Planner } from './planner.js';
import { RECIPES, recipesFor } from '../game/crafting.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pick = (a) => a[(Math.random() * a.length) | 0];
const MIN = 60000;

// Fixed lines (pre-recorded by `npm run bake-voices`)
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
  studyBlock: ['That’s for after school! Let’s finish today’s lessons first, then the whole realm is yours.'],
  unlocked: ['School is done for today! The whole realm is yours. Go have fun!'],
  studyStart: ['School first, then adventure! I’ll lead the way. Let’s go!'],
  howNext: ['Press N anytime, or say "Skye, take me to the next thing," and I’ll lead the way! Press N again to stop me.'],
  notNow: ['Okay! Press N when you’re ready, and I’ll lead the way.'],
  schoolBreak: ['Okay, a quick break! I’ll lead us to the next lesson in a minute. Press N to go now.'],
  schoolBack: ['Hey, this way! School first, then the whole realm is yours.', 'Wait for me! Our next lesson is over here.', 'Let’s finish today’s lessons first. Follow me!'],
  exploring: ['Off exploring? Have fun! Press N when you want me to lead again.'],
  arriveClue: ['There it is! Walk into the glowing feather!'],
  keepStreak: ['One lesson keeps your flame burning. Let’s go!'],
};

// where items come from (so "gather 12 copper ore" can be led to a copper rock)
const SOURCE = {
  logs_pine: ['tree', 'pine'], logs_oak: ['tree', 'oak'], logs_aspen: ['tree', 'aspen'], logs_fir: ['tree', 'fir'], logs_maple: ['tree', 'maple'], logs_dead: ['tree', 'dead'],
  apple: ['tree', 'fruit'], berries: ['tree', 'bush'], stone: ['rock', 'stone'], ore_copper: ['rock', 'copper'], ore_tin: ['rock', 'tin'], ore_iron: ['rock', 'iron'],
  coal: ['rock', 'coal'], ore_silver: ['rock', 'silver'], ore_gold: ['rock', 'gold'],
  raw_carp: ['fish', 'utah'], raw_bass: ['fish', 'utah'], raw_catfish: ['fish', 'utah'], raw_walleye: ['fish', 'utah'], raw_cutthroat: ['fish', 'utah'], june_sucker: ['fish', 'utah'], brine_shrimp: ['fish', 'gsl'],
};
const CRAFT_AT = (id) => (id.startsWith('bar_') ? 'furnace' : /^(axe|pick|sword|chain)_/.test(id) ? 'anvil' : /^(leather|rod|vest|ring|amulet)/.test(id) ? 'bench' : 'range');
const HUNT_HINT = {
  coyote: 'Coyotes roam the valley grass, especially at night.', deer: 'Mule deer graze on the foothills.', bear: 'Black bears live in the mountain forests.',
  moose: 'Bull moose wander the high forests around Brighton.', cougar: 'Cougars hide deep in the high forests.', bandit: 'Bandits camp at the ghost towns: Mercur, Fairfield, Thistle and Soldier Summit.',
  snake: 'Rattlesnakes like the dry hills out west.', goat: 'Mountain goats live up on the rocky peaks.', rabbit: 'Jackrabbits hop around the valley fields.', turkey: 'Wild turkeys wander the valleys and foothills.',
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
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0, depthWrite: false }));
  root.add(glow);
  const light = new THREE.PointLight(0x9fd8ff, 0, 6, 1.6);
  root.add(light);
  // a sparkly trail while leading
  const trail = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(30 * 3), 3)),
    new THREE.PointsMaterial({ color: 0xbfe8ff, size: 0.18, transparent: true, opacity: 0.8, depthWrite: false }));
  trail.frustumCulled = false;
  return { root, body, wings, glow, light, trail };
}

// Skye's hats (picked in the Sticker Book). Sits on her head in body space.
function buildHat(id) {
  const g = new THREE.Group();
  const L = (c, e = 0) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, emissive: c, emissiveIntensity: e });
  const add = (geo, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, 0, rz); g.add(o); return o; };
  const cyl = (r1, r2, h, n = 12) => new THREE.CylinderGeometry(r1, r2, h, n);
  const ball = (r) => new THREE.IcosahedronGeometry(r, 1);
  switch (id) {
    case 'party': add(new THREE.ConeGeometry(0.075, 0.2, 10), L(0xff5fa2), 0, 0.09, 0, 1, 1, 1, 0, 0.2); add(ball(0.03), L(0xffe14a), -0.02, 0.2, 0); break;
    case 'flower': add(new THREE.TorusGeometry(0.1, 0.018, 6, 16), L(0x4caf50), 0, 0.01, 0, 1, 1, 1, Math.PI / 2); [0xff7eb6, 0xffe14a, 0xffffff, 0xa78bfa, 0xff9a3c, 0x7fd3ff].forEach((c, i) => { const a = (i / 6) * Math.PI * 2; add(ball(0.03), L(c), Math.cos(a) * 0.1, 0.025, Math.sin(a) * 0.1); }); break;
    case 'cowboy': add(cyl(0.17, 0.17, 0.015, 16), L(0x8a5a2b), 0, 0, 0, 1, 1, 0.85); add(cyl(0.075, 0.085, 0.1), L(0x8a5a2b), 0, 0.055, 0); add(cyl(0.087, 0.087, 0.02), L(0x3a2414), 0, 0.02, 0); break;
    case 'wizard': add(cyl(0.15, 0.15, 0.012, 16), L(0x5b3aa8), 0, 0, 0); add(new THREE.ConeGeometry(0.09, 0.3, 10), L(0x5b3aa8), 0, 0.15, -0.02, 1, 1, 1, -0.2); add(ball(0.025), L(0xffe14a, 0.6), 0.04, 0.12, 0.05); break;
    case 'crown': add(cyl(0.085, 0.085, 0.06, 10), L(0xffc61a, 0.25), 0, 0.03, 0); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; add(new THREE.ConeGeometry(0.022, 0.06, 4), L(0xffc61a, 0.25), Math.cos(a) * 0.075, 0.085, Math.sin(a) * 0.075); add(ball(0.012), L(i % 2 ? 0xff3b5c : 0x3bb2ff, 0.4), Math.cos(a) * 0.087, 0.035, Math.sin(a) * 0.087); } break;
    case 'beanie': add(new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), L(0xe04848), 0, -0.02, 0); add(cyl(0.112, 0.112, 0.035), L(0xf5f5f5), 0, -0.01, 0); add(ball(0.035), L(0xf5f5f5), 0, 0.1, 0); break;
    case 'grad': add(new THREE.BoxGeometry(0.24, 0.02, 0.24), L(0x222228), 0, 0.06, 0, 1, 1, 1, 0, 0); add(cyl(0.08, 0.085, 0.06), L(0x222228), 0, 0.025, 0); add(new THREE.BoxGeometry(0.01, 0.1, 0.01), L(0xffd23f), 0.1, 0.02, 0.1); break;
    case 'pirate': add(cyl(0.14, 0.12, 0.07, 3), L(0x1d1d22), 0, 0.03, 0, 1, 1, 0.75); add(ball(0.025), L(0xffffff), 0, 0.04, 0.09); break;
    case 'chef': add(cyl(0.08, 0.08, 0.07), L(0xffffff), 0, 0.03, 0); add(ball(0.1), L(0xffffff), 0, 0.1, 0, 1, 0.75, 1); break;
    case 'songfeather': add(ball(0.05), L(0x8fe3ff, 0.8), 0.02, 0.1, -0.05, 0.6, 3.2, 0.25, -0.5, -0.25); add(ball(0.02), L(0xffffff, 0.8), 0, 0.01, 0); break;
    default: return null;
  }
  g.position.set(0, 0.265, 0.15);
  return g;
}

export class Guide {
  constructor(g) {
    this.g = g;
    this.bird = buildBird();
    g.scene.add(this.bird.root, this.bird.trail);
    this.trailPts = [];
    this.pos = new THREE.Vector3();
    this.t = 0;
    this.cool = 0;
    this.lastLearn = Date.now();
    this.lastInput = Date.now();
    this.learnSince = 0;
    this.breakSaid = false;
    this.target = null;      // what Skye is leading to
    this.final = null;       // the real destination when travelling via a waystone
    this.hist = [];
    this.attention = 0;
    this.nextCache = null; this.nextT = 0;
    this.el = document.getElementById('skye');
    this.bubble = document.getElementById('skye-bubble');
    this.chatEl = document.getElementById('skye-chat');
    this.nextEl = document.getElementById('nextcard');
    this.el.querySelector('.portrait').onclick = () => this.toggleChat();
    for (const ev of ['keydown', 'mousemove', 'mousedown', 'touchstart']) addEventListener(ev, () => (this.lastInput = Date.now()), { passive: true });
    document.getElementById('tb-skye')?.addEventListener('click', () => this.toggleChat());
    addEventListener('keydown', (e) => {
      if (e.target && e.target.tagName === 'INPUT') return;
      if (!this.g.started || this.g.challenge.open || this.g.paused?.() || e.repeat) return;
      if (e.code === 'Escape' && this.chatOpen) { this.toggleChat(false); e.preventDefault(); return; }
      if (e.code === 'KeyH') { this.toggleChat(); e.preventDefault(); return; }
      if (this.chatOpen) return;
      if ((e.code === 'Enter' || e.code === 'NumpadEnter') && this.bubbleButtons?.length) { this.pressBubble(0); e.preventDefault(); return; }
      if (e.code === 'KeyN') {
        // N is on/off: while Skye is leading (or about to), it stops her; otherwise she leads
        if (!e.shiftKey && (this.target || this.cd)) { this.dismiss(); return; }
        e.shiftKey ? this.leadNext({ other: true }) : this.leadNext();
      }
    });
    on('learn', (d) => { this.lastLearn = Date.now(); this.learnSince += d.res.ms || 0; });
    on('challenge', (d) => this.afterChallenge(d));
    on('quest', (d) => this.onQuest(d));
    on('clue', () => { if (this.target?.why === 'clue') this.stopLeading(); this.momentum(1); });
    // gathering for a quest: when the tree/rock runs out, fly to the next one without being asked
    // ...and whenever the pack changes while she's working a plan (caught enough fish? off to the range), re-plan
    this.plan = new Planner(g);
    this.foodSkip = new Set();   // quests where the player chose to fight without food
    on('gather', () => this.replanSoon());
    on('inventory', () => { this._inv = (this._inv || 0) + 1; this.replanSoon(); });
    on('craft', () => this.replanSoon());
    // ---- getting around: a real path around walls (Skye flies along it; you just follow her)
    this.nav = new Nav(g);
    g.guideTalk = { T };
    this.path = null;      // { pts, full, tx, tz, t }
    // ---- pointing things out: she flies over, a ring glows under the thing, she says what it is
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.25, 32), new THREE.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2; this.ring.visible = false;
    g.scene.add(this.ring);
    this.pointing = null;  // { x, y, z, until, r }
    this.spotted = new Map();  // what she already pointed out, and when
    this.lastTalk = 0; this.spotT = 0; this.region = null;
    on('quest', () => { this.path = null; });
    this.pend = null;   // when to think about moving on (seconds on this.t)
    this.cd = null;     // the 3-2-1 countdown on the Next card
  }

  get L() { return this.g.learner; }
  get settings() { return this.g.profile?.settings || {}; }
  get focused() { return pref(this.g.profile, 'guide') === 'focused' || this.study().active; }
  get stage() { return stageOf(this.g.profile); }
  get name() { return this.g.profile?.name || 'adventurer'; }

  // ======================================================================= Study Time
  inSchedule() {
    const sc = this.settings.schedule || { days: [1, 2, 3, 4, 5], start: '09:00', end: '11:00' };
    const now = new Date();
    if (!sc.days.includes(now.getDay())) return false;
    const m = now.getHours() * 60 + now.getMinutes();
    const [sh, sm] = sc.start.split(':').map(Number), [eh, em] = sc.end.split(':').map(Number);
    return m >= sh * 60 + sm && m < eh * 60 + em;
  }
  // Adventure players have no school layer: no story, stickers, trail or Study Time
  get spk() { return this.g.adventure ? null : this.g.spark; }
  // School before play. Students (under 16) do today's Daily Trail first, every day, unless a parent changed it
  // (Parents → School before play: every day / only school hours / off). 16+ players have no school layer.
  study() {
    const s = this.settings, mode = this.g.adventure ? 'off' : s.studyMode || 'daily';
    const d = this.L.day();
    const needTrail = s.unlockTrail !== false, needMin = s.unlockMinutes ?? 0;
    const minutes = (d.active || 0) / MIN;
    const met = (!needTrail || this.L.trailComplete()) && minutes >= needMin;
    const window = mode === 'daily' || (mode === 'schedule' && this.inSchedule());
    return { mode, window, met, active: mode !== 'off' && window && !met, minutes, needMin, needTrail, trailDone: this.L.trailComplete() };
  }
  // Called by gathering, crafting, shops and combat. Returns true (and explains) when Study Time holds the activity.
  blocks(activity) {
    if (!this.study().active) return false;
    // the tutorial and whatever Skye is leading to (e.g. a quest that needs ore) always work
    if (!this.g.quests.isDone('first_steps') || (activity !== 'ride' && (this.target?.quest || this.final?.quest))) return false;
    this.g.hud.schoolFlash?.();
    if (!this.blockCool || Date.now() - this.blockCool > 6000) {
      this.blockCool = Date.now();
      const what = { ride: 'Rides', gather: 'Gathering', fish: 'Fishing', craft: 'Crafting', shop: 'Shopping', bank: 'The bank' }[activity];
      const line = what ? `${what} ${activity === 'ride' ? 'wait' : 'waits'} until school’s done! ${this.studyProgressText()}` : SKYE_LINES.studyBlock[0];
      this.say(line, { spoken: SKYE_LINES.studyBlock[0], buttons: [{ label: 'Lead me! ➜', fn: () => this.leadNext() }] });
    }
    return true;
  }

  // ======================================================================= today's learning
  remaining() {
    if (this.g.adventure) return [];
    return this.L.trail().filter((t) => t.done < t.goal).sort((a, b) => a.done / a.goal - b.done / b.goal);
  }
  trailText() { return this.L.trail().map((t) => `${SUBJECTS[t.subject].path} ${t.done} of ${t.goal}`).join(', '); }
  struggling() { return Object.keys(SKILLS).map((id) => this.L.skillReport(id)).filter((r) => r.struggling); }

  // ======================================================================= THE best next thing
  // Order: finish the tutorial -> today's learning (Path quests, stones, study, puzzles, boards, quiz) -> story & fun.
  next(opts = {}) {
    const g = this.g, Q = g.quests, sp = this.spk;
    // 0. a new chapter of Skye's Secret is waiting (it's short, and it's the reward)
    if (sp && !opts.other && sp.chapterWaiting() >= 0 && pref(g.profile, 'hook')) { const i = sp.chapterWaiting(); return { kind: 'story', why: 'story', text: `📖 Read Chapter ${i + 1} of Skye’s Secret`, say: STORY_LINES.newChapter }; }
    // 1. brand new: meet Wren and learn the basics
    if (!Q.isDone('first_steps')) {
      const wren = g.npcs.byId.wren;
      if (!Q.state.first_steps) return { kind: 'npc', npc: wren, x: wren.pos.x, z: wren.pos.z, why: 'tutorial', text: 'Talk to Wren the Wayfinder (the ❗)', say: ['pre', 'early'].includes(this.stage.id) ? T.meetWrenY : T.meetWren };
      const t = this.questTarget('first_steps');
      if (t) return { ...t, why: 'tutorial' };
    }
    // 2. learning for today (or always during Study Time)
    const st = this.study();
    if (!opts.fun && (this.remaining().length || st.active)) {
      const rem = this.remaining();
      let subject = rem.length ? rem[0].subject : this.weakestSubject();
      if (opts.other) subject = (rem.find((r) => r.subject !== this.lastSubject) || { subject: SUBJECT_IDS.find((x) => x !== this.lastSubject) }).subject;
      else if (rem.length > 1 && rem[0].subject === this.lastSubject && !st.active) subject = rem[1].subject;
      const s = this.suggest(subject);
      if (s) return s;
    }
    // 3. a glowing piece of the Song Feather to find (Skye's Secret)
    if (sp && !opts.other) { const c = sp.currentClue(); if (c) return { kind: 'place', why: 'clue', x: c.x, z: c.z, text: `🪶 Find ${c.name} near ${c.place}`, say: STORY_LINES.followFeather }; }
    // 4. story and adventure
    const tracked = Q.objective && Q.tracked && Q.state[Q.tracked]?.status === 'active' ? Q.tracked : Q.active().find((id) => !Q.def(id).errand);
    if (tracked) { const t = this.questTarget(tracked); if (t) return { ...t, why: 'quest' }; }
    // an available quest from someone nearby
    const p = g.controller.pos;
    let giver = null, gd = 1e9;
    for (const n of g.npcs.list) {
      if (!n.def.named) continue;
      const mk = Q.marker(n.def.id);
      if (mk !== 'new' && mk !== 'main') continue;
      const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z);
      if (d < gd) { gd = d; giver = n; }
    }
    if (giver) return { kind: 'npc', npc: giver, x: giver.pos.x, z: giver.pos.z, why: 'quest', text: `${giver.def.name} has a quest for you`, say: T.giver(giver.def.name) };
    return this.funIdea();
  }

  weakestSubject() {
    return [...SUBJECT_IDS].sort((a, b) => this.L.pathLevel(a) - this.L.pathLevel(b))[0];
  }

  funIdea() {
    const g = this.g, p = g.controller.pos;
    const ideas = [];
    const spot = g.fishing.nearest(p.x, p.z, 600);
    if (spot) ideas.push({ kind: 'place', x: spot.x, z: spot.z, why: 'fun', text: 'Go fishing at the lake 🎣', say: T.fishIdea });
    for (const pk of PEAKS) { const d = Math.hypot(pk.x - p.x, pk.z - p.z); if (d < 500) ideas.push({ kind: 'place', x: pk.x, z: pk.z, why: 'fun', text: `Climb to the top of ${pk.name} ⛰️`, say: T.climb(pk.name) }); }
    const town = TOWNS.filter((t) => !g.player.waystones.has(t.name) && t.type !== 'ghost').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (town) ideas.push({ kind: 'place', x: town.x, z: town.z, why: 'fun', text: `Explore ${town.name} and touch its waystone`, say: T.explore(town.name) });
    return ideas.length ? pick(ideas) : { kind: 'quiz', subject: this.weakestSubject(), why: 'learn', text: 'Bonus quiz with Skye', say: T.bonusQuiz };
  }

  // Where does a quest's current step happen? (plans carry a checklist; the quest's next step goes on the end)
  questTarget(id) {
    const t = this._questTarget(id);
    if (t?.steps) {
      // the quest's following step goes on the end of the checklist (unless this trip already covers it)
      const Q = this.g.quests, q = Q.def(id), from = (Q.state[id]?.step ?? -1) + 1;
      const nx = q?.steps.slice(from).find((st) => !(t.wants && st.item && t.wants.some((w) => w.id === st.item)));
      t.steps = [...t.steps, ...(nx?.text ? [{ t: nx.text }] : [])];
    }
    return t;
  }
  _questTarget(id) {
    const g = this.g, Q = g.quests, st = Q.curStep(id), q = Q.def(id);
    if (!st) return null;
    const P = g.player, p = g.controller.pos;
    const npcT = (npcId, text, say) => { const n = g.npcs.byId[npcId]; return n ? { kind: 'npc', npc: n, x: n.pos.x, z: n.pos.z, text, say: say || `${T.step(st.text)} ${T.follow}`, quest: id } : null; };
    const gatherT = (itemId) => {
      const src = SOURCE[itemId];
      if (!src) return null;
      if (src[0] === 'fish') { const s = g.fishing.spots.filter((x) => x.lake === src[1]).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; return s ? { kind: 'place', x: s.x, z: s.z, text: st.text, say: `${T.fishing} ${T.step(st.text)}`, quest: id } : null; }
      const n = this.nearestNode(src[0], src[1]);
      return n ? { kind: 'node', x: n.x, z: n.z, text: st.text, say: `${T.foundNode(nodeLabel(src))} ${T.follow}`, quest: id } : null;
    };
    switch (st.type) {
      case 'talk': case 'learn': case 'do': return npcT(st.npc, st.text);
      case 'deliver': {
        if (P.has(st.item, st.count)) return npcT(st.npc, st.text);
        const left = st.count - P.count(st.item);
        const pl = RECIPES.some((r) => r.id === st.item) ? this.plan.make([st.item], left) : this.plan.obtain(st.item, left);
        if (pl) return { ...pl, quest: id, plan: true };
        return gatherT(st.item) || { kind: 'tip', text: st.text, say: `${T.needItems(st.count, item(st.item).name)} ${T.step(st.text)}`, quest: id };
      }
      case 'gather': case 'have': {
        // what's already in your pack counts (the quest agrees: quests.js finishes gather steps from the pack)
        const have = Math.max(P.count(st.item), st.type === 'gather' ? (Q.state[id]?.progress || 0) : 0);
        if (have >= (st.count || 1)) return null;
        // the next few steps need things too? get them in one trip if a shop has them all
        const both = this.plan.bundle(this.itemNeeds(id));
        if (both) return { ...both, quest: id, plan: true };
        const pl = this.plan.obtain(st.item, (st.count || 1) - have);
        return pl ? { ...pl, quest: id, plan: true } : gatherT(st.item) || { kind: 'tip', text: st.text, say: T.step(st.text), quest: id };
      }
      case 'craft': {
        if (st.item === 'fire') {
          // a fire needs logs you can burn and a tinderbox
          const log = P.slots.find((sl) => sl && item(sl.id).burn && P.skills.level('firemaking') >= item(sl.id).burn.lvl);
          const miss = !P.has('tinderbox') ? this.plan.obtain('tinderbox', 1) : !log ? this.plan.obtain('logs_pine', 1) : null;
          if (miss) return { ...miss, say: `${T.needMore} ${miss.say}`, quest: id, plan: true };
          return { kind: 'tip', text: st.text, say: T.lightFire, quest: id };
        }
        // work backwards: what can you make, what's missing, where to get it (see planner.js)
        const pl = this.plan.make(st.items || [st.item], Math.max(1, (st.count || 1) - (Q.state[id]?.progress || 0)));
        return pl ? { ...pl, quest: id, plan: true } : this.stationT(CRAFT_AT(st.items ? st.items[0] : st.item), st.text, id);
      }
      case 'kill': {
        // a real fight (something that hits back) with no food in the pack? pack some food first
        const want0 = st.creatures || [st.creature];
        const risky = st.spawn || want0.some((cid) => ['aggressive', 'neutral', 'boss'].includes(CREATURES[cid]?.behavior));
        if (risky && !this.foodSkip.has(id) && !this.plan.hasEnoughFood()) {
          const f = this.plan.food();
          if (f) return { ...f, say: `${T.foodBeforeFight} ${f.say}`, quest: id, plan: true, steps: [...f.steps, { t: st.text }], buttons: [{ label: 'Fight anyway', fn: () => { this.foodSkip.add(id); this.say(T.fightAnyway, { hold: 3000, now: true }); setTimeout(() => this.go({ ...this.questTarget(id), why: 'quest' }), 900); } }] };
        }
        if (st.spawn) { const pl = Q.place(st.spawn); return { kind: 'place', x: pl.x, z: pl.z, text: st.text, say: `${T.step(st.text)} ${T.braveFood}`, quest: id }; }
        const want = st.creatures || [st.creature];
        const c = g.creatures.list.filter((c2) => c2.alive && want.includes(c2.defId)).sort((a, b) => Math.hypot(a.pos.x - p.x, a.pos.z - p.z) - Math.hypot(b.pos.x - p.x, b.pos.z - p.z))[0];
        if (c && Math.hypot(c.pos.x - p.x, c.pos.z - p.z) < 220) return { kind: 'creature', creature: c, x: c.pos.x, z: c.pos.z, text: st.text, say: `${T.seeOne} ${T.step(st.text)}`, quest: id };
        return { kind: 'tip', text: st.text, say: HUNT_HINT[want[0]] || st.text, quest: id };
      }
      case 'visit': case 'pickup': { const pl = Q.place(st.place); return { kind: 'place', x: pl.x, z: pl.z, text: st.text, say: `${T.step(st.text)} ${T.follow}`, quest: id }; }
      case 'study': { const s = this.suggest('science', { only: 'study' }); return s ? { ...s, quest: id } : { kind: 'tip', text: st.text, say: T.studyAny, quest: id }; }
      case 'lore': { const s = this.suggest('reading', { only: 'stone' }); return s ? { ...s, quest: id } : null; }
      case 'errand': return this.stationT('board', st.text, id);
      // a note or a clue: Skye won't give the answer away (that IS the reading); she leads only after the 3rd hint
      case 'note': case 'clue': return { kind: 'tip', text: st.text, say: st.type === 'clue' ? T.ntClue : T.ntRead, quest: id };
      // the lost baby animal: where it lives IS the question, so she asks instead of leading (E by the baby for hints)
      case 'rescue': return { kind: 'tip', text: st.text, say: T.rsWhere, quest: id };
      case 'wait': { const f = g.player.flags[st.flag], m = f?.ready ? Math.max(1, Math.ceil((f.ready - Date.now()) / 60000)) : 15; return { kind: 'tip', text: `${st.text} (${m} min)`, say: T.gdWait, quest: id }; }
      default: return null;
    }
  }

  // the things this quest's next few steps need, minus what's in the pack: [{ id, n }]
  itemNeeds(id) {
    const Q = this.g.quests, P = this.g.player, q = Q.def(id), s = Q.state[id];
    const need = new Map();
    for (let i = s.step; i < q.steps.length; i++) {
      const st = q.steps[i];
      if (!['gather', 'have', 'deliver'].includes(st.type) || !st.item) break;
      need.set(st.item, Math.max(need.get(st.item) || 0, st.count || 1));
    }
    return [...need].map(([iid, n]) => ({ id: iid, n: Math.max(0, n - P.count(iid)) }));
  }
  // what she wants you to buy right now (the shop panel highlights it): Map item -> how many more
  wanted() {
    // counted live from the quest and the pack, so it goes down as you buy
    const t = this.target, out = new Map();
    if (!t?.key?.startsWith('shop:')) return out;
    const ids = t.key.slice(5).split('+');
    const needs = t.quest ? this.itemNeeds(t.quest) : [];
    for (const id of ids) { const n = needs.find((x) => x.id === id)?.n ?? (t.quest ? 0 : 1); if (n > 0) out.set(id, n); }
    return out;
  }

  // the pack changed: if she's working a plan, check whether the next move is still the same
  replanSoon() {
    const t = this.target || (this.lastPlan && this.t - this.lastPlan.at < 90 ? this.lastPlan.t : null);
    if (!t?.plan || this.final || this._replan) return;
    this._replan = setTimeout(() => {
      this._replan = null;
      const cur = this.target;
      if (cur && cur !== t) return;                       // she's already off doing something else
      if (!cur && this.lastPlan?.t !== t) return;          // she was told to stop in the meantime
      if (t.food && !t.quest) {                            // a food run: done when there's enough in the pack
        if (this.plan.hasEnoughFood()) { this.stopLeading(); this.say(T.gotFood, { hold: 6000, now: true }); return; }
        const f = this.plan.food();
        if (f && f.key === t.key && cur) { cur.steps = f.steps; cur.text = f.text; if (f.x !== cur.x || f.z !== cur.z || f.creature !== cur.creature) { cur.x = f.x; cur.z = f.z; cur.creature = f.creature; this.arrived = false; } }
        else if (f && f.key !== t.key) this.go({ ...f, plan: true, why: 'food' });
        return;
      }
      if (!this.g.quests.state[t.quest] || this.g.quests.state[t.quest].status !== 'active') return;
      const n = this.questTarget(t.quest);
      if (!n) return;
      if (n.key && n.key === t.key) {                      // same plan: just move to the closest one (next tree, next rabbit)
        if (cur) { cur.steps = n.steps; cur.text = n.text; }
        if (!cur) { this.target = { ...n, why: 'quest' }; this.lastPlan = { t: this.target, at: this.t }; this.arrived = false; this.minD = Infinity; }
        else if (n.x !== cur.x || n.z !== cur.z || n.creature !== cur.creature) { this.target = { ...n, why: cur.why }; this.lastPlan = { t: this.target, at: this.t }; this.arrived = false; this.minD = Infinity; }
        return;
      }
      this.go({ ...n, why: 'quest' });                     // the plan moved on: say what's next and lead there
    }, 450);
  }
  // the plan checklist for a quest, for the quest tracker when Skye isn't leading (recomputed at most every 2 s)
  planSteps(id) {
    const c = this._steps;
    if (c && c.id === id && this.t - c.at < 2 && c.inv === this._inv) return c.steps;
    const t = this.questTarget(id);
    this._steps = { id, at: this.t, inv: this._inv, steps: t?.plan ? t.steps : null };
    return this._steps.steps;
  }
  // what to do at a station where nothing can be made right now (shown in the crafting panel)
  stationHint(type) {
    const Q = this.g.quests, id = Q.tracked && Q.state[Q.tracked]?.status === 'active' ? Q.tracked : null;
    const st = id && Q.curStep(id);
    if (st && (st.type === 'craft' || st.type === 'deliver')) { const t = this.questTarget(id); if (t?.plan) return t; }
    const lv = (r) => this.g.player.skills.level(r.skill) >= r.lvl;
    const list = recipesFor(type).filter(lv);
    return list.length ? this.plan.make(list.map((r) => r.id), 1) : null;
  }

  stationT(type, text, quest) {
    const p = this.g.controller.pos;
    const s = this.g.crafting.stations.filter((x) => x.type === type).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    const names = { furnace: 'furnace', anvil: 'anvil', range: 'cooking range', bench: 'workbench', board: 'notice board' };
    return s ? { kind: 'station', x: s.x, z: s.z, text, say: `${T.station(names[type])} ${T.inTown(s.town.name)} ${T.follow}`, quest } : null;
  }

  nearestNode(kind, type) {
    const p = this.g.controller.pos;
    let best = null, bd = 900;
    for (const n of this.g.veg.nodes) {
      if (n.kind !== kind || n.type !== type || !n.alive) continue;
      if (Math.abs(n.x - p.x) > bd || Math.abs(n.z - p.z) > bd) continue;
      const d = Math.hypot(n.x - p.x, n.z - p.z);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  // The closest fun way to practice one subject right now.
  suggest(subject, opts = {}) {
    const g = this.g, p = g.controller.pos;
    const S = SUBJECTS[subject];
    const d = (x, z) => Math.hypot(x - p.x, z - p.z);
    const c = [];
    const allow = (k) => !opts.only || opts.only === k;
    // Path quests (active ones, and mentors offering new ones) come first: they carry the story
    if (allow('quest')) {
      for (const id of g.quests.active()) {
        const q = g.quests.def(id);
        if (q.path !== subject && !(q.errand && q.steps[0]?.skills?.some((sk) => SKILLS[sk]?.subject === subject))) continue;
        const t = this.questTarget(id);
        if (t && t.x != null) c.push({ ...t, score: d(t.x, t.z) * 0.4 });
      }
      const mentor = g.npcs.byId[S.mentor];
      if (mentor && g.quests.available(S.mentor).some((q) => q.path === subject)) c.push({ kind: 'npc', npc: mentor, x: mentor.pos.x, z: mentor.pos.z, score: d(mentor.pos.x, mentor.pos.z) * 0.5, text: `${mentor.def.name} has a ${S.path} quest`, say: T.mentor(subject) });
    }
    if (allow('stone') && (subject === 'reading' || subject === 'social')) {
      for (const s of g.world.stones) {
        if (this.L.s.codex.includes(s.passage.id) || (subject === 'social' && s.passage.subject !== 'social')) continue;
        const dd = d(s.x, s.z);
        if (dd < 700) c.push({ kind: 'stone', score: dd, x: s.x, z: s.z, text: `Read the ${s.passage.subject === 'social' ? 'history marker' : 'Lore Stone'}: "${s.passage.title}"`, say: `${T.stone(s.passage.subject, s.passage.title)} ${T.letsRead}` });
      }
    }
    if (allow('study') && subject === 'science') {
      for (const cr of g.creatures.list) {
        if (!cr.alive || cr.def.boss || !FIELD_NOTES[cr.defId] || g.world.studied(cr.defId)) continue;
        const dd = d(cr.pos.x, cr.pos.z);
        if (dd < 160) c.push({ kind: 'study', creature: cr, score: dd * 0.7, x: cr.pos.x, z: cr.pos.z, text: `Study the ${CREATURES[cr.defId].name.toLowerCase()} (press Q near it)`, say: T.studyCreature(CREATURES[cr.defId].name) });
      }
      if (!c.some((x) => x.kind === 'study')) {
        const n = this.nearestUnstudiedPlant(p.x, p.z);
        if (n) c.push({ kind: 'study', score: d(n.x, n.z), x: n.x, z: n.z, text: `Study the ${SPECIES[n.type].name.toLowerCase()} (press Q near it)`, say: T.studyPlant(SPECIES[n.type].name) });
      }
    }
    if (allow('npc')) {
      const roles = { math: ['merchant', 'smith', 'banker', 'cook'], reading: ['lore', 'sage'], science: ['naturalist', 'fisher', 'sage'], social: ['guide', 'guard', 'lore'] }[subject];
      for (const n of g.npcs.list) {
        if (!n.def.named || !roles.includes(n.def.role) || g.world.puzzleLeft(n) <= 0) continue;
        const dd = d(n.pos.x, n.pos.z);
        if (dd < 450) c.push({ kind: 'npc', npc: n, puzzle: true, score: dd * 1.2 + 30, x: n.pos.x, z: n.pos.z, text: `Ask ${n.def.name} for a puzzle 🎲`, say: T.puzzle(n.def.name) });
      }
    }
    if (allow('board')) {
      for (const st of g.crafting.stations) {
        if (st.type !== 'board') continue;
        const dd = d(st.x, st.z);
        if (dd < 700) c.push({ kind: 'station', score: dd * 1.3 + 40, x: st.x, z: st.z, text: `Read the ${st.town.name} notice board 📌`, say: `${T.board(st.town.name)} ${T.boardPath(subject)}` });
      }
    }
    c.sort((a, b) => a.score - b.score);
    const best = c[0];
    if (opts.only) return best ? { ...best, subject, why: 'learn' } : null;
    if (!best || best.score > 450) return { kind: 'quiz', subject, why: 'learn', text: `Quick ${S.path} quiz with Skye`, say: T.quiz(subject) };
    return { ...best, subject, why: 'learn' };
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

  // ======================================================================= leading
  // One action: work out the best next thing and go. Quizzes start right away; tips are explained.
  leadNext(opts = {}) {
    const n = this.next(opts);
    if (!n) { this.say(T.caughtUp, { now: true }); return; }
    this.go(n, { now: true });
  }
  go(n, { now = false } = {}) {
    this.lastSubject = n.subject; this.minD = Infinity;
    this.hide();
    this.path = null; this.pointing = null;
    if (n.kind === 'quiz') { this.say(n.say, { hold: 3000, now }); setTimeout(() => this.quiz(n.subject), 1600); return; }
    if (n.kind === 'story') { this.target = null; const i = this.spk?.chapterWaiting(); if (i >= 0) this.g.sparkUI.showStory(i); return; }
    if (n.kind === 'tip' || n.x == null) { this.target = null; this.say(n.say || n.text, { hold: 8000, now }); return; }
    const p = this.g.controller.pos;
    const far = Math.hypot(n.x - p.x, n.z - p.z);
    // long trip? hop through the waystones
    if (far > 700) {
      const near = (x, z) => this.g.crafting.stations.filter((s) => s.type === 'waystone').sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
      const to = near(n.x, n.z), from = near(p.x, p.z);
      // young players (Age Rules: <=3 steps, no reading the map): Skye flies them there in one go
      if (to && to !== from && ['pre', 'early'].includes(this.stage.id) && Math.hypot(to.x - n.x, to.z - n.z) < far * 0.5 && this.g.travel) {
        this.target = null; this.final = null;
        if (!this.flyT) this.say(T.flyYoung, { hold: 3000, now });   // (a second lead while waiting to fly: say it once)
        clearTimeout(this.flyT);
        this.flyT = setTimeout(() => { this.flyT = 0; if (this.g.dead) return; this.g.travel.go(to.town); setTimeout(() => this.go(n), 1400); }, 2200);
        return;
      }
      if (to && from && to !== from && this.g.player.waystones.has(to.town.name) && Math.hypot(to.x - n.x, to.z - n.z) < far * 0.5) {
        this.final = n;
        this.target = { kind: 'waystone', x: from.x, z: from.z, text: `Travel by waystone to ${to.town.name}`, say: `${T.farTrip} ${T.waystoneFrom(from.town.name)} ${T.waystoneTo(to.town.name)}` };
        this.arrived = false;
        this.say(this.target.say, { hold: 9000, now });
        return;
      }
    }
    this.final = null;
    // a destination inside something solid (a town's middle is the keep in Provo): lead to the nearest spot you can
    // actually stand on, or you'd walk into the wall and never arrive
    if (n.x != null && !n.npc && !n.creature && !this.nav.free(n.x, n.z)) {
      search: for (let r = 2; r < 30; r += 1.5) for (let a = 0; a < Math.PI * 2; a += 0.3) {
        const x = n.x + Math.cos(a) * r, z = n.z + Math.sin(a) * r;
        if (this.nav.free(x, z)) { n = { ...n, x, z }; break search; }
      }
    }
    this.target = n;
    if (n.plan) this.lastPlan = { t: n, at: this.t };
    this.arrived = false; this.minD = Infinity; this.callbacks = 0;
    // school time: say how much is left, so there's always a finish line in sight
    const st = this.study(), left = st.active ? this.lessonsLeft() : 0;
    const line = n.say || pick(SKYE_LINES.lost);
    this.say(left > 0 && n.why === 'learn' ? `${line} ${left === 1 ? 'Just 1 more lesson' : `${left} more lessons`}, then free adventure!` : line, { hold: n.buttons ? 9000 : 6000, now, spoken: line, buttons: n.buttons || [] });
  }
  lessonsLeft() { return this.L.trail().reduce((a, t) => a + Math.max(0, t.goal - t.done), 0); }
  stopLeading() { this.target = null; this.final = null; this.cd = null; this.path = null; this.lastPlan = null; clearTimeout(this._replan); this._replan = null; }
  // the player said "stop" (N, the ✕ / Not now buttons, or just walking off somewhere else): stop, and don't
  // start leading again by herself for a few minutes (Study Time included)
  dismiss(why = 'asked') {
    this.stopLeading(); this.pend = null; this._nextHTML = null;
    if (this.study().active) {   // school time: a short break, then she comes back for you
      this.schoolAt = this.t + (why === 'walk' ? 30 : 60);
      this.cool = 0;
      this.say(SKYE_LINES.schoolBreak[0], { hold: 4500, now: true });
      return;
    }
    this.cool = 180;
    this.say(why === 'walk' ? SKYE_LINES.exploring[0] : SKYE_LINES.notNow[0], { hold: 4000, now: true });
  }
  leadClue() { const c = this.spk?.currentClue(); if (c) this.go({ kind: 'place', why: 'clue', x: c.x, z: c.z, text: `🪶 Find ${c.name} near ${c.place}`, say: STORY_LINES.followFeather }); }

  // ======================================================================= momentum
  get autoNext() { return pref(this.g.profile, 'autoNext') !== false || this.study().active; }
  momentum(delay = 1) { if (this.g.started) this.pend = this.t + delay; }
  onQuest(d) {
    this.nextT = 0;
    this.cd = null;   // a "Next up" counted down before this quest changed points at the old plan (back to Wren after a Yes)
    if (d.status === 'started') { this.momentum(0.6); return; }
    const t = this.target;
    if (t && (t.quest === d.id || t.why === 'tutorial' || t.why === 'quest')) this.stopLeading();
    this.momentum(1.2);
  }
  startCountdown(n) {
    this.hide();   // the bubble would cover the Next card
    this.cd = { n, end: this.t + (this.study().active ? 2.2 : 3.2), last: 4 };
    this._nextHTML = null;
  }
  wearHat(id) {
    const B = this.bird;
    if (B.hat) { B.body.remove(B.hat); B.hat = null; }
    const h = buildHat(id);
    if (h) { B.body.add(h); B.hat = h; }
  }

  // ======================================================================= talking
  // text = what the bubble shows; spoken = what she says (defaults to text; lines with the child's name pass a
  // name-free version so every word can come from the pre-recorded voice). Returns when she's done talking.
  //
  // She never talks over herself or anyone else: if someone is speaking, a new line waits its turn (bubble and voice
  // together) and plays when they finish; ambient remarks (spot) are simply skipped. Lines the player asked for, and
  // warnings, pass `now` and speak at once.
  say(text, opts = {}) {
    let { buttons = [], speak = true, spot = false, now = false } = opts;
    const lvl = skyeLevel(this.g.profile);
    if (lvl === 'light' || (lvl === 'medium' && spot)) speak = false;
    if (speak && !now && this.g.voice.enabled && (this.g.voice.speaking || this.speakingSoon || this.othersTalking())) {
      if (spot) return Promise.resolve();
      return new Promise((res) => {
        this.sayQ = (this.sayQ || []).filter((q) => q.text !== text).slice(-1);   // at most two waiting; the newest matter most
        this.sayQ.push({ text, opts, t: this.t, res });
      });
    }
    return this._say(text, opts);
  }
  // play the next waiting line once everyone is quiet (called every frame)
  // someone else has the floor: a character talking to you, the storybook, an activity or a question card
  othersTalking() { const g = this.g; return !!(g.dialogue?.npc || g.sparkUI?.showing || g.workshop?.active || g.challenge?.open || g.counter?.active); }
  pumpSay() {
    if (!this.sayQ?.length || this.g.voice.speaking || this.speakingSoon || this.othersTalking()) return;
    const q = this.sayQ.shift();
    if (this.t - q.t > 14) { q.res(); return; }      // too old to still make sense
    this._say(q.text, q.opts).then(q.res);
  }
  _say(text, { buttons = [], speak = true, hold = 9000, spoken, spot = false } = {}) {
    // Skye's level: light = text only; medium = no voice for her running commentary; heavy = she says everything
    const lvl = skyeLevel(this.g.profile);
    if (lvl === 'light' || (lvl === 'medium' && spot)) speak = false;
    this.attention = 1;
    this.lastTalk = this.t;
    this.bubble.innerHTML = `<div class="txt">${esc(text)}</div>${buttons.length ? `<div class="bb">${buttons.map((b, i) => `<button data-i="${i}">${esc(b.label)}${i === 0 ? '<kbd class="kb">Enter</kbd><kbd class="kp">Y</kbd>' : ''}</button>`).join('')}</div>` : ''}`;
    this.bubble.classList.add('on');
    this.bubbleButtons = buttons;
    this.bubble.querySelectorAll('button').forEach((b) => (b.onclick = () => this.pressBubble(+b.dataset.i)));
    clearTimeout(this.hideT);
    this.hideT = setTimeout(() => this.hide(), buttons.length ? hold * 2 : hold);
    this.g.hud.sfx('chirp');
    if (!speak) return Promise.resolve();
    // voice.speaking is set right away, but guard the gap anyway so two lines in one frame don't race
    this.speakingSoon = true; setTimeout(() => (this.speakingSoon = false), 60);
    return this.g.voice.say(spoken ?? text, 'skye');
  }
  pressBubble(i = 0) { const b = this.bubbleButtons?.[i]; if (!b) return false; this.hide(); b.fn?.(); return true; }
  hide() { this.bubble.classList.remove('on'); this.attention = 0; this.bubbleButtons = null; }

  offer(n, intro) {
    if (!n) return;
    const btns = n.kind === 'quiz'
      ? [{ label: 'Quiz me! ❓', fn: () => this.quiz(n.subject) }, { label: 'Something else', fn: () => this.offer(this.next({ other: true })) }]
      : [{ label: 'Lead me! ➜', fn: () => this.go(n) }, { label: 'Quiz me here ❓', fn: () => this.quiz(n.subject || this.weakestSubject()) }];
    btns.push({ label: 'Later', fn: () => { this.cool = this.focused ? 90 : 240; } });
    this.say(`${intro ? intro + ' ' : ''}${n.say}`, { buttons: btns });
  }

  quiz(subject) {
    const g = this.g;
    this.stopLeading();
    g.challenge.start({
      items: g.world.itemsFor(subject, 3), source: 'Skye’s quick quiz', sourceIcon: '🐦', ctx: 'skye',
      intro: 'Three quick ones. You’ve got this!',
      onDone: (res) => { const coins = 6 + res.firstTry * 3; g.player.add('coins', coins); g.hud.chat(`Skye found ${coins} shiny coins for you!`, 'good'); },
    });
  }

  afterChallenge(d) {
    if (!this.g.started) return;
    const { results } = d;
    if (this.target && this.target.why === 'learn') this.stopLeading();
    this.nextT = 0;
    setTimeout(() => {
      if (this.g.challenge.open) return;
      if (this.g.dialogue.npc) { this.momentum(0.5); return; }   // a quest conversation continues; move on once it closes
      const praise = results.firstTry < results.total ? pick(SKYE_LINES.tryHard) : pick(SKYE_LINES.praise);
      const st = this.study();
      if (!st.active && this.learnSince > (this.settings.breakMinutes || 20) * MIN && !this.breakSaid) {
        this.breakSaid = true; this.learnSince = 0;
        this.say(`${praise} ${SKYE_LINES.breakTime[0]}`, { buttons: [{ label: 'Okay! 🌲', fn: () => { this.cool = 300; } }] });
        return;
      }
      const n = this.next();
      this.say(praise, { hold: 2600 });
      if (n && n.why !== 'fun' && this.autoNext) this.momentum(1.4);     // she moves on by herself (after the Lesson Complete screen)
      else if (n && n.why !== 'fun') setTimeout(() => this.offer(n), 2800);
      this.cool = this.focused ? 60 : 150;
    }, 900);
  }

  greet() {
    // never talk over a Lore Stone reading, a quiz card, an NPC or a menu: wait until the kid is free
    if (this.g.challenge.open || this.g.dialogue.npc || this.g.ui.modalOpen || this.g.sparkUI?.open) { clearTimeout(this.greetT); this.greetT = setTimeout(() => this.greet(), 2000); return; }
    const st = this.study();
    const sp = this.spk;
    const fresh = !this.L.s.log.length && !this.g.quests.isDone('first_steps');
    // the very first time: a secret, a story, a gift. Hooked in the first minute.
    // older players: a short hello, then she stays out of the way until asked
    if (sp && !sp.S.welcome && !pref(this.g.profile, 'hook')) {
      sp.S.welcome = true; sp.unlockFirst();
      this.say(`Hey ${this.name}! ${T.scoutHi}`, { spoken: T.scoutHi, hold: 9000 });
      this.cool = 240;
      return;
    }
    if (sp && !sp.S.welcome) {
      sp.S.welcome = true;
      sp.unlockFirst();
      let opened = false;
      const open = () => { if (opened) return; opened = true; this.hide(); if (sp.chapterWaiting() === 0 && !this.g.sparkUI.open) this.g.sparkUI.showStory(0); };
      const yg = ['pre', 'early'].includes(this.stage.id);
      this.say(yg ? `Hi ${this.name}! I’m Skye! Want to hear a secret?` : `Tweet tweet! Hi ${this.name}! ${T.iAmSkye} ${STORY_LINES.hook}`, { spoken: yg ? STORY_LINES.hookY : `${T.hi} ${T.iAmSkye} ${STORY_LINES.hook}`, buttons: [{ label: 'Tell me! 📖', fn: open }], hold: 20000 })
        .then(() => setTimeout(() => { if (!this.g.challenge.open && !this.g.dialogue.npc && !this.g.ui.panelOpen) open(); }, 1800));   // no click needed
      this.cool = 60;
      return;
    }
    const n = this.next();
    if (this.g.adventure) {      // a scout, not a teacher: one short hello, then quiet until asked
      if (fresh) this.say(`Hey ${this.name}! ${T.scoutHi}`, { spoken: T.scoutHi, hold: 8000, buttons: [{ label: 'Lead me! ➜', fn: () => this.go(n) }] });
      else this.say(`Welcome back, ${this.name}! Press N and I’ll lead the way.`, { spoken: T.welcomeBack, hold: 5000 });
      this.cool = 240;
      return;
    }
    const sk = sp?.streakState();
    if (!fresh && sk && sk.n > 0 && !sk.today && !st.active) {
      const ch = sp.chapterWaiting();
      this.say(`Welcome back, ${this.name}! Your 🔥 ${sk.n}-day streak is waiting. ${SKYE_LINES.keepStreak[0]}${ch >= 0 ? ' ' + STORY_LINES.newChapter : ''}`, { hold: 7000, spoken: `${T.welcomeBack} ${SKYE_LINES.keepStreak[0]}${ch >= 0 ? ' ' + STORY_LINES.newChapter : ''}` });
      if (this.autoNext) this.momentum(5);
      this.cool = 150;
      return;
    }
    if (fresh) {
      this.say(`Tweet tweet! Hi ${this.name}! ${T.iAmSkye} ${SKYE_LINES.howNext[0]}`, { spoken: `${T.hi} ${T.iAmSkye} ${SKYE_LINES.howNext[0]}`, buttons: [{ label: 'Lead me! ➜', fn: () => this.go(n) }] });
    } else if (st.active) {
      this.say(`Welcome back, ${this.name}! ${SKYE_LINES.studyStart[0]}`, { hold: 4000, spoken: `${T.welcomeBack} ${SKYE_LINES.studyStart[0]}` });
      setTimeout(() => this.go(n), 4200);
    } else if (!this.remaining().length) {
      this.say(`Welcome back, ${this.name}! ${T.allDone}`, { spoken: `${T.welcomeBack} ${T.allDone}` });
    } else if (this.autoNext) {
      this.say(`Tweet tweet! Welcome back, ${this.name}! Today we still need: ${this.remaining().map((r) => SUBJECTS[r.subject].path).join(', ')}.`, { hold: 6000, spoken: `${T.hi} ${T.welcomeBack} ${T.stillToLearn}` });
      this.momentum(5);
    } else {
      this.offer(n, `Tweet tweet! Welcome back, ${this.name}! Today we still need: ${this.remaining().map((r) => SUBJECTS[r.subject].path).join(', ')}.`);
    }
    this.cool = 150;
  }

  // ======================================================================= chat
  get chatOpen() { return this.chatEl.classList.contains('on'); }

  // The chat is a proper menu: opening it frees the mouse (without the pause menu), closing it
  // (H, Esc, ✕, clicking the world, or an action like "lead me") goes straight back to looking around.
  toggleChat(open) {
    const show = open ?? !this.chatOpen;
    if (show === this.chatOpen) { if (show) this.focusInput(); return; }
    this.chatEl.classList.toggle('on', show);
    if (!show) {
      if (document.activeElement && this.chatEl.contains(document.activeElement)) document.activeElement.blur();
      this.g.ears?.stop();
      if (!this.g.ui.inMenus && !this.g.hud.mapOpen) this.g.controller.lock();
      return;
    }
    if (this.g.dialogue.npc) this.g.dialogue.close();
    this.g.ui.closePanel?.();
    this.hide();
    this.renderChat();
    document.exitPointerLock?.();
    this.g.hud.sfx('chirp');
    this.focusInput();
  }
  focusInput() {
    if (matchMedia('(pointer: coarse)').matches) return;   // don't pop up a phone keyboard
    setTimeout(() => this.chatOpen && this.chatEl.querySelector('input')?.focus(), 30);
  }

  renderChat(pending) {
    const ears = this.g.ears;
    const log = this.hist.slice(-8).map((h) => `<div class="m ${h.role}">${h.role === 'skye' ? '🐦 ' : ''}${esc(h.text)}</div>`).join('') || `<div class="m skye">🐦 Hi ${esc(this.name)}! Ask me anything${ears?.available ? ' — or hold the 🎤 and talk to me' : ''}.</div>`;
    this.chatEl.innerHTML = `
      <div class="ch"><b>🐦 Skye</b><span>${esc(this.trailText())}</span><button class="x" title="Close (Esc)">✕</button></div>
      <div class="log">${log}${pending ? '<div class="m skye typing">🐦 …</div>' : ''}</div>
      <div class="quick">
        <button data-q="Take me to the next thing!" class="big">➜ Take me to the next thing!</button>
        <button data-q="What should I do next?">What next? 🗺️</button>
        <button data-q="How am I doing today?">How am I doing? ⭐</button>
        <button data-q="Quiz me!">Quiz me! ❓</button>
        <button data-q="Something else">Something else 🔄</button>
      </div>
      <div class="keys"><kbd>Esc</kbd> close · click the world to look around${ears?.available ? ' · hold <b>🎤</b> to talk' : ''}</div>
      <form class="ask"><input maxlength="200" placeholder="Type a question for Skye…" autocomplete="off">${ears?.available ? '<button type="button" class="mic" title="Hold to talk (or hold V)">🎤</button>' : ''}<button>Ask</button></form>`;
    this.chatEl.querySelector('.x').onclick = () => this.toggleChat(false);
    this.chatEl.querySelectorAll('.quick button').forEach((b) => (b.onclick = () => this.ask(b.dataset.q)));
    const f = this.chatEl.querySelector('form');
    f.onsubmit = (e) => { e.preventDefault(); const v = f.querySelector('input').value.trim(); if (v) this.ask(v); };
    const inp = f.querySelector('input');
    inp.onkeydown = (e) => {
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); this.toggleChat(false); }
    };
    const mic = this.chatEl.querySelector('.mic');
    if (mic) {
      mic.onpointerdown = (e) => { e.preventDefault(); ears.start(); };
      mic.onpointerup = mic.onpointerleave = () => ears.stop();
    }
    const lg = this.chatEl.querySelector('.log'); lg.scrollTop = lg.scrollHeight;
    if (this.chatOpen && !pending) this.focusInput();
  }

  async ask(q) {
    this.hist.push({ role: 'kid', text: q });
    this.renderChat(true);
    let reply = null, action = 'none';
    const local = this.localAnswer(q);
    if (local.sure || !this.g.ai.enabled || this.settings.aiChat === false) ({ reply, action } = local);
    else {
      const r = await this.askAI(q);
      if (r?.reply) { reply = r.reply; action = r.action || 'none'; } else ({ reply, action } = local);
    }
    this.hist.push({ role: 'skye', text: reply });
    if (this.hist.length > 30) this.hist.splice(0, this.hist.length - 30);
    this.renderChat();
    this.g.hud.sfx('chirp');
    if (action === 'lead' || action === 'show') { this.toggleChat(false); const pl = this.pendingLead; this.pendingLead = null; if (pl) this.go({ ...pl, why: 'quest' }, { now: true }); else this.leadNext(); return; }
    if (action === 'other') { this.toggleChat(false); this.leadNext({ other: true }); return; }
    if (action === 'fun') { this.toggleChat(false); this.go(this.next({ fun: true })); return; }
    this.say(reply, { now: true, hold: 7000 });
    if (action === 'quiz') setTimeout(() => { this.toggleChat(false); this.quiz(this.next()?.subject || this.weakestSubject()); }, 1500);
    if (action === 'next') { const n = this.next(); if (n) setTimeout(() => this.offer(n), 600); }
  }

  async askAI(q) {
    const g = this.g;
    const n = this.next();
    const st = this.study();
    const body = {
      message: q, history: this.hist.slice(-10), kid: g.ai.kid(),
      today: `Daily Trail: ${this.trailText()}. ${st.mode !== 'off' ? `Study Time ${st.active ? 'is ON (learning first)' : st.met ? 'finished, free roam unlocked' : 'not right now'}; ${Math.round(st.minutes)} of ${st.needMin} learning minutes. ` : ''}Path levels: ${SUBJECT_IDS.map((x) => `${SUBJECTS[x].path} ${this.L.pathLevel(x)}`).join(', ')}. Needs help with: ${this.struggling().map((r) => r.name).join(', ') || 'nothing in particular'}. Best next step: ${n ? n.text : 'free adventure'}. Active quests: ${g.quests.active().map((id) => g.quests.def(id).title).join('; ') || 'none'}.`,
      where: `${g.hud.lastRegion}, ${g.sky.clockText()}. Health ${g.player.hp}/${g.player.maxHp}. Coins ${g.player.coins}.`,
      challenge: g.challenge.open ? g.challenge.cur?.it.prompt : null,
    };
    try {
      const ctl = new AbortController(); setTimeout(() => ctl.abort(), 25000);
      const r = await fetch('./api/guide', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
      return await r.json();
    } catch { return null; }
  }

  // Built-in understanding: instant, works offline, and covers the important requests.
  localAnswer(q) {
    const t = q.toLowerCase().replace(/[^a-z0-9' ]/g, ' ');
    const has = (...w) => w.some((x) => t.includes(x));
    const st = this.study();
    if (has('take me', 'lead me', 'lead the way', 'show me', 'where do i go', 'where should i go', 'which way', 'go to the next', 'next thing', 'next quest', 'next objective', 'guide me', 'let s go', 'lets go', 'i m lost', 'im lost', 'where do i start'))
      return { reply: 'Follow me!', action: 'lead', sure: true };
    if (has('something else', 'different', 'another one', 'not that')) return { reply: 'Okay, something different!', action: 'other', sure: true };
    if (has('why', 'what are we doing', 'where are we going', 'what are you doing')) {
      const t = this.target, q = t?.quest && this.g.quests.def(t.quest);
      const after = q && q.steps[(this.g.quests.state[t?.quest]?.step ?? -1) + 1];
      if (t) return { reply: `${t.text}${q ? `, for “${q.title}”` : ''}.${after?.text ? ` After that: ${after.text}.` : ''}`, action: 'none', sure: true };
    }
    if (has('need food', 'get food', 'find food', 'no food', 'i m hungry', 'im hungry', 'something to eat')) {
      const f = this.plan.food();
      if (!f) return { reply: 'You have enough food! Press I and click food to eat it.', action: 'none', sure: true };
      this.pendingLead = { ...f, plan: true, why: 'food' };
      return { reply: `${f.text}. Follow me!`, action: 'lead', sure: true };
    }
    // "I have nothing to cook" / "where do I get fish" / "what do I need": answer with the plan, then lead
    if (has('nothing to cook', 'what can i cook', 'what do i cook', 'what do i need', 'how do i get', 'where do i get', 'where can i get', 'where can i find', 'i don t have', "i don't have", 'i dont have', 'need ingredients', 'no food', 'how do i cook', 'how do i make')) {
      const Q = this.g.quests, tq = Q.tracked && Q.state[Q.tracked]?.status === 'active' ? Q.tracked : Q.active().find((id) => !Q.def(id).errand);
      const n = (tq && this.questTarget(tq)) || this.next();
      if (n && n.quest) this.pendingLead = n;
      return n ? { reply: `${n.text}. ${n.x != null ? 'Follow me!' : ''}`.trim(), action: n.x != null ? 'lead' : 'none', sure: true } : { reply: T.caughtUp, action: 'none', sure: true };
    }
    if (has('quiz', 'practice', 'test me', 'question for me', 'give me a question')) return { reply: 'Tweet! Here comes a quick quiz!', action: 'quiz', sure: true };
    if (has('play', 'have fun', 'free roam', 'explore', 'adventure')) {
      if (st.active) return { reply: `Free adventure starts when today’s school is done! ${this.studyProgressText()} Let’s keep going!`, action: 'lead', sure: true };
      return { reply: 'Adventure time! Let me find something fun.', action: 'fun', sure: true };
    }
    if (has('what should', 'what next', 'what do i do', 'bored', 'what now', 'start'))
      return { reply: (this.next()?.say) || 'You’re all caught up! Go explore anywhere you like.', action: 'next', sure: true };
    if (has('how am i', 'doing', 'progress', 'trail', 'how much', 'how long', 'study time', 'school', 'unlock')) {
      const rem = this.remaining();
      const base = rem.length ? `Today’s Trail: ${this.trailText()}.` : 'You finished today’s whole Trail!';
      return { reply: `${base} ${st.mode !== 'off' ? this.studyProgressText() : 'You’re doing great!'}`, action: 'none', sure: true };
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
      [['talk', 'speak', 'microphone', 'mic'], 'Hold V and talk to me, then let go. Or press H and type!'],
    ];
    for (const [words, ans] of howto) if (has(...words)) return { reply: ans, action: 'none', sure: true };
    if (has('help') && this.g.challenge.open) return { reply: 'Tap the light bulb for a hint. I’ll explain it a new way if you get stuck twice!', action: 'none', sure: true };
    if (/^(hi|hello|hey)\b/.test(t.trim())) return { reply: `Hi ${this.name}! Tweet! Want me to take you to the next thing?`, action: 'none', sure: false };
    return { reply: SKYE_LINES.dunno[0], action: 'none', sure: false };
  }

  studyProgressText() {
    const st = this.study();
    if (st.mode === 'off') return '';
    if (st.met) return 'School is done for today. Free adventure!';
    const parts = [];
    if (st.needTrail) { const tr = this.L.trail(), dn = tr.reduce((a, t) => a + Math.min(t.done, t.goal), 0), of = tr.reduce((a, t) => a + t.goal, 0); parts.push(st.trailDone ? 'Today’s lessons are done' : `${dn} of ${of} lessons done today`); }
    if (st.needMin) parts.push(`${Math.floor(st.minutes)} of ${st.needMin} learning minutes`);
    return `${parts.join(', ')}.`;
  }

  // ======================================================================= paths
  // where Skye should fly while leading: ~6 m ahead of the child along a walkable path to the target
  leadPoint(p, tp, d) {
    if (d < 7) return { x: tp.x, z: tp.z };
    const P = this.path, now = this.t;
    const moved = P && Math.hypot(P.tx - tp.x, P.tz - tp.z) > 3;
    let pr = P && project(P.pts, p.x, p.z);
    const stale = !P || moved || pr.d > 6 || (!P.full && pr.len - pr.s < 45) || now - P.t > 6;
    if (stale && (!P || now - P.t > 0.8 || moved)) {
      const r = this.nav.find(p.x, p.z, tp.x, tp.z);
      this.path = r ? { ...r, tx: tp.x, tz: tp.z, t: now } : null;
      pr = this.path && project(this.path.pts, p.x, p.z);
    }
    if (!this.path) { const lead = Math.min(7, d * 0.5); return { x: p.x + ((tp.x - p.x) / d) * lead, z: p.z + ((tp.z - p.z) / d) * lead }; }
    this.pathS = pr.s;
    // wandered off the path? point the way
    if (pr.d > 9 && this.t - (this.offPathSaid || 0) > 25) { this.offPathSaid = this.t; this.say(T.thisWay, { hold: 3500 }); }
    return pointAt(this.path.pts, Math.min(pr.len, pr.s + 6));
  }
  // ======================================================================= the spotter: Skye notices things
  get chat() { return pref(this.g.profile, 'skyeTalk') || 'chatty'; }
  point(x, z, r = 1, secs = 4.5) { this.pointing = { x, z, y: this.g.terrain.heightAt(x, z), r, until: this.t + secs }; }
  seen(key, cool) { const t = this.spotted.get(key); return t != null && this.t - t < cool; }
  mark(key) { this.spotted.set(key, this.t); }
  // hurt: important enough to cut in (runs even mid-fight, when the rest of the spotter is quiet)
  hurtCheck() {
    const g = this.g, p = g.controller.pos, P = g.player;
    if (!g.started || g.dead || this.seen('hurt', 90) || P.hp / P.maxHp >= 0.4 || g.challenge?.open) return false;
    const say = (key, text) => { this.mark(key); this.say(text, { hold: 5500, now: true }); return true; };
    if (this.plan.foodHeal() > 0) return say('hurt', T.hurt);
    // hurt with nothing to eat: say so, and offer to take them to food (mid-fight: back away first)
    this.mark('hurt');
    if (this.target?.food) return true;
    this.cd = null; this.pend = null;   // more important than the countdown to the next thing
    const enemyNear = g.creatures.list.some((c) => c.alive && c.def.behavior !== 'flee' && Math.hypot(c.pos.x - p.x, c.pos.z - p.z) < 18);
    const f = this.plan.food();
    this.say(`${T.hurtNoFood} ${enemyNear ? T.backAway + ' ' : ''}${T.letsGetFood}`, { hold: 9000, now: true, buttons: f ? [{ label: 'Get food ➜', fn: () => this.go({ ...f, plan: true, why: 'food' }, { now: true }) }, { label: 'Not now', fn: () => this.hide() }] : [] });
    return true;
  }
  spot(dt) {
    this.spotT -= dt;
    if (this.spotT > 0 || !this.g.started) return;
    this.spotT = 0.5;
    const g = this.g, p = g.controller.pos, P = g.player;
    // (young players, Age Rules: no running commentary longer than 8 words; warnings still come through)
    const young = ['pre', 'early'].includes(this.stage.id);
    const say = (key, text, at, now = false) => { this.mark(key); if (young && !now && String(text).split(/\s+/).length > 8) return true; if (at) this.point(at.x, at.z, at.r || 1); this.say(text, { hold: 5500, spot: !now, now }); return true; };
    const foodless = this.plan.foodHeal() === 0;
    if (g.voice.speaking || this.cd || this.bubble.classList.contains('on')) return;
    const quiet = this.chat === 'quiet', gap = this.chat === 'some' ? 35 : 14;
    const since = this.t - this.lastTalk;
    // 1. things that matter right now (always)
    for (const c of g.creatures.list) {
      if (!c.alive || (c.def.behavior !== 'aggressive' && c.def.behavior !== 'boss')) continue;
      const d = Math.hypot(c.pos.x - p.x, c.pos.z - p.z);
      if (d < Math.max(14, (c.def.aggro || 10) + 4) && !this.seen('danger:' + c.defId, 75)) return say('danger:' + c.defId, `${T.danger(c.def.name)}${foodless && P.hp / P.maxHp < 0.7 ? ' ' + T.noFoodFight : ''}`, { x: c.pos.x, z: c.pos.z, r: 1.2 }, true);
    }
    // a new town or a summit (always nice)
    const reg = g.hud.regionAt(p.x, p.z, p.y)?.name;
    if (reg !== this.region) {
      const was = this.region; this.region = reg;
      if (was && TOWNS.some((t) => t.name === reg) && !this.seen('town:' + reg, 600)) return say('town:' + reg, T.town(reg));
    }
    for (const pk of PEAKS) if (Math.hypot(pk.x - p.x, pk.z - p.z) < 25 && p.y > pk.y - 12 && !this.seen('peak:' + pk.name, 1e9)) return say('peak:' + pk.name, T.summit(pk.name));
    if (quiet || since < gap) return;
    // 2. while leading: encouragement
    const tp = this.targetPos();
    if (tp) {
      const d = Math.hypot(tp.x - p.x, tp.z - p.z);
      if (d > 250 && !this.seen('long:' + this.target.text, 300)) return say('long:' + this.target.text, T.longWay);
      if (d < 35 && d > 8 && !this.seen('almost:' + this.target.text, 300)) return say('almost:' + this.target.text, T.almost);
      return;
    }
    if (g.controller.swimming && !this.seen('swim', 60)) return say('swim', T.swim);
    // 3. point things out nearby (closest first)
    const near = [];
    const sp = this.spk, clue = sp?.currentClue();
    if (clue) { const d = Math.hypot(clue.x - p.x, clue.z - p.z); if (d < 90 && d > 6) near.push({ d: d * 0.5, key: 'feather:' + clue.piece, text: T.pointFeather, at: { x: clue.x, z: clue.z, r: 1.4 }, cool: 120 }); }
    for (const s of g.world.stones) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < 26 && !this.L.s.codex.includes(s.passage.id)) near.push({ d, key: 'stone:' + s.passage.id, text: T.pointStone(s.passage.subject), at: { x: s.x, z: s.z, r: 1.3 }, cool: 400 }); }
    for (const n of g.npcs.list) {
      if (!n.def.named) continue;
      const mk = g.quests.marker(n.def.id), d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z);
      if ((mk === 'new' || mk === 'main') && d < 22) near.push({ d: d + 2, key: 'npcq:' + n.def.id, text: T.pointQuest(n.def.name), at: { x: n.pos.x, z: n.pos.z, r: 1 }, cool: 300 });
    }
    for (const c of g.creatures.list) {
      if (!c.alive || c.def.boss || !FIELD_NOTES[c.defId] || g.world.studied(c.defId)) continue;
      const d = Math.hypot(c.pos.x - p.x, c.pos.z - p.z);
      if (d < 18) near.push({ d: d + 4, key: 'study:' + c.defId, text: T.pointStudy(c.def.name), at: { x: c.pos.x, z: c.pos.z, r: 1 }, cool: 240 });
    }
    // what the tracked quest needs, if it's a tree or rock right here
    const q = g.quests.tracked && g.quests.curStep(g.quests.tracked);
    const src = q && (q.type === 'gather' || q.type === 'have' || q.type === 'deliver') && SOURCE[q.item];
    if (src && src[0] !== 'fish') { const n = this.nearestNode(src[0], src[1]); if (n) { const d = Math.hypot(n.x - p.x, n.z - p.z); if (d < 20) near.push({ d: d + 1, key: 'node:' + src.join(), text: T.pointNode(nodeLabel(src), src[0] === 'tree' ? 'chop' : 'mine'), at: { x: n.x, z: n.z, r: 1.2 }, cool: 90 }); } }
    if (P.has?.('rod')) { const f = g.fishing.nearest(p.x, p.z, 14); if (f) near.push({ d: 20, key: 'fish', text: T.pointFish, at: { x: f.x, z: f.z, r: 1.6 }, cool: 600 }); }
    const fresh = near.filter((x) => !this.seen(x.key, x.cool)).sort((a, b) => a.d - b.d)[0];
    if (fresh) return say(fresh.key, fresh.text, fresh.at);
    // 4. the time of day
    const h = g.sky.hour;
    if (h >= 19.5 && h < 20.5 && !this.seen('dusk', 1200)) return say('dusk', T.dusk);
    if (h >= 6.5 && h < 7.5 && !this.seen('dawn', 1200)) return say('dawn', T.dawn);
    // 5. nothing around: a little Utah fact or a friendly word now and then (while they're out exploring)
    const moving = Math.hypot(g.controller.vel.x, g.controller.vel.z) > 1;
    if (moving && since > gap * 2.6) {
      const S = this.spk?.S;
      const facts = (S ? STICKERS.filter((x) => x.fact && S.stickers[x.id]) : []).concat(STICKERS.filter((x) => x.fact && !x.story));
      if (Math.random() < 0.7 && facts.length) { const f = facts[(Math.random() * facts.length) | 0]; return say('fact:' + f.id, `${T.didYouKnow} ${f.fact}`); }
      return say('idle', pick(T.idle));
    }
  }

  // ======================================================================= per frame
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
    return { title: this.study().active ? '📚 School · Skye' : '🐦 Skye’s trail', text: this.target.text, steps: this.target.steps, pos: { ...tp, y: this.g.terrain.heightAt(tp.x, tp.z), r: 4 }, main: false, guide: true };
  }

  renderHUD() {
    // after closing a menu without a click (e.g. Esc), the mouse is free: say how to get back to looking around
    const g = this.g;
    const free = !document.body.classList.contains('padmode') && !g.controller.locked && !g.ui.inMenus && !g.hud.mapOpen && !g.paused?.() && !g.dead && !document.body.classList.contains('touch') && !this.g.ears?.listening;
    this.freeT = free ? (this.freeT || 0) + 1 : 0;
    document.getElementById('lookhint')?.classList.toggle('on', this.freeT > 40);
    // Next card: always says what the best next step is
    if (this.t - this.nextT > 3 || !this.nextCache) { this.nextT = this.t; this.nextCache = this.next(); }
    if (this.cd) {
      const left = Math.max(1, Math.ceil(this.cd.end - this.t));
      const html = `<div class="nl">Next up</div><div class="nt">${esc(this.cd.n.text)}</div><div class="cdrow"><button class="go now"><span class="ring" style="--p:${Math.max(0, Math.min(1, 1 - (this.cd.end - this.t) / 3.2))}"><b>${left}</b></span>Let’s go! ➜</button><button class="later">Not now <kbd>N</kbd></button></div>`;
      if (html !== this._nextHTML) {
        this._nextHTML = html;
        this.nextEl.innerHTML = html;
        this.nextEl.style.display = 'block';
        this.nextEl.classList.add('counting');
        this.nextEl.querySelector('.now').onclick = () => { const n = this.cd.n; this.cd = null; this.go(n); };
        const later = this.nextEl.querySelector('.later');
        if (later) later.onclick = () => this.dismiss();
      }
      return;
    }
    this.nextEl.classList.remove('counting');
    const n = this.target ? this.target : this.nextCache;
    const html = n ? `<div class="nl">${this.target ? '🐦 Following Skye' : 'Next up'}</div><div class="nt">${esc(n.text)}</div>${this.target ? '<button class="stop">✕ Stop <kbd>N</kbd></button>' : '<button class="go">Lead me ➜ <kbd>N</kbd></button>'}` : '';
    if (html !== this._nextHTML) {
      this._nextHTML = html;
      this.nextEl.innerHTML = html;
      this.nextEl.style.display = html ? 'block' : 'none';
      this.nextEl.querySelector('.go')?.addEventListener('click', () => this.leadNext());
      this.nextEl.querySelector('.stop')?.addEventListener('click', () => this.dismiss());
    }
  }

  update(dt) {
    const g = this.g;
    if (!g.started || !g.profile) { this.bird.root.visible = false; return; }
    this.bird.root.visible = true;
    this.t += dt;
    this.cool = Math.max(0, this.cool - dt);
    const c = g.controller, p = c.pos;
    const st = this.study();

    // ---- learning minutes: time actually engaged (problems, reading, or walking to a learning stop)
    const recentInput = Date.now() - this.lastInput < 45000;
    const following = this.target && (this.target.why === 'learn' || this.target.why === 'tutorial') && Math.hypot(c.vel.x, c.vel.z) > 1;
    if (recentInput && (g.challenge.open || following || g.ui.modal === 'board')) {
      const d = this.L.day();
      d.active = (d.active || 0) + dt * 1000;
    }
    if (st.mode !== 'off' && st.met && !this.L.day().unlocked) {
      this.L.day().unlocked = true;
      this.unlockFlash = 8;
      this.stopLeading();
      g.hud.showBanner('🏕 Free adventure!', 'School is done for today');
      g.hud.schoolFlash?.();
      g.hud.sfx('fanfare');
      setTimeout(() => this.say(SKYE_LINES.unlocked[0]), 1200);
    }
    this.unlockFlash = Math.max(0, (this.unlockFlash || 0) - dt);

    // ---- stuck? She's at the spot, but nothing has moved on (no pack change, no quest step) for a while:
    // say so and try another way (the planner skips the way that didn't work)
    if (this.target?.plan && this.target.quest) {
      const Q = g.quests, s = Q.state[this.target.quest];
      const sig = `${this.target.quest}:${s?.step}:${s?.progress}:${this._inv || 0}`;
      if (sig !== this.stuckSig) { this.stuckSig = sig; this.stuckAt = this.t; if (s?.step !== this.avoidStep) { this.plan.avoid = new Set(); this.plan.avoidAt = []; this.avoidStep = s?.step; } }
      else if (this.arrived && this.t - this.stuckAt > 50 && !g.ui.modalOpen && !g.challenge.open) {
        this.stuckAt = this.t;
        (this.plan.avoid ||= new Set()).add(this.target.key);
        (this.plan.avoidAt ||= []).push({ x: this.target.x, z: this.target.z });
        const n = this.questTarget(this.target.quest);
        if (n && n.key !== this.target.key) { this.say(T.tryAnother, { hold: 5000, now: true }); setTimeout(() => this.go({ ...n, why: 'quest' }), 1800); }
      }
    }
    // ---- waystone hop finished? continue to the real destination
    if (this.final && this.target?.kind === 'waystone' && Math.hypot(this.final.x - p.x, this.final.z - p.z) < 500) {
      this.target = this.final; this.final = null; this.arrived = false; this.minD = Infinity;
      this.say(T.restOfWay, { hold: 4000 });
    }

    // ---- where to fly
    const tp = this.targetPos();
    let want;
    if (tp) {
      const dx = tp.x - p.x, dz = tp.z - p.z, d = Math.hypot(dx, dz);
      if (d < 5 && !this.arrived) {
        this.arrived = true;
        const k = this.target.kind;
        const line = this.target.arrive ? this.target.arrive : this.target.why === 'clue' ? SKYE_LINES.arriveClue[0] : k === 'study' ? SKYE_LINES.arriveStudy[0] : k === 'node' ? T.arriveNode : k === 'place' ? T.arrivePlace : k === 'waystone' ? T.arriveWaystone : k === 'creature' ? T.arriveCreature : pick(SKYE_LINES.arrive);
        this.say(line, { hold: 5000 });
        if (k === 'place' && !this.target.plan) setTimeout(() => { if (this.target?.kind === 'place') this.target = null; }, 8000);
      }
      if (this.arrived && d > 40 && this.target.kind !== 'waystone') this.arrived = false;
      // heading clearly somewhere else (30 units further than the closest you've come)? she stops leading
      this.minD = Math.min(this.minD ?? d, d);
      if (d > this.minD + 30 && Math.hypot(c.vel.x, c.vel.z) > 2 && !g.passenger) {
        if (st.active && (this.callbacks || 0) < 3) {   // school time: call them back (three times) before taking a break
          this.callbacks = (this.callbacks || 0) + 1; this.minD = d;
          this.say(SKYE_LINES.schoolBack[(this.callbacks - 1) % SKYE_LINES.schoolBack.length], { hold: 4500, now: true });
        } else { this.dismiss('walk'); return; }
      }
      const lp = this.leadPoint(p, tp, d);
      want = new THREE.Vector3(lp.x, 0, lp.z);
      want.y = Math.max(g.terrain.heightAt(want.x, want.z), p.y) + 2.6 + Math.sin(this.t * 3) * 0.2;
    } else if (this.pointing && this.t < this.pointing.until) {
      const P = this.pointing;
      want = new THREE.Vector3(P.x, P.y + 2.2 + Math.sin(this.t * 4) * 0.15, P.z);
    } else {
      const f = c.facing, right = { x: -Math.cos(f), z: Math.sin(f) };
      want = new THREE.Vector3(p.x + right.x * 0.9 - Math.sin(f) * 0.4, p.y + 2.25 + Math.sin(this.t * 2.1) * 0.12, p.z + right.z * 0.9 - Math.cos(f) * 0.4);
    }
    if (g.counter?.active && g.counter.perch) want = g.counter.perch.clone();   // perched on the shop counter
    const R = g.garage?.cur;
    if (R) {
      // in the truck she rides in the bed; on a bike she perches on the handlebars (a bird can't keep up)
      const K = R.K, f = { x: Math.sin(R.yaw), z: Math.cos(R.yaw) };
      if (R.spec.kind === 'scooter') want = new THREE.Vector3(R.pos.x + f.x * 0.4 * K, R.pos.y + R.susp.y + 1.12 * K + 0.12, R.pos.z + f.z * 0.4 * K);
      else if (R.two) want = new THREE.Vector3(R.pos.x - f.x * 0.62 * K, R.pos.y + R.susp.y + 0.72 * K, R.pos.z - f.z * 0.62 * K);   // on the bike's rear rack
      else want = new THREE.Vector3(R.pos.x - f.x * 2.3 * K, R.pos.y + R.susp.y + 1.45 * K + Math.sin(this.t * 3) * 0.05, R.pos.z - f.z * 2.3 * K);
      this.pos.copy(want);
    }
    if (this.pos.lengthSq() === 0 || this.pos.distanceTo(want) > 40) this.pos.copy(want);
    this.pos.lerp(want, 1 - Math.exp(-dt * (tp ? 3 : 6)));
    const B = this.bird;
    B.root.position.copy(this.pos);
    const talking = g.voice.speaking === 'skye';
    const chatting = this.chatOpen;
    const look = talking || this.attention || chatting ? g.camera.position : (tp ? new THREE.Vector3(tp.x, this.pos.y, tp.z) : this.pos.clone().add(new THREE.Vector3(Math.sin(c.facing), 0, Math.cos(c.facing))));
    const yaw = Math.atan2(look.x - this.pos.x, look.z - this.pos.z);
    B.root.rotation.y += Math.atan2(Math.sin(yaw - B.root.rotation.y), Math.cos(yaw - B.root.rotation.y)) * (1 - Math.exp(-dt * 6));
    const flap = talking ? 22 : tp ? 16 : 9;
    B.wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * Math.sin(this.t * flap) * 0.7));
    B.body.rotation.x = talking ? Math.sin(this.t * 14) * 0.08 : 0;
    const glowTarget = this.attention || chatting || this.g.ears?.listening ? 0.35 + Math.sin(this.t * 5) * 0.15 : 0;
    B.glow.material.opacity += (glowTarget - B.glow.material.opacity) * (1 - Math.exp(-dt * 6));
    B.light.intensity = B.glow.material.opacity * 8 + (tp ? 2 : 0);
    // sparkle trail while leading
    if (tp) { this.trailPts.push(this.pos.clone()); if (this.trailPts.length > 30) this.trailPts.shift(); }
    else if (this.trailPts.length) this.trailPts.shift();
    const arr = B.trail.geometry.attributes.position.array;
    for (let i = 0; i < 30; i++) { const q = this.trailPts[i] || this.pos; arr[i * 3] = q.x; arr[i * 3 + 1] = q.y - 0.05; arr[i * 3 + 2] = q.z; }
    B.trail.geometry.attributes.position.needsUpdate = true;
    B.trail.visible = !!tp;
    if (this.pointing && talking) this.pointing.until = Math.max(this.pointing.until, this.t + 1.2);   // stay over it while she talks about it
    const P = this.pointing && this.t < this.pointing.until ? this.pointing : null;
    this.ring.visible = !!P;
    if (P) { this.ring.position.set(P.x, P.y + 0.08, P.z); const k = 1 + Math.sin(this.t * 6) * 0.12; this.ring.scale.set(P.r * k, P.r * k, 1); this.ring.material.opacity = 0.6 + Math.sin(this.t * 6) * 0.25; }
    else if (this.pointing) this.pointing = null;
    this.el.classList.toggle('talking', talking);
    this.el.classList.toggle('alert', !!this.attention);
    this.renderHUD();

    this.pumpSay();
    // ---- nudges and Study Time auto-leading
    if (!g.dialogue.npc && !g.ui.modalOpen) this.hurtCheck();
    // a family adventure is on (game/adventures.js): no Next-up cards, no storybook, no leading off somewhere else
    if (g.adv?.cur && (!g.adv.cur.opened || document.getElementById('advq')?.classList.contains('on'))) { this.cd = null; if (this.pend != null) this.pend = this.t + 2; if (this.target) this.stopLeading(); this.schoolAt = this.t + 10; return; }
    const busy = g.challenge.open || g.dialogue.npc || g.ui.modalOpen || g.sparkUI?.open || g.dead || g.combat.inCombatT > 0 || this.chatEl.classList.contains('on') || g.ears?.listening || g.hud.mapOpen;
    if (busy) { if (this.cd) { this.cd.end = Math.max(this.cd.end, this.t + 1.5); this.cd.paused = true; } if (this.pend != null) this.pend = Math.max(this.pend, this.t + 0.6); return; }
    this.spot(dt);
    // ---- momentum: something just finished -> count down on the Next card -> go
    if (this.cd) {
      const left = Math.ceil(this.cd.end - this.t);
      if (left < this.cd.last && left > 0) { this.cd.last = left; g.hud.sfx('blip'); }
      // a countdown that waited out a talk or a card: things may have moved on meanwhile, so look again
      if (this.t >= this.cd.end) { const c = this.cd; this.cd = null; const n = c.paused ? this.next() || c.n : c.n; if (n.why === 'fun' && c.n.why !== 'fun') return; this.go(n); }
      return;
    }
    if (this.pend != null && this.t >= this.pend) {
      this.pend = null;
      if (!this.target && this.autoNext) {
        const n = this.next();
        const snoozed = (n?.kind === 'story' && this.storyLater) || (n?.why === 'clue' && this.clueLater);   // the kid said "Later" to this
        if (n && n.why !== 'fun' && n.kind !== 'tip' && !snoozed) { this.startCountdown(n); return; }
        if (n && n.kind === 'tip') { this.go(n); return; }
      }
    }
    // School time: whenever she isn't leading, she counts down on the Next card and takes you to the next lesson by
    // herself, no N needed (N / Not now = a one-minute break; walking off = she calls you back, then a short break)
    if (st.active && !this.target && this.t >= (this.schoolAt || 0)) {
      const n = this.next();
      if (n && n.why !== 'fun') { this.schoolAt = this.t + 6; this.startCountdown(n); return; }
    }
    if (this.cool > 0) return;
    if (this.target) return;
    const idle = (Date.now() - this.lastLearn) / 1000;
    const limit = this.focused ? 120 : 240;
    if (idle > limit && this.remaining().length) {
      this.offer(this.next(), pick(SKYE_LINES.nudge));
      this.cool = limit;
    }
  }
}
