import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const backend = spawn(process.execPath, ['--env-file-if-exists=.env', fileURLToPath(new URL('../server/local.js', import.meta.url))],
  { stdio: ['inherit', 'inherit', 'inherit', 'ipc'] });
const value = name => process.argv[process.argv.indexOf(name) + 1];
const server = await createServer({ server: {
  ...(process.argv.includes('--port') && { port: Number(value('--port')) }),
  ...(process.argv.includes('--host') && { host: value('--host') }),
  strictPort: process.argv.includes('--strictPort'),
} });
async function stop() {
  if (backend.connected) backend.disconnect();
  await server.close();
}
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => { await stop(); process.exit(); });
backend.once('exit', code => { if (code) process.exit(code); });
try {
  await server.listen();
  server.printUrls();
} catch (error) {
  await stop();
  throw error;
}
