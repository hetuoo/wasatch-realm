// Where school disappears into the game: notice-board errands, lore stones, field study,
// the daily trail, NPC puzzles, haggling, bank interest, pets and path rewards.
import * as THREE from 'three';
import { SUBJECTS, SUBJECT_IDS, SKILLS } from './curriculum.js';
import { PASSAGES } from './data/passages.js';
import { PASSAGES2 } from './data/passages2.js';
import { stageOf } from './stage.js';
import { passageItem } from './gen/reading.js';
import { BANKS, bankItem } from './gen/banks.js';
import { FIELD_NOTES } from './data/science.js';
import { generate } from './learner.js';
import { rngFrom } from './gen/util.js';
import { TOWNS, PEAKS } from '../world/towns.js';
import { NPCS } from '../data/npcs.js';
import { CREATURES } from '../game/creatures.js';
import { SPECIES } from '../world/vegetation.js';
import { emit, on } from '../game/events.js';
import { mulberry32 } from '../util/noise.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const RANKS = ['Novice', 'Apprentice', 'Journeyman', 'Adept', 'Expert', 'Master', 'Grandmaster'];
export const RANK_AT = [1, 5, 10, 15, 20, 30, 40];
export const rankOf = (lvl) => RANKS[RANK_AT.filter((l) => lvl >= l).length - 1] || RANKS[0];
// "Historian Lupe" -> "Lupe", "Wren the Wayfinder" -> "Wren", "Silver Baron Thaddeus Kearns" -> "Thaddeus"
const TITLES = new Set(['Merchant', 'Archivist', 'Marshal', 'Smith', 'Banker', 'Cook', 'Stationmaster', 'Old', 'Prospector', 'Ranger', 'Sage', 'Painter', 'Historian', 'Orchardist', 'Sheriff', 'Builder', 'Chancellor', 'Trader', 'Foreman', 'Farmer', 'Pit', 'Boss', 'Brinewife', 'Miner', 'Lodgekeeper', 'Silver', 'Baron', 'Engineer', 'Innkeeper', 'Naturalist', 'Outlaw']);
export const shortName = (name) => (name.split(' ').find((w) => !TITLES.has(w)) || name);
const PATH_NOUN = { math: 'Reckoner', reading: 'Loremaster', science: 'Naturalist', social: 'Wayfinder' };

// Errand flavour per subject. skills: which skills to draw from (adaptive level still applies).
const ERRANDS = {
  math: [
    { role: 'merchant', title: 'Check the market ledger', intro: '{npc}’s ledger has numbers smudged by rain. Can you work them out?', skills: ['m.addsub', 'm.money', 'm.place'] },
    { role: 'smith', title: 'Count the forge order', intro: '{npc} has a big order to fill and needs help with the numbers.', skills: ['m.multdiv', 'm.measure', 'm.patterns'] },
    { role: 'any', title: 'Measure the new fence', intro: '{npc} is building a fence and needs to measure everything twice.', skills: ['m.measure', 'm.shapes'] },
    { role: 'any', title: 'Read the clock tower', intro: 'The town clock is stuck. {npc} needs the times worked out.', skills: ['m.time'] },
    { role: 'any', title: 'Share the harvest fairly', intro: '{npc} wants to split the harvest into fair shares.', skills: ['m.fractions', 'm.multdiv', 'm.data'] },
  ],
  reading: [
    { role: 'lore', title: 'Read a faded letter', intro: 'A letter came for {npc}, but the old ink is hard to read. Will you read it?', skills: ['r.comp'] },
    { role: 'any', title: 'Fix the scribe’s spelling', intro: '{npc} copied a sign in a hurry. Help find the right spellings.', skills: ['r.phonics', 'r.words'] },
    { role: 'any', title: 'Puzzling words', intro: '{npc} found some tricky words in an old book.', skills: ['r.vocab', 'r.words'] },
  ],
  science: [
    { role: 'any', title: 'Ranger’s field report', intro: '{npc} needs a field report on the land and the animals nearby.', skills: ['s.living', 's.life', 's.earth'] },
    { role: 'smith', title: 'Test the materials', intro: '{npc} wants to know which materials and heat changes are best for the job.', skills: ['s.matter', 's.forces'] },
    { role: 'any', title: 'Watch the weather', intro: '{npc} is planning a trip and wants to understand the weather.', skills: ['s.weather', 's.earth'] },
  ],
  social: [
    { role: 'guide', title: 'Check the town map', intro: '{npc} drew a new map of the area. Can you check it?', skills: ['ss.maps'] },
    { role: 'lore', title: 'Plan the Pioneer Day parade', intro: '{npc} is planning a celebration and wants the history right.', skills: ['ss.history', 'ss.utah'] },
    { role: 'any', title: 'Town council question', intro: '{npc} has a question for the town council.', skills: ['ss.civics', 'ss.econ'] },
  ],
};
const ROLE_SKILLS = {
  merchant: ['m.money', 'm.addsub', 'ss.econ'], banker: ['m.money', 'm.place', 'ss.econ'], smith: ['m.multdiv', 'm.measure', 's.matter', 's.forces'],
  cook: ['m.fractions', 'm.measure', 's.matter'], fisher: ['m.data', 's.living', 's.life'], guard: ['ss.civics', 'm.addsub'],
  lore: ['r.comp', 'r.vocab', 'ss.history', 'ss.utah'], sage: ['s.earth', 'r.vocab', 's.weather'], guide: ['ss.maps', 'm.time', 'ss.utah'],
  naturalist: ['s.living', 's.life', 's.earth'], quest: ['m.addsub', 'r.vocab', 'ss.utah', 's.living'], villager: ['m.addsub', 'r.words', 'ss.utah', 's.weather'],
};

