export function recordSpeech(stream, analyser, signal, onSpeech) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const recorder = new MediaRecorder(stream);
    const samples = new Float32Array(analyser.fftSize);
    const chunks = [];
    let frame;
    let noise = 0.0025;
    let firstSpeech = null;
    let lastSpeech = 0;
    let voiceSince = null;
    const started = performance.now();

    function settle(error) {
      cancelAnimationFrame(frame);
      signal.removeEventListener('abort', abort);
      recorder.onstop = null;
      if (recorder.state !== 'inactive') recorder.stop();
      if (error) reject(error);
      else resolve(firstSpeech === null ? null : {
        recording: new Blob(chunks, { type: recorder.mimeType }),
        leadingSilence: Math.max(0, firstSpeech - started - 320),
      });
    }

    const abort = () => settle(signal.reason);
    const stop = () => {
      cancelAnimationFrame(frame);
      if (recorder.state === 'recording') recorder.stop();
    };
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    recorder.onerror = event => settle(event.error || new Error('Microphone stopped'));
    recorder.onstop = () => settle();
    signal.addEventListener('abort', abort, { once: true });

    function analyze(now) {
      analyser.getFloatTimeDomainData(samples);
      let energy = 0;
      for (const sample of samples) energy += sample * sample;
      const rms = Math.sqrt(energy / samples.length);
      const talking = firstSpeech === null ? rms > Math.max(0.0032, noise * 2.5)
        : rms > Math.max(0.0022, noise * 1.55);
      if (talking) {
        voiceSince ??= now;
        if (firstSpeech === null && now - voiceSince >= 36) {
          firstSpeech = voiceSince;
          onSpeech(stop);
        }
        if (firstSpeech !== null) lastSpeech = now;
      } else {
        voiceSince = null;
        if (firstSpeech === null) noise += (rms - noise) * 0.04;
      }
      const completed = firstSpeech === null ? now - started >= 15000
        : now - lastSpeech >= 1700 || now - firstSpeech >= 24000;
      if (completed) stop();
      else frame = requestAnimationFrame(analyze);
    }

    try {
      recorder.start();
      frame = requestAnimationFrame(analyze);
    } catch (error) {
      settle(error);
    }
  });
}
