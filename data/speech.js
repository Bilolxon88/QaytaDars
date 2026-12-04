export const englishSubject = 'Ingliz tili';
export const russianSubject = 'Rus tili';
const languageCodes = { [englishSubject]: 'en', [russianSubject]: 'ru' };
export const lessonLanguage = subject => languageCodes[speechSubject(subject)];

const englishPhrase = /^[\da-z][\da-z\s.,!?…():;‘’'_-]*$/i;
const quotes = /«([^»]+)»|“([^”]+)”|"([^"\n]+)"/gu;
const cyrillicText = /(\p{Script=Cyrillic}+(?:[^\p{L}]*\p{Script=Cyrillic}+)*[.!?…]?)/gu;
const grammarTerms = /(\b(?:present|past|future)\s+(?:perfect(?: continuous)?|simple|continuous)\b|\b(?:irregular verbs|modal verbs|comparative adjectives|reported speech|past participle|third person|phrasal verbs?|countable nouns?|uncountable nouns?|first conditional|second conditional)\b)/gi;
const inlineEnglish = /(\b(?:much|many|yesterday|already|since|countable|uncountable|would|should|could|has|have)\b)/gi;
const latinWords = text => text.toLowerCase().match(/[a-z]+(?:[‘’'][a-z]+)*/g) ?? [];
const uzbekWords = /^(?:bu|shu|bilan|uchun|deb|degan\w*|degani|yoki|va|gap\w*|qo[‘’'](?:ida|ll)\w*|qanday|qaysi|nimaga|qachon|nima|oldin|keyin|oddiy|yangi|farq\w*|aniq\w*|tushun\w*|shakl\w*|tarjima\w*|to[‘’']g[‘’']r\w*|o[‘’']t\w*|javob\w*|masalan|(?:ishlat|bo[‘’']l|ayt|qil|ol|yoz|tur|ber)(?:ilgan|iladi|amiz|adi|asiz|gan|ing|inadi\w*|adi\w*))$/;
const englishWords = /^(?:a|an|the|of|to|i|you|he|she|it|we|they|my|your|is|am|are|have|has|had|be|does|did|do|with|from|in|on|at|for|that|this|these|those|when|where|what|which|why|how|who|can|could|must|will|than|and|or|not|as|used|use|using|been|being|was|were|went|read|go|gone|going|yesterday|already|since|never|ever|just|present|perfect|simple|past|future|continuous|participle|today)$/;

export function speechSubject(subject) {
  const value = typeof subject === 'string' ? subject.trim() : '';
  if (/\b(?:ingliz(?:cha(?:da|sida|si(?:ni)?)?)?|english)\b|английск/iu.test(value)) return englishSubject;
  if (/\b(?:rus(?:cha(?:da|sida|si(?:ni)?)?)?|russian)\b|русск/iu.test(value)) return russianSubject;
  return value;
}

export function inferLanguageSubject(topic) {
  const specified = speechSubject(topic);
  if (specified === englishSubject || specified === russianSubject) return specified;
  if (topic.search(grammarTerms) !== -1 ||
      /\b(?:much\s+(?:and|or|vs\.?|va|bilan)\s+many|fewer\s+(?:and|or|vs\.?|va|bilan)\s+less|since\s+(?:and|or|vs\.?|va|bilan)\s+for|a\s+(?:and|or|vs\.?|va|bilan)\s+an|there is\s+(?:and|or|vs\.?|va|bilan)\s+there are)\b/i.test(topic)) return englishSubject;
  return /падеж|глагол|местоимени|существительн|прилагательн|спряжени|склонени|где\s+(?:или|и|va)\s+куда/iu.test(topic)
    ? russianSubject : '';
}

function foreignEnglish(text, short = false) {
  if (!englishPhrase.test(text)) return false;
  const words = latinWords(text);
  if (!words.length || words.some(word => uzbekWords.test(word))) return false;
  const matches = words.filter(word => englishWords.test(word)).length;
  return matches >= 2 && matches * 3 >= words.length || short && words.length <= 2 && matches > 0 ||
    /^(?:what|why|where|when|how|which|who)\b/i.test(text) && matches > 0;
}

export function explanationNeedsUzbek(text) {
  const prose = text.replace(quotes, ' ')
    .replace(/(?<![\p{L}\p{N}])['‘][^'’\r\n]{1,120}['’](?![\p{L}\p{N}])/gu, ' ')
    .replace(grammarTerms, ' ')
    .replace(/\b(?:a few|a little|a lot of)\b/gi, ' ');
  const words = latinWords(prose);
  const english = words.filter(word => englishWords.test(word)).length;
  const uzbek = words.filter(word => uzbekWords.test(word)).length;
  const russian = prose.match(/\p{Script=Cyrillic}+/gu)?.length ?? 0;
  return russian >= 2 && russian > words.length || english >= 3 && english >= uzbek * 3 && english * 3 >= words.length;
}

function part(text, language = 'uz') {
  return { text: (language === 'en' ? text.replace(/_+/g, ' blank ') : text).trim(), language };
}

export function lessonSpeech(text, subject) {
  const english = speechSubject(subject) === englishSubject || speechSubject(text) === englishSubject;
  return text.split(quotes).flatMap((value, index) => {
    const trimmed = value?.trim();
    if (!trimmed) return [];
    return trimmed.split(cyrillicText).flatMap((chunk, position) => {
      if (!/[\p{L}\p{N}]/u.test(chunk)) return [];
      const quoted = index % 4 !== 0;
      const phrase = chunk.trim();
      const quotedEnglish = quoted && english && englishPhrase.test(phrase) && !latinWords(phrase).some(word => uzbekWords.test(word));
      const language = position % 2 ? 'ru'
        : quotedEnglish || ((english || quoted) && foreignEnglish(phrase)) ? 'en' : 'uz';
      if (language !== 'uz' || !english) return [part(chunk, language)];
      return chunk.split(grammarTerms).flatMap((term, position) => {
        if (position % 2) return [part(term, 'en')];
        return term.split(inlineEnglish).flatMap((word, index) =>
          /[\p{L}\p{N}]/u.test(word) ? [part(word, index % 2 ? 'en' : 'uz')] : []);
      });
    });
  });
}

export function questionSpeechParts({ prompt, options }, subject, english = {}) {
  const speakingEnglish = speechSubject(subject) === englishSubject;
  const fillEnglish = speakingEnglish && /_{2,}/.test(prompt) && !/o‘zbekcha|tarjima/i.test(prompt);
  const promptParts = speakingEnglish && english.prompt
    ? [part(prompt, 'en')] : lessonSpeech(prompt, subject);
  return [...promptParts, ...options.flatMap((option, index) => [
    part((index + 1) + '-variant.'),
    ...(speakingEnglish && english.options
      ? [part(english.readAsPast && option === 'read' ? 'red' : option, 'en')]
      : speakingEnglish && (foreignEnglish(option, true) || fillEnglish && englishPhrase.test(option) &&
        !latinWords(option).some(word => uzbekWords.test(word))) ? [part(option, 'en')] : lessonSpeech(option, subject)),
  ])];
}

export function englishClipPath(text) {
  let hash = 2166136261;
  for (const codePoint of text) hash = Math.imul(hash ^ codePoint.codePointAt(0), 16777619);
  return '/voice/present-en/' + (hash >>> 0).toString(16).padStart(8, '0') + '.wav';
}
