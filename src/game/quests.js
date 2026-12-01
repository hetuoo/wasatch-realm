import * as THREE from 'three';
import { WINTER } from '../world/winter.js';
import { QUESTS, PLACES } from '../data/quests.js';
import { stageId } from '../learn/stage.js';
import { NPCS } from '../data/npcs.js';
import { TOWNS, PEAKS, SALTAIR } from '../world/towns.js';
import { item } from './items.js';
import { GEAR } from './gear.js';
import { on, emit } from './events.js';
import { SKILLS } from './skills.js';

export class Quests {
  constructor(game) {
    this.g = game;
    this.state = {};      // id -> { status, step, progress, stepStart }
    this.dynamic = {};    // AI-generated quests
    this.tracked = null;
    this.places = {};
    this.pickups = new Map(); // key -> mesh
    this.spawned = new Map(); // tag -> creature

    on('gather', (d) => this.bump('gather', (s) => s.item === d.item));
    on('kill', (d) => this.onKill(d));
    on('craft', (d) => this.bump('craft', (s) => (s.items ? s.items.includes(d.item) : s.item === d.item)));
    on('study', () => this.bump('study', () => true));
    on('lore', () => this.bump('lore', () => true));
    on('errand', () => this.bump('errand', () => true));
    on('trail', () => this.bump('trail', () => true));
  }

  // Age Rules: a quest can carry a `young` version (shorter lines, fewer and simpler steps) that kindergarten and 1st
  // grade players get instead; `young: { hide: true }` keeps a quest away from them until they're older.
  youngNow() { const g = this.g; return !!g && !g.adventure && ['pre', 'early'].includes(stageId(g.profile)); }
  fit(q) { return q && q.young && this.youngNow() ? { ...q, ...q.young, young: q.young, full: q } : q; }
  def(id) { return this.fit(this.dynamic[id] || QUESTS.find((q) => q.id === id)); }
  all() { return [...QUESTS, ...Object.values(this.dynamic)].map((q) => this.fit(q)).filter((q) => !q.hide); }
  status(id) { return this.state[id]?.status || null; }
  isDone(id) { return this.status(id) === 'done'; }
  active() { return Object.keys(this.state).filter((id) => this.state[id].status === 'active' && this.def(id)); }
  // a quest started in its longer version and now shown as the young one (or back) can sit past the end: the last step stands
  curStep(id) { const s = this.state[id]; const q = this.def(id); return s && q ? q.steps[Math.min(s.step, q.steps.length - 1)] : null; }

  available(npcId) {
    return this.all().filter((q) => q.giver === npcId && !this.state[q.id] && (q.requires || []).every((r) => this.isDone(r)) && (!q.season || (q.season === 'winter' && WINTER)));
  }
  activeFrom(npcId) { return this.active().map((id) => this.def(id)).filter((q) => q.giver === npcId); }

  // talk/deliver steps waiting on this NPC
  stepsFor(npcId) {
    const out = [];
    for (const id of this.active()) {
      const st = this.curStep(id);
      if (st && (st.type === 'talk' || st.type === 'deliver' || st.type === 'learn' || st.type === 'do') && st.npc === npcId) {
        out.push({ quest: this.def(id), step: st, ready: st.type !== 'deliver' || this.g.player.has(st.item, st.count) });
      }
    }
    return out;
  }

  marker(npcId) {
    const steps = this.stepsFor(npcId);
    if (steps.some((s) => s.ready)) return 'ready';
    if (this.available(npcId).length) return this.available(npcId).some((q) => q.main) ? 'main' : 'new';
    if (steps.length || this.activeFrom(npcId).length) return 'busy';
    return null;
  }

  wants(itemId) {
    return this.active().some((id) => { const s = this.curStep(id); return s && s.type === 'have' && s.item === itemId; });
  }

  // ------------------------------------------------------------ lifecycle
  start(id) {
    const q = this.def(id);
    if (!q || this.state[id]) return;
    this.state[id] = { status: 'active', step: 0, progress: 0, stepStart: performance.now() / 1000 };
    this.tracked = id;
    this.g.hud.chat(`Quest started: ${q.title}`, 'quest');
    this.g.hud.questToast('Quest started', q.title);
    this.g.hud.sfx('quest');
    emit('quest', { id, status: 'started' });
    this.onStepStart(id);
  }

