const units = { nol: 0, bir: 1, ikki: 2, uch: 3, tort: 4, besh: 5, olti: 6, yetti: 7, sakkiz: 8, toqqiz: 9 };
const tens = { on: 10, yigirma: 20, ottiz: 30, qirq: 40, ellik: 50, oltmish: 60, yetmish: 70, sakson: 80, toqson: 90 };
const multipliers = { ming: 1000, million: 1000000 };

const normalize = text => text.toLowerCase().normalize('NFC')
  .replace(/[‘’ʻʼ\x60']/g, '').replace(/(?<=\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, '');
const numberWords = new Set([...Object.keys(units), ...Object.keys(tens), ...Object.keys(multipliers), 'yuz']);

function numberBefore(tokens, end) {
  const words = [];
  while (end > 0 && (numberWords.has(tokens[end - 1]) || /^\d+$/.test(tokens[end - 1]))) words.unshift(tokens[--end]);
  if (!words.length) return null;
  let total = 0;
  let group = 0;
  let lastScale = Infinity;
  let hasValue = false;
  let canAddUnit = false;
  for (const word of words) {
    if (Object.hasOwn(multipliers, word)) {
      const scale = multipliers[word];
      if (scale >= lastScale || group >= 1000) return null;
      total += (hasValue ? group : 1) * scale;
      group = 0;
      hasValue = false;
      canAddUnit = false;
      lastScale = scale;
    } else if (word === 'yuz') {
      if (group >= 10) return null;
      group = (hasValue ? group : 1) * 100;
      hasValue = false;
      canAddUnit = false;
    } else if (Object.hasOwn(tens, word)) {
      if (hasValue) return null;
      group += tens[word];
      hasValue = true;
      canAddUnit = true;
    } else {
      if (hasValue && (!canAddUnit || !Object.hasOwn(units, word))) return null;
      group += Object.hasOwn(units, word) ? units[word] : Number(word);
      hasValue = true;
      canAddUnit = false;
    }
  }
  return total + group;
}

export const studioExample = '120 ming so‘mga 25 foiz chegirma bo‘lsa, qancha to‘layman?';

export function readDiscount(question, previous) {
  const text = normalize(question);
  if (!/\b(?:foiz|protsent)\b|%/.test(text)) return null;
  const error = message => ({ error: message });
  if (/\d\s*[,./]\s*\d|\bminus\b|[-−]\s*\d|\b(?:yarim|kasr|butun|ikki marta|ketma-ket|ikkinchi|ustama|oshir)\b/.test(text))
    return error('Hozir bitta chegirma va butun sonlar bilan ishlayman. Masalan, 120 ming so‘mga 25 foiz chegirma.');
  const tokens = text.match(/\d+|[a-z]+|%/g) || [];
  const amounts = [];
  const percents = [];
  for (const [index, token] of tokens.entries()) {
    if (/^(?:som|sum)(?:ga|dan|lik|ning|ni|da)?$/.test(token)) amounts.push(numberBefore(tokens, index));
    if (/^(?:foiz|protsent)(?:ga|dan|lik|ning|ni|i)?$/.test(token) || token === '%') percents.push(numberBefore(tokens, index));
  }
  if (!percents.length) return null;
  if (!amounts.length && percents.every(value => value === null)) return null;
  if (amounts.length > 1 || percents.length > 1) return error('Bitta asl narx va bitta chegirma foizini ayt.');
  const price = amounts.length ? amounts[0] : previous?.price;
  const percent = percents[0];
  if (!Number.isInteger(price) || price < 1 || price > 1000000000)
    return error('Asl narxni ham ayt: masalan, 120 ming so‘m.');
  if (!Number.isInteger(percent) || percent < 0 || percent > 100)
    return error('Chegirma foizini 0 dan 100 gacha butun son bilan ayt.');
  if (!/\b(?:chegirma|arzon\w*|tolay\w*|tolov)\b/.test(text) && !previous && amounts.length)
    return null;
  return { price, percent };
}

export function discountValues({ price, percent }) {
  const savedUnits = price * percent;
  return { saved: savedUnits / 100, payment: (price * 100 - savedUnits) / 100 };
}

const moneyFormat = new Intl.NumberFormat('uz-UZ', { maximumFractionDigits: 2 });
export const money = value => moneyFormat.formatToParts(value)
  .map(part => part.type === 'group' ? ' ' : part.type === 'decimal' ? ',' : part.value).join('');

function spokenMoney(value) {
  const whole = Math.floor(value);
  const coins = Math.round((value - whole) * 100);
  return whole + ' so‘m' + (coins ? ' ' + coins + ' tiyin' : '');
}

export function explainDiscount(scenario) {
  const { saved, payment } = discountValues(scenario);
  return 'Chegirma ' + spokenMoney(saved) + '. Uni asl narxdan ayirsak, to‘lov ' + spokenMoney(payment) + ' bo‘ladi.';
}
