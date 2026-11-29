// Multiplayer: two worlds on one WebSocket endpoint (/mp), attached to the game server.
//
//   school    open to everyone. Kid-safe: players appear under a generated nickname (never their real name), and
//             can only send emotes and preset phrases from a fixed list. No voice, no free text.
//   freeroam  password-protected (people the owner gave the password to). Shows chosen names, allows proximity
//             voice: the server only relays WebRTC signalling between two players who are both in this world;
//             the audio itself goes browser to browser.
//
// The server is authoritative only about who is where (it clamps speed and world bounds); everything else
// (quests, items, learning) stays in each player's own save.
import { WebSocketServer } from 'ws';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';

export const EMOTES = ['wave', 'cheer', 'dance', 'sit', 'point', 'laugh', 'heart', 'thumbs'];
// preset phrases: index -> text (the client shows the same list). Kept friendly and useless for sharing personal info.
export const PHRASES = [
  'Hi!', 'Hello friend!', 'Follow me!', 'Wait for me!', 'Over here!', 'Let’s explore!', 'Good job!', 'Thank you!',
  'Want to go fishing?', 'Let’s race!', 'Let’s go to the lake!', 'Let’s climb a mountain!', 'Help!', 'Watch out!',
  'I found something cool!', 'Yes!', 'No thanks', 'Bye!', 'See you tomorrow!', 'That was fun!',
];
const ADJ = ['Brave', 'Swift', 'Clever', 'Happy', 'Mighty', 'Quiet', 'Lucky', 'Sunny', 'Bold', 'Gentle', 'Bright', 'Wild', 'Merry', 'Nimble', 'Kind', 'Daring'];
const ANIMAL = ['Fox', 'Elk', 'Owl', 'Moose', 'Hawk', 'Trout', 'Badger', 'Bison', 'Heron', 'Marmot', 'Bobcat', 'Magpie', 'Otter', 'Pika', 'Wren', 'Coyote'];
const nickname = () => `${ADJ[crypto.randomInt(ADJ.length)]} ${ANIMAL[crypto.randomInt(ANIMAL.length)]}`;

const MAX_PER_WORLD = 40;
const TICK_MS = 100;                     // world snapshots 10 times a second
const MAX_SPEED = 120;                   // units/s (the Tacoma flat out), anything faster is a teleport
const DAY_SECONDS = 24 * 60;            // same as the game's sky.dayLength: one in-game day = 24 real minutes
const FIRE_LIFE = 120;                   // seconds a campfire burns (game/crafting.js)
const LOOK_KEYS = ['skin', 'hair', 'hairStyle', 'tunic', 'pants', 'hat', 'hatColor', 'top', 'cape', 'beard', 'eyes', 'mouth', 'build', 'height', 'boots', 'scarf'];