  onStepStart(id) {
    const st = this.curStep(id);
    const s = this.state[id];
    s.progress = 0;
    s.stepStart = performance.now() / 1000;
    if (!st) return;
    if (st.timeLimit) this.g.hud.chat(`You have ${Math.round(st.timeLimit / 60)} minutes!`, 'warn');
    this.g.notes?.onStepStart(id, st, s);   // a note to act on / a clue to solve (learn/do/notes.js)
    this.g.rescue?.onStepStart(id, st, s);  // a lost baby animal to take home (learn/do/rescue.js)
  }

  advance(id, fromTeam = false) {
    const s = this.state[id], q = this.def(id);
    if (!s || !q) return;
    const done = q.steps[s.step];
    if (!fromTeam && done) this.g.team?.stepDone(id, s.step, done.type);   // your team on the same step does it too
    if (done?.done) this.g.guide?.say?.(done.done);   // a step can end with a line Skye says out loud (young story moments)
    s.step++;
    if (s.step >= q.steps.length) { this.complete(id); return; }
    this.onStepStart(id);
    const st = this.curStep(id);
    this.g.hud.chat(`Quest updated: ${st.text}`, 'quest');
    this.g.hud.sfx('tick');
    emit('quest', { id, status: 'step' });
  }

  complete(id) {
    const s = this.state[id], q = this.def(id), P = this.g.player;
    s.status = 'done';
    const r = q.rewards || {};
    const lines = [];
    if (r.coins) { P.add('coins', r.coins); lines.push(`${r.coins} coins`); }
    for (const [it, n] of Object.entries(r.items || {})) {
      if (!P.add(it, n)) P.bank[it] = (P.bank[it] || 0) + n; // full pack -> straight to the bank
      lines.push(`${n > 1 ? n + '× ' : ''}${item(it).name}`);
    }
    for (const [sk, xp] of Object.entries(r.xp || {})) { P.skills.add(sk, xp); lines.push(`${xp} ${SKILLS[sk]?.name || sk} XP`); }
    if (r.title) { P.flags.title = r.title; lines.push(`Title: ${r.title}`); }
    if (r.flags) Object.assign(P.flags, r.flags);
    if (r.unlock) lines.push(r.unlock);
    if (r.pet) setTimeout(() => this.g.ui.choosePet(), 1800);
    // gear for the wardrobe (game/gear.js): it goes straight on, and the 👗 button wiggles so they find the shop
    if (r.gear) {
      const W = P.wardrobe, gd = GEAR[r.gear.id];
      if (gd && (W.owned[r.gear.id] || 0) < (r.gear.tier || 1)) {
        W.owned[r.gear.id] = r.gear.tier || 1; W.wear(r.gear.id);
        lines.push(`${gd.icon} ${gd.name}`);
        setTimeout(() => { this.g.style?.apply(); document.querySelector('#inv .wdbtn')?.classList.add('wiggle'); if (this.youngNow()) this.g.guide?.say(`${gd.say || gd.name} Tap 👗 for more!`, { now: true }); }, 1500);
      }
    }
    // tidy leftover quest items
    for (const sl of P.slots) if (sl && item(sl.id).quest && !this.stillNeeds(sl.id)) sl.n = 0;
    P.slots = P.slots.map((sl) => (sl && sl.n > 0 ? sl : null));
    if (this.tracked === id) this.tracked = this.active()[0] || null;
    this.g.hud.questComplete(q.title, lines);
    this.g.hud.sfx('fanfare');
    emit('quest', { id, status: 'done' });
    emit('inventory', {});
  }

  stillNeeds(itemId) {
    return this.active().some((id) => {
      const q = this.def(id);
      return q.steps.slice(this.state[id].step).some((st) => st.item === itemId || st.give === itemId);
    }) || itemId === 'shard' && this.active().some((id) => this.def(id).main);
  }

