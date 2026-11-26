export default {
  base: './',
  build: { chunkSizeWarningLimit: 2000 },
  // AI NPC conversations: `npm run ai` starts the server on :8787
  server: { proxy: { '/api': 'http://localhost:8787' } },
};
