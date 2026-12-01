const facts = [
  [
    question => /^(?:salom|assalomu alaykum|va alaykum assalom|sen kimsan|sening isming nima|nimalarni bilasan)[!.?]*$/.test(question),
    'Salom! Men QaytaDars yordamchisiman. Xohlasang, darsni ovozda tushuntirib beraman. Qaysi mavzuni ko‘rib chiqamiz?',
  ],
  [
    question => /^(?:rahmat|raxmat|katta rahmat|zor rahmat)[!.?]*$/.test(question),
    'Arzimaydi! Yana savoling bo‘lsa, aytaver.',
  ],
  [
    question => /\boy(?:ning)?\b/.test(question) && asksCause.test(question) &&
      /\bfaza|shakl.*ozgar|har xil (?:\w+ ){0,2}korin|turlicha korin/.test(question),
    'Quyosh Oyning bir yarmini yoritadi. Oy Yer atrofida aylanganda shu yoritilgan qismning Yerdan ko‘rinadigan ulushi o‘zgaradi.',
  ],
  [
    question => /\bosmon\b/.test(question) && /\b(?:kok|moviy)\b/.test(question) && asksCause.test(question),
    'Quyosh nuri atmosferaga kirganda havo molekulalari ko‘k nurni qizil nurga qaraganda kuchliroq sochadi. Shu sabab ko‘k nur osmonning turli tomonlaridan ko‘zimizga keladi.',
  ],
  [
    question => /\bfasl(?:lar|larning)?\b/.test(question) && /almash|ozgar/.test(question) && asksCause.test(question),
    'Yerning o‘qi qiya. Yer Quyosh atrofida aylanganda har bir yarimsharga tushadigan nur burchagi va kun uzunligi o‘zgaradi, shuning uchun fasllar almashadi.',
  ],
  [
    question => /\bqalam\b/.test(question) && /\bsuv/.test(question) && /singan|sinish|qiyshay|egil/.test(question),
    'Qalamdan kelgan yorug‘lik suvdan havoga o‘tganda yo‘nalishini o‘zgartiradi. Ko‘zimiz nurni to‘g‘ri chiziq bo‘ylab kelgandek qabul qilgani uchun qalamning suvdagi qismi siljigandek ko‘rinadi.',
  ],
];

const asksCause = /\b(?:nega|nimaga|nima uchun|sababi)\b/;

export function knownVoiceFact(question) {
  const normalized = question.toLowerCase().replace(/[‘’ʻʼ']/g, '').replace(/\s+/g, ' ');
  return facts.find(([matches]) => matches(normalized))?.[1];
}