  // ------------------------------------------------------------ progress from events
  bump(type, match, n = 1) {
    for (const id of this.active()) {
      const st = this.curStep(id), s = this.state[id];
      if (!st || st.type !== type || !match(st)) continue;
      s.progress += n;
      if (s.progress >= st.count) this.advance(id);
      else this.g.hud.chat(`${st.text}: ${s.progress}/${st.count}`, 'quest');
    }
  }

  onKill(d) {
    for (const id of this.active()) {
      const st = this.curStep(id), s = this.state[id];
      if (!st || st.type !== 'kill') continue;
      const ok = st.tag ? d.tag === st.tag : st.creatures ? st.creatures.includes(d.creature) : st.creature === d.creature;
      if (!ok) continue;
      if (st.give) {
        this.g.player.add(st.give, 1);
        this.g.hud.chat(st.give === 'shard' ? 'Among the shattered glass you find a humming shard.' : `You find: ${item(st.give).name}.`, 'quest');
      }
      if (st.tag) this.spawned.delete(st.tag);
      s.progress++;
      if (s.progress >= (st.count || 1)) this.advance(id);
      else this.g.hud.chat(`${st.text}: ${s.progress}/${st.count}`, 'quest');
    }
  }

  // talking to an NPC who a step is waiting on
  runTalkStep(questId) {
    const st = this.curStep(questId);
    const P = this.g.player;
    if (!st) return false;
    if (st.type === 'deliver') {
      if (!P.has(st.item, st.count)) return false;
      P.remove(st.item, st.count);
    }
    if (st.give) for (const [it, n] of Object.entries(st.give)) P.add(it, n);
    this.advance(questId);
    return true;
  }

  // ------------------------------------------------------------ places
  place(id) {
    if (this.places[id]) return this.places[id];
    const p = PLACES[id];
    const t = this.g.terrain;
    let pos = null;
    if (!p) return null;
    if (p.kind === 'peak') { const pk = PEAKS.find((k) => k.name === p.name); pos = { x: pk.x + 4, z: pk.z + 3, r: 35 }; }
    else if (p.kind === 'saltair') pos = { x: SALTAIR.x + (p.offset?.[0] || 0), z: SALTAIR.z + (p.offset?.[1] || 0), r: 20 };
    else if (p.kind === 'll') { const w = t.latLonToWorld(p.lat, p.lon); pos = { x: w.x, z: w.z, r: p.r || 14 }; }   // a real place by its coordinates
    else if (p.kind === 'town') { const tw = TOWNS.find((k) => k.name === p.name); pos = { x: tw.x + (p.offset?.[0] || 0), z: tw.z + (p.offset?.[1] || 0), r: 12 }; }
    else if (p.kind === 'bench') {
      // walk uphill from the town until we reach the old shoreline elevation
      const tw = TOWNS.find((k) => k.name === p.town);
      let best = { x: tw.x + 80, z: tw.z };
      for (let a = -0.6; a <= 0.6; a += 0.1) {
        for (let d = tw.r; d < 500; d += 3) {
          const x = tw.x + Math.cos(a) * d, z = tw.z + Math.sin(a) * d;
          if (t.yToM(t.heightAt(x, z)) >= p.meters) {
            if (!best.d || d < best.d) best = { x, z, d };
            break;
          }
        }
      }
      pos = { x: best.x, z: best.z, r: 18 };
    }
    // a glowing pickup must sit on open, dry ground: step out in a spiral until it does
    if (p.kind === 'll' || p.kind === 'town') {
      const C = this.g.colliders, wet = (x, z) => { const i = Math.round(t.gx(x)), j = Math.round(t.gz(z)); return t.water?.[j * t.N + i] > 0; };
      const steep = (x, z) => Math.abs(t.heightAt(x + 2, z) - t.heightAt(x - 2, z)) + Math.abs(t.heightAt(x, z + 2) - t.heightAt(x, z - 2)) > 3.2;   // somewhere a kid can stand
      const bad = (x, z) => { const y = t.heightAt(x, z); return wet(x, z) || steep(x, z) || C?.blocks(x, y + 0.5, z, y); };
      if (bad(pos.x, pos.z)) {
        search: for (let d = 2; d < 70; d += 2) for (let a = 0; a < 6.28; a += 0.4) {
          const x = pos.x + Math.cos(a) * d, z = pos.z + Math.sin(a) * d;
          if (!bad(x, z)) { pos.x = x; pos.z = z; break search; }
        }
      }
    }
    pos.y = t.heightAt(pos.x, pos.z);
    this.places[id] = pos;
    return pos;
  }

