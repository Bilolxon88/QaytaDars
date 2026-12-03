import * as ort from 'onnxruntime-web/wasm';
import ortWasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import createPhonemizer from '@diffusionstudio/piper-wasm/build/piper_phonemize.js';
import phonemizerWasm from '@diffusionstudio/piper-wasm/build/piper_phonemize.wasm?url';
import phonemizerData from '@diffusionstudio/piper-wasm/build/piper_phonemize.data?url';

ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { wasm: new URL(ortWasm, self.location.origin).href };

const cacheName = 'qaytadars-speech-v1';
const models = new Map();
let phonemizer;
let lines = [];
let latest;
let queue = Promise.resolve();

async function loadAsset(path) {
  const url = new URL(path, self.location.origin);
  const cache = await self.caches?.open(cacheName).catch(() => null);
  const saved = await cache?.match(url).catch(() => null);
  if (saved) return saved;
  const response = await fetch(url);
  if (!response.ok) throw new Error('Pronunciation asset unavailable');
  await cache?.put(url, response.clone()).catch(() => {});
  return response;
}

function getVoice(language) {
  if (!models.has(language)) {
    const path = '/voice/piper/' + language + '-v1';
    models.set(language, Promise.all([
      loadAsset(path + '.onnx').then(response => response.arrayBuffer()),
      loadAsset(path + '.json').then(response => response.json()),
    ]).then(async ([weights, config]) => ({
      config,
      session: await ort.InferenceSession.create(weights, { executionProviders: ['wasm'] }),
    })).catch(error => {
      models.delete(language);
      throw error;
    }));
  }
  return models.get(language);
}

function getPhonemizer() {
  phonemizer ??= createPhonemizer({
    locateFile: filename => new URL(filename.endsWith('.data') ? phonemizerData : phonemizerWasm, self.location.origin).href,
    print: value => { lines.push(JSON.parse(value)); },
    printErr: () => {},
  }).catch(error => { phonemizer = undefined; throw error; });
  return phonemizer;
}

async function synthesize(id, language, text) {
  const [{ config, session }, engine] = await Promise.all([getVoice(language), getPhonemizer()]);
  if (latest !== id) return;
  lines = [];
  engine.callMain(['--espeak_data', '/espeak-ng-data', '--language', config.espeak.voice, '--input', JSON.stringify([{ text }])]);
  const sampleRate = config.audio.sample_rate;
  const { noise_scale, length_scale, noise_w } = config.inference;
  const parts = [];
  for (const { phoneme_ids: ids } of lines) {
    if (latest !== id) return;
    if (!ids.length) continue;
    const input = new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]);
    const input_lengths = new ort.Tensor('int64', BigInt64Array.of(BigInt(ids.length)), [1]);
    const scales = new ort.Tensor('float32', Float32Array.of(noise_scale, length_scale * 1.08, noise_w), [3]);
    const { output } = await session.run({ input, input_lengths, scales });
    parts.push(new Float32Array(output.data));
  }
  if (!parts.length) throw new Error('No audio produced');
  if (latest === id) self.postMessage({ id, sampleRate, parts }, parts.map(part => part.buffer));
}

self.onmessage = ({ data: { id, text, language } }) => {
  latest = id;
  if (!text || !['en', 'ru'].includes(language)) return;
  queue = queue.then(() => latest === id && synthesize(id, language, text)).catch(() => {
    if (latest === id) self.postMessage({ id, failed: true });
  });
};
