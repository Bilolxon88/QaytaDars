import * as ort from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { MAX_TOKENS, phonemize, splitSentences } from './uz-frontend.mjs';

ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { wasm: new URL(wasmUrl, self.location.origin).href };

let session;
let latest = 0;
const int64 = values => new ort.Tensor('int64', BigInt64Array.from(values, BigInt), [1, values.length]);
const float = value => new ort.Tensor('float32', Float32Array.of(value), [1]);

function* tokenize(text) {
  const { ids, stress } = phonemize(text);
  if (ids.length <= MAX_TOKENS) {
    yield { ids, stress };
    return;
  }
  const middle = Math.floor(text.length / 2);
  const space = text.lastIndexOf(' ', middle);
  const split = space > 0 ? space : middle;
  if (!split) throw new Error('Speech segment too long');
  yield* tokenize(text.slice(0, split).trim());
  yield* tokenize(text.slice(split).trim());
}

self.onmessage = async ({ data: { id, text } }) => {
  latest = id;
  if (!text) return;
  try {
    session ??= ort.InferenceSession.create(new URL('/voice/ovoz-tts-v1.onnx', self.location.origin).href, {
      executionProviders: ['wasm'],
    }).catch(error => { session = undefined; throw error; });
    const model = await session;
    const parts = [];
    for (const sentence of splitSentences(text)) {
      if (!/[\p{L}\p{N}]/u.test(sentence)) continue;
      for (const { ids, stress } of tokenize(sentence)) {
        if (latest !== id) return;
        const { audio } = await model.run({
          tokens: int64(ids), stress: int64(stress),
          voice: new ort.Tensor('int64', BigInt64Array.of(0n), [1]),
          speed: float(1), pitch_shift: float(0), pitch_range: float(1),
        });
        parts.push(new Float32Array(audio.data));
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    }
    if (latest !== id) return;
    if (!parts.some(part => part.length)) throw new Error('No audio produced');
    self.postMessage({ id, parts }, parts.map(part => part.buffer));
  } catch {
    if (latest === id) self.postMessage({ id, failed: true });
  }
};
