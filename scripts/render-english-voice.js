import { mkdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { catalog } from '../data/catalog.js';
import { englishClipPath, lessonSpeech, questionSpeechParts } from '../data/speech.js';

const tools = pathToFileURL(resolve('.runtime/english-tools/node_modules/kokoro-js/dist/kokoro.js'));
const { KokoroTTS } = await import(tools.href);
const lesson = catalog.find(item => item.id === 'present');
const { subject } = lesson;
const passages = [lesson.simple, lesson.detail, lesson.example, ...lesson.questions.flatMap(question => [
  question.study, question.explanation, question.retry.explanation,
])];
const parts = [
  ...passages.flatMap(text => lessonSpeech(text, subject)),
  ...lesson.questions.flatMap(question => [
    ...questionSpeechParts(question, subject, question.englishSpeech),
    ...questionSpeechParts(question.retry, subject, question.retry.englishSpeech),
  ]),
];
const phrases = new Set(parts.filter(item => item.language === 'en').map(item => item.text));
await mkdir('public/voice/present-en', { recursive: true });
const model = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8' });
for (const phrase of phrases) {
  const file = 'public' + englishClipPath(phrase);
  if (await stat(file).then(value => value.size > 44, () => false)) continue;
  const audio = await model.generate(phrase, { voice: 'af_heart', speed: 0.93 });
  await audio.save(file);
}
console.log('English audio files:', phrases.size);
