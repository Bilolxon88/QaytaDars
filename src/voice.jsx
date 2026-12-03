import React, { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import VoiceWorker from './voice-worker.js?worker';
import PiperWorker from './piper-worker.js?worker';
import { englishClipPath } from '../data/speech.js';

const VoiceContext = createContext(null);
export const useVoice = () => useContext(VoiceContext);
const speechError = 'Ovoz ijro etilmadi. Qayta urinib ko‘ring yoki matnni o‘qing.';
const speechLanguages = { en: { locale: 'en-US', label: 'inglizcha' }, ru: { locale: 'ru-RU', label: 'ruscha' } };
const normalize = text => text.replace(/(?<=\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, '')
  .replace(/×/g, ' ko‘paytiruv ')
  .replace(/÷/g, ' bo‘luv ')
  .replace(/=/g, ' teng ')
  .replace(/[−–-](?=\s*\d)/g, ' minus ')
  .replace(/√(?=\s*\d)/g, ' kvadrat ildiz ');

export function VoiceProvider({ children }) {
  const worker = useRef(null);
  const piper = useRef(null);
  const audio = useRef(null);
  const active = useRef(null);
  const program = useRef(null);
  const sequence = useRef(0);
  const [status, setStatus] = useState(null);

  function stopPart(owner, error = '') {
    const job = active.current;
    if (!job || (owner && job.owner !== owner)) return;
    active.current = null;
    job.controller.abort();
    clearTimeout(job.timeout);
    if (job.source) job.source.stop();
    if (job.synthesis) job.synthesis.cancel();
    const cancellation = { id: ++sequence.current };
    if (job.foreign) piper.current?.postMessage(cancellation);
    else worker.current?.postMessage(cancellation);
    job.complete(error);
  }

  function stop(owner) {
    if (owner && program.current?.owner !== owner) return;
    program.current = null;
    stopPart(owner);
    setStatus(null);
  }

  function finish(id, error = '') {
    const job = active.current;
    if (job?.id !== id) return;
    stopPart(job.owner, error);
  }

  function prepare() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    audio.current ??= new Audio();
    return audio.current.resume();
  }

  function playBuffer(job, context, buffer) {
    if (active.current !== job) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.onended = () => {
      job.source = null;
      finish(job.id);
    };
    source.start();
    clearTimeout(job.timeout);
    job.source = source;
    setStatus({ owner: job.owner, state: 'playing' });
  }

  function playForeign(job, text, language) {
    const synthesis = window.speechSynthesis;
    const { locale, label } = speechLanguages[language];
    const missing = 'Qurilmada ' + label + ' ovoz topilmadi. Uni qurilma sozlamalaridan qo‘shish mumkin.';
    function speak(wait) {
      if (active.current !== job) return;
      const voices = synthesis?.getVoices() ?? [];
      const matching = voices.filter(item => item.localService && item.lang.toLowerCase().split(/[-_]/)[0] === language);
      const voice = matching.find(item => item.lang.toLowerCase() === locale.toLowerCase() && /natural|enhanced|premium/i.test(item.name))
        || matching.find(item => item.lang.toLowerCase() === locale.toLowerCase()) || matching[0];
      if (!voice) {
        if (wait && synthesis?.addEventListener && voices.length === 0) {
          const resume = () => {
            clearTimeout(timer);
            synthesis.removeEventListener('voiceschanged', resume);
            try { speak(false); } catch { finish(job.id, speechError); }
          };
          const timer = setTimeout(resume, 1200);
          job.controller.signal.addEventListener('abort', () => {
            clearTimeout(timer);
            synthesis.removeEventListener('voiceschanged', resume);
          }, { once: true });
          synthesis.addEventListener('voiceschanged', resume, { once: true });
          return;
        }
        finish(job.id, missing);
        return;
      }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = 0.9;
      utterance.onstart = () => { if (active.current === job) setStatus({ owner: job.owner, state: 'playing' }); };
      utterance.onend = () => finish(job.id);
      utterance.onerror = () => finish(job.id, speechError);
      job.synthesis = synthesis;
      job.utterance = utterance;
      synthesis.speak(utterance);
    }
    speak(true);
  }

  function fallbackForeign(job) {
    if (active.current !== job) return;
    try { playForeign(job, job.text, job.language); }
    catch { finish(job.id, speechError); }
  }

  function playPiper(job) {
    if (active.current !== job) return;
    job.foreign = true;
    if (!piper.current) {
      const engine = new PiperWorker();
      piper.current = engine;
      engine.onmessage = async ({ data }) => {
        const current = active.current;
        if (current?.id !== data.id) return;
        if (data.failed) { fallbackForeign(current); return; }
        try {
          await current.ready;
          if (active.current !== current) return;
          const buffer = makeSpeechBuffer(audio.current, data.parts, data.sampleRate);
          playBuffer(current, audio.current, buffer);
        } catch { fallbackForeign(current); }
      };
      engine.onerror = () => {
        engine.terminate();
        if (piper.current === engine) piper.current = null;
        if (active.current?.foreign) fallbackForeign(active.current);
      };
    }
    piper.current.postMessage({ id: job.id, text: job.text, language: job.language });
  }

  function startPart(owner, text, language, clips) {
    const id = ++sequence.current;
    let complete;
    const playing = new Promise(resolve => { complete = resolve; });
    const job = { id, owner, complete, controller: new AbortController() };
    active.current = job;
    setStatus({ owner, state: 'loading' });
    job.timeout = setTimeout(() => finish(id, speechError), 45000);
    try {
      if (speechLanguages[language]) {
        job.text = text;
        job.language = language;
        job.ready = prepare();
        job.ready.catch(() => finish(id, speechError));
        if (language === 'en' && clips) {
          const context = audio.current;
          void (async () => {
            const [response] = await Promise.all([fetch(englishClipPath(text), { signal: job.controller.signal }), job.ready]);
            if (!response.ok) throw new Error('English audio unavailable');
            const buffer = await context.decodeAudioData(await response.arrayBuffer());
            playBuffer(job, context, buffer);
          })().catch(() => {
            if (active.current !== job) return;
            try { playPiper(job); } catch { fallbackForeign(job); }
          });
        } else {
          try { playPiper(job); } catch { fallbackForeign(job); }
        }
        return playing;
      }
      const ready = prepare();
      const context = audio.current;
      ready.catch(() => finish(id, speechError));
      if (!worker.current) {
        worker.current = new VoiceWorker();
        worker.current.onmessage = async ({ data }) => {
          const current = active.current;
          if (current?.id !== data.id) return;
          if (data.failed) { finish(data.id, speechError); return; }
          try {
            await current.ready;
            if (active.current !== current) return;
            const buffer = makeSpeechBuffer(context, data.parts, 24000);
            playBuffer(current, context, buffer);
          } catch { finish(data.id, speechError); }
        };
        worker.current.onerror = () => {
          worker.current?.terminate();
          worker.current = null;
          if (active.current) finish(active.current.id, speechError);
        };
      }
      job.ready = ready;
      worker.current.postMessage({ id, text: normalize(text) });
    } catch { finish(id, speechError); }
    return playing;
  }

  async function start(owner, text, parts, clips) {
    stop();
    const current = { owner };
    program.current = current;
    let firstError = '';
    for (const part of parts ?? [{ text, language: 'uz' }]) {
      if (program.current !== current) break;
      if (!/[\p{L}\p{N}]/u.test(part.text)) continue;
      const error = await startPart(owner, part.text, part.language, clips);
      firstError ||= error;
    }
    if (program.current === current) {
      program.current = null;
      setStatus(firstError ? { owner, error: firstError } : null);
    }
    return firstError;
  }

  useEffect(() => () => {
    clearTimeout(active.current?.timeout);
    worker.current?.terminate();
    piper.current?.terminate();
    audio.current?.close().catch(() => {});
    const synthesis = active.current?.synthesis;
    active.current?.controller.abort();
    active.current?.complete('');
    program.current = null;
    active.current = null;
    synthesis?.cancel();
  }, []);

  return <VoiceContext.Provider value={{ status, start, stop, prepare }}>{children}</VoiceContext.Provider>;
}

function makeSpeechBuffer(context, parts, sampleRate) {
  const gap = Math.round(sampleRate * .12);
  const length = parts.reduce((total, part) => total + part.length + gap, -gap);
  const buffer = context.createBuffer(1, length, sampleRate);
  let offset = 0;
  for (const samples of parts) {
    buffer.copyToChannel(samples, 0, offset);
    offset += samples.length + gap;
  }
  return buffer;
}

export function ListenButton({ text, label = 'Tingla', parts, clips }) {
  const { status, start, stop } = useContext(VoiceContext);
  const id = useId();
  const stopRef = useRef(stop);
  stopRef.current = stop;
  useEffect(() => () => stopRef.current(id), [id, text]);
  if (!text?.trim()) return null;
  const mine = status?.owner === id ? status : null;
  const playing = Boolean(mine?.state);
  return <div className="voice-control">
    <button className="button subtle voice-button" type="button" onClick={() => playing ? stop(id) : start(id, text, parts, clips)}>
      {playing ? <Square size={15} aria-hidden="true" /> : <Volume2 size={17} aria-hidden="true" />}
      {playing ? 'Ovozni to‘xtatish' : label}
    </button>
    <span className="voice-status" role="status">{mine?.state === 'loading' ? 'Ovoz tayyorlanmoqda…' : mine?.state === 'playing' ? 'O‘qilmoqda…' : mine?.error}</span>
  </div>;
}

export const questionSpeech = ({ prompt, options }) => [prompt, ...(options ?? []).map((option, index) =>
  (index + 1) + '-variant. ' + option)].join('\n');
