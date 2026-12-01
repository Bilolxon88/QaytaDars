export const subjects = ["Algebra","Geometriya","Matematika","Fizika","Kimyo","Biologiya","Tarix","Geografiya","Ona tili","Adabiyot","Ingliz tili","Rus tili","Informatika","Tabiiy fanlar","Iqtisod","Huquq","Tarbiya","Boshqa fan"];

export const topics = [
  {
    "id": "foiz",
    "subject": "Matematika",
    "title": "Foiz va chegirma",
    "grade": 7,
    "image": "/media/math.webp",
    "summary": "Chegirma miqdori va to‘lanadigan narxni topamiz."
  },
  {
    "id": "nur",
    "subject": "Fizika",
    "title": "Yorug‘likning sinishi",
    "grade": 8,
    "image": "/media/prism.webp",
    "summary": "Suvga tushgan qalam nega singandek ko‘rinishini bilib ol.",
    "simulation": true
  },
  {
    "id": "ipak",
    "subject": "Tarix",
    "title": "Buyuk ipak yo‘li",
    "grade": 7,
    "image": "/media/history.webp",
    "summary": "Savdo yo‘llari orqali shaharlar, g‘oyalar va madaniyatlar qanday bog‘langan?"
  },
  {
    "id": "present",
    "subject": "Ingliz tili",
    "title": "Present Perfect",
    "grade": 8,
    "image": "/media/math.webp",
    "summary": "O‘tmishdagi ishning hozir bilan bog‘liqligini ifodalashni mashq qil."
  }
];

export function matchReadyTopic(topic, grade, subject) {
  const normalize = value => value.normalize('NFC').toLowerCase().replace(/[‘’ʻʼ\x60']/g, '').replace(/\s+/g, ' ').trim();
  const text = normalize(topic);
  return topics.find(lesson => lesson.grade === grade && (!subject || lesson.subject === subject) && normalize(lesson.title) === text);
}
