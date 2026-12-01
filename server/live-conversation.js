import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { knownVoiceFact } from '../data/voice-facts.js';
import { cleanVoiceAnswer, voicePrompt } from '../data/voice-prompt.js';

export const liveModelPort = Number(process.env.QD_LIVE_MODEL_PORT || 8913);
const endpoint = 'http://127.0.0.1:' + liveModelPort;
const router = Router();
let busy = false;

export function liveConversation(findLesson) {
  router.get('/status', async (_req, res) => {
    if (process.env.VERCEL) return res.json({ ready: false, browserModel: true });
    const ready = await fetch(endpoint + '/health', { signal: AbortSignal.timeout(1800), redirect: 'error' })
      .then(response => response.ok, () => false);
    return res.json({ ready });
  });
  router.post('/turn', rateLimit({ windowMs: 60_000, limit: 18, standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (_req, res) => res.status(429).json({ error: 'Biroz kutib, gapni yana ayt.' }),
  }), async (req, res) => {
    const { turns, lessonId } = req.body ?? {};
    if (!Array.isArray(turns) || !turns.length || turns.length > 9 || turns.length % 2 === 0 || turns.some((turn, i) =>
      turn?.role !== (i % 2 ? 'assistant' : 'user') || typeof turn.content !== 'string' ||
      !turn.content.trim() || turn.content.length > 700)) {
      return res.status(400).json({ error: 'Savol to‘liq eshitilmadi. Yana bir marta ayt.' });
    }
    if (process.env.VERCEL) return res.status(503).json({ error: 'Ovozli suhbat modeli bu serverda yoqilmagan.' });
    if (busy) return res.status(429).json({ error: 'Model boshqa savolga javob beryapti. Birozdan keyin yana ayt.' });
    const controller = new AbortController();
    const cancel = () => controller.abort();
    res.once('close', cancel);
    busy = true;
    try {
      const lesson = typeof lessonId === 'string' && lessonId.length <= 90 ? await findLesson(req, lessonId) : null;
      const fact = knownVoiceFact(turns.at(-1).content);
      if (fact) return res.json({ answer: fact });
      const messages = turns.map(({ role, content }) => ({ role, content: content.trim() }));
      while (messages.length > 1 && messages.reduce((total, turn) => total + turn.content.length, 0) > 2500) messages.splice(0, 2);
      const response = await fetch(endpoint + '/v1/chat/completions', {
        method: 'POST', redirect: 'error', headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(48000)]),
        body: JSON.stringify({
          model: 'qaytadars', messages: [{ role: 'system', content: voicePrompt(lesson) }, ...messages],
          chat_template_kwargs: { enable_thinking: false }, max_tokens: 145, temperature: 0.35, top_p: 0.85, repeat_penalty: 1.08,
        }),
      });
      if (!response.ok) throw new Error('Model unavailable');
      const output = await response.json();
      const answer = cleanVoiceAnswer(output.choices?.[0]?.message?.content);
      if (!answer) return res.status(502).json({ error: 'Javob shakllanmadi. Savolni qisqaroq qilib yana ayt.' });
      return res.json({ answer });
    } catch (error) {
      if (!controller.signal.aborted) res.status(error.status === 404 ? 404 : 503).json({
        error: error.status === 404 ? 'Dars topilmadi. Jonli suhbatni bosh sahifadan ochishing mumkin.' : 'Mahalliy ovozli model javob bermadi. Birozdan keyin yana ayt.',
      });
    } finally {
      res.off('close', cancel);
      busy = false;
    }
  });
  return router;
}
