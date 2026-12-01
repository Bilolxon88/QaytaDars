import { VoskClient } from '@lichess-org/vosk-browser';
import workerUrl from '@lichess-org/vosk-browser/dist/vosk.worker.js?url';
import wasmUrl from '@lichess-org/vosk-browser/dist/vosk.wasm?url';

let model;

function loadModel() {
  model ??= new Promise((resolve, reject) => {
    const client = new VoskClient({
      modelUrl: '/voice/vosk-uz-0.22.tar.gz', workerUrl: new URL(workerUrl, location.origin).href,
      wasmUrl: new URL(wasmUrl, location.origin).href, logLevel: -2,
    });
    const fail = () => { clearTimeout(timer); client.terminate(); reject(new Error('Speech model unavailable')); };
    const timer = setTimeout(fail, 45000);
    client.on('error', fail);
    client.on('load', ({ result }) => {
      if (!result) { fail(); return; }
      clearTimeout(timer);
      resolve(client);
    });
  }).catch(error => { model = undefined; throw error; });
  return model;
}

export const prepareRecognition = loadModel;

function recognize(recognizer, send, signal) {
  return new Promise((resolve, reject) => {
    const events = ['result', 'partialresult', 'error'];
    const finish = (error, text) => {
      clearTimeout(timeout);
      events.forEach(event => recognizer.removeEventListener(event, receive));
      signal.removeEventListener('abort', abort);
      if (error) reject(error);
      else resolve(text);
    };
    const abort = () => finish(signal.reason);
    const receive = event => event.type === 'error'
      ? finish(new Error('Recognition failed'))
      : finish(null, event.detail.result?.text ?? '');
    const timeout = setTimeout(() => finish(new Error('Recognition timed out')), 12000);
    if (signal.aborted) { abort(); return; }
    signal.addEventListener('abort', abort, { once: true });
    events.forEach(event => recognizer.addEventListener(event, receive));
    try { send(); } catch (error) { finish(error); }
  });
}

export async function transcribe(recording, signal) {
  const OfflineAudio = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const rate = 16000;
  const decoder = new OfflineAudio(1, 1, rate);
  const audio = await decoder.decodeAudioData(await recording.arrayBuffer());
  signal.throwIfAborted();
  const client = await loadModel();
  signal.throwIfAborted();
  const recognizer = new client.KaldiRecognizer(audio.sampleRate);
  try {
    const part = await recognize(recognizer, () => recognizer.acceptWaveform(audio), signal);
    const last = await recognize(recognizer, () => recognizer.retrieveFinalResult(), signal);
    return [part, last].filter(Boolean).join(' ').trim();
  } finally {
    recognizer.remove();
  }
}
