import React, { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, AudioLines, BookOpen, CircleAlert, Headphones, Mic, Radio, Shield, Square, VolumeX } from 'lucide-react';
import { prepareRecognition, transcribe } from './recognition.js';
import { recordSpeech } from './live-input.js';
import { useVoice } from './voice.jsx';
import { tutorAnswer } from '../data/tutor.js';
import { knownVoiceFact } from '../data/voice-facts.js';
import { rememberSpokenName, removeNamePrompt } from '../data/voice-identity.js';

const states = {
  idle: 'Suhbatga tayyor',
  permission: 'Mikrofonga ruxsat kutilmoqda…',
  warming: 'Ovozni tanish modeli yuklanmoqda…',
  listening: 'Tinglayapman…',
  hearing: 'Gapiraver, tinglayapman…',
  decoding: 'Gapingni anglayapman…',
  thinking: 'Javob o‘ylayapman…',
  speaking: 'Ovozli javob beryapman…',
};

async function fetchLocal(path, options) {
  const response = await fetch('/api/voice/' + path, options);
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error || 'Ovozli suhbatga ulanib bo‘lmadi.'), { name: 'ConversationReplyError' });
  return data;
}

function Wave() {
  return <div className="live-wave" aria-hidden="true">{[13, 24, 39, 31, 53, 68, 45, 60, 34, 50, 27, 17, 10].map((height, i) =>
    <i key={i} style={{ '--bar': height, '--delay': i * -.082 + 's' }} />)}</div>;
}

function studyReply(question, lesson, previous) {
  return knownVoiceFact(question)
    || (lesson && tutorAnswer(lesson.id, question, previous, lesson.example || lesson.simple))
    || (/^salom\b/i.test(question) ? 'Salom! Men QaytaDars yordamchisiman. Tayyor darsni ochib, uning mavzusi haqida gaplashishimiz mumkin.'
      : 'Bu ovozli rejim tayyor dars mavzulari uchun. Masalan, Oy nega har xil ko‘rinadi, deb so‘ra.');
}

