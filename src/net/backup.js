// Family save backups (server/backup.mjs): every profile and save on this computer goes to the family's backup on
// the game server every few minutes; any computer can restore them with the family code (parent dashboard).

const CODE_KEY = 'wasatch-family-code', AT_KEY = 'wasatch-backup-at', PIN_KEY = 'wasatch-parent-pin';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // no 0/O or 1/I
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

export function familyCode() {
  let c = ls.get(CODE_KEY);
  if (!c) {
    const r = crypto.getRandomValues(new Uint8Array(12));
    c = [...r].map((x) => ABC[x % 32]).join('').replace(/^(.{4})(.{4})(.{4})$/, '$1-$2-$3');
    ls.set(CODE_KEY, c);
  }
  return c;
}
export const lastBackup = () => +(ls.get(AT_KEY) || 0);

export async function backupNow(profiles) {
  if (!profiles.list.length) return { ok: false, why: 'nothing to back up yet' };
  const saves = {};
  for (const p of profiles.list) { const s = profiles.readSave(p.id); if (s) saves[p.id] = s; }
  let pin = null; try { pin = JSON.parse(ls.get(PIN_KEY)); } catch { pin = ls.get(PIN_KEY); }
  try {
    const r = await fetch('./api/backup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: familyCode(), profiles: profiles.list, saves, pin }) });
    const j = await r.json();
    if (j.ok) ls.set(AT_KEY, String(Date.now()));
    return j;
  } catch { return { ok: false, why: 'the game server isn’t reachable right now' }; }
}

// restore onto this computer: kids it doesn't have are added; a kid it has gets the backup only if the backup is newer
export async function restore(profiles, code) {
  let j;
  try { const r = await fetch('./api/restore', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) }); j = await r.json(); }
  catch { return { ok: false, why: 'The game server isn’t reachable right now.' }; }
  if (!j.ok) return j;
  const D = j.data, added = [], updated = [];
  for (const p of D.profiles || []) {
    const mine = profiles.get(p.id), bs = D.saves?.[p.id], ms = profiles.readSave(p.id);
    if (!mine) { profiles.list.push(p); added.push(p.name); if (bs) profiles.writeSave(p.id, bs, true); continue; }
    if (bs && (+bs.savedAt || 0) > (+ms?.savedAt || 0)) { profiles.update(p); profiles.writeSave(p.id, bs, true); updated.push(p.name); }
  }
  profiles.persist();
  ls.set(CODE_KEY, j.code);                      // this computer now backs up to the same family
  if (!ls.get(PIN_KEY) && D.pin) ls.set(PIN_KEY, JSON.stringify(D.pin));   // same format as profiles.setPin
  return { ok: true, added, updated };
}

// automatic: a few seconds after the game starts, then every 3 minutes (only when something was saved since)
export function autoBackup(profiles) {
  let sent = 0;
  const tick = async () => { const dirty = Math.max(0, ...profiles.list.map((p) => +profiles.readSave(p.id)?.savedAt || 0)); if (dirty > sent) { const r = await backupNow(profiles); if (r.ok) sent = Date.now(); } };
  setTimeout(tick, 8000); setInterval(tick, 180_000);
}
