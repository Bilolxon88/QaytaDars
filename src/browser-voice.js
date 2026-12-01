import { CreateWebWorkerMLCEngine } from '@mlc-ai/web-llm';
import { cleanVoiceAnswer, voicePrompt } from '../data/voice-prompt.js';

export async function prepareBrowserVoice(onProgress, signal) {
  const adapter = await navigator.gpu?.requestAdapter();
  signal.throwIfAborted();
  if (!adapter) throw new Error('WebGPU unavailable');
  const model = adapter.features.has('shader-f16')
    ? 'Qwen3.5-2B-q4f16_1-MLC' : 'Qwen3.5-2B-q4f32_1-MLC';
  const worker = new Worker(new URL('./browser-voice-worker.js', import.meta.url), { type: 'module' });
  const aborted = new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => { worker.terminate(); reject(signal.reason); }, { once: true });
  });
  try {
    const engine = await Promise.race([aborted, CreateWebWorkerMLCEngine(worker, model, {
      initProgressCallback: ({ progress }) => { if (!signal.aborted) onProgress(Math.round(progress * 100)); },
    }, { context_window_size: 2048 })]);
    return async (turns, lesson) => {
      const result = await Promise.race([aborted, engine.chat.completions.create({
        messages: [{ role: 'system', content: voicePrompt(lesson) }, ...turns.slice(-5)],
        extra_body: { enable_thinking: false }, max_tokens: 125, temperature: 0.35, repetition_penalty: 1.08,
      })]);
      const answer = cleanVoiceAnswer(result.choices?.[0]?.message?.content);
      if (!answer) throw new Error('Empty voice reply');
      return answer;
    };
  } catch (error) {
    worker.terminate();
    throw error;
  }
}
