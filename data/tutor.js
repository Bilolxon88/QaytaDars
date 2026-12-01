const subjectHelp = {
  foiz: [
    ['Ikki marta chegirma bo‘lsa-chi?', /ikki marta|ketma.ket|ikkinchi/, 'Ikkinchi chegirma avvalgi chegirmadan keyin qolgan narxga qo‘llanadi. Masalan, 50 000 so‘mdan avval 10 foiz ayirsak, 45 000 so‘m qoladi. Yana 10 foiz ayirsak, 40 500 so‘m qoladi.'],
    ['Asl narxni qanday topamiz?', /asl|dastlabki|boshlangich/, 'To‘langan summani qolgan ulushga bo‘l. Masalan, 20 foiz chegirmadan keyin 40 000 so‘m to‘langan bo‘lsa, 40 000 ni 0,8 ga bo‘lamiz: asl narx 50 000 so‘m.'],
    ['Nega chegirmani ayiramiz?', /ayir|tolov|tola[yn]|farq|qosh|nega.*chegirma/, 'Chegirma — olib tashlanadigan pul, to‘lov esa qolgan pul. Masalan, 50 000 so‘mdan 10 000 so‘m chegirma ayirilsa, 40 000 so‘m to‘laysan.'],
    ['Foizni qanday hisoblaymiz?', /foiz|chegirma|hisobla|protsent/, 'Sonning foizini topish uchun sonni foizga ko‘paytirib, 100 ga bo‘l. Masalan, 50 000 so‘mning 10 foizi 5 000 so‘m. Chegirmadan keyingi to‘lov kerak bo‘lsa, shu miqdorni asl narxdan ayir.'],
  ],
  nur: [
    ['Normal nima?', /normal|tik/, 'Normal — nur tushgan nuqtada ikki muhit chegarasiga tik chiziq. Tushish va sinish burchaklari sirtga emas, shu chiziqqa nisbatan o‘lchanadi.'],
    ['Nur nega sinadi?', /nur|sinish|sinadi|tezlik|qalam/, 'Nur boshqa muhitga o‘tganda tezligi o‘zgaradi. U chegaraga qiya tushsa, yo‘nalishi ham o‘zgaradi. Masalan, havo ichidan suvga kirgan nur normalga yaqinlashadi.'],
  ],
  ipak: [
    ['Karvonsaroy nima?', /karvon|tunash/, 'Karvonsaroy karvonlar to‘xtab, dam oladigan va tunaydigan joy edi. Savdogarlar u yerda yo‘lning keyingi qismiga tayyorlangan.'],
    ['Ipak yo‘lida nima tashilgan?', /ipak|tovar|savdo|mahsulot/, 'Buyuk ipak yo‘li bitta yo‘l emas, savdo yo‘llari tarmog‘i edi. U orqali ipak, ziravorlar va boshqa tovarlar bilan birga g‘oyalar va bilimlar ham tarqalgan.'],
  ],
  present: [
    ['Have va has farqi nima?', /have|has|uchinchi/, 'I, you, we va they bilan have ishlatiladi. He, she va it bilan has ishlatiladi. Ikkalasidan keyin fe’lning uchinchi shakli keladi. Masalan: They have arrived. She has arrived.'],
    ['Present Perfect qachon ishlatiladi?', /present|qachon|zamon|natija/, 'Present Perfect oldin bo‘lgan ishning hozirga aloqasini ko‘rsatadi. Masalan: I have lost my key. Ya’ni kalitni yo‘qotganman va bu hozir ham muhim.'],
  ],
};

export const tutorPrompts = topic => (subjectHelp[topic] ?? []).map(([question]) => question);

export function tutorAnswer(topic, question, previous, explanation) {
  const text = question.toLowerCase().replace(/[‘’ʻʼ']/g, '');
  if (/^qayta (ayt|oqi)|^yana ayt/.test(text)) return previous || explanation;
  if (/^(yana|boshqa) misol|^misol/.test(text)) return explanation;
  const answer = subjectHelp[topic]?.find(([, pattern]) => pattern.test(text))?.[2];
  if (answer) return answer;
  if (/^(misol|qisqa|sodda|tushuntir|qoida|mavzu)/.test(text)) return explanation;
  return null;
}
