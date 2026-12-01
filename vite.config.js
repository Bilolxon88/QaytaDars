import { defineConfig } from 'vite';
import { publicPages } from './scripts/public-pages.js';

export default defineConfig({
  plugins: [publicPages()],
  optimizeDeps: { include: ['onnxruntime-web/wasm', '@lichess-org/vosk-browser'] },
  server: { host: '127.0.0.1', proxy: { '/api': 'http://127.0.0.1:8787' } },
});