export class LearnWorld {
  constructor(game) {
    this.g = game;
    this.boards = {};       // town -> { day, errands }
    this.stones = [];
    this.pet = null;
    this.puzzlesToday = {};
    this.qPressed = false;
    addEventListener('keydown', (e) => { if (e.code === 'KeyQ' && !e.repeat && !(e.target && e.target.tagName === 'INPUT')) this.qPressed = true; });
    on('learn', () => this.checkTrail());
  }

  get L() { return this.g.learner; }

  // ------------------------------------------------------------------ helpers: build challenge items
  // returns lazy item makers: each problem is chosen when it's reached, using the latest level
  itemsFor(subjectOrSkills, n, role) {
    const out = [];
    for (let i = 0; i < n; i++) {
      out.push(() => (Array.isArray(subjectOrSkills)
        ? this.L.next(SKILLS[subjectOrSkills[0]].subject, { skills: subjectOrSkills, role })
        : this.L.next(subjectOrSkills, { role })));
    }
    return out;
  }

  run(items, opts) { this.g.challenge.start({ items, ...opts }); }

  // ------------------------------------------------------------------ notice boards & errands
  townNPCs(town) { return this.g.npcs.list.filter((n) => n.def.town === town.name && n.def.named); }

  makeErrands(town) {
    const day = this.L.day().key;
    const b = this.boards[town.name];
    if (b && b.day === day && b.errands.some((e) => !e.done)) return b.errands;
    const rng = rngFrom(((Date.now() / 60000) | 0) + town.name.length * 131);
    const trail = this.L.trail();
    // put the subjects still needed today first
    const subjects = [...SUBJECT_IDS].sort((a, c) => (trail.find((t) => t.subject === a).done - trail.find((t) => t.subject === c).done) + (rng() - 0.5));
    const locals = this.townNPCs(town);
    const errands = subjects.slice(0, 3).map((subject, i) => {
      const tpl = rng.pick(ERRANDS[subject]);
      const giver = locals.find((n) => tpl.role !== 'any' && n.def.role === tpl.role) || rng.pick(locals.length ? locals : this.g.npcs.list.filter((n) => n.def.town === town.name)) || null;
      const name = giver ? giver.def.name : 'A traveler';
      // some errands send you to another town (a short trip + the problems on arrival)
      let dest = null;
      if (i === 2 && rng() < 0.6) {
        const others = this.g.npcs.list.filter((n) => n.def.named && n.def.town !== town.name && Math.hypot(n.town.x - town.x, n.town.z - town.z) < 450);
        if (others.length) dest = rng.pick(others);
      }
      const count = 3;
      return { id: `${town.name}-${day}-${i}-${(rng() * 1e6) | 0}`, subject, title: tpl.title, intro: tpl.intro.replace('{npc}', name), skills: tpl.skills, role: tpl.role, giver: name, dest, count, coins: 12 + count * 4 + (dest ? 25 : 0), done: false };
    });
    this.boards[town.name] = { day, errands };
    return errands;
  }

