// Multiplayer: ONE shared world on one WebSocket endpoint (/mp), attached to the game server. Kids doing their school
// day and grown-ups just adventuring are all in it together; what each player can do depends on their age group.
//
//   kids (under 16)  appear under a nickname (never their real name; the same one every time, from their player id),
//                    talk with emotes and the preset PHRASES only, never receive typed text, never join voice.
//   grown (16+)      appear under their own name, can also type (only other 16+ players see it) and use proximity
//                    voice, push to talk. The server only relays WebRTC signalling between two grown players;
//                    the audio itself goes browser to browser.
//
// The age group comes from the player's profile (16+ profiles are behind the parent PIN on a family computer).
// The server is authoritative only about who is where (it clamps speed and world bounds); everything else
// (quests, items, learning) stays in each player's own save. Each player also shares a small public status
// (at school today / free adventure, Scholar level) that shows on their name tag.
import { WebSocketServer } from 'ws';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import os from 'os';

// race records survive restarts: one small JSON file in a writable state folder (the live service gets exactly this
// folder writable; WASATCH_STATE overrides it). all = all-time best per course, week = this week's best per course.
import { STATE } from './backup.mjs';   // same state folder (dev keeps its own ./.state)
const RECFILE = path.join(STATE, 'race-records.json');
const weekKey = () => Math.floor((Date.now() - 4 * 864e5) / (7 * 864e5));   // weeks start Monday 00:00 UTC
function loadRecords() {
  try { const r = JSON.parse(fs.readFileSync(RECFILE, 'utf8')); return { all: r.all || {}, week: r.week?.key === weekKey() ? r.week : { key: weekKey(), recs: {} } }; }
  catch { return { all: {}, week: { key: weekKey(), recs: {} } }; }
}
let saveT = null;
function saveRecords(R) {
  clearTimeout(saveT);
  saveT = setTimeout(() => { try { fs.mkdirSync(STATE, { recursive: true }); fs.writeFileSync(RECFILE + '.tmp', JSON.stringify(R)); fs.renameSync(RECFILE + '.tmp', RECFILE); } catch (e) { console.log('[mp] could not save race records:', e.message); } }, 1500);
}

export const EMOTES = ['wave', 'cheer', 'dance', 'sit', 'point', 'laugh', 'heart', 'thumbs'];
// preset phrases: index -> text (the client shows the same list). Kept friendly and useless for sharing personal info.
export const PHRASES = [
  'Hi!', 'Hello friend!', 'Follow me!', 'Wait for me!', 'Over here!', 'Let’s explore!', 'Good job!', 'Thank you!',
  'Want to go fishing?', 'Let’s race!', 'Let’s go to the lake!', 'Let’s climb a mountain!', 'Help!', 'Watch out!',
  'I found something cool!', 'Yes!', 'No thanks', 'Bye!', 'See you tomorrow!', 'That was fun!',
];
const ADJ = ['Brave', 'Swift', 'Clever', 'Happy', 'Mighty', 'Quiet', 'Lucky', 'Sunny', 'Bold', 'Gentle', 'Bright', 'Wild', 'Merry', 'Nimble', 'Kind', 'Daring'];
const ANIMAL = ['Fox', 'Elk', 'Owl', 'Moose', 'Hawk', 'Trout', 'Badger', 'Bison', 'Heron', 'Marmot', 'Bobcat', 'Magpie', 'Otter', 'Pika', 'Wren', 'Coyote'];
// a kid's nickname: the same every time they play (from a hash of their player id), random if there's no id
const nickname = (seed) => {
  if (!seed) return `${ADJ[crypto.randomInt(ADJ.length)]} ${ANIMAL[crypto.randomInt(ANIMAL.length)]}`;
  const h = crypto.createHash('sha256').update('wasatch-nick:' + seed).digest();
  return `${ADJ[h[0] % ADJ.length]} ${ANIMAL[h[1] % ANIMAL.length]}`;
};

