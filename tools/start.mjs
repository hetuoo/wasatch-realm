// One command for everything: the game (Vite), the AI server and the Kokoro voices.
//   npm start
import { spawn } from 'node:child_process';
const procs = [
  spawn('npx', ['vite', '--host'], { stdio: 'inherit', env: { ...process.env, NO_AUTO_VOICES: '1' } }),
  spawn('node', ['server/ai-proxy.mjs', '--voices'], { stdio: 'inherit' }),
];
const stop = () => { for (const p of procs) p.kill(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
for (const p of procs) p.on('exit', (c) => { if (c) console.log('a process exited with', c); });