  // ------------------------------------------------------------ per-frame
  update(dt, time) {
    const g = this.g, P = g.player, p = g.controller.pos;
    const now = performance.now() / 1000;
    const wantPickups = new Set();
    for (const id of this.active()) {
      const st = this.curStep(id), s = this.state[id];
      if (!st) continue;
      if (st.timeLimit && now - s.stepStart > st.timeLimit) {
        g.hud.chat(this.def(id).failText || 'You ran out of time!', 'warn');
        for (const sl of P.slots) if (sl && st.item && sl.id === st.item) sl.n = 0;
        P.slots = P.slots.map((sl) => (sl && sl.n > 0 ? sl : null));
        emit('inventory', {});
        s.step = st.failTo ?? 0;
        this.onStepStart(id);
        continue;
      }
      if (st.type === 'visit') {
        const pl = this.place(st.place);
        if (Math.hypot(pl.x - p.x, pl.z - p.z) < (st.r || pl.r)) { emit('visit', { place: st.place }); this.advance(id); }
      } else if (st.type === 'have') {
        if (P.has(st.item)) this.advance(id);
      } else if (st.type === 'wait') {
        // waiting on something growing in real time (the garden): done when it's ready
        const f = P.flags[st.flag];
        if (f?.ready && Date.now() >= f.ready) { this.g.hud.chat(st.doneText || 'It’s ready!', 'quest'); this.advance(id); }
      } else if (st.type === 'gather' && st.item && P.has(st.item, st.count || 1)) {
        // gathering counts what's in your pack, however it got there (picked, bought, found, already had it)
        this.advance(id);
      } else if (st.type === 'level') {
        if (P.skills.level(st.skill) >= st.lvl) this.advance(id);
      } else if (st.type === 'pathlevel') {
        if (g.learner && g.learner.pathLevel(st.subject) >= st.lvl) this.advance(id);
      } else if (st.type === 'pickup') {
        wantPickups.add(id + ':' + s.step);
        this.ensurePickup(id + ':' + s.step, this.place(st.place), st);
      } else if (st.type === 'kill' && st.spawn) {
        const pl = this.place(st.spawn);
        const live = this.spawned.get(st.tag);
        const near = Math.hypot(pl.x - p.x, pl.z - p.z) < 140;
        if (!live && near) {
          const c = g.creatures.spawn(st.creature, pl.x, pl.z, { tag: st.tag });
          this.spawned.set(st.tag, c);
          if (st.creature === 'leviathan') { g.hud.showBanner('The Bonneville Leviathan', 'The lake remembers'); g.hud.sfx('boss'); }
          else g.hud.chat(c.def.spawnLine || 'The air turns cold and wet. Something rises from the stone...', 'warn');
        } else if (live && !near && live.alive) {
          g.creatures.remove(live); this.spawned.delete(st.tag);
        }
      }
    }
    // pickups: remove stale, animate live
    for (const [key, m] of this.pickups) {
      if (!wantPickups.has(key)) { g.scene.remove(m); this.pickups.delete(key); continue; }
      m.rotation.y = time * 1.5;
      m.position.y = m.userData.baseY + Math.sin(time * 2) * 0.25;
    }
  }

