import { MLCEngine } from '@mlc-ai/web-llm';
import { cleanVoiceAnswer } from '../data/voice-prompt.js';

const guidance = 'Sen QaytaDars AI. Qisqa, maktabga mos o‘zbekcha javob ber. Shaxsiy ma’lumot so‘rama va xavfli yo‘l-yo‘riq berma.';

export async function prepareBrowserVoice(onProgress, signal) {
  const adapter = await navigator.gpu?.requestAdapter();
  signal.throwIfAborted();
  if (!adapter) throw new Error('WebGPU unavailable');
  const model = adapter.features.has('shader-f16')
    ? 'Qwen3.5-2B-q4f16_1-MLC' : 'Qwen3.5-2B-q4f32_1-MLC';
  let closed = false;
  const engine = new MLCEngine({
    initProgressCallback: ({ progress }) => { if (!closed) onProgress(Math.round(progress * 100)); },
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
      const prefix = lesson ? guidance + ' Dars: ' + lesson.title.slice(0, 80) + '.' : guidance;
      messages[0].content = prefix + '\n\n' + messages[0].content;
      const result = await Promise.race([aborted, engine.chat.completions.create({
        messages, extra_body: { enable_thinking: false }, max_tokens: 80,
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
