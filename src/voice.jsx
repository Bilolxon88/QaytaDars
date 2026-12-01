import React, { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import VoiceWorker from './voice-worker.js?worker';
import { englishClipPath } from '../data/speech.js';

const VoiceContext = createContext(null);
export const useVoice = () => useContext(VoiceContext);
const speechError = 'Ovoz ijro etilmadi. Qayta urinib ko‘ring yoki matnni o‘qing.';
const normalize = text => text.replace(/(?<=\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, '')
  .replace(/×/g, ' ko‘paytiruv ')
  .replace(/÷/g, ' bo‘luv ')
  .replace(/=/g, ' teng ')
  .replace(/[−–-](?=\s*\d)/g, ' minus ')
  .replace(/√(?=\s*\d)/g, ' kvadrat ildiz ');

export function VoiceProvider({ children }) {
  const worker = useRef(null);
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
    worker.current?.postMessage({ id: ++sequence.current });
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

  function playEnglish(job, text) {
    const synthesis = window.speechSynthesis;
    const voices = synthesis?.getVoices() ?? [];
    const local = voices.filter(item => item.localService && /^en(?:-|_|$)/i.test(item.lang));
    const english = local.find(item => /^en-US$/i.test(item.lang)) || local[0];
    if (!english) {
      finish(job.id, 'Yangi darslardagi inglizcha gaplar uchun qurilmada inglizcha ovoz kerak.');
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = english;
    utterance.lang = english.lang;
    utterance.rate = 0.9;
    utterance.onstart = () => { if (active.current === job) setStatus({ owner: job.owner, state: 'playing' }); };
    utterance.onend = () => finish(job.id);
    utterance.onerror = () => finish(job.id, speechError);
    job.synthesis = synthesis;
    job.utterance = utterance;
    synthesis.speak(utterance);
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
      if (language === 'en') {
        if (clips) {
          const ready = prepare();
          const context = audio.current;
          void (async () => {
            const [response] = await Promise.all([fetch(englishClipPath(text), { signal: job.controller.signal }), ready]);
            if (!response.ok) throw new Error('English audio unavailable');
            const buffer = await context.decodeAudioData(await response.arrayBuffer());
            playBuffer(job, context, buffer);
          })().catch(() => {
            if (active.current !== job) return;
            try { playEnglish(job, text); } catch { finish(id, speechError); }
          });
        } else {
          playEnglish(job, text);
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
            const gap = 2400;
            const length = data.parts.reduce((total, part) => total + part.length + gap, -gap);
            const buffer = context.createBuffer(1, length, 24000);
            let offset = 0;
            for (const part of data.parts) {
              buffer.copyToChannel(part, 0, offset);
              offset += part.length + gap;
            }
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
