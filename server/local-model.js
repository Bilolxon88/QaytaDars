import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { liveModelPort } from './live-conversation.js';

export function launchLocalModel() {
  const root = resolve('.runtime/voice');
  const executable = resolve(root, process.platform === 'win32' ? 'llama-server.exe' : 'llama-server');
  const marker = resolve(root, 'model-path.txt');
  const model = existsSync(marker) ? readFileSync(marker, 'utf8').trim()
    : resolve(root, 'Qwen_Qwen3-4B-Instruct-2507-Q4_K_M.gguf');
  if (!isAbsolute(model) || !model.endsWith('.gguf')) return;
  if (!existsSync(executable) || !existsSync(model)) return;
  const child = spawn(executable, ['--model', model, '--host', '127.0.0.1', '--port', String(liveModelPort),
    '--alias', 'qaytadars', '--ctx-size', '4096', '--parallel', '1', '--threads', '6', '--n-gpu-layers', '0',
    '--reasoning-budget', '0', '--no-webui'], { cwd: root, stdio: 'ignore', windowsHide: true });
  child.on('error', error => console.error('Ovozli model:', error.code || error.message));
  child.on('exit', code => {
    if (code) console.error('Ovozli model yakunlandi:', code);
  });
  const terminate = () => child.kill();
  process.once('exit', terminate);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { terminate(); process.exit(0); });
}
