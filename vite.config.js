import net from 'node:net';
import { spawn } from 'node:child_process';

// The game talks to /api (AI characters, Kokoro voices, Whisper). So every question can be read aloud to a child who
// can't read yet, the dev server starts that local server by itself if nothing is listening on :8787 yet.
// (`npm start` already runs it; set NO_AUTO_VOICES=1 to skip.)
function voices() {
  let child = null;
  const up = () => new Promise((res) => { const s = net.connect(8787, '127.0.0.1'); s.on('connect', () => { s.destroy(); res(true); }); s.on('error', () => res(false)); });
  return {
    name: 'wasatch-voices',
    apply: 'serve',
    async configureServer(server) {
      if (process.env.NO_AUTO_VOICES || (await up())) return;
      console.log('[voices] starting the voice and AI server (node server/ai-proxy.mjs --voices)');
      child = spawn(process.execPath, ['server/ai-proxy.mjs', '--voices'], { stdio: 'inherit' });
      const stop = () => { try { child?.kill(); } catch {} child = null; };
      server.httpServer?.on('close', stop);
      process.on('exit', stop);
    },
  };
}

export default {
  base: './',
  build: { chunkSizeWarningLimit: 2000 },
  plugins: [voices()],
  // public/voices fills up while bake-voices runs for hours: don't watch it (thousands of new files once crashed vite)
  server: { proxy: { '/api': 'http://localhost:8787', '/mp': { target: 'ws://localhost:8787', ws: true } }, watch: { ignored: ['**/public/voices/**'] } },
};