  openBoard(town) {
    const g = this.g;
    const errands = this.makeErrands(town);
    const cards = errands.map((e, i) => {
      const s = SUBJECTS[e.subject];
      return `<div class="errand ${e.done ? 'done' : ''}" style="--subj:${s.color}" data-say="${esc(e.title)}. ${esc(e.dest ? `Take this to ${shortName(e.dest.def.name)}.` : e.intro)}">
        <div class="et"><span class="icon">${s.icon}</span><b>${esc(e.title)}</b></div>
        <div class="ed">${esc(e.dest ? `${e.giver} needs this taken to ${e.dest.def.name} in ${e.dest.def.town}. ${shortName(e.dest.def.name)} will need your help when you arrive.` : e.intro)}</div>
        <div class="ef"><span>📌 from ${esc(e.giver)}</span><span>🪙 ${e.coins}</span>${e.done ? '<span class="ok">✔ Done</span>' : `<button data-i="${i}">${e.dest ? 'Take the job' : 'Help now'}</button>`}</div>
      </div>`;
    }).join('');
    g.ui.openModal('board', `<div class="mhead">📌 ${esc(town.name)} Notice Board<button class="x">✕</button></div>
      <div class="mbody board">${cards}</div>
      <div class="mfoot">New notices go up every day. Finish all three and more appear.</div>`);
    if (stageOf(g.profile).listen) g.voice.say('Here are today’s jobs. Touch one to hear it, then pick Help now!', 'skye');
    g.ui.modalEl.querySelectorAll('button[data-i]').forEach((b) => (b.onclick = () => {
      const e = errands[+b.dataset.i];
      g.ui.closeModal();
      if (e.dest) this.takeDelivery(e, town);
      else this.runErrand(e, town);
    }));
  }

  runErrand(e, town) {
    const items = this.itemsFor(e.skills, e.count, e.role === 'any' ? null : e.role);
    this.run(items, {
      source: e.giver, sourceIcon: '📌', intro: e.intro, ctx: 'errand',
      onDone: (res) => this.finishErrand(e, res),
    });
  }

  finishErrand(e, res) {
    const g = this.g;
    e.done = true;
    const coins = e.coins + res.firstTry * 2;
    g.player.add('coins', coins);
    g.hud.chat(`${shortName(e.giver)} thanks you! You earn ${coins} coins.`, 'good');
    g.hud.sfx('coins');
    emit('errand', { subject: e.subject });
  }

  takeDelivery(e, town) {
    const g = this.g, dest = e.dest;
    const qid = `errand_${e.id}`;
    const intro = `${shortName(e.giver)} sent you about "${e.title.toLowerCase()}"? Wonderful, I really need the help. Let\u2019s get started!`;
    g.quests.addDynamic({
      id: qid, title: e.title, giver: '_board', tier: 'Notice board', dynamic: true, errand: true,
      offer: [], steps: [{ type: 'learn', npc: dest.def.id, skills: e.skills, count: e.count, intro, text: `Take ${shortName(e.giver)}’s errand to ${dest.def.name} in ${dest.def.town}` }],
      rewards: { coins: e.coins },
    });
    e.done = true;
  }