function freeroamPassword() {
  if (process.env.WASATCH_FREEROAM_PASS) return process.env.WASATCH_FREEROAM_PASS;
  const f = path.join(os.homedir(), '.config/wasatch/freeroam.pass');
  try { return fs.readFileSync(f, 'utf8').trim(); } catch { return null; }
}
const safeEq = (a, b) => { const A = Buffer.from(String(a)), B = Buffer.from(String(b)); return A.length === B.length && crypto.timingSafeEqual(A, B); };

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
const cleanName = (s) => String(s || '').replace(/[^\p{L}\p{N} '\-]/gu, '').trim().slice(0, 18) || 'Adventurer';

export function attachMultiplayer(server, { log = console.log } = {}) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
  const worlds = { school: new Map(), freeroam: new Map() };
  // each world has one clock (everyone sees the same time of day) and its campfires
  const clocks = { school: { hour: 9.5, t: Date.now() }, freeroam: { hour: 9.5, t: Date.now() } };
  const hourOf = (W) => { const c = clocks[W]; return (c.hour + ((Date.now() - c.t) / 1000 / DAY_SECONDS) * 24) % 24; };
  const fires = { school: [], freeroam: [] };   // { x, z, until (ms) }
  const liveFires = (W) => (fires[W] = fires[W].filter((f) => f.until > Date.now())).map((f) => ({ x: f.x, z: f.z, left: (f.until - Date.now()) / 1000 }));
  let nextId = 1;
  const joinTries = new Map();         // ip -> failed password tries (cleared every 10 min)
  setInterval(() => joinTries.clear(), 600_000);

  server.on('upgrade', (req, sock, head) => {
    if (!req.url.startsWith('/mp')) return;
    wss.handleUpgrade(req, sock, head, (ws) => wss.emit('connection', ws, req));
  });

  const send = (ws, m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  const broadcast = (world, m, except) => { for (const p of worlds[world].values()) if (p !== except) send(p.ws, m); };
  const pub = (p) => ({ id: p.id, name: p.name, look: p.look, x: p.x, y: p.y, z: p.z, yaw: p.yaw, anim: p.anim, ride: p.ride, seat: p.seat, voice: p.voice });

  wss.on('connection', (ws, req) => {
    const ip = String(req.headers['cf-connecting-ip'] || req.socket.remoteAddress || '');
    let me = null;
    let msgs = 0; const rate = setInterval(() => (msgs = 0), 1000);

    ws.on('message', (raw) => {
      if (++msgs > 40) return;                       // 40 messages a second is plenty (state is 10/s)
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (!me) {
        if (m.t !== 'join') return;
        const world = m.world === 'freeroam' ? 'freeroam' : 'school';
        if (world === 'freeroam') {
          const pass = freeroamPassword();
          if ((joinTries.get(ip) || 0) >= 8) return send(ws, { t: 'denied', why: 'Too many tries. Wait a few minutes.' });
          if (!pass || !safeEq(m.pass || '', pass)) {
            joinTries.set(ip, (joinTries.get(ip) || 0) + 1);
            return send(ws, { t: 'denied', why: pass ? 'Wrong password.' : 'The free-roam world is closed right now.' });
          }
        }
        if (worlds[world].size >= MAX_PER_WORLD) return send(ws, { t: 'denied', why: 'This world is full right now. Try again soon.' });
        me = { id: nextId++, ws, world, name: world === 'school' ? nickname() : cleanName(m.name), look: cleanLook(m.look),
          x: +m.x || 0, y: +m.y || 0, z: +m.z || 0, yaw: 0, anim: 'idle', ride: null, seat: null, voice: false, last: Date.now() };
        worlds[world].set(me.id, me);
        send(ws, { t: 'welcome', id: me.id, world, name: me.name, players: [...worlds[world].values()].filter((p) => p !== me).map(pub),
          phrases: world === 'school' ? PHRASES : null, emotes: EMOTES, voice: world === 'freeroam', hour: hourOf(world), fires: liveFires(world) });
        broadcast(world, { t: 'join', p: pub(me) }, me);
        log(`[mp] ${world}: +${me.name} (${worlds[world].size})`);
        return;
      }
      const W = me.world;
      switch (m.t) {
        case 's': {                                   // state
          const now = Date.now(), dt = Math.max(0.05, (now - me.last) / 1000);
          const nx = +m.x, ny = +m.y, nz = +m.z;
          if (![nx, ny, nz].every(Number.isFinite)) return;
          // big jumps are fine when announced (fast travel / waystones); otherwise clamp to a plausible speed
          const d = Math.hypot(nx - me.x, nz - me.z);
          if (m.tp || d <= MAX_SPEED * dt + 2) { me.x = nx; me.y = ny; me.z = nz; }
          else { const k = (MAX_SPEED * dt + 2) / d; me.x += (nx - me.x) * k; me.z += (nz - me.z) * k; me.y = ny; }   // too fast: catch up at top speed instead of freezing
          me.x = Math.max(-2000, Math.min(2000, me.x)); me.z = Math.max(-2000, Math.min(2000, me.z));
          me.yaw = +m.yaw || 0; me.anim = /^[a-z]{1,10}$/.test(m.anim) ? m.anim : 'idle';
          me.ride = /^[a-z]{1,12}$/.test(m.ride || '') ? m.ride : null;
          me.radio = Number.isInteger(m.rd) && m.rd >= 0 && m.rd < 64 ? m.rd : null;
          me.seat = Number.isInteger(m.seat) && m.seat >= 8 && m.seat < 8e6 ? m.seat : null;   // riding along: driverId * 8 + seat
          me.last = now;
          break;
        }
        case 'look': me.look = cleanLook(m.look); broadcast(W, { t: 'look', id: me.id, look: me.look }, me); break;
        case 'emote': if (EMOTES.includes(m.e)) broadcast(W, { t: 'emote', id: me.id, e: m.e }); break;
        case 'say': {                                  // school: phrase index only; freeroam: short free text too
          if (Number.isInteger(m.i) && PHRASES[m.i]) broadcast(W, { t: 'say', id: me.id, text: PHRASES[m.i] });
          else if (W === 'freeroam' && typeof m.text === 'string' && m.text.trim()) broadcast(W, { t: 'say', id: me.id, text: m.text.trim().slice(0, 120) });
          break;
        }
        case 'fire': {                                 // a campfire someone lit near themselves: everyone in the world sees it
          const x = +m.x, z = +m.z;
          if (![x, z].every(Number.isFinite) || Math.hypot(x - me.x, z - me.z) > 12) return;
          if ((me.fireT || 0) > Date.now() - 2000) return;
          me.fireT = Date.now();
          liveFires(W);
          if (fires[W].length >= 60) fires[W].shift();
          fires[W].push({ x, z, until: Date.now() + FIRE_LIFE * 1000 });
          broadcast(W, { t: 'fire', x, z, left: FIRE_LIFE }, me);
          break;
        }
        case 'skip': if (W === 'freeroam') { const c = clocks[W]; c.hour = (hourOf(W) + 1) % 24; c.t = Date.now(); broadcast(W, { t: 'time', hour: c.hour, skip: me.name }); } break;
        case 'voice': if (W === 'freeroam') { me.voice = !!m.on; broadcast(W, { t: 'voice', id: me.id, on: me.voice }, me); } break;
        case 'rtc': {                                  // WebRTC signalling, freeroam only, to one other player in the same world
          if (W !== 'freeroam') return;
          const to = worlds.freeroam.get(+m.to);
          if (to && to !== me && JSON.stringify(m.d || '').length < 12000) send(to.ws, { t: 'rtc', from: me.id, d: m.d });
          break;
        }
      }
    });
    ws.on('close', () => {
      clearInterval(rate);
      if (!me) return;
      worlds[me.world].delete(me.id);
      broadcast(me.world, { t: 'leave', id: me.id });
      log(`[mp] ${me.world}: -${me.name} (${worlds[me.world].size})`);
    });
    ws.on('error', () => {});
  });

  // keep everyone's clock in step (their own game runs the sky in between)
  setInterval(() => { for (const W of Object.keys(worlds)) if (worlds[W].size) broadcast(W, { t: 'time', hour: hourOf(W) }); }, 5000);

  // snapshots: everyone's position, 10x a second, only to players in the same world
  setInterval(() => {
    for (const W of Object.keys(worlds)) {
      const list = worlds[W];
      if (list.size < 2) continue;
      const snap = JSON.stringify({ t: 'snap', p: [...list.values()].map((p) => [p.id, +p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), +p.yaw.toFixed(3), p.anim, p.ride, p.seat ?? null, p.radio ?? null]) });
      for (const p of list.values()) if (p.ws.readyState === 1) p.ws.send(snap);
    }
    // drop silent connections (no state for 30 s)
    const now = Date.now();
    for (const W of Object.keys(worlds)) for (const p of worlds[W].values()) if (now - p.last > 30_000) p.ws.terminate();
  }, TICK_MS);

  return { counts: () => ({ school: worlds.school.size, freeroam: worlds.freeroam.size }) };
}
