# QaytaDars

QaytaDars o‘quvchining maktab mavzusini tanlangan sinf darajasida tushuntiradi. O‘quvchi qisqa mashqdan keyin besh savolli test yechadi. Har bir savol alohida ko‘nikmani tekshiradi. Xato javobdan so‘ng sayt izoh va o‘sha ko‘nikma uchun yangi savol beradi.

## Noutbukda boshlash

Node.js 24 LTS tavsiya etiladi. Loyiha papkasini Codex yoki VS Code’da ochib, terminalda bajaring.

```sh
npm ci
npm run dev
```

Terminalda ko‘rsatilgan manzilni brauzerda oching. Odatda `http://127.0.0.1:5173`. Namoyish rejimi akkaunt va AI kalitisiz ochiladi. **Mavzular** bo‘limida foiz, yorug‘lik sinishi, Buyuk ipak yo‘li, Present Perfect va rus tilidagi jo‘nalish kelishigi bo‘yicha tayyor darslar bor. Dars holati, xatolar va sinf natijalarini saqlash uchun ro‘yxatdan o‘ting. Mahalliy ma’lumotlar `.runtime/` ichidagi SQLite bazasiga yoziladi.

### Olimpiada uchun namoyish

1. Bosh sahifadan **1 daqiqalik namoyish** havolasini oching. Akkaunt yoki AI ulanishi shart emas.
2. 100 000 so‘mlik mahsulotga 20% chegirma berilgan savolda **20 000 so‘m**ni tanlang. Sayt aynan shu javobga mos izoh beradi; **120 000 so‘m**ni tanlasangiz, boshqa izoh chiqadi.
3. Simulyatorda chegirma foizini surib, chegirma miqdori va to‘lov birga qanday o‘zgarishini ko‘rsating.
4. Yangi savolga **90 000 so‘m** deb javob bering. Shu xatoga mos yordam odatiy **Foiz va chegirma** darsida va yangi yozilgan **Xatolar daftari** qaydlarida ham ko‘rinadi.
5. **Yorug‘likning sinishi** darsida nur burchagini suring. Simulyatsiya sinish burchagini Snell qonuni asosida yangilaydi.

AI xizmati vaqtincha ishlamasa yoki kvota tugasa, **Mavzular** bo‘limidagi tayyor darsdan foydalaning. Internet uzilishi mumkin bo‘lgan namoyish uchun mahalliy serverni oldindan ishga tushirib, tayyor darsni o‘sha manzilda oching. Testdagi qayta mashq hali tayyor bo‘lmasa, ilova tegishli qoidani ko‘rsatadi.

### O‘zbekcha tinglash

Dars matni, test savoli yoki javob izohi ostidagi **Tingla** tugmasi o‘zbekcha ovozni ijro etadi. Birinchi marta mahalliy QaytaDars serveridan ovoz modeli va WebAssembly fayllari yuklanadi (jami taxminan 35 MB). Namoyishdan oldin bir marta sinab ko‘ring. Ovoz brauzerda yaratiladi: mikrofon, API kaliti yoki jonli AI kerak emas.