  // ------------------------------------------------------------------ NPC puzzles (dialogue option)
  puzzleLeft(npc) {
    const k = this.L.day().key + npc.def.id;
    return 3 - (this.puzzlesToday[k] || 0);
  }
  npcPuzzle(npc) {
    const g = this.g;
    const k = this.L.day().key + npc.def.id;
    const skills = ROLE_SKILLS[npc.def.role] || ROLE_SKILLS.villager;
    const items = this.itemsFor(skills.filter((s) => SKILLS[s]), 1);
    g.dialogue.close();
    this.run(items, {
      source: npc.def.name, sourceIcon: '🎲', ctx: 'puzzle',
      onDone: (res) => {
        this.puzzlesToday[k] = (this.puzzlesToday[k] || 0) + 1;
        const coins = 4 + res.firstTry * 4;
        g.player.add('coins', coins);
        g.hud.chat(`${shortName(npc.def.name)} grins and flips you ${coins} coins.`, 'good');
      },
    });
  }

  // ------------------------------------------------------------------ lore stones & history markers
  buildStones() {
    const g = this.g, t = g.terrain;
    const rng = mulberry32(1847);
    const place = (x, z) => {
      for (let i = 0; i < 40; i++) {
        const px = x + (rng() - 0.5) * i * 2, pz = z + (rng() - 0.5) * i * 2;
        if (t.waterLevelAt(px, pz) > t.heightAt(px, pz)) continue;
        const k = t.idx(Math.round(t.gx(px)), Math.round(t.gz(pz)));
        if (t.road[k] || t.normalAt(px, pz).y < 0.8) continue;
        const test = new THREE.Vector3(px, 0, pz); g.colliders.resolve(test, 1.2);
        if (Math.hypot(test.x - px, test.z - pz) > 0.01) continue;
        return { x: px, z: pz };
      }
      // nothing in reach: spiral outward until there's dry, flat, open ground (never leave a stone in the lake)
      for (let r = 4; r < 160; r += 3) for (let a = 0; a < Math.PI * 2; a += 0.35) {
        const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        if (t.waterLevelAt(px, pz) > t.heightAt(px, pz) - 0.5 || t.normalAt(px, pz).y < 0.85) continue;
        const k = t.idx(Math.round(t.gx(px)), Math.round(t.gz(pz)));
        if (t.road[k]) continue;
        const test = new THREE.Vector3(px, 0, pz); g.colliders.resolve(test, 1.6);
        if (Math.hypot(test.x - px, test.z - pz) > 0.01) continue;
        return { x: px, z: pz };
      }
      return { x, z };
    };
    for (const p of PASSAGES) {
      let spot;
      if (p.place) {
        const tw = TOWNS.find((tt) => tt.name === p.place);
        const a = rng() * Math.PI * 2;
        spot = place(tw.x + Math.cos(a) * (tw.r + 6), tw.z + Math.sin(a) * (tw.r + 6));
      } else {
        const pk = PEAKS[Math.floor(rng() * 4)];
        const tw = TOWNS.filter((tt) => tt.type !== 'ghost')[Math.floor(rng() * 30)];
        spot = place((pk.x + tw.x) / 2, (pk.z + tw.z) / 2);
      }
      this.stones.push({ passage: p, ...spot, mesh: this.stoneMesh(p.subject, spot) });
    }
  }

