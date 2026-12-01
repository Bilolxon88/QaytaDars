export function recordSpeech(stream, analyser, signal, onSpeech) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const recorder = new MediaRecorder(stream);
    const samples = new Float32Array(analyser.fftSize);
    const chunks = [];
    let frame;
    let noise = 0.004;
    let firstSpeech = 0;
    let lastSpeech = 0;
    let loudFrames = 0;
    const started = performance.now();

    function settle(error) {
      cancelAnimationFrame(frame);
      signal.removeEventListener('abort', abort);
      recorder.onstop = null;
      if (recorder.state !== 'inactive') recorder.stop();
      if (error) reject(error);
      else resolve(firstSpeech ? new Blob(chunks, { type: recorder.mimeType }) : null);
    }

    const abort = () => settle(signal.reason);
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    recorder.onerror = event => settle(event.error || new Error('Microphone stopped'));
    recorder.onstop = () => settle();
    signal.addEventListener('abort', abort, { once: true });

    function analyze(now) {
      analyser.getFloatTimeDomainData(samples);
      let energy = 0;
      for (const sample of samples) energy += sample * sample;
      const rms = Math.sqrt(energy / samples.length);
      const talking = rms > Math.max(0.014, noise * 3.2);
      if (talking) {
        loudFrames += 1;
        if (!firstSpeech && loudFrames >= 3) {
          firstSpeech = now;
          onSpeech();
        }
        if (firstSpeech) lastSpeech = now;
      } else {
        loudFrames = 0;
        if (!firstSpeech) noise += (rms - noise) * 0.08;
      }
      const completed = firstSpeech
        ? (now - lastSpeech >= 1180 || now - firstSpeech >= 18000)
        : now - started >= 15000;
      if (completed) recorder.stop();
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
