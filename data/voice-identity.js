const apostrophes = /[‘’ʻʼ']/g;
const fold = text => text.toLowerCase().replace(apostrophes, '').replace(/\s+/g, ' ').trim();
const notNames = new Set('nima kim qanday qanaqa qaysi nimaligini ayt ayting esingdami esingda yodingdami yodingda unut esla deb yoki kerak edi emasmidi men sen siz bor yoq boshqa shunchaki shu nimaedi'.split(' '));
const introduction = /\b(?:mening\s+)?ismim\s+(?:bu\s+)?([\p{L}][\p{L}‘’ʻʼ'-]{1,30})(?=$|[\s,.!?])/iu;
const preferredName = /\bmeni\s+([\p{L}][\p{L}‘’ʻʼ'-]{1,30})\s+deb\s+(?:chaqir(?:gin|ing)?|ata(?:gin|ng)?)(?=$|[\s,.!?])/iu;
const nameRecall = /^(?:(?:mening )?ismim (?:nima|kim|qanday)(?: edi)?|(?:mening )?ismim (?:esingdami|yodingdami)|(?:mening )?ismimni (?:ayt(?:ib ber)?|eslaysanmi|bilasanmi)|meni nima deb chaqirasan)$/;
const namePrompt = /\bisming(?:iz)?(?:ni)?\s+(?:nima|kim|qanday|ayt\w*|yoz\w*)\b|\bisming(?:iz)?(?:ni)?\b.*\b(?:ayta|aytib|bera olasizmi)\b|\b(?:nima|qanday) deb (?:chaqiray|atay|murojaat qilay)/;

export function rememberSpokenName(question, firstName) {
  const intent = fold(question).replace(/[.!?…]+$/u, '');
  if (/^(?:mening )?ismimni (?:unut(?:gin)?|esdan chiqar)$/.test(intent)) {
    return { firstName: '', reset: true, answer: 'Xo‘p, shu suhbatda ismingni unutdim.' };
  }
  if (nameRecall.test(intent)) {
    return { firstName, answer: firstName ? 'Isming ' + firstName + '.' : 'Bu suhbatda hali tanishmadik.' };
  }
  const match = question.match(preferredName) || question.match(introduction);
  if (!match || notNames.has(fold(match[1]))) return { firstName };
  const name = match[1][0].toUpperCase() + match[1].slice(1).replace(apostrophes, '‘');
  const rest = question.slice(match.index + match[0].length).replace(/^[\s,.!?…]+/u, '').replace(/^va\s+/i, '').trim();
  const greeting = 'Salom, ' + name + '! Tanishganimdan xursandman.';
  const reset = Boolean(firstName && fold(firstName) !== fold(name));
  if (!rest || /^(?:sen kimsan|siz kimsiz|sening isming nima|sizning ismingiz nima)[.!?]*$/i.test(rest)) {
    return { firstName: name, reset, answer: greeting + ' Men QaytaDars AI yordamchisiman.' };
  }
  return { firstName: name, reset, question: rest, greeting };
}

export function removeNamePrompt(answer, firstName) {
  if (!firstName) return answer;
  const sentences = answer.match(/[^.!?…]+[.!?…]*/gu) || [];
  const kept = sentences.filter(sentence => !namePrompt.test(fold(sentence))).join('').trim();
  return kept || 'Ismingni eslab qoldim, ' + firstName + '. Savolingni yana aytib ko‘r.';
}