  stoneMesh(subject, spot) {
    const g = this.g, y = g.terrain.heightAt(spot.x, spot.z);
    const grp = new THREE.Group();
    const M = (c, em = 0x000000, ei = 0) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, emissive: em, emissiveIntensity: ei });
    if (subject === 'social') {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.6, 0.25), M(0x5a3a22)); post.position.y = 0.8;
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.12), M(0xb8863a, 0x6a4a10, 0.4)); plaque.position.set(0, 1.55, 0.1); plaque.rotation.x = -0.25;
      grp.add(post, plaque);
    } else if (subject === 'science') {
      for (const sx of [-0.6, 0.6]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.8, 0.18), M(0x6b4a2f)); p.position.set(sx, 0.9, 0); grp.add(p); }
      const sign = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 0.1), M(0x4f8a3f, 0x1a4a1a, 0.3)); sign.position.y = 1.5; grp.add(sign);
      const leaf = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), M(0xbfff9a, 0x5faa3a, 1)); leaf.position.set(0, 1.5, 0.08); grp.add(leaf);
    } else {
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 2.0, 5), M(0x8a8f99)); stone.position.y = 1.0; stone.scale.z = 0.5;
      const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), M(0xd8c8ff, 0x8a5ad8, 1.4)); rune.position.set(0, 1.4, 0.32);
      grp.add(stone, rune);
    }
    grp.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    grp.position.set(spot.x, y, spot.z);
    grp.rotation.y = Math.atan2(-spot.x, -spot.z);
    g.scene.add(grp);
    g.colliders.addCircle(spot.x, spot.z, 0.7, null, y, y + 2);
    return grp;
  }

  readStone(s) {
    const stone = s.passage, g = this.g;
    const r = rngFrom((Math.random() * 1e9) | 0);
    // the same stone, told at the child's level: older readers get the deeper version; pre-readers listen and answer
    // just the who/what questions; everyone else gets the original
    const stage = stageOf(g.profile).id;
    const deep = (stage === 'tween' || stage === 'teen') && PASSAGES2.find((x) => x.for === stone.id);
    const p = deep || stone, skill = deep ? 'r.comp2' : 'r.comp';
    const lv = SKILLS[skill].levels;
    const level = Math.max(0, lv.findIndex((l) => l.g >= p.g - 0.01));
    let qis = p.qs.map((_, qi) => qi);
    if (stage === 'teen') { const hard = qis.filter((qi) => ['infer', 'theme', 'structure', 'purpose', 'evidence', 'cause'].includes(p.qs[qi].t)); if (hard.length >= 2) qis = hard; }
    if (stage === 'pre' || stage === 'early') { const easy = qis.filter((qi) => ['detail', 'feel', 'when'].includes(p.qs[qi].t)); qis = (easy.length ? easy : qis).slice(0, 2); }
    const items = qis.map((qi) => ({ ...passageItem(p, qi, r), skill, level, subject: 'reading', std: lv[level].std, grade: lv[level].g, levelDesc: lv[level].desc }));
    const first = !this.L.s.codex.includes(stone.id);
    this.run(items, {
      source: p.subject === 'social' ? 'History marker' : p.subject === 'science' ? 'Ranger’s sign' : 'Lore Stone', sourceIcon: p.subject === 'social' ? '🏛️' : p.subject === 'science' ? '🌲' : '🔮',
      ctx: 'stone:' + stone.id,
      onDone: (res) => {
        if (first) {
          this.L.s.codex.push(stone.id);
          g.player.add('coins', 20);
          g.hud.chat(`New page in your Codex: "${p.title}". (+20 coins)`, 'quest');
          g.hud.showBanner('📜 Codex page found', p.title);
        }
        // every answer proven from the text on the first tap = Careful Reader star in the Codex
        if (res.proofable && res.proofs === res.proofable && !res.rushed) {
          this.L.s.careful ||= [];
          if (!this.L.s.careful.includes(stone.id)) {
            this.L.s.careful.push(stone.id);
            g.player.add('coins', 10);
            g.hud.chat(`⭐ Careful Reader! You proved every answer in "${p.title}" from the text. (+10 coins)`, 'good');
          }
        }
        emit('lore', { id: stone.id });
      },
    });
  }

  // the stone's story as plain reading (no questions): for 16+ adventurers. A proper reader window: the mouse is
  // free, a paragraph a page in big type, Back / Next / Read it to me, and the keys work too (→ Space Enter next,
  // ← back, Esc close). Short signs fit on one page.
  readPlain(s) {
    const g = this.g, p = s.passage, ui = g.ui;
    const kind = p.subject === 'social' ? 'History marker' : p.subject === 'science' ? 'Ranger’s sign' : 'Lore Stone';
    const icon = p.subject === 'social' ? '🏛️' : p.subject === 'science' ? '🌲' : '🔮';
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    // pages: paragraphs, joined while they fit (~650 characters), long ones split between sentences
    const paras = String(p.text).split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean), pages = [];
    for (const para of paras) {
      const parts = para.length > 650 ? para.split(/(?<=[.!?])\s+(?=[A-Z“"])/).reduce((a, x) => { if (a.length && (a.at(-1) + ' ' + x).length < 650) a[a.length - 1] += ' ' + x; else a.push(x); return a; }, []) : [para];
      for (const part of parts) { if (pages.length && (pages.at(-1).join(' ') + part).length < 650) pages.at(-1).push(part); else pages.push([part]); }
    }
    let i = 0;
    const stopVoice = () => { if (g.voice.speaking) g.voice.stop(); };
    // reading to the end counts, just like the questions do for kids: a Codex page the first time, and quests that
    // ask you to read a marker move on
    const finish = () => {
      ui.closeModal();
      if (!this.L.s.codex.includes(p.id)) {
        this.L.s.codex.push(p.id);
        g.player.add('coins', 20);
        g.hud.chat(`New page in your Codex: "${p.title}". (+20 coins)`, 'quest');
        g.hud.showBanner('📜 Codex page found', p.title);
      }
      emit('lore', { id: p.id });
    };
    const go = (d) => { const n = i + d; stopVoice(); if (n < 0) return; if (n >= pages.length) { finish(); return; } i = n; g.hud.sfx?.('page'); render(); };
    const render = () => {
      const last = i === pages.length - 1, many = pages.length > 1;
      ui.openModal('sign', `<div class="mhead"><span>${icon} ${esc(p.title)} <small class="sign-kind">${kind}${many ? ` · page ${i + 1} of ${pages.length}` : ''}</small></span><button class="x" title="Close (Esc)">✕</button></div>
        <div class="sign-read">${pages[i].map((t) => `<p>${esc(t)}</p>`).join('')}</div>
        <div class="sign-foot">
          ${many ? `<button class="back"${i ? '' : ' disabled'}>◂ Back</button>` : ''}
          <button class="hear">🔊 Read it to me</button>
          <span class="dots">${many ? pages.map((_, k) => `<i class="${k === i ? 'on' : k < i ? 'done' : ''}"></i>`).join('') : ''}</span>
          <button class="next">${last ? 'Done ✓' : 'Next ▸'}</button>
        </div>`);
      const q = (c) => ui.modalEl.querySelector(c);
      if (q('.back')) q('.back').onclick = () => go(-1);
      q('.next').onclick = () => go(1);
      q('.hear').onclick = () => { stopVoice(); g.voice.say(pages[i].join(' '), 'reader'); };
      q('.next').focus({ preventScroll: true });
    };
    ui.onSignKey = (e) => {
      if (e.code === 'ArrowRight' || e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') { go(1); return true; }
      if (e.code === 'ArrowLeft') { go(-1); return true; }
      return false;
    };
    ui.onModalClose = () => { stopVoice(); ui.onSignKey = null; g.relock?.(); };
    render();
  }

  // ------------------------------------------------------------------ field study (Q)
  studyTarget(px, pz) {
    const g = this.g;
    let best = null, bd = 9;
    for (const c of g.creatures.list) {
      if (!c.alive || c.def.boss || !FIELD_NOTES[c.defId]) continue;
      const d = Math.hypot(c.pos.x - px, c.pos.z - pz);
      if (d < bd) { bd = d; best = { kind: 'creature', id: c.defId, name: CREATURES[c.defId].name, x: c.pos.x, z: c.pos.z, d }; }
    }
    if (!best) {
      const n = g.veg.nearestNode(px, pz, 3);
      if (n && n.kind === 'tree' && FIELD_NOTES[n.type]) best = { kind: 'plant', id: n.type, name: SPECIES[n.type].name, x: n.x, z: n.z, d: 2 };
    }
    return best;
  }
  studied(id) { return !!this.L.s.journal[id]; }

  study(tgt) {
    const g = this.g;
    const note = FIELD_NOTES[tgt.id];
    // a question about this animal if we have one, otherwise an adaptive science question
    let item = null;
    for (const [skill, levels] of Object.entries(BANKS)) {
      if (!skill.startsWith('s.')) continue;
      levels.forEach((list, li) => list?.forEach((it) => { if (!item && it.tags?.includes(tgt.id) && this.L.inBand(skill) && this.L.levelInBand(skill, li) && Math.random() < 0.7) { const lv = SKILLS[skill].levels[li]; item = { ...bankItem(it, skill, rngFrom((Math.random() * 1e9) | 0)), skill, level: li, subject: 'science', std: lv.std, grade: lv.g, levelDesc: lv.desc }; } }));
    }
    if (!item) item = this.L.next('science', { role: 'naturalist' });
    g.controller.faceToward(tgt.x, tgt.z);
    this.run([item], {
      source: `Field study: ${note.name}`, sourceIcon: '🔍', intro: `Field note: ${note.fact}`, ctx: 'study:' + tgt.id,
      onDone: () => {
        const first = !this.L.s.journal[tgt.id];
        this.L.s.journal[tgt.id] = Date.now();
        if (first) {
          g.hud.chat(`Added to your Field Journal: ${note.name}.${tgt.kind === 'creature' ? ` You now know its habits: +15% damage against ${note.name.toLowerCase()}s.` : ''}`, 'quest');
          g.hud.showBanner('🔍 Field Journal', note.name);
        }
        emit('study', { id: tgt.id });
      },
    });
  }
  damageBonus(defId) { return this.studied(defId) ? 1.15 : 1; }

  // ------------------------------------------------------------------ interaction hooks
  candidates(px, pz, out) {
    if (this.g.adventure) {   // grown-up adventurers: read the story itself (no questions, no school)
      for (const s of this.stones) {
        const d = Math.hypot(s.x - px, s.z - pz);
        if (d < 3.2) out.push({ d: d - 1.2, label: `Read: ${s.passage.title}${this.L.s.codex.includes(s.passage.id) ? ' ✔' : ' ✨'}`, run: () => this.readPlain(s) });
      }
      return;
    }
    for (const s of this.stones) {
      const d = Math.hypot(s.x - px, s.z - pz);
      if (d < 3.2) out.push({ d: d - 1.2, label: `${s.passage.subject === 'social' ? 'Read the history marker' : s.passage.subject === 'science' ? 'Read the ranger’s sign' : 'Read the Lore Stone'}: ${s.passage.title}${this.L.s.codex.includes(s.passage.id) ? ' ✔' : ' ✨'}`, run: () => this.readStone(s) });
    }
  }

  update(dt, t) {
    const g = this.g, p = g.controller.pos;
    // field study prompt (secondary, on Q)
    const pressed = this.qPressed; this.qPressed = false;
    this.studyNear = null;
    if (!g.adventure && !g.challenge.open && !g.ui.modalOpen && !g.dead) {
      const tgt = this.studyTarget(p.x, p.z);
      if (tgt) {
        this.studyNear = tgt;
        if (pressed) this.study(tgt);
      }
    }
    // stones glow
    for (const s of this.stones) {
      const near = Math.abs(s.x - p.x) < 220 && Math.abs(s.z - p.z) < 220;
      s.mesh.visible = near;
      if (near) { const gem = s.mesh.children[s.mesh.children.length - 1]; gem.rotation.y = t * 1.5; }
    }
    this.pet?.update(dt);
  }

  // ------------------------------------------------------------------ daily trail
  checkTrail() {
    const L = this.L, d = L.day();
    this.g.hud.renderTrail?.();
    if (!d.chest && L.trailComplete()) {
      d.chest = true;
      // the reward itself is the Trail Treasure chest (learn/spark.js) + the next chapter of Skye's Secret
      this.g.hud.chat('Daily Trail complete! A treasure chest is waiting for you. Come back tomorrow for a new trail.', 'level');
      emit('trail', {});
    }
  }

  // ------------------------------------------------------------------ path levels
  onPathLevel(subject, level) {
    const g = this.g, s = SUBJECTS[subject];
    const rank = rankOf(level);
    g.hud.showBanner(`${s.icon} ${s.path} ${level}!`, RANK_AT.includes(level) ? `New rank: ${rank} ${PATH_NOUN[subject]}` : 'Path level up');
    g.hud.chat(`Your ${s.path} is now level ${level}.${RANK_AT.includes(level) ? ` You are now a${/^[AEIOU]/.test(rank) ? 'n' : ''} ${rank} ${PATH_NOUN[subject]}!` : ''}`, 'level');
    g.hud.sfx('levelup');
    if (subject === 'social' && level >= 4 && !g.player.flags.mapGrid) { g.player.flags.mapGrid = true; g.hud.chat('Wayfinding 4: your world map now shows a grid with letters and numbers.', 'quest'); }
  }

  // ------------------------------------------------------------------ economy hooks
  bankInterest() {
    const P = this.g.player, now = Date.now();
    const last = P.flags.interestAt || now;
    const days = Math.min(7, Math.floor((now - last) / 86400000));
    if (!P.flags.interestAt) { P.flags.interestAt = now; return 0; }
    if (days <= 0) return 0;
    const saved = P.bank.coins || 0;
    const interest = Math.min(200 * days, Math.floor(saved * 0.02 * days));
    P.flags.interestAt = last + days * 86400000;
    if (interest > 0) P.bank.coins = saved + interest;
    return interest;
  }

  haggle(keeper, done) {
    const items = this.itemsFor(['m.money', 'm.addsub'], 1, 'merchant');
    this.run(items, {
      source: keeper, sourceIcon: '🪙', intro: `"Work this out and I’ll knock a fifth off your next purchase."`, ctx: 'haggle',
      onDone: (res) => { if (res.firstTry) this.g.player.flags.discount = 0.2; done(res.firstTry); },
    });
  }

  // ------------------------------------------------------------------ pet companion
  givePet(kind, tier = 1, worn = false) {   // worn: a pet from the wardrobe (doesn't replace the one you earned)
    if (kind && !worn) this.g.player.flags.pet = kind;
    this.pet?.remove(); this.pet = null;
    if (kind) this.pet = new Pet(this.g, kind, tier);
  }
}

// A little companion that follows you around (earned on the Naturecraft path)
import { buildPetModel } from './pets.js';
class Pet {
  constructor(g, kind, tier = 1) {
    this.g = g; this.kind = kind; this.tier = tier;
    this.m = buildPetModel(kind, tier);
    this.pos = g.controller.pos.clone().add(new THREE.Vector3(1.5, 0, 1.5));
    this.facing = 0; this.t = 0;
    g.scene.add(this.m.root);
  }
  remove() { this.g.scene.remove(this.m.root); }
  update(dt) {
    const c = this.g.controller, t = this.g.terrain;
    this.t += dt;
    const behind = new THREE.Vector3(c.pos.x - Math.sin(c.facing) * 1.8 + Math.cos(c.facing) * 0.9, 0, c.pos.z - Math.cos(c.facing) * 1.8 - Math.sin(c.facing) * 0.9);
    const dx = behind.x - this.pos.x, dz = behind.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d > 30) this.pos.copy(behind);
    const speed = d > 1 ? Math.min(d * 3, 16) : 0;
    if (speed) {
      this.pos.x += (dx / d) * speed * dt; this.pos.z += (dz / d) * speed * dt;
      this.facing = Math.atan2(dx, dz);
    } else {
      const a = Math.atan2(c.pos.x - this.pos.x, c.pos.z - this.pos.z);
      this.facing += Math.atan2(Math.sin(a - this.facing), Math.cos(a - this.facing)) * dt * 3;
    }
    const water = t.waterLevelAt(this.pos.x, this.pos.z);
    const gy = Math.max(t.heightAt(this.pos.x, this.pos.z), this.g.colliders.platformHeight(this.pos.x, this.pos.z), water - 0.3);
    const hop = speed > 0.5 ? Math.abs(Math.sin(this.t * 12)) * 0.25 : Math.abs(Math.sin(this.t * 2)) * 0.03;
    this.m.root.position.set(this.pos.x, gy + hop, this.pos.z);
    this.m.root.rotation.y = this.facing;
    this.m.animate?.(this.t, speed);
  }
}
