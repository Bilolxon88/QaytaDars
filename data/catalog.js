import { topics } from './topics.js';

const question = (skill, prompt, options, correct, explanation, retryPrompt, retryOptions, retryCorrect, retryExplanation, speech) => ({
  skill, prompt, options, correct, explanation,
  ...(speech?.main && { englishSpeech: speech.main }),
  hints: [skill + ' qoidasini esla.', retryExplanation],
  retry: { prompt: retryPrompt, options: retryOptions, correct: retryCorrect, explanation: retryExplanation,
    ...(speech?.retry && { englishSpeech: speech.retry }) },
});

const studyNotes = {
  dativ: [
    'Biror narsani qabul qilgan odamni topish uchun «Кому?» deb so‘ra. Bu o‘zbekchada «kimga?» degani. Masalan, «Анна дала книгу Ивану» gapida kitob Ivanga berildi.',
    '«Я пишу сестре» gapida yozuvchi «я», xatni oluvchi esa «сестре». Kim yuborganini va kimga yuborilganini alohida top.',
    '«Мама» va «сестра» kabi so‘zlarda oxirgi «а» o‘rniga «е» keladi. Onamga — «маме», opamga — «сестре».',
    '«Брат» va «друг» kabi undosh bilan tugaydigan bu ikki so‘zga «у» qo‘shiladi. Akamga — «брату», do‘stimga — «другу».',
    'Olmosh shakllarini eslab qol. «Я» kimga degan savolga «мне» (menga), «ты» esa «тебе» (senga) bo‘ladi.',
  ],
  foiz: [
    'Sonning foizini topish uchun sonni foizga ko‘paytirib, 100 ga bo‘l. Masalan, 80 000 so‘mning 15% i 12 000 so‘m.',
    'Avval chegirma miqdorini top, keyin uni asl narxdan ayir. 40 000 so‘mga 10% chegirma berilsa, 36 000 so‘m to‘lanadi.',
    'Foizni kasrga aylantirish uchun uni 100 maxrajli kasr qilib yoz va qisqartir. Masalan, 20% = 20/100 = 1/5.',
    'Chegirmadan keyin qolgan ulushga bo‘lib, asl narxni top. 20% chegirmadan keyin 40 000 so‘m to‘lansa, asl narx 40 000 ÷ 0,8 = 50 000 so‘m.',
    'Ikkinchi chegirma birinchi chegirmadan keyingi narxga qo‘llanadi. 50 000 so‘mga ikki marta 10% chegirma berilsa, 50 000 × 0,9 × 0,9 = 40 500 so‘m.',
  ],
  nur: [
    'Suv ostidagi buyumdan kelgan nur havoga chiqqanda yo‘nalishi o‘zgaradi. Shu sababli buyum siljigandek yoki suv sayozroq ko‘rinadi.',
    'Normal — nur tushgan nuqtada muhitlar chegarasiga tik chiziq. Tekis, gorizontal sirtning normali vertikal bo‘ladi.',
    'Havodan suvga qiya kirgan nur normalga yaqinlashadi. Suvdan havoga qiya chiqayotgan nur esa normaldan uzoqlashadi.',
    'Nur chegaraga tik tushsa, o‘tgan nurning yo‘nalishi saqlanadi. Muhit o‘zgargani uchun tezligi baribir o‘zgaradi.',
    'Yorug‘lik havoda suvdagidan tezroq tarqaladi. Shu sababli havodan suvga o‘tganda uning tezligi kamayadi.',
  ],
  ipak: [
    'Buyuk ipak yo‘li bitta yo‘l emas, bir nechta savdo yo‘llari tarmog‘i edi. Davr, siyosiy vaziyat va xavfsizlik o‘zgarsa, karvonlar boshqa yo‘nalishdan foydalangan.',
    'Samarqand va Buxoro karvon savdosi markazlari edi. Savdogarlar bu shaharlarda tovar ayirboshlashgan.',
    'Karvonlar bilan g‘oyalar, bilim va hunarmandchilik usullari ham tarqalgan. Ustalar uchrashganda bir-biridan yangi usullarni o‘rganishi mumkin edi.',
    'Karvonsaroy savdogarlar va ularning karvonlari dam olishi va tunashi uchun xizmat qilgan. Shaharning bozorida esa tovarlar ayirboshlangan.',
    'Yo‘l o‘z nomini muhim savdo tovari bo‘lgan ipakdan olgan. Unda ziravorlar va boshqa mahsulotlar ham tashilgan.',
  ],
  present: [
    '«I», «you», «we», «they» bilan «have»; «he», «she», «it» bilan «has» ishlatiladi. Masalan: “They have arrived” va “It has started”.',
    '«Have» yoki «has» dan keyin fe’lning uchinchi shakli keladi. Masalan: «write» → «written», «I read books» → «I have read this book», «go» → «gone».',
    '«Yesterday» va «last Monday» kabi tugagan aniq vaqt aytilsa, odatda «Past Simple» ishlatiladi: “We arrived yesterday”.',
    '«Present Perfect» ishning hozirgi natijasini bildirishi mumkin: “He has opened the window” gapida deraza hozir ochiq.',
    'Savolda «have» yoki «has» ega oldiga chiqadi, keyin fe’lning uchinchi shakli keladi: “Have they arrived?” yoki “Has Maya eaten?”',
  ],
};

