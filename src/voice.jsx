import React, { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import VoiceWorker from './voice-worker.js?worker';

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
  const sequence = useRef(0);
  const [status, setStatus] = useState(null);

  function stop(owner, error = '') {
    const job = active.current;
    if (!job || (owner && job.owner !== owner)) return;
    active.current = null;
    clearTimeout(job.timeout);
    if (job.source) job.source.stop();
    if (job.synthesis) job.synthesis.cancel();
    worker.current?.postMessage({ id: ++sequence.current });
    setStatus(null);
    job.complete(error);
  }

  function finish(id, error = '') {
    const job = active.current;
    if (job?.id !== id) return;
    stop(job.owner, error);
    if (error) setStatus({ owner: job.owner, error });
  }

  function prepare() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    audio.current ??= new Audio();
    return audio.current.resume();
  }

  function start(owner, text, language) {
    stop();
    const id = ++sequence.current;
    let complete;
    const playing = new Promise(resolve => { complete = resolve; });
    const job = { id, owner, complete };
    active.current = job;
    setStatus({ owner, state: 'loading' });
    try {
      if (language === 'en') {
        const synthesis = window.speechSynthesis;
        const local = synthesis?.getVoices().filter(item => item.localService && /^en(?:-|_|$)/i.test(item.lang)) ?? [];
        const english = local.find(item => /^en-US$/i.test(item.lang)) || local[0];
        if (!english) {
          finish(id, 'Qurilmada inglizcha ovoz topilmadi. Qurilma sozlamalaridan inglizcha ovoz qo‘shib ko‘r.');
          return playing;
        }
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.voice = english;
        utterance.lang = english.lang;
        utterance.rate = 0.85;
        utterance.onstart = () => { if (active.current?.id === id) setStatus({ owner, state: 'playing' }); };
        utterance.onend = () => finish(id);
        utterance.onerror = () => finish(id, speechError);
        job.synthesis = synthesis;
        job.utterance = utterance;
        job.timeout = setTimeout(() => finish(id, speechError), 45000);
        synthesis.speak(utterance);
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
            const source = context.createBufferSource();
            source.buffer = buffer;
            source.connect(context.destination);
            source.onended = () => {
              current.source = null;
              finish(data.id);
            };
            source.start();
            clearTimeout(current.timeout);
            current.source = source;
            setStatus({ owner: current.owner, state: 'playing' });
          } catch { finish(data.id, speechError); }
        };
        worker.current.onerror = () => {
          worker.current?.terminate();
          worker.current = null;
          if (active.current) finish(active.current.id, speechError);
        };
      }
      job.ready = ready;
      job.timeout = setTimeout(() => finish(id, speechError), 45000);
      worker.current.postMessage({ id, text: normalize(text) });
    } catch { finish(id, speechError); }
    return playing;
  }

  useEffect(() => () => {
    clearTimeout(active.current?.timeout);
    worker.current?.terminate();
    audio.current?.close().catch(() => {});
    const synthesis = active.current?.synthesis;
    active.current = null;
    synthesis?.cancel();
  }, []);

  return <VoiceContext.Provider value={{ status, start, stop, prepare }}>{children}</VoiceContext.Provider>;
}

export function ListenButton({ text, label = 'Tingla', language }) {
  const { status, start, stop } = useContext(VoiceContext);
  const id = useId();
  const stopRef = useRef(stop);
  stopRef.current = stop;
  useEffect(() => () => stopRef.current(id), [id, text]);
  if (!text?.trim()) return null;
  const mine = status?.owner === id ? status : null;
  const playing = Boolean(mine?.state);
  return <div className="voice-control">
    <button className="button subtle voice-button" type="button" onClick={() => playing ? stop(id) : start(id, text, language)}>
      {playing ? <Square size={15} aria-hidden="true" /> : <Volume2 size={17} aria-hidden="true" />}
      {playing ? 'Ovozni to‘xtatish' : label}
    </button>
    <span className="voice-status" role="status">{mine?.state === 'loading' ? 'Ovoz tayyorlanmoqda…' : mine?.state === 'playing' ? 'O‘qilmoqda…' : mine?.error}</span>
  </div>;
}

export function EnglishPronunciation({ text }) {
  useEffect(() => { window.speechSynthesis?.getVoices(); }, []);
  const phrases = [...text.matchAll(/«([^»]+)»|“([^”]+)”/gu)].map(match => match[1] || match[2]);
  const english = [...new Set(phrases.filter(phrase => /^[a-z][a-z0-9 .,!?’'_-]*$/i.test(phrase)))];
  return <ListenButton text={english.map(phrase => phrase.replace(/_+/g, ' … ').replace(/[.!?]+$/, '') + '.').join(' ')}
    language="en" label="Inglizcha talaffuzni tingla" />;
}

export const questionSpeech = ({ prompt, options }) => [prompt, ...(options ?? []).map((option, index) =>
  (index + 1) + '-variant. ' + option)].join('\n');
