import { hasModelInCache, MLCEngine } from '@mlc-ai/web-llm';
import { cleanVoiceAnswer } from '../data/voice-prompt.js';

const guidance = 'You are QaytaDars AI for school students. Explain safely in simple Uzbek even if the question is in another language. Put English and Russian example phrases in «...» and explain them in Uzbek. If unclear, ask briefly. Do not ask for private details.';

export async function prepareBrowserVoice(onProgress, signal, allowDownload) {
  const adapter = await navigator.gpu?.requestAdapter();
  signal.throwIfAborted();
  if (!adapter) throw new Error('WebGPU unavailable');
  const model = adapter.features.has('shader-f16')
    ? 'Qwen3.5-2B-q4f16_1-MLC' : 'Qwen3.5-2B-q4f32_1-MLC';
  const cached = await hasModelInCache(model).catch(() => false);
  signal.throwIfAborted();
  if (!cached && !allowDownload()) return null;
  onProgress(0, cached);
  let closed = false;
  const engine = new MLCEngine({
    initProgressCallback: ({ progress }) => { if (!closed) onProgress(Math.round(progress * 100), cached); },
  });
  const close = () => {
    if (closed) return;
    closed = true;
    engine.interruptGenerate();
    void engine.unload().catch(() => {});
  };
  const aborted = new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => { close(); reject(signal.reason); }, { once: true });
  });
  let loadTimer;
  const loadExpired = new Promise((_resolve, reject) => {
    loadTimer = setTimeout(() => reject(new Error('Browser model download timed out')), 360000);
  });
  try {
    await Promise.race([aborted, loadExpired, engine.reload(model)]);
    async function reply(turns, lesson) {
      const messages = turns.slice(-3).map(turn => ({ ...turn, content: turn.content.slice(0, 260) }));
      const last = messages.at(-1);
      const question = last.content.trim();
      const mark = /\b(?:nima|nega|nimaga|qayer\w*|qanday|qancha|necha|kim)\b/i.test(question) ? '?' : '.';
      last.content = (question[0].toUpperCase() + question.slice(1)).replace(/[.?!]*$/, mark) + ' Qisqa o‘zbekcha javob yoz.';
      const system = lesson ? guidance + ' Dars: ' + lesson.title.slice(0, 80) + '.' : guidance;
      const result = await Promise.race([aborted, engine.chat.completions.create({
        messages: [{ role: 'system', content: system }, ...messages],
        extra_body: { enable_thinking: false }, max_tokens: 80, temperature: 0.2,
      })]);
      const answer = cleanVoiceAnswer(result.choices?.[0]?.message?.content);
      if (!answer) throw new Error('Empty voice reply');
      return answer;
    }
    return { close, reply };
  } catch (error) {
    close();
    throw error;
  } finally {
    clearTimeout(loadTimer);
  }
}
