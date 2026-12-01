export const englishSubject = 'Ingliz tili';

const englishPhrase = /^[\da-z][\da-z\s.,!?…():;’'_-]*$/i;

function part(text, language = 'uz') {
  return { text: (language === 'en' ? text.replace(/_+/g, ' blank ') : text).trim(), language };
}

export function lessonSpeech(text, subject) {
  if (subject !== englishSubject) return [part(text)];
  return text.split(/«([^»]+)»|“([^”]+)”|"([^"\n]+)"/gu)
    .flatMap((value, index) => value?.trim() ? [part(value, index % 4 && englishPhrase.test(value.trim()) ? 'en' : 'uz')] : []);
}

export function questionSpeechParts({ prompt, options }, subject, english = {}) {
  const speakingEnglish = subject === englishSubject;
  const promptParts = speakingEnglish && english.prompt
    ? [part(prompt, 'en')] : lessonSpeech(prompt, subject);
  return [...promptParts, ...options.flatMap((option, index) => [
    part((index + 1) + '-variant.'),
    ...(speakingEnglish && english.options
      ? [part(english.readAsPast && option === 'read' ? 'red' : option, 'en')]
      : lessonSpeech(option, subject)),
  ])];
}

export function englishClipPath(text) {
  let hash = 2166136261;
  for (const codePoint of text) hash = Math.imul(hash ^ codePoint.codePointAt(0), 16777619);
  return '/voice/present-en/' + (hash >>> 0).toString(16).padStart(8, '0') + '.wav';
}
