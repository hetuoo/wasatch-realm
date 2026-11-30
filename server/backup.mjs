// Family save backups. Every family gets a random code (12 characters, about 60 bits); the browser sends its profiles
// and saves here every few minutes, and any computer can restore them with the code. Stored on this machine only, in
// the state folder (the live service's one writable place), under a hash of the code so the code itself isn't on disk.
// Merging, never wiping: per kid, the newer save wins; a profile missing from a computer is never deleted from the
// backup; the last 3 versions of the file are kept. Wrong codes are rate-limited per address.
import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';

export const STATE = process.env.WASATCH_STATE || (process.argv.includes('--public') ? path.join(os.homedir(), '.local/share/wasatch/state') : path.join(process.cwd(), '.state'));
const DIR = path.join(STATE, 'backups');
const CODE = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
const MAX = 8 * 1024 * 1024;
const fileFor = (code) => path.join(DIR, crypto.createHash('sha256').update('wasatch-backup:' + code).digest('hex') + '.json');
const misses = new Map(); setInterval(() => misses.clear(), 3600_000);

export const readBig = (req) => new Promise((resolve, reject) => {
  const parts = []; let n = 0;
  req.on('data', (c) => { n += c.length; if (n > MAX) { req.destroy(); reject(new Error('too big')); } else parts.push(c); });
  req.on('end', () => resolve(Buffer.concat(parts).toString('utf8')));
  req.on('error', reject);
});
const json = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };
const load = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const savedAt = (s) => (s && +s.savedAt) || 0;

export async function handleBackup(req, res, url, ip) {
  if (url.pathname === '/api/backup' && req.method === 'POST') {
    let m; try { m = JSON.parse(await readBig(req)); } catch { return json(res, 413, { ok: false }); }
    if (!CODE.test(m?.code || '') || !Array.isArray(m.profiles) || typeof m.saves !== 'object') return json(res, 400, { ok: false });
    const f = fileFor(m.code), old = load(f) || { profiles: [], saves: {} };
    // merge: union of profiles (newer copy wins), newer save per kid wins
    const prof = new Map(old.profiles.map((p) => [p.id, p]));
    for (const p of m.profiles) if (p && typeof p.id === 'string' && p.id.length < 20) prof.set(p.id, p);
    const saves = { ...old.saves };
    for (const [id, s] of Object.entries(m.saves)) if (id.length < 20 && s && savedAt(s) >= savedAt(saves[id])) saves[id] = s;
    const next = { v: 1, at: Date.now(), profiles: [...prof.values()], saves, pin: m.pin || old.pin || null };
    const body = JSON.stringify(next);
    if (body.length > MAX) return json(res, 413, { ok: false });
    try {
      fs.mkdirSync(DIR, { recursive: true });
      if (fs.existsSync(f) && Date.now() - (old.rot || 0) > 6 * 3600_000) {   // keep 3 older versions, rotated at most every 6 h
        for (let i = 2; i >= 1; i--) if (fs.existsSync(`${f}.${i}`)) fs.renameSync(`${f}.${i}`, `${f}.${i + 1}`);
        fs.copyFileSync(f, `${f}.1`); next.rot = Date.now();
      } else next.rot = old.rot || Date.now();
      fs.writeFileSync(f + '.tmp', JSON.stringify(next)); fs.renameSync(f + '.tmp', f);
    } catch (e) { console.log('[backup] write failed:', e.message); return json(res, 500, { ok: false }); }
    return json(res, 200, { ok: true, at: next.at, kids: next.profiles.length });
  }
  if (url.pathname === '/api/restore' && req.method === 'POST') {
    if ((misses.get(ip) || 0) >= 10) return json(res, 429, { ok: false, why: 'Too many tries. Wait an hour and try again.' });
    let m; try { m = JSON.parse(await readBig(req)); } catch { return json(res, 400, { ok: false }); }
    const code = String(m?.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{4})(.{4})(.{4})$/, '$1-$2-$3');
    const data = CODE.test(code) ? load(fileFor(code)) : null;
    if (!data) { misses.set(ip, (misses.get(ip) || 0) + 1); return json(res, 404, { ok: false, why: 'No backup found for that code.' }); }
    return json(res, 200, { ok: true, code, data });
  }
  return false;
}
