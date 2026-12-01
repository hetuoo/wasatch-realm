// Read a kid's play log from the family backups on this server and print it in plain words (trouble spots first).
//   node tools/playlog.mjs [name] [--days N] [--all]     (--all: every line, not just trouble and highlights)
// Backups: ~/.local/share/wasatch/state/backups (the live service) or WASATCH_STATE. Sent by each computer every 3 min.
import fs from 'fs';
import path from 'path';
import os from 'os';
import { playReport, clock } from '../src/learn/playlog-report.js';
const args = process.argv.slice(2), all = args.includes('--all');
const days = +(args[args.indexOf('--days') + 1] || 0) || 7;
const name = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--days');
const DIR = path.join(process.env.WASATCH_STATE || path.join(os.homedir(), '.local/share/wasatch/state'), 'backups');
const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => /^[0-9a-f]{64}\.json$/.test(f)) : [];
let found = 0;
for (const f of files) {
  let D; try { D = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); } catch { continue; }
  for (const p of D.profiles || []) {
    if (name && !p.name?.toLowerCase().startsWith(name.toLowerCase())) continue;
    const st = D.saves?.[p.id]?.learner; if (!st) continue;
    found++;
    const S = playReport(st, { name: p.name, days });
    console.log(`\n===== ${p.name} (age ${p.age ?? '?'}, grade ${p.grade ?? '?'}) · backed up ${new Date(D.at).toLocaleString()} · ${S.length} session(s) in ${days} days`);
    if (!(st.diary || []).length) console.log('  (no play log yet: this computer is on an older version, or hasn’t backed up since)');
    for (const s of S) {
      console.log(`\n-- ${new Date(s.from).toLocaleDateString()} ${clock(s.from)}–${clock(s.to)} · ${s.mins} min`);
      for (const t of s.trouble) console.log('  ⚠ ' + t);
      for (const t of s.good) console.log('  ✔ ' + t);
      if (all) for (const l of s.lines) console.log(`    ${clock(l.t)}  ${l.warn ? '⚠ ' : ''}${l.text}`);
    }
  }
}
if (!found) console.log(name ? `No backup with a player named ${name}.` : 'No backups found.');