const MAX_PLAYERS = 60;
const TICK_MS = 50;                      // world snapshots 20 times a second (smooth rides for passengers)
const MAX_SPEED = 130;                   // units/s (the Tacoma boosting is ~85), anything faster is a teleport
const DAY_SECONDS = 24 * 60;            // same as the game's sky.dayLength: one in-game day = 24 real minutes
const FIRE_LIFE = 120;                   // seconds a campfire burns (game/crafting.js)
const LOOK_KEYS = ['skin', 'hair', 'hairStyle', 'tunic', 'pants', 'hat', 'hatColor', 'top', 'cape', 'beard', 'eyes', 'mouth', 'build', 'height', 'boots', 'scarf', 'g_hat', 'g_outfit', 'g_back', 'g_feet', 'g_hand', 'g_pet', 'g_trail'];


// keep only small, known appearance fields (numbers / short words)
function cleanLook(o) {
  const out = {};
  if (!o || typeof o !== 'object') return out;
  for (const k of LOOK_KEYS) {
    const v = o[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    else if (typeof v === 'string' && /^[\w-]{0,24}$/.test(v)) out[k] = v;
    else if (v === null) out[k] = null;
  }
  return out;
}
// the public status on a name tag: { s: 'school' | 'free' | 'adv', lv: Scholar level }
function cleanTag(o) {
  if (!o || typeof o !== 'object') return null;
  const st = ['school', 'free', 'adv'].includes(o.s) ? o.s : null;
  const lv = Number.isInteger(o.lv) && o.lv >= 0 && o.lv < 100 ? o.lv : null;
  const dn = Number.isInteger(o.dn) && o.dn >= 0 && o.dn <= 100 ? o.dn : null, of = Number.isInteger(o.of) && o.of > 0 && o.of <= 100 ? o.of : null;
  // the quest they're on, as an id and a step number only (each game shows its own text for it: nothing typed)
  const qid = typeof o.qid === 'string' && /^[a-z0-9_]{1,24}$/.test(o.qid) ? o.qid : null;
  const qs = qid && Number.isInteger(o.qs) && o.qs >= 0 && o.qs < 40 ? o.qs : null;
  return st ? { s: st, lv, dn, of, qid, qs } : null;
}
const cleanName = (s) => String(s || '').replace(/[^\p{L}\p{N} '\-]/gu, '').trim().slice(0, 18) || 'Adventurer';

export function attachMultiplayer(server, { log = console.log } = {}) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
  const players = new Map();
  // one clock (everyone sees the same time of day) and the campfires burning right now
  const clock = { hour: 9.5, t: Date.now() };
  const hourNow = () => (clock.hour + ((Date.now() - clock.t) / 1000 / DAY_SECONDS) * 24) % 24;
  let fires = [];   // { x, z, until (ms) }
  const liveFires = () => (fires = fires.filter((f) => f.until > Date.now())).map((f) => ({ x: f.x, z: f.z, left: (f.until - Date.now()) / 1000 }));
  let nextId = 1;

  server.on('upgrade', (req, sock, head) => {
    if (!req.url.startsWith('/mp')) return;
    wss.handleUpgrade(req, sock, head, (ws) => wss.emit('connection', ws, req));
  });

  const send = (ws, m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  const broadcast = (m, except, only) => { for (const p of players.values()) if (p !== except && (!only || only(p))) send(p.ws, m); };
  const grownOnly = (p) => p.grown;
  // what everyone may know about a player (`voice` only for grown-ups looking at grown-ups)
  // trail races: one lobby per course. The first rider through the arch opens it; anyone who rides through in the next
  // few seconds joins; everyone gets the same countdown. Checkpoints and finishes go to the racers; each course keeps
  // its record (name + time) for everyone. Names here are the same public names everyone already sees on tags.
  const races = new Map(), REC = loadRecords(), LOBBY_MS = 6000;
  const weekly = () => { if (REC.week.key !== weekKey()) REC.week = { key: weekKey(), recs: {} }; return REC.week.recs; };
  const okCourse = (c) => typeof c === 'string' && /^[a-z]{1,16}$/.test(c);
  const raceSend = (r, m) => { for (const id of r.riders) { const p = players.get(id); if (p) send(p.ws, m); } };
  const raceJoin = (me, c) => {
    const now = Date.now(); let r = races.get(c);
    if (r && r.state === 'run' && now - r.go > 15 * 60000) r = null;
    if (r && r.state === 'run') return send(me.ws, { t: 'race', e: 'busy', c });
    if (!r || r.state === 'done') {
      r = { c, go: now + LOBBY_MS, riders: new Set(), done: [], state: 'lobby' };
      races.set(c, r);
      r.timer = setTimeout(() => { r.state = 'run'; raceSend(r, { t: 'race', e: 'go', c, riders: [...r.riders] }); }, LOBBY_MS);
    }
    r.riders.add(me.id); me.race = c;
    raceSend(r, { t: 'race', e: 'lobby', c, in: r.go - now, riders: [...r.riders] });
  };
  const raceLeave = (me) => {
    const r = me.race && races.get(me.race); me.race = null; if (!r) return;
    r.riders.delete(me.id);
    raceSend(r, { t: 'race', e: 'left', c: r.c, id: me.id });
    if (!r.riders.size) { clearTimeout(r.timer); r.state = 'done'; }
  };
  // tag games (game/taggame.js): anyone online can start one where they stand; it's a ring on the ground. Others walk
  // in and join, the starter kicks it off, a random player is It. The SERVER decides tags (It within reach of a
  // runner, from the positions everyone sends), so lag can't cheat anyone; no tagging straight back for 3 s.
  // 3-minute rounds; the least time spent as It wins. Messages are t: 'tg' ('tag' is name-tag status).
  const tagGames = new Map(); let tagSeq = 1;
  const tvState = new Map();   // house TVs: key -> { on, ch } (src/world/tv.js)
  const TAG = { R: 45, REACH: 2.2, BACK_MS: 3000, ROUND_MS: +process.env.TAG_ROUND_MS || 180000, COUNT_MS: +process.env.TAG_COUNT_MS || 5000, LOBBY_MS: 5 * 60000 };
  const tgSum = (G) => ({ id: G.id, host: G.host, x: G.x, z: G.z, y: G.y, r: G.r, state: G.state, players: [...G.players], it: G.it, goAt: G.goAt, endsAt: G.endsAt });
  const tgAll = (G) => broadcast({ t: 'tg', e: 'game', g: tgSum(G) });
  const tagLeave = (me) => {
    const G = me.tagGame && tagGames.get(me.tagGame); me.tagGame = null; if (!G) return;
    G.players.delete(me.id);
    if (G.host === me.id) G.host = G.players.values().next().value ?? null;
    if (!G.players.size || (G.state !== 'lobby' && G.players.size < 2)) return tagEnd(G, G.players.size ? 'Not enough players left.' : null);
    if (G.it === me.id) { const ids = [...G.players]; G.it = ids[Math.floor(Math.random() * ids.length)]; G.lastIt = null; G.lastTagAt = Date.now(); }
    tgAll(G);
  };
  const tagEnd = (G, why) => {
    clearTimeout(G.timer);
    const results = [...G.itMs.entries()].filter(([id]) => G.players.has(id)).map(([id, ms]) => ({ id, name: players.get(id)?.name || '?', ms: Math.round(ms) })).sort((a, b) => a.ms - b.ms);
    broadcast({ t: 'tg', e: 'end', id: G.id, results: G.state === 'run' ? results : [], why: why || null });
    for (const id of G.players) { const p = players.get(id); if (p) p.tagGame = null; }
    tagGames.delete(G.id);
  };
  const tagTick = (now) => {
    for (const G of tagGames.values()) {
      if (G.state === 'lobby' && now - G.made > TAG.LOBBY_MS) { tagEnd(G, 'Nobody started the tag game.'); continue; }
      if (G.state !== 'run') continue;
      if (now >= G.endsAt) { tagEnd(G); continue; }
      G.itMs.set(G.it, (G.itMs.get(G.it) || 0) + TICK_MS);
      const it = players.get(G.it);
      if (!it || now - G.lastTagAt < 800) continue;
      for (const id of G.players) {
        if (id === G.it || (id === G.lastIt && now - G.lastTagAt < TAG.BACK_MS)) continue;
        const q = players.get(id);
        if (q && Math.hypot(q.x - it.x, q.z - it.z) < TAG.REACH && Math.abs(q.y - it.y) < 3) {
          G.lastIt = G.it; G.it = id; G.lastTagAt = now;
          broadcast({ t: 'tg', e: 'tagged', id: G.id, it: id, by: G.lastIt });
          break;
        }
      }
    }
  };
  const tagMsg = (me, m) => {
    const now = Date.now();
    if (m.e === 'new') {
      if (me.tagGame || [...tagGames.values()].filter((G) => G.host === me.id).length) return;
      if (tagGames.size >= 20) return;
      const G = { id: tagSeq++, host: me.id, x: me.x, y: me.y, z: me.z, r: TAG.R, state: 'lobby', players: new Set([me.id]), itMs: new Map([[me.id, 0]]), made: now };
      tagGames.set(G.id, G); me.tagGame = G.id; tgAll(G);
    } else if (m.e === 'join') {
      const G = tagGames.get(+m.id);
      if (!G || G.state === 'count' || me.tagGame === G.id) return;
      if (Math.hypot(me.x - G.x, me.z - G.z) > G.r + 6 || Math.abs(me.y - G.y) > 60) return;
      if (me.tagGame) tagLeave(me);
      G.players.add(me.id); G.itMs.set(me.id, G.itMs.get(me.id) || 0); me.tagGame = G.id; tgAll(G);
    } else if (m.e === 'start') {
      const G = tagGames.get(me.tagGame);
      if (!G || G.host !== me.id || G.state !== 'lobby' || G.players.size < 2) return;
      G.state = 'count'; G.goAt = now + TAG.COUNT_MS; tgAll(G);
      G.timer = setTimeout(() => {
        if (!tagGames.has(G.id)) return;
        if (G.players.size < 2) return tagEnd(G, 'Not enough players.');
        const ids = [...G.players]; G.it = ids[Math.floor(Math.random() * ids.length)];
        G.state = 'run'; G.lastTagAt = Date.now(); G.lastIt = null; G.endsAt = Date.now() + TAG.ROUND_MS;
        for (const id of ids) G.itMs.set(id, 0);
        tgAll(G);
      }, TAG.COUNT_MS);
    } else if (m.e === 'leave') tagLeave(me);
  };
  const pub = (p, to) => ({ id: p.id, name: p.name, look: p.look, x: p.x, y: p.y, z: p.z, yaw: p.yaw, anim: p.anim, ride: p.ride, seat: p.seat, radio: p.radio ?? null, pk: p.pk ?? null, rdp: p.rdp || 0, rc: p.rc ?? null, tag: p.tag, grown: p.grown, voice: to?.grown && p.grown ? p.voice : false });

  wss.on('connection', (ws) => {
    let me = null;
    let msgs = 0; const rate = setInterval(() => (msgs = 0), 1000);

    ws.on('message', (raw) => {
      if (++msgs > 40) return;                       // 40 messages a second is plenty (state is 10/s)
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (!me) {
        if (m.t !== 'join') return;
        if (players.size >= MAX_PLAYERS) return send(ws, { t: 'denied', why: 'The realm is full right now. Try again soon.' });
        const grown = m.grown === true;
        me = { id: nextId++, ws, grown, name: grown ? cleanName(m.name) : nickname(String(m.nk || '').slice(0, 40)), look: cleanLook(m.look), tag: cleanTag(m.tag),
          x: +m.x || 0, y: +m.y || 0, z: +m.z || 0, yaw: 0, anim: 'idle', ride: null, seat: null, voice: grown && m.voice !== false, last: Date.now() };
        players.set(me.id, me);
        send(ws, { t: 'welcome', id: me.id, name: me.name, grown, players: [...players.values()].filter((p) => p !== me).map((p) => pub(p, me)),
          phrases: PHRASES, emotes: EMOTES, voice: grown, text: grown, hour: hourNow(), fires: liveFires(), records: REC.all, weekRecords: weekly(), tagGames: [...tagGames.values()].map(tgSum), tvs: [...tvState.entries()].map(([k, v]) => ({ k, ...v })) });
        for (const p of players.values()) if (p !== me) send(p.ws, { t: 'join', p: pub(me, p) });
        log(`[mp] +${me.name}${grown ? ' (16+)' : ''} (${players.size})`);
        return;
      }
      switch (m.t) {
        case 's': {                                   // state
          // time since their last update: by their clock (messages can arrive bunched up through the tunnel, which
          // made a fast truck look 'too fast' and get held back = stutter for passengers), but never more than 1 s
          const now = Date.now(), ts = +m.ts, sdt = (now - me.last) / 1000;
          const cdt = Number.isFinite(ts) && Number.isFinite(me.ts) ? (ts - me.ts) : 0;
          const dt = Math.min(1, Math.max(0.05, sdt, cdt));
          me.ts = Number.isFinite(ts) ? ts : null;
          const nx = +m.x, ny = +m.y, nz = +m.z;
          if (![nx, ny, nz].every(Number.isFinite)) return;
          // big jumps are fine when announced (fast travel / waystones); otherwise clamp to a plausible speed
          const d = Math.hypot(nx - me.x, nz - me.z);
          if (m.tp || d <= MAX_SPEED * dt + 2) { me.x = nx; me.y = ny; me.z = nz; }
          else { const k = (MAX_SPEED * dt + 2) / d; me.x += (nx - me.x) * k; me.z += (nz - me.z) * k; me.y = ny; }   // too fast: catch up at top speed instead of freezing
          me.x = Math.max(-4000, Math.min(4000, me.x)); me.z = Math.max(-4000, Math.min(4000, me.z));   // the 2x map is ~7,640 x 7,380
          me.yaw = +m.yaw || 0; me.anim = /^[a-z]{1,10}$/.test(m.anim) ? m.anim : 'idle';
          me.ride = /^[a-z]{1,12}$/.test(m.ride || '') ? m.ride : null;
          me.radio = Number.isInteger(m.rd) && m.rd >= 0 && m.rd < 64 ? m.rd : null;
          me.seat = Number.isInteger(m.seat) && m.seat >= 8 && m.seat < 8e6 ? m.seat : null;   // riding along: driverId * 8 + seat
          // rdp = their radio is in the parked ride (not the one they're on)
          // their parked ride (stays in everyone's world when they get out): [id, x, y, z, yaw, paint]
          const pk = Array.isArray(m.pk) && (m.pk.length === 5 || m.pk.length === 6) && /^[a-z]{1,12}$/.test(m.pk[0]) && m.pk.slice(1, 5).every((v) => Number.isFinite(+v)) ? m.pk : null;
          const pc = pk && Number.isInteger(pk[5]) && pk[5] >= 0 && pk[5] <= 0xffffff ? pk[5] : null;
          me.pk = pk ? [pk[0], ...pk.slice(1, 5).map((v, i) => +(+v).toFixed(i === 3 ? 3 : 2)), pc] : null;
          me.rdp = me.radio != null && pk && m.rdp ? 1 : 0;
          me.rc = Number.isInteger(m.rc) && m.rc >= 0 && m.rc <= 0xffffff ? m.rc : null;   // paint of the ride they're on
          me.st = Number.isFinite(+m.st) ? Math.max(-1, Math.min(1, +m.st)) : 0;          // steering
          me.last = now;
          break;
        }
        case 'look': me.look = cleanLook(m.look); broadcast({ t: 'look', id: me.id, look: me.look }, me); break;
        case 'tag': { const t = cleanTag(m.tag); if (t && JSON.stringify(t) !== JSON.stringify(me.tag)) { me.tag = t; broadcast({ t: 'tag', id: me.id, tag: t }, me); } break; }
        case 'emote': if (EMOTES.includes(m.e)) broadcast({ t: 'emote', id: me.id, e: m.e }); break;
        case 'say': {                                  // preset phrases go to everyone; typed text only from and to 16+
          if (Number.isInteger(m.i) && PHRASES[m.i]) broadcast({ t: 'say', id: me.id, text: PHRASES[m.i] });
          else if (me.grown && typeof m.text === 'string' && m.text.trim()) broadcast({ t: 'say', id: me.id, text: m.text.trim().slice(0, 120), typed: true }, null, grownOnly);
          break;
        }
        case 'fire': {                                 // a campfire someone lit near themselves: everyone sees it
          const x = +m.x, z = +m.z;
          if (![x, z].every(Number.isFinite) || Math.hypot(x - me.x, z - me.z) > 12) return;
          if ((me.fireT || 0) > Date.now() - 2000) return;
          me.fireT = Date.now();
          liveFires();
          if (fires.length >= 60) fires.shift();
          fires.push({ x, z, until: Date.now() + FIRE_LIFE * 1000 });
          broadcast({ t: 'fire', x, z, left: FIRE_LIFE }, me);
          break;
        }
        // moving the shared clock on is a grown-up thing (it changes everyone's day)
        case 'skip': if (me.grown) { clock.hour = (hourNow() + 1) % 24; clock.t = Date.now(); broadcast({ t: 'time', hour: clock.hour, skip: me.name }); } break;
        // voice: 16+ only. `voice` = joined the voice mesh (can hear and be heard); `talk` = holding push-to-talk
        case 'voice': if (me.grown) { me.voice = !!m.on; broadcast({ t: 'voice', id: me.id, on: me.voice }, me, grownOnly); } break;
        case 'talk': if (me.grown && me.voice) broadcast({ t: 'talk', id: me.id, on: !!m.on }, me, grownOnly); break;
        // teams (up to 4): invite, accept, leave; and "I finished this step" passed on to the team. No text, ever:
        // just ids and quest step numbers, so kids can team up safely.
        case 'race': {
          if (!okCourse(m.c)) break;
          if (m.e === 'join') raceJoin(me, m.c);
          else if (m.e === 'leave') raceLeave(me);
          else if (m.e === 'cp' && Number.isInteger(m.i) && m.i >= 0 && m.i < 30) { const r = races.get(m.c); if (r && r.riders.has(me.id)) raceSend(r, { t: 'race', e: 'cp', c: m.c, id: me.id, i: m.i }); }
          else if (m.e === 'fin' && Number.isFinite(m.ms) && m.ms > 3000 && m.ms < 3600000) {
            const ms = Math.round(m.ms), r = races.get(m.c);
            if (r && r.state === 'run' && r.riders.has(me.id) && !r.done.some((d) => d.id === me.id)) {
              r.done.push({ id: me.id, name: me.name, ms });
              raceSend(r, { t: 'race', e: 'fin', c: m.c, id: me.id, name: me.name, ms, place: r.done.length });
              if (r.done.length >= r.riders.size) { r.state = 'done'; for (const id of r.riders) { const p = players.get(id); if (p) p.race = null; } }
            }
            const all = REC.all, wk = weekly(); let changed = false;
            if (!all[m.c] || ms < all[m.c].ms) { all[m.c] = { name: me.name, ms }; changed = true; broadcast({ t: 'race', e: 'record', c: m.c, name: me.name, ms }); }
            if (!wk[m.c] || ms < wk[m.c].ms) { wk[m.c] = { name: me.name, ms }; changed = true; broadcast({ t: 'race', e: 'week', c: m.c, name: me.name, ms }); }
            if (changed) saveRecords(REC);
          }
          break;
        }
        case 'party': {
          const roster = (pid) => { const ids = [...players.values()].filter((p) => p.party === pid).map((p) => p.id); for (const id of ids) send(players.get(id).ws, { t: 'party', e: 'roster', members: ids }); return ids; };
          const leave = () => { const pid = me.party; if (!pid) return; me.party = null; send(ws, { t: 'party', e: 'roster', members: [] }); const left = roster(pid); if (left.length === 1) { players.get(left[0]).party = null; roster(pid); send(players.get(left[0]).ws, { t: 'party', e: 'roster', members: [] }); } };
          if (m.e === 'invite') {
            const to = players.get(+m.to);
            if (!to || to === me || (me.party && me.party === to.party)) return;
            (to.invites ||= new Map()).set(me.id, Date.now());
            send(to.ws, { t: 'party', e: 'invite', from: me.id, ...(typeof m.adv === 'string' && /^[a-z_]{1,20}$/.test(m.adv) ? { adv: m.adv } : {}) });   // adv: 'come play Dino Dig with me'
          } else if (m.e === 'accept') {
            const from = players.get(+m.from), at = me.invites?.get(+m.from);
            if (!from || !at || Date.now() - at > 120000) return;
            me.invites.delete(+m.from);
            const pid = from.party || from.id;
            if ([...players.values()].filter((p) => p.party === pid).length >= 4) return send(ws, { t: 'party', e: 'full' });
            if (me.party && me.party !== pid) leave();
            from.party = pid; me.party = pid;
            roster(pid);
          } else if (m.e === 'leave') leave();
          else if (m.e === 'work' && me.party && (m.pts === 1 || m.pts === 2)) {   // a right answer: teammates' town projects get a day of work too
            for (const p of players.values()) if (p !== me && p.party === me.party) send(p.ws, { t: 'party', e: 'work', from: me.id, pts: m.pts });
          }
          // family adventures (src/game/adventures.js): start / got / sync between teammates. Ids and small numbers only.
          else if (m.e === 'adv' && me.party && /^[a-z_]{1,20}$/.test(m.a || '') && /^[a-z]{1,10}$/.test(m.k || '') && Number.isInteger(m.i ?? 0) && Math.abs(m.i ?? 0) < 2 ** 31 && Number.isInteger(m.s ?? 0) && Math.abs(m.s ?? 0) < 2 ** 31) {
            for (const p of players.values()) if (p !== me && p.party === me.party) send(p.ws, { t: 'party', e: 'adv', from: me.id, a: m.a, k: m.k, i: m.i ?? 0, s: m.s ?? 0 });
          }
          else if (m.e === 'step' && me.party && typeof m.quest === 'string' && /^[a-z0-9_]{1,24}$/.test(m.quest) && Number.isInteger(m.step) && m.step >= 0 && m.step < 40) {
            for (const p of players.values()) if (p !== me && p.party === me.party) send(p.ws, { t: 'party', e: 'step', from: me.id, quest: m.quest, step: m.step });
          }
          break;
        }
        // toys (src/game/toys.js): bubbles, the ball, kites, frisbees, sparklers, flowers for someone. A word and some
        // numbers, to the players nearby (no text); 'gift' carries the id of who gets the flowers.
        case 'toy': {
          if (!/^(bub|ball|ballx|kick|kite|fris|spark|rope|gift)$/.test(m.k || '')) break;
          const num = (v, lim = 1e5) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < lim ? v : 0);
          const o = { t: 'toy', from: me.id, k: m.k, x: num(m.x), y: num(m.y), z: num(m.z), vx: num(m.vx), vy: num(m.vy), vz: num(m.vz), i: Math.trunc(num(m.i, 2 ** 31)), s: Math.trunc(num(m.s, 2 ** 31)) };
          const now = Date.now(); me.toyT = (me.toyT || []).filter((t) => now - t < 1000); if (me.toyT.length > 12) break; me.toyT.push(now);   // no flooding
          for (const p of players.values()) if (p !== me && Math.hypot(p.x - me.x, p.z - me.z) < 160) send(p.ws, o);
          break;
        }
        // the house TVs (src/world/tv.js): one state per TV for everyone. On is on for the whole family.
        case 'tvs': {
          const k = Math.trunc(+m.k), ch = Math.trunc(+m.ch);
          if (!Number.isFinite(k) || k < 0 || k > 1e6 || !Number.isFinite(ch) || ch < 0 || ch > 60) break;
          const yt = typeof m.yt === 'string' && /^[\w-]{11}$/.test(m.yt) ? m.yt : '', at = Number.isFinite(+m.at) ? Math.trunc(+m.at) : 0;   // YouTube: a video id + when it started
          tvState.set(k, { on: !!m.on, ch, yt, at });
          for (const p of players.values()) if (p !== me) send(p.ws, { t: 'tvs', k, on: !!m.on, ch, yt, at, from: me.id });
          break;
        }
        case 'tg': tagMsg(me, m); break;
        case 'rtc': {                                  // WebRTC signalling, between two grown players only
          if (!me.grown) return;
          const to = players.get(+m.to);
          if (to && to !== me && to.grown && JSON.stringify(m.d || '').length < 12000) send(to.ws, { t: 'rtc', from: me.id, d: m.d });
          break;
        }
      }
    });
    ws.on('close', () => {
      clearInterval(rate);
      if (!me) return;
      const pid = me.party;
      raceLeave(me);
      tagLeave(me);
      players.delete(me.id);
      broadcast({ t: 'leave', id: me.id });
      if (pid) {   // the team carries on without them (a team of one is no team)
        const ids = [...players.values()].filter((p) => p.party === pid).map((p) => p.id);
        if (ids.length === 1) players.get(ids[0]).party = null;
        for (const id of ids) send(players.get(id).ws, { t: 'party', e: 'roster', members: ids.length === 1 ? [] : ids });
      }
      log(`[mp] -${me.name} (${players.size})`);
    });
    ws.on('error', () => {});
  });

  // keep everyone's clock in step (their own game runs the sky in between)
  setInterval(() => { if (players.size) broadcast({ t: 'time', hour: hourNow() }); }, 5000);

  // snapshots: everyone's state, 20x a second. ts = the sender's own clock (seconds) when they sent it, so everyone can
  // play their motion back with the original spacing however bumpy the trip here was
  setInterval(() => {
    if (players.size >= 2) {
      const snap = JSON.stringify({ t: 'snap', p: [...players.values()].map((p) => [p.id, +p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), +p.yaw.toFixed(3), p.anim, p.ride, p.seat ?? null, p.radio ?? null, p.ts ?? null, p.pk ?? null, p.rdp || 0, p.rc ?? null, +(p.st || 0).toFixed(2)]) });
      for (const p of players.values()) if (p.ws.readyState === 1) p.ws.send(snap);
    }
    // drop silent connections (no state for 30 s)
    const now = Date.now();
    tagTick(now);
    for (const p of players.values()) if (now - p.last > 30_000) p.ws.terminate();
  }, TICK_MS);

  return { counts: () => ({ players: players.size, grown: [...players.values()].filter((p) => p.grown).length }) };
}
