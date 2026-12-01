import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, rename, stat, statfs, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../.runtime/voice/', import.meta.url));
const executable = join(root, 'llama-server.exe');
const archive = 'llama-cpu-b8087.zip';
const model = 'Qwen_Qwen3-4B-Instruct-2507-Q4_K_M.gguf';
const modelBytes = 2497280736;
const modelDigest = '2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e';
const marker = join(root, 'model-path.txt');

function run(program, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { stdio: 'inherit', windowsHide: true });
    child.once('error', reject);
    child.once('close', (code, signal) => code === 0 ? resolve() : reject(new Error(program + ': ' + (code ?? signal))));
  });
}

async function digest(path) {
  const sha = createHash('sha256');
  for await (const bytes of createReadStream(path)) sha.update(bytes);
  return sha.digest('hex');
}

async function download(url, target, expected) {
  const part = target + '.part';
  await run('curl.exe', ['-q', '--fail', '--location', '--proto', '=https', '--proto-redir', '=https',
    '--retry', '2', '--continue-at', '-', '--output', part, url]);
  if (await digest(part) !== expected) {
    await unlink(part);
    throw new Error('Yuklangan fayl tekshiruvdan o‘tmadi: ' + target);
  }
  await rename(part, target);
  return target;
}

try {
  if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('Bu o‘rnatuvchi Windows x64 uchun.');
  await mkdir(root, { recursive: true });
  const previous = await readFile(marker, 'utf8').then(value => value.trim(), () => '');
  const destination = resolve(process.argv[2] || (previous && dirname(previous)) || root);
  await mkdir(destination, { recursive: true });
  const modelPath = join(destination, model);
  const existing = await stat(modelPath).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  if (existing) {
    if (existing.size !== modelBytes || await digest(modelPath) !== modelDigest) {
      throw new Error('Mavjud model fayli tekshiruvdan o‘tmadi. Boshqa o‘rnatish papkasini tanlang.');
    }
  } else {
    const disk = await statfs(destination);
    const saved = await stat(modelPath + '.part').then(file => file.size, () => 0);
    if (disk.bavail * disk.bsize < modelBytes - saved + 96 * 1024 * 1024) {
      throw new Error('Diskda joy yetmaydi. Masalan, npm run voice:setup -- "D:\\QaytaDars-models" deb boshqa diskni tanlang.');
    }
  }
  if (!await stat(executable).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  })) {
    const zip = await download('https://github.com/ggml-org/llama.cpp/releases/download/b8087/llama-b8087-bin-win-cpu-x64.zip',
      join(root, archive), '83566d7c658bf1952a0055b6b13983876bf77a37489837343057f15afa9f21bd');
    await run('tar.exe', ['-xf', zip, '-C', root]);
    await unlink(zip);
  }
  if (!existing) {
    await download('https://huggingface.co/bartowski/Qwen_Qwen3-4B-Instruct-2507-GGUF/resolve/ae44f08e1392f39c0e474af10c3ff8355c8b6688/' + model,
      modelPath, modelDigest);
  }
  await writeFile(marker, modelPath + '\n', 'utf8');
  console.log('Jonli suhbat modeli tayyor. QaytaDars serverini ishga tushiring.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
