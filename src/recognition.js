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
    const fail = () => {
      clearTimeout(timer);
      client.terminate();
      reject(new DOMException('Speech model unavailable', 'RecognitionLoadError'));
    };
    const timer = setTimeout(fail, 120000);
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

function normalizeVolume(samples, rate) {
  const windowSize = Math.floor(rate / 50);
  const levels = [];
  for (let offset = 0; offset + windowSize <= samples.length; offset += windowSize) {
    let energy = 0;
    for (let index = offset; index < offset + windowSize; index++) energy += samples[index] ** 2;
    const level = Math.sqrt(energy / windowSize);
    if (level > 0.002) levels.push(level);
  }
  if (!levels.length) return;
  levels.sort((left, right) => left - right);
  const gain = Math.max(1, Math.min(8, 0.075 / levels[Math.floor(levels.length * 0.85)]));
  if (gain <= 1.1) return;
  for (let index = 0; index < samples.length; index++) samples[index] = Math.max(-0.98, Math.min(0.98, samples[index] * gain));
}

export async function transcribe(recording, signal, leadingSilence = 0) {
  const OfflineAudio = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const rate = 16000;
  const decoder = new OfflineAudio(1, 1, rate);
  const audio = await decoder.decodeAudioData(await recording.arrayBuffer());
  signal.throwIfAborted();
  const client = await loadModel();
  signal.throwIfAborted();
  const recognizer = new client.KaldiRecognizer(audio.sampleRate);
  try {
    const samples = audio.getChannelData(0).subarray(Math.floor(leadingSilence * audio.sampleRate / 1000));
    normalizeVolume(samples, audio.sampleRate);
    const parts = [];
    for (let offset = 0; offset < samples.length; offset += audio.sampleRate) {
      const chunk = samples.subarray(offset, offset + audio.sampleRate);
      const text = await recognize(recognizer, () => recognizer.acceptWaveformFloat(chunk, audio.sampleRate), signal);
      if (text) parts.push(text);
    }
    const final = await recognize(recognizer, () => recognizer.retrieveFinalResult(), signal);
    if (final) parts.push(final);
    return parts.join(' ').trim();
  } finally {
    recognizer.remove();
  }
}
