import React, { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, Mic, Square } from 'lucide-react';
import { tutorAnswer, tutorPrompts } from '../data/tutor.js';
import { lessonSpeech } from '../data/speech.js';
import { discountValues, explainDiscount, money, readDiscount, studioExample } from '../data/spoken-math.js';
import { ListenButton, useVoice } from './voice.jsx';

const recordError = 'Ovozni tanib bo‘lmadi. Qayta urin yoki savolni yoz.';
const modes = { permission: 'Mikrofonga ruxsat kutilmoqda…', recording: 'Tinglayapman…', decoding: 'Ovoz matnga aylantirilmoqda…' };

export default function VoiceTutor({ lesson, scenario, onScenario }) {
  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState([]);
  const [mode, setMode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const job = useRef(null);
  const field = useRef(null);
  const owner = useId();
  const { start, stop, status } = useVoice();
  const samples = tutorPrompts(lesson.id);
  const activeSpeech = status?.owner === owner && status.state;

  function release(capture) {
    clearTimeout(capture.timer);
    capture.stream?.getTracks().forEach(track => track.stop());
  }

  function cancel() {
    const capture = job.current;
    if (!capture) return;
    job.current = null;
    capture.controller.abort();
    if (capture.recorder?.state === 'recording') capture.recorder.stop();
    release(capture);
  }

  useEffect(() => () => {
    cancel();
    stop(owner);
  }, []);

  function finishRecording(capture) {
    if (!capture || capture !== job.current || capture.recorder?.state !== 'recording') return;
    clearTimeout(capture.timer);
    setMode('decoding');
    capture.recorder.stop();
    release(capture);
  }

  async function record() {
    if (job.current) return;
    setError(''); setNotice('');
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError('Bu manzilda mikrofon ishlamaydi. HTTPS yoki localhost ishlat, yoxud savolni yoz.');
      return;
    }
    stop();
    const capture = { controller: new AbortController(), chunks: [] };
    job.current = capture;
    setMode('permission');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
      if (job.current !== capture) { stream.getTracks().forEach(track => track.stop()); return; }
      capture.stream = stream;
      const recorder = new MediaRecorder(stream);
      capture.recorder = recorder;
      recorder.ondataavailable = event => { if (event.data.size) capture.chunks.push(event.data); };
      recorder.onerror = () => { if (job.current === capture) { cancel(); setMode(''); setError(recordError); } };
      recorder.onstop = async () => {
        release(capture);
        if (job.current !== capture) return;
        try {
          const { transcribe } = await import('./recognition.js');
          const recording = new Blob(capture.chunks, { type: recorder.mimeType });
          const text = recording.size ? await transcribe(recording, capture.controller.signal) : '';
          if (job.current !== capture) return;
          if (!text) setError('Savolni eshitmadim. Qayta ayt yoki yoz.');
          else {
            setQuestion(text.slice(0, 360));
            setNotice('Matnni tekshir, keyin «Javob ber»ni bos.');
            field.current?.focus();
          }
        } catch { if (job.current === capture) setError(recordError); }
        finally { if (job.current === capture) { job.current = null; setMode(''); } }
      };
      recorder.start();
      setMode('recording');
      capture.timer = setTimeout(() => finishRecording(capture), 16000);
    } catch (failure) {
      if (job.current !== capture) return;
      cancel(); setMode('');
      setError(failure.name === 'NotAllowedError' ? 'Mikrofonga ruxsat berilmadi. Savolni yozishing mumkin.' : recordError);
    }
  }

  function send(text) {
    const asked = text.trim();
    if (asked.length < 3 || job.current) return;
    setError(''); setNotice('');
    const parsed = onScenario ? readDiscount(asked, scenario) : null;
    if (parsed?.error) { setError(parsed.error); return; }
    const answer = parsed ? explainDiscount(parsed) : tutorAnswer(lesson.id, asked, turns.at(-1)?.answer,
      onScenario ? explainDiscount(scenario) : lesson.example || lesson.simple);
    if (!answer) {
      setError(onScenario ? 'Bu yordamchi narx va chegirmani hisoblaydi. Narxni so‘mda, chegirmani foizda ayt.' :
        samples.length ? 'Bu savolga tayyor javob yo‘q. Darsga oid savollardan birini sinab ko‘r.' : 'Bu dars uchun erkin suhbat yo‘q. «Misol» yoki «Tushuntir» deb so‘ra.');
      return;
    }
    if (parsed) onScenario(parsed);
    const payment = parsed ? discountValues(parsed).payment : null;
    setTurns(history => [...history.slice(-2), { question: asked, answer, payment }]);
    setQuestion('');
    start(owner, answer, lessonSpeech(answer, lesson.subject), lesson.id === 'present');
  }

  return <section className="tutor-panel" aria-label="Ovozli suhbat">
    <div className="tutor-heading"><span className="tile-icon"><Mic size={20} aria-hidden="true" /></span><div><h3>{onScenario ? 'Masalangni ayt' : 'Dars haqida gaplash'}</h3><p>{onScenario ? 'Bitta narx va bitta chegirma. Ovozing qurilmada qayta ishlanadi.' : 'Mikrofon ovozi saqlanmaydi va tashqi servisga yuborilmaydi.'}</p></div></div>
    {!onScenario && <div className="tutor-samples" aria-label="Namunaviy savollar">{(samples.length ? samples.slice(0, 3) : ['Misol', 'Tushuntir']).map(sample =>
      <button className="button subtle" key={sample} type="button" disabled={!!mode} onClick={() => send(sample)}>{sample}</button>)}</div>}
    {!onScenario && turns.length > 0 && <div className="tutor-turns" aria-live="polite">{turns.map((turn, index) =>
      <article className="tutor-turn" key={index}><strong>{turn.question}</strong><p>{turn.answer}</p>
        {index === turns.length - 1 && !activeSpeech && <ListenButton text={turn.answer} label="Javobni qayta tingla" parts={lessonSpeech(turn.answer, lesson.subject)} clips={lesson.id === 'present'} />}
      </article>)}</div>}
    {!onScenario && activeSpeech && <button className="button subtle voice-button" type="button" onClick={() => stop(owner)}><Square size={16} /> Ovozni to‘xtatish</button>}
    <form className="form" onSubmit={event => { event.preventDefault(); send(question); }}>
      <label>Savoling<textarea ref={field} rows={2} maxLength={360} value={question} disabled={!!mode} onChange={event => setQuestion(event.target.value)} placeholder={onScenario ? studioExample : 'Masalan: chegirmani qanday hisoblaymiz?'} /></label>
      <div className="button-row">
        <button className="button subtle" type="button" onClick={() => {
          if (mode === 'recording') finishRecording(job.current);
          else if (mode) { cancel(); setMode(''); }
          else void record();
        }}>{mode ? <Square size={16} /> : <Mic size={17} />}{mode === 'recording' ? 'Gapirishni tugat' : mode ? 'Bekor qilish' : 'Mikrofonda ayt'}</button>
        <button className="button" disabled={!!mode || question.trim().length < 3}>Javob ber <ArrowUpRight size={16} /></button>
      </div>
    </form>
    {onScenario && <button className="button subtle studio-example" type="button" disabled={!!mode} onClick={() => send(studioExample)}>Namunani sinab ko‘r</button>}
    {onScenario && turns.length > 0 && <article className="studio-latest" aria-live="polite">
      <small>Oxirgi savol: {turns.at(-1).question}</small>
      <strong>{turns.at(-1).payment === null ? 'Izoh' : 'To‘lov: ' + money(turns.at(-1).payment) + ' so‘m'}</strong>
      <p>{turns.at(-1).answer.replace(/\d{4,}(?= so‘m)/g, value => money(Number(value)))}</p>
      {activeSpeech
        ? <button className="button subtle voice-button" type="button" onClick={() => stop(owner)}><Square size={16} /> Ovozni to‘xtatish</button>
        : <ListenButton text={turns.at(-1).answer} label="Javobni qayta tingla" />}
    </article>}
    <p className="voice-status" role="status">{modes[mode] || notice || (activeSpeech ? 'Javob ovozda o‘qilmoqda…' : status?.owner === owner ? status.error : '')}</p>
    {error && <p className="alert" role="alert">{error}</p>}
  </section>;
}