  ensurePickup(key, pl, st) {
    if (this.pickups.has(key)) return;
    const g = this.g;
    const grp = new THREE.Group();
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), new THREE.MeshLambertMaterial({ color: 0x9fe8ff, emissive: 0x3fb8e8, emissiveIntensity: 1.2, flatShading: true }));
    crystal.scale.y = 1.6;
    grp.add(crystal);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 40, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 20;
    grp.add(beam);
    const light = new THREE.PointLight(0x7fe8ff, 6, 14, 1.5);
    grp.add(light);
    const y = g.terrain.heightAt(pl.x, pl.z) + 1.2;
    grp.position.set(pl.x, y, pl.z);
    grp.userData = { baseY: y, key, st };
    g.scene.add(grp);
    this.pickups.set(key, grp);
  }

  candidates(px, pz, out) {
    for (const [key, m] of this.pickups) {
      const d = Math.hypot(m.position.x - px, m.position.z - pz);
      if (d > 3) continue;
      const [id] = key.split(':');
      const st = m.userData.st;
      out.push({ d: d - 2, label: st.label || 'Take it', run: () => {
        if (!this.g.player.add(st.item, 1)) { this.g.hud.chat('Your pack is full.', 'warn'); return; }
        this.g.hud.chat(`You take the ${item(st.item).name.toLowerCase()}.`, 'quest');
        this.g.particles.burst(m.position.clone(), 0x9fe8ff, 20);
        this.g.hud.sfx('get');
        this.advance(id);
      } });
    }
  }

  // ------------------------------------------------------------ objective for HUD
  // position of a quest's current step (for waypoints and for Skye's suggestions)
  objectiveFor(id) {
    const st = this.curStep(id);
    if (!st) return null;
    if (st.place) return this.place(st.place);
    if (st.spawn) return this.place(st.spawn);
    if (st.npc) return this.g.npcs.positionOf(st.npc);
    return null;
  }

  objective() {
    const gd = this.g.guide?.objective();
    if (gd) return gd;
    let id = this.tracked && this.state[this.tracked]?.status === 'active' ? this.tracked : this.active()[0];
    if (!id) return null;
    this.tracked = id;
    const q = this.def(id), st = this.curStep(id), s = this.state[id];
    if (!st) return null;
    let text = st.text || '';
    if (st.type === 'gather' && st.item && st.count > 1) text += ` (${Math.min(st.count, Math.max(s.progress, this.g.player.count(st.item)))}/${st.count})`;
    else if (['gather', 'craft', 'kill', 'study', 'lore', 'errand'].includes(st.type) && st.count > 1) text += ` (${s.progress}/${st.count})`;
    if (st.type === 'deliver') text += ` (${Math.min(this.g.player.count(st.item), st.count)}/${st.count})`;
    const steps = this.g.guide?.planSteps?.(id) || null;
    let timer = null;
    if (st.timeLimit) timer = Math.max(0, st.timeLimit - (performance.now() / 1000 - s.stepStart));
    let pos = null;
    if (st.type === 'lore' && this.g.world) {
      const p = this.g.controller.pos;
      const s2 = this.g.world.stones.filter((x) => !this.g.learner.s.codex.includes(x.passage.id)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      if (s2) pos = { x: s2.x, z: s2.z, y: this.g.terrain.heightAt(s2.x, s2.z), r: 3 };
    } else if (st.type === 'errand' && this.g.world) {
      const p = this.g.controller.pos;
      const b = this.g.crafting.stations.filter((x) => x.type === 'board').sort((a, c) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(c.x - p.x, c.z - p.z))[0];
      if (b) pos = { x: b.x, z: b.z, y: this.g.terrain.heightAt(b.x, b.z), r: 3 };
    } else if (st.place) pos = this.place(st.place);
    else if (st.spawn) pos = this.place(st.spawn);
    else if (st.npc) pos = this.g.npcs.positionOf(st.npc);
    return { id, title: q.title, text, pos, timer, main: !!q.main, steps };
  }

  journal() {
    return this.all().filter((q) => this.state[q.id]).map((q) => {
      const s = this.state[q.id];
      return { q, done: s.status === 'done', steps: q.steps.map((st, i) => ({ text: st.text, done: s.status === 'done' || i < s.step, current: s.status !== 'done' && i === s.step })) };
    }).sort((a, b) => a.done - b.done);
  }

  // ------------------------------------------------------------ AI-generated quests
  addDynamic(def) {
    this.dynamic[def.id] = def;
    this.start(def.id);
  }

  toJSON() { return { state: this.state, dynamic: this.dynamic, tracked: this.tracked }; }
  load(o) {
    if (!o) return;
    this.state = o.state || {};
    this.dynamic = o.dynamic || {};
    this.tracked = o.tracked || null;
    const now = performance.now() / 1000;
    for (const s of Object.values(this.state)) s.stepStart = now;
  }
}

export const NPC_BY_ID = Object.fromEntries(NPCS.map((n) => [n.id, n]));