export const catalog = [
  {
    simple:'Foiz butunning yuzdan bir qismini bildiradi. 20% degani har 100 so‘mdan 20 so‘m. Chegirma qancha ekanini topgach, uni asl narxdan ayiramiz.',
    detail:'Narxni chegirma foiziga ko‘paytirib, 100 ga bo‘ling. Yakuniy narxni bitta amal bilan ham topish mumkin: narx × (100 − foiz) ÷ 100.',
    example:'100 000 so‘mlik futbolkada 20% chegirma bor. 100 000 × 20 ÷ 100 = 20 000 so‘m chegirma. 100 000 − 20 000 = 80 000 so‘m to‘laysan.',
    questions:[
      question('Chegirmani hisoblash','200 000 so‘mning 10% i qancha?',['2 000 so‘m','20 000 so‘m','180 000 so‘m'],1,'200 000 ni 10 ga ko‘paytirib, 100 ga bo‘lamiz.','150 000 so‘mning 20% i qancha?',['30 000 so‘m','3 000 so‘m','120 000 so‘m'],0,'150 000 × 20 ÷ 100 = 30 000.'),
      {
        ...question('Yakuniy narxni topish','100 000 so‘mga 20% chegirma bo‘lsa, qancha to‘laysan?',['20 000 so‘m','80 000 so‘m','120 000 so‘m'],1,'20 000 so‘m chegirma miqdori. Uni 100 000 so‘mdan ayirsang, 80 000 so‘m qoladi.','120 000 so‘mga 25% chegirma bo‘lsa, qancha to‘laysan?',['30 000 so‘m','100 000 so‘m','90 000 so‘m'],2,'30 000 so‘m chegirmani 120 000 dan ayiramiz.'),
        diagnoses: {
          0: { title: 'Chegirma va to‘lovni ajratamiz', detail: '20 000 so‘m — chegirma miqdori. Savol esa qancha to‘lashingni so‘rayapti. Chegirmani asl narxdan ayir.' },
          2: { title: 'Chegirma narxni kamaytiradi', detail: '120 000 so‘m chiqishi uchun 20 000 so‘mni asl narxga qo‘shish kerak. Chegirma berilsa, uni qo‘shmaymiz, ayiramiz.' },
        },
      },
      question('Foizni kasrga o‘tkazish','25% qaysi kasrga teng?',['1/2','1/10','1/4'],2,'25/100 kasrining surat va maxrajini 25 ga qisqartiring.','50% qaysi kasrga teng?',['1/2','1/5','1/4'],0,'50/100 = 1/2.'),
      question('Asl narxni aniqlash','10% chegirmadan keyin 90 000 so‘m to‘landi. Asl narx qancha?',['99 000 so‘m','100 000 so‘m','81 000 so‘m'],1,'90 000 so‘m asl narxning 90% iga teng. 90 000 ÷ 0,9 = 100 000.','25% chegirmadan keyin 60 000 so‘m to‘landi. Asl narx qancha?',['80 000 so‘m','75 000 so‘m','45 000 so‘m'],0,'60 000 so‘m asl narxning 75% iga teng.'),
      question('Ketma-ket chegirmalar','100 000 so‘mga ketma-ket ikki marta 10% chegirma berildi. Yakuniy narx qancha?',['80 000 so‘m','81 000 so‘m','90 000 so‘m'],1,'Ikkinchi chegirma 90 000 so‘mdan hisoblanadi. 90 000 × 0,9 = 81 000.','100 000 so‘mga ikki marta 20% chegirma berildi. Yakuniy narx qancha?',['60 000 so‘m','64 000 so‘m','80 000 so‘m'],1,'Birinchi chegirmadan keyin 80 000. Ikkinchisidan keyin 80 000 × 0,8 = 64 000.'),
    ] },
  {
    simple:'Yorug‘lik havodan suvga qiya kirganda uning yo‘nalishi o‘zgaradi. Bu hodisa yorug‘likning sinishi deb ataladi.',
    detail:'Yorug‘lik turli muhitlarda turli tezlikda tarqaladi. Havodan suvga o‘tganda nur sekinlashadi va chegaraga tik chiziqqa, ya’ni normalga yaqinlashadi. Nur tik tushsa, tezlik o‘zgaradi, yo‘nalish esa saqlanadi.',
    example:'Shaffof stakandagi qalamga yon tomondan qarang. Suv ostidagi qismdan kelayotgan nurlar suv-havo chegarasida sinadi, shuning uchun qalam siljigandek ko‘rinadi.',
    questions:[
      question('Sinishni ajratish','Suvdagi qalam nega singandek ko‘rinadi?',['Yorug‘lik sinadi','Qalam bukiladi','Suv qalamni kattalashtiradi'],0,'Qalamdan qaytgan nur suvdan havoga o‘tganda yo‘nalishini o‘zgartiradi.','Hovuz tubi nega yaqinroq ko‘rinadi?',['Suv tubni ko‘taradi','Nurlar chegarada sinadi','Tub yorug‘likni yutadi'],1,'Suvdan havoga o‘tayotgan nurlar yo‘nalishini o‘zgartiradi.'),
      question('Normallar','Normal qanday chiziq?',['Chegaraga parallel','Chegaraga tik','Nur bilan doim ustma-ust'],1,'Normal muhitlar chegarasiga tik chiziq.','Gorizontal suv yuzasi uchun normal qanday?',['Vertikal','Gorizontal','45° qiya'],0,'Gorizontal sirtga tik chiziq vertikal bo‘ladi.'),
      question('Nur yo‘nalishi','Nur havodan suvga qiya kirganda normalga nisbatan qayerga buriladi?',['Normaldan uzoqqa','Normalga yaqin','Hech qayerga'],1,'Suvda yorug‘lik sekinlashadi va normalga yaqinlashadi.','Nur suvdan havoga qiya chiqsa, yo‘nalishi qanday o‘zgaradi?',['Normaldan uzoqlashadi','Normalga yaqinlashadi','Har doim tik bo‘ladi'],0,'Suvdan havoga o‘tayotgan nur normaldan uzoqlashadi, agar havoga chiqsa.'),
      question('Tik tushish','Nur suv yuzasiga tik tushsa nima bo‘ladi?',['Yo‘nalish o‘zgarmaydi','U 90° buriladi','Suvdan qaytishi shart'],0,'Tushish burchagi 0° bo‘lsa, o‘tgan nur yo‘nalishini saqlaydi.','Tik tushgan nur suvda tezligini saqlaydimi?',['Ha','Yo‘q','Faqat ko‘k nur saqlaydi'],1,'Yo‘nalish saqlansa ham, muhit o‘zgarganda tezlik o‘zgaradi.'),
      question('Muhit va tezlik','Yorug‘lik qayerda tezroq tarqaladi?',['Suvda','Ikkalasida bir xil','Havoda'],2,'Havoning sindirish ko‘rsatkichi suvnikidan kichik.','Nur havodan suvga o‘tganda tezlik qanday o‘zgaradi?',['Ortadi','Kamayadi','Saqlanadi'],1,'Yorug‘lik suvda havodagidan sekinroq tarqaladi.'),
    ] },
  {
    simple:'Buyuk ipak yo‘li Osiyo va Yevropaning turli hududlarini bog‘lagan savdo yo‘llari tarmog‘i edi. Savdogarlar yo‘l bo‘ylab tovarlar, yangiliklar va g‘oyalarni olib o‘tgan.',
    detail:'Karvon yo‘llari bir nechta tarmoqqa bo‘lingan. Yo‘nalishlar davr, siyosiy vaziyat va xavfsizlikka qarab o‘zgargan. Samarqand va Buxoro kabi shaharlarda tovarlar ayirboshlangan, ustalar va sayohatchilar uchrashgan.',
    example:'Bir karvon ipak olib keladi. Samarqand bozorida mahsulotning bir qismini sotadi, boshqa tovarlar oladi. Dastlabki ipakni yo‘lning keyingi qismida boshqa savdogar olib ketishi mumkin.',
    questions:[
      question('Savdo tarmog‘i','Buyuk ipak yo‘li nimadan iborat edi?',['Bitta ko‘chadan','Bir nechta savdo yo‘lidan','Faqat dengiz yo‘lidan'],1,'Bu turli yo‘nalishlarga ega savdo tarmog‘i edi.','Nega uning yo‘nalishlari o‘zgarib turgan?',['Siyosat va xavfsizlik o‘zgargan','Ipak yengillashgan','Yo‘l doim yopiq bo‘lgan'],0,'Savdogarlar qulay va xavfsiz yo‘nalishlarni izlagan.'),
      question('Savdo shaharlari','Yo‘l bo‘yidagi shaharlardan birini top.',['Samarqand','London','Toronto'],0,'Samarqand Markaziy Osiyodagi muhim savdo markazlaridan edi.','Qaysi shahar savdo tarmog‘ida muhim bo‘lgan?',['Buxoro','Reykyavik','San-Fransisko'],0,'Buxoro karvon savdosida muhim o‘rin tutgan.'),
      question('Madaniy almashinuv','Yo‘l orqali tovarlardan tashqari nima tarqalgan?',['Faqat narxlar','G‘oyalar va bilimlar','Faqat chegirmalar'],1,'Karvonlar bilan hunarmandchilik, bilim va urf-odatlar ham tarqalgan.','Ustalar uchrashsa, qanday almashinuv yuz berishi mumkin?',['Ular usullarni o‘rganishi mumkin','Mahsulotlar albatta yo‘qoladi','Hech narsa o‘zgarmaydi'],0,'Ustalar yangi hunar usullarini bir-biriga ko‘rsatishi mumkin.'),
      question('Karvonlar va shaharlar','Karvonsaroy qanday vazifa bajargan?',['Faqat maktab bo‘lgan','Karvonlarga tunash va dam olish joyi bergan','Faqat saroy bo‘lgan'],1,'Karvonsaroyda karvonlar tunagan va hayvonlarga qaralgan.','Karvon shaharda to‘xtasa, qaysi ishni amalga oshirishi mumkin edi?',['Tovar ayirboshlash','Aeroport qurish','Temiryo‘lga chiqish'],0,'Bozorlar orqali savdo amalga oshgan.'),
      question('Savdo mahsulotlari','Nega yo‘l nomida ipak bor?',['Ipak muhim savdo tovari bo‘lgan','Unda faqat ipak tashilgan','Yo‘l ipakdan yasalgan'],0,'Ipak muhim tovar bo‘lgan, turli boshqa tovarlar ham savdo qilingan.','Yo‘l bo‘ylab qaysi mahsulotlar tashilishi mumkin edi?',['Faqat ipak','Ipak, ziravor va boshqa tovarlar','Faqat tosh'],1,'Savdo tarmog‘i turli mahsulotlarni bog‘lagan.'),
    ] },
  {
    simple:'Kalitingni yo‘qotgansan va u hozir ham yo‘q. Inglizchada hozirgi natijani aytish uchun «I have lost my key» deysan. Bu «Present Perfect» zamoni.',
    detail:'1. Egani top: «I», «you», «we», «they» bilan «have»; «he», «she», «it» bilan «has».\n2. Fe’lning uchinchi shaklini qo‘sh. Masalan, «lose» fe’lining uchinchi shakli «lost».\n3. «Yesterday» kabi tugagan vaqt aytilsa, odatda «Past Simple» ishlat: «I lost my key yesterday».',
    example:'1. Vaziyat: Maya derazani ochgan, deraza hozir ochiq.\n2. Maya — «she», shuning uchun «has» tanlaymiz. «Open» fe’lining uchinchi shakli — «opened».\n3. Natija: «Maya has opened the window». Ya’ni Maya derazani ochgan va natija hozir ko‘rinib turibdi.',
    examples: [
      { phrase: 'I have lost my key.', meaning: 'Kalitimni yo‘qotib qo‘ydim.', why: 'Kalit hozir ham yo‘q. «I» bilan «have» keladi, «lose» fe’lining bu shakli «lost».' },
      { phrase: 'I lost my key yesterday.', meaning: 'Men kecha kalitimni yo‘qotdim.', why: '«Yesterday» tugagan aniq vaqtni bildiradi. Shu gapda oddiy o‘tgan zamondagi «lost» ishlatiladi.' },
    ],
    questions:[
      question('Have va has','She ___ finished her homework.',['have','has','is'],1,'«She» bilan «has» ishlatiladi.','He ___ visited London.',['has','have','does'],0,'«He» bilan «has» ishlatiladi.',
        { main: { prompt: true, options: true }, retry: { prompt: true, options: true } }),
      question('Fe’l shakli','I have ___ the book.',['read','reading','reads'],0,'«Present Perfect» zamonida fe’lning uchinchi shakli ishlatiladi: «I have read the book».','We have ___ home.',['went','gone','going'],1,'«Go» fe’lining uchinchi shakli «gone».',
        { main: { prompt: true, options: true, readAsPast: true }, retry: { prompt: true, options: true } }),
      question('Aniq vaqt','Qaysi birikma odatda «Past Simple» bilan keladi?',['ever','since 2020','yesterday'],2,'«Yesterday» tugagan aniq vaqtni bildiradi.','“Last Monday” bilan qaysi zamon mos?',['Past Simple','Present Perfect','Future Simple'],0,'«Last Monday» tugagan aniq vaqt.',
        { main: { options: true }, retry: { options: true } }),
      question('Hozirgi natija','“I have lost my key” gapida hozirgi holat qanday?',['Kalitim topildi','Kalitim yo‘q','Kalitimni yasayapman'],1,'Gap yo‘qotishning hozirgi natijasini ifodalaydi.','“She has broken her glasses.” Hozir nima ma’lum?',['Ko‘zoynak singan','Ko‘zoynak yangi','U ko‘zoynak sotyapti'],0,'Singan ko‘zoynak hozirgi natija.'),
      question('Savol tuzish','To‘g‘ri savolni tanla.',['Have you ever been there?','Has you ever been there?','You have ever be there?'],0,'«Have» ega oldiga chiqadi.','Qaysi savol to‘g‘ri tuzilgan?',['Have he seen it?','Has he seen it?','He has see it?'],1,'«He» bilan savolda «has» birinchi keladi.',
        { main: { options: true }, retry: { options: true } }),
    ] },
  {
    simple: 'Biror narsa kimga berilganini aytishda rus tilida so‘zning shakli o‘zgaradi. Masalan, «мама» — ona, «маме» — onaga.',
    detail: 'Avval ishni kim bajarganini top. Keyin «Кому?» deb so‘ra. «Я дал другу ключ» gapida kalit bergan odam — men, kalitni olgan odam esa do‘stim. Shuning uchun «друг» o‘rniga «другу» deyiladi.',
    example: 'Opamga xat yozyapman. Opam — «сестра». Kimga yozyapman? Opamga — «сестре». Butun gap «Я пишу сестре».',
    examples: [
      { phrase: 'Я пишу сестре.', meaning: 'Men opamga xat yozyapman.', why: 'Xatni oluvchi opam. «Кому?» degan savolga «сестра» so‘zi «сестре» shaklida javob beradi.' },
      { phrase: 'Я дал брату книгу.', meaning: 'Men akamga kitob berdim.', why: 'Kitobni akam oldi. Kimga degan savolga «брат» so‘ziga «у» qo‘shib, «брату» deymiz.' },
    ],
    questions: [
      question('Kimga degan savol', 'Kitobni olgan odamni topish uchun qaysi savolni berasan?', ['Кто?', 'Кому?', 'Когда?'], 1, '«Кому?» qabul qiluvchini so‘raydi.', 'Sovg‘a kimga berilganini ruscha qanday so‘raysan?', ['Кому?', 'Что?', 'Где?'], 0, 'Odamga berilgan sovg‘a haqida «Кому?» deb so‘raymiz.'),
      question('Qabul qiluvchi', '«Я пишу сестре» gapida xat kimga yozilyapti?', ['Menga', 'Opamga', 'Do‘stimga'], 1, '«Сестре» opamga degani.', '«Анна дала книгу Ивану» gapida kitob kimga berildi?', ['Annaga', 'Opamga', 'Ivanga'], 2, 'Anna kitobni berdi, Ivan oldi.'),
      question('Ona va opa', 'Onamga gul berdim. «Onamga» uchun ruscha so‘zni tanla.', ['мама', 'маму', 'маме'], 2, '«Мама» oxiridagi «а» o‘rniga «е» yoziladi.', 'Opamga qo‘ng‘iroq qildim. «Opamga» qaysi shakl?', ['сестре', 'сестра', 'сестру'], 0, '«Сестра» so‘zining bu shakli «сестре».'),
      question('Aka va do‘st', 'Do‘stimga kalit berdim. «Do‘stimga» qaysi so‘z?', ['друг', 'другу', 'друга'], 1, '«Друг» so‘ziga «у» qo‘shiladi.', 'Akamga xat yozdim. «Akamga» qanday aytiladi?', ['братом', 'брат', 'брату'], 2, '«Брат» bu gapda «брату» bo‘ladi.'),
      question('Menga va senga', '«Menga yoz» deganda «menga» o‘rniga qaysi so‘z keladi?', ['тебе', 'я', 'мне'], 2, '«Я» o‘rniga «мне» keladi.', '«Senga sovg‘a» birikmasida «senga» ruscha qanday?', ['мне', 'тебе', 'ты'], 1, '«Ты» o‘rniga «тебе» ishlatiladi.'),
    ],
  },
].map((content, index) => {
  const topic = topics[index];
  return {
    ...topic, ...content,
    questions: content.questions.map((item, questionIndex) => ({ ...item, study: studyNotes[topic.id][questionIndex] })),
  };
});

export function publicLesson(lesson) {
  const { questions, createdBy, ...info } = lesson;
  return { ...info, questions: questions.map(({ skill, study, prompt, options, retry, englishSpeech }, index) => ({
    index, skill, prompt, options, retryAvailable: Boolean(retry), ...(study && { study }), ...(englishSpeech && { englishSpeech }),
  })) };
}