export default function LiveConversation({ lesson }) {
  const [state, setState] = useState('idle');
  const [mode, setMode] = useState(null);
  const [progress, setProgress] = useState(0);
  const [notice, setNotice] = useState('');
  const [turns, setTurns] = useState([]);
  const job = useRef(null);
  const owner = useId();
  const voice = useVoice();
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  const running = state !== 'idle';

  function end(update = true) {
    const session = job.current;
    job.current = null;
    if (session) {
      session.controller.abort();
      session.stream?.getTracks().forEach(track => track.stop());
      session.audio?.close().catch(() => {});
      voiceRef.current.stop(owner);
    }
    if (update) setState('idle');
  }

  useEffect(() => {
    const controller = new AbortController();
    let check;
    async function availability() {
      const result = await fetchLocal('status', { signal: controller.signal }).catch(() => null);
      if (controller.signal.aborted) return;
      const nextMode = result?.browserModel ? (navigator.gpu ? 'browser' : 'study') : result?.ready ? 'server' : '';
      setMode(nextMode);
      if (!nextMode) check = setTimeout(availability, 4000);
    }
    void availability();
    const pause = () => {
      if (document.hidden && job.current) {
        end();
        setNotice('Varaqni tark etganingda mikrofon o‘chirildi.');
      }
    };
    document.addEventListener('visibilitychange', pause);
    return () => {
      controller.abort();
      clearTimeout(check);
      document.removeEventListener('visibilitychange', pause);
      end(false);
    };
  }, []);

  async function begin() {
    if (job.current) return;
    setNotice('');
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setNotice('Mikrofon uchun sahifani HTTPS yoki localhost orqali och.');
      return;
    }
    const current = { controller: new AbortController() };
    const { signal } = current.controller;
    job.current = current;
    setTurns([]);
    setState('permission');
    let history = [];
    let firstName = '';
    let activeMode = mode;
    let browserModel;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      current.audio = new Audio();
      await Promise.all([current.audio.resume(), voice.prepare()]);
      signal.throwIfAborted();
      if (activeMode === 'browser') {
        setState('download');
        setProgress(0);
        try {
          const { prepareBrowserVoice } = await import('./browser-voice.js');
          browserModel = await prepareBrowserVoice(setProgress, signal);
        } catch {
          signal.throwIfAborted();
          activeMode = 'study';
          setMode('study');
          setNotice('Brauzer modeli ochilmadi. Darsga oid ovozli rejim ishga tushdi.');
        }
        setState('permission');
      }
      const microphone = navigator.mediaDevices.getUserMedia({ audio: {
        echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1,
      } }).then(stream => {
        if (signal.aborted) stream.getTracks().forEach(track => track.stop());
        else current.stream = stream;
        return stream;
      });
      const stream = await microphone;
      signal.throwIfAborted();
      const track = stream.getAudioTracks()[0];
      track.enabled = false;
      track.addEventListener('ended', () => {
        if (job.current !== current) return;
        end();
        setNotice('Mikrofon uzildi. Uni qayta ulab suhbatni boshlashing mumkin.');
      }, { once: true, signal });
      const analyser = current.audio.createAnalyser();
      analyser.fftSize = 1024;
      current.audio.createMediaStreamSource(stream).connect(analyser);
      setState('warming');
      await prepareRecognition();
      while (!signal.aborted) {
        track.enabled = true;
        setState('listening');
        const clip = await recordSpeech(stream, analyser, signal, () => { setNotice(''); setState('hearing'); });
        if (!clip) continue;
        track.enabled = false;
        setState('decoding');
        try {
          const question = (await transcribe(clip, signal)).slice(0, 700);
          if (!question) { setNotice('Gapingni aniq eshitmadim. Yana aytib ko‘r.'); continue; }
          setState('thinking');
          const identity = rememberSpokenName(question, firstName);
          firstName = identity.firstName;
          if (identity.reset) history = [];
          const next = [...history.slice(-8), { role: 'user', content: question }];
          const modelQuestion = identity.question || question;
          const modelTurns = identity.question ? [...next.slice(0, -1), { role: 'user', content: modelQuestion }] : next;
          let answer = identity.answer;
          if (!answer && activeMode === 'server') {
            ({ answer } = await fetchLocal('turn', {
              method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
              body: JSON.stringify({ turns: modelTurns, lessonId: lesson?.id }),
            }));
          } else if (!answer) {
            answer = knownVoiceFact(modelQuestion);
            if (!answer && browserModel) {
              try {
                answer = await browserModel.reply(modelTurns, lesson);
              } catch {
                signal.throwIfAborted();
                browserModel.close();
                browserModel = undefined;
                setMode('study');
                setNotice('Brauzer modeli javob bera olmadi. Darsga oid ovozli rejim ishga tushdi.');
              }
            }
            answer ||= studyReply(modelQuestion, lesson, history.at(-1)?.content);
          }
          signal.throwIfAborted();
          if (!identity.answer) {
            answer = removeNamePrompt(answer, firstName);
            if (identity.greeting) answer = identity.greeting + ' ' + answer;
          }
          history = [...next, { role: 'assistant', content: answer }];
          setTurns(history);
          setState('speaking');
          const error = await voice.start(owner, answer);
          if (!signal.aborted && error) setNotice('Ovoz chiqmay qoldi. Javobni «Suhbat matni» orqali ko‘rish mumkin.');
        } catch (error) {
          if (signal.aborted) break;
          setNotice(error.name === 'ConversationReplyError' ? error.message : 'Gapni qayta ayt. Hozir javob olishning imkoni bo‘lmadi.');
        }
      }
    } catch (error) {
      if (signal.aborted) return;
      end();
      setNotice(error.name === 'NotAllowedError' ? 'Mikrofondan foydalanish uchun brauzerda ruxsat ber.'
        : 'Mikrofon yoki ovoz modeli ishga tushmadi. Suhbatni yana boshlash mumkin.');
    }
  }

  const conversation = <div className="live-console" data-voice-state={state} data-voice-mode={mode || ''}>
    <div className="live-console-top"><span><AudioLines size={21} /> QaytaDars AI</span><span className="live-indicator"><i />{mode === 'study' ? 'Darsga oid rejim' : mode ? 'Ovozli rejim' : mode === null ? 'Ulanmoqda' : 'Model kutilmoqda'}</span></div>
    <div className="live-wave-field"><Wave />
      <div role="status" aria-live="polite" className="live-status">{state === 'download' ? 'AI modeli yuklanmoqda · ' + progress + '%'
        : mode === '' && !running ? 'Ovozli model hozir mavjud emas' : states[state]}</div>
    </div>
    <div className="live-console-foot">
      {notice && <p className="live-notice" role="alert"><CircleAlert size={16} /> {notice}</p>}
      {!running && mode === 'browser' && <p className="live-mode-note">Birinchi foydalanishda brauzerga AI modeli yuklanadi (1–2 GB).</p>}
      {!running && mode === 'study' && <p className="live-mode-note">Bu qurilmada erkin suhbat uchun WebGPU kerak. Tayyor darslarga oid javoblarni hozir ham tinglash mumkin.</p>}
      <div className="live-controls">
        <button type="button" className={running ? 'live-call-stop' : 'live-call-start'} disabled={!mode && !running} onClick={running ? () => end() : begin}>
          {running ? <Square size={20} /> : <Mic size={22} />}{running ? 'Suhbatni tugatish' : 'Gaplashishni boshlash'}
        </button>
        {state === 'speaking' && <button className="live-skip" aria-label="Javob ovozini o‘tkazib yuborish" type="button" onClick={() => voice.stop(owner)}><VolumeX size={21} /></button>}
      </div>
    </div>
  </div>;

  const transcript = turns.length > 0 && <details className="live-transcript">
    <summary>Suhbat matni</summary><div>{turns.map(({ role, content }, i) =>
      <p key={i}><strong>{role === 'user' ? 'Sen' : 'QaytaDars AI'}</strong>{content}</p>)}</div>
  </details>;
  if (lesson) return <div className="live-embedded">{conversation}{transcript}</div>;
  return <section className="section page live-page">
    <div className="page-heading live-heading"><div><h1>Jonli suhbat</h1><p>Salomlash, savol ber yoki biror mavzuni ovozda muhokama qil.</p></div></div>
    <div className="live-layout">
      <div>{conversation}{transcript}</div>
      <aside className="live-guide">
        <Headphones size={29} /><h2>Gapirishdan boshla.</h2>
        <p>Mikrofonni bir marta yoq. Gapdan keyin biroz jim tur. Javob tugashi bilan QaytaDars yana tinglaydi.</p>
        <ul><li><Radio size={17} /> «Salom, sen nimalarni bilasan?»</li><li><BookOpen size={17} /> «Oy nega har xil ko‘rinadi?»</li></ul>
        <p className="live-privacy"><Shield size={17} /> Suhbat tashqi servisga yuborilmaydi.</p>
        <a href="/#/ovoz/chegirma" className="simple-link">Foizni interaktiv doskada hisoblash <ArrowUpRight size={16} /></a>
      </aside>
    </div>
  </section>;
}