Manba: [Ovoz TTS v1](https://huggingface.co/ali10x/ovoz-tts-v1), `6db443b3c1984bcdf5a8f026af08c02c19206851` relizi, Apache-2.0 (`public/voice/LICENSE`).

### Jonli suhbat

Windows x64 da bir marta `npm run voice:setup` buyrug‘ini bajaring. Taxminan 2,7 GB bo‘sh disk joyi kerak. Boshqa diskni tanlash uchun `npm run voice:setup -- "D:\QaytaDars-models"` buyrug‘ini ishlating. O‘rnatuvchi [llama.cpp](https://github.com/ggml-org/llama.cpp) va [Qwen3-4B-Instruct-2507 GGUF](https://huggingface.co/bartowski/Qwen_Qwen3-4B-Instruct-2507-GGUF) fayllarini yuklaydi. `npm run dev` yoki `npm start` mahalliy modelni ham ishga tushiradi.

Bosh sahifadan **Jonli suhbat**ni ochib, **Gaplashishni boshlash**ni bosing. Gapdan keyin bir lahza jim turing. QaytaDars ovozda javob berib, yana tinglaydi. Dars ichida **Mavzu haqida gaplashish** tugmasi shu darsdan foydalanadi. Mikrofon uchun HTTPS yoki localhost kerak. [Vosk Uzbek 0.22](https://alphacephei.com/vosk/models) (51 MB) birinchi suhbatda brauzerga yuklanadi. Ovoz brauzerda qayta ishlanadi. Suhbat matni mahalliy QaytaDars serverida javob yaratish uchun vaqtincha ishlatiladi.

Vercel’da darsga oid ovozli suhbat katta AI modelisiz boshlanadi. **Erkin AI’ni yoqish** tugmasi WebGPU modelini birinchi marta yuklaydi. Saqlangan fayllar keyingi suhbatlarda qayta ishlatiladi. Brauzer fayllarni o‘chirsa yoki boshqa qurilmadan kirilsa, modelni qayta yuklash kerak bo‘lishi mumkin. Suhbat ovozi va matni brauzerda qayta ishlanadi.

Yangi ingliz va rus tili darslarida izoh o‘zbekcha, asl tildagi iboralar «...» ichida beriladi. Ovoz uchun brauzer mos mahalliy inglizcha yoki ruscha ovozni tanlaydi; ovoz bo‘lmasa, boshqa tilda o‘qish o‘rniga xabar ko‘rsatadi. Present Perfect darsida inglizcha parchalar uchun tayyor [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) audiosi bor. Tayyor ovoz fayllarini qayta yaratish uchun `npm install --prefix .runtime/english-tools --save-exact kokoro-js@1.2.1` va `node scripts/render-english-voice.js` buyruqlarini bajaring.

**SEO:** production build ochiq darslarni o‘z URL va dastlabki HTML matni bilan chiqaradi. Ommaviy domenga chiqarganda build muhitida `QAYTADARS_PUBLIC_URL=https://sizning-domeningiz.uz` ni belgilang; shunda canonical URL va `sitemap.xml` ham hosil bo‘ladi.

Sinfni sinash uchun alohida o‘qituvchi akkaunti yarating. O‘qituvchi sinf va topshiriq yaratadi. O‘quvchi o‘z akkauntida sinf kodi bilan qo‘shiladi va topshiriqni **Sinf** bo‘limidan boshlaydi. O‘qituvchi paneli topshirilgan testlarni umumlashtiradi.

Tanlovda **Foiz va chegirma** darsini sinf topshirig‘i qilib bering. Sinov akkauntida 20 000 so‘mlik xato variantni tanlang, so‘ng qayta mashqni to‘g‘ri yeching. O‘qituvchi panelidagi **Sinf nimada adashyapti?** kartasida ismlarsiz tashxis va tuzatish sonlari ko‘rinadi. Bu ishlashini ko‘rsatadi, lekin ta’lim samaradorligini o‘lchash uchun alohida kichik sinov kerak: turli misollar bilan oldin/keyin natijalarini rozilik asosida jamlang.

**Xato laboratoriyasi:** avval 50 foizli savolni sinang — ikki fikrlash usuli bir xil javob beradi. Keyin 20 foizli savolni tanlab, javoblar nega ajralishini ko‘rsating. Yakunda o‘quvchi yangi vaziyatni variantlarsiz yechadi. Tajriba simulyatsiya; u sinf statistikasi emas.

## Istalgan mavzu uchun jonli AI

`.env.example` faylidan `.env` nusxasini yarating. So‘ng bitta variantni tanlang va ishlab turgan serverni qayta boshlang.

### Noutbukda Ollama

Rasmiy Ollama ishlab turganida terminalda `ollama pull qwen3.5:4b` buyrug‘ini bajaring. `.env`ga `AI_PROVIDER=ollama` yozing. Model telefonga yuklanmaydi. Mahalliy tarmoqdagi telefondan sinash uchun `npm run dev -- --host 0.0.0.0` buyrug‘ini ishlating va terminaldagi tarmoq manzilini oching. Qurilmalar bir tarmoqda bo‘lishi kerak. Windows so‘rasa, faqat ishonchli xususiy tarmoq uchun kirishga ruxsat bering.

### Vercel va Cloudflare Workers AI

1. Loyiha fayllarini Git repozitoriyga qo‘shing, Vercel’da import qiling va loyiha ildizini shu papkaga yo‘naltiring.
2. Vercel muhiti uchun Node.js 24.x ni tanlang. Loyihada Vite build va Express API uchun Vercel sozlamalari bor.
3. Vercel’dagi **Environment Variables** bo‘limiga `MONGODB_URI`, `AI_PROVIDER=cloudflare`, `CLOUDFLARE_ACCOUNT_ID` va `CLOUDFLARE_AI_TOKEN` ni kiriting. Ikkinchi bazadan foydalanish kerak bo‘lsa, `MONGODB_DATABASE` ni ham kiriting.
4. Deploy tugagach, `/api/health` javobidagi `ai` qiymatini tekshiring. Yangi mavzu va rasm bilan alohida sinov o‘tkazing.

Cloudflare hisobidagi AI kvotasi Vercel’dan alohida. Jonli provayder konfiguratsiyasi serverda saqlanadi. Akkaunt parollari, foydalanuvchi nomi va sinf ro‘yxati modelga uzatilmaydi. Rasm yuklanganda mavzuga oid surat va savol tanlangan AI provayderiga yuboriladi. Shaxsiy ma’lumotlarni suratga qo‘shmaslik kerak. O‘quvchilar bilan ommaviy sinovdan oldin model javoblarini va maktabdagi ma’lumotlar qoidalarini ko‘rib chiqing.

### Matnli AI darsini tekshirish

1. O‘quvchi akkauntiga kiring. **Yangi dars** bo‘limida sinfni tanlang va **Fan: avtomatik**ni qoldiring.
2. «When do I use there is and there are?» deb yozing va **Darsni boshlash**ni bosing. Dars fani ingliz tili, izohi o‘zbekcha bo‘lishini tekshiring.
3. **Mashqni boshlash**ni bosing. Cloudflare ulanishida mashq dars matnidan keyin tayyorlanadi. Mashq vaqtincha tayyorlanmasa, dars sahifasida qolib, tugmani qayta bosish mumkin.

### Avtomatik tekshiruvlar

Loyiha terminalida `npm test` buyrug‘ini bajaring. Testlar sun’iy provayder javoblari bilan izohning mashqdan oldin ochilishini, qisqa javobga qayta so‘rovni va kvota xabarini tekshiradi. Buyruq uchun AI kaliti yoki tarmoq kerak emas.

## Tariflar

Bepul akkauntga Toshkent vaqti bilan kuniga 10 ta yangi AI dars ajratiladi. Maktab rejasi bir sinfga oyiga jami 300 ta yangi dars ajratadi. Tayyor darslar va avval saqlangan darslarni qayta ochish yangi dars hisobiga kirmaydi. Cloudflare Workers Free kvotasi hisob bo‘yicha alohida qo‘llanadi.

Maktab rejasini serverga kirish huquqi bor boshqaruvchi bazada yoqishi mumkin.

```sh
npm run school-plan -- SINF_KODI school
```

`free` qiymati sinfni bepul rejaga qaytaradi. Tariflarni sotish uchun to‘lov integratsiyasi keyin ulanadi.

## Ishlab chiqarish yig‘masini noutbukda sinash

```sh
npm run build
npm start
```

Brauzerda `http://127.0.0.1:8787` manzilini oching.
