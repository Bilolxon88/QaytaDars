import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { randomBytes, randomUUID, createHash, scrypt as derive, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { catalog, publicLesson } from '../data/catalog.js';
import { freeDailyLessons } from '../data/plans.js';
import { matchReadyTopic, subjects } from '../data/topics.js';
import { get, list, save, insert, remove, consume, refund, saveLessonQuestions } from './store.js';
import { completeStudyRetries, generateLesson, provider } from './ai.js';
import { liveConversation } from './live-conversation.js';

const app = express();
const scrypt = promisify(derive);
const hash = value => createHash('sha256').update(value).digest('hex');
const fail = (status, message) => Object.assign(new Error(message), { status });
const clean = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const gradeOf = value => Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 11 ? Number(value) : 9;
const tzDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const teacher = req => { if (req.user?.role !== 'teacher') throw fail(403, 'Bu bo‘lim o‘qituvchilar uchun.'); };
const student = req => { if (req.user?.role !== 'student') throw fail(403, 'Bu bo‘lim o‘quvchilar uchun.'); };
const publicUser = ({ id, name, role, grade, theme }) => ({ id, name, role, grade, theme });
const cookieName = 'qaytadars_session';
const sessionAge = 14 * 24 * 60 * 60 * 1000;
const discountQuestion = catalog.find(lesson => lesson.id === 'foiz').questions.find(question => question.diagnoses);

function gradeQuestion(question, answer) {
  const correct = answer === question.correct;
  const diagnosis = !correct && question.diagnoses?.[answer];
  return {
    correct, choice: question.options[answer], solution: question.options[question.correct],
    explanation: question.explanation, ...(diagnosis && { diagnosis }),
  };
}

app.disable('x-powered-by');
if (process.env.VERCEL) app.set('trust proxy', 1);
app.use(helmet({
  contentSecurityPolicy: { directives: { imgSrc: ["'self'", 'data:'], scriptSrc: ["'self'", "'wasm-unsafe-eval'"], workerSrc: ["'self'"], upgradeInsecureRequests: process.env.VERCEL ? [] : null } },
  strictTransportSecurity: process.env.VERCEL ? undefined : false,
}));
const recognitionPolicy = helmet.contentSecurityPolicy({
  useDefaults: false,
  directives: { defaultSrc: ["'none'"], scriptSrc: ["'self'", "'unsafe-eval'"], connectSrc: ["'self'"] },
});
app.use((req, res, next) => /^\/assets\/vosk\.worker-[\w-]+\.js$/.test(req.path) ? recognitionPolicy(req, res, next) : next());
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const origin = req.get('origin');
    if (req.get('sec-fetch-site') === 'cross-site' || (origin && origin !== `${req.protocol}://${req.get('host')}` && req.get('sec-fetch-site') !== 'same-origin'))
      return next(fail(403, 'So‘rov manzili mos kelmadi.'));
    if (!req.is('application/json')) return next(fail(415, 'So‘rov formati mos kelmadi.'));
  }
  next();
});
app.use('/api', express.json({ limit: '3mb' }));
const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 35, standardHeaders: 'draft-8', legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ error: 'Juda ko‘p urinish. Birozdan keyin yana urinib ko‘ring.' }) });
const rawSession = req => (req.get('cookie') || '').match(/(?:^|; )qaytadars_session=([a-f0-9]{64})(?:;|$)/)?.[1];
const cookie = { httpOnly: true, sameSite: 'lax', secure: Boolean(process.env.VERCEL), path: '/' };

async function session(req, res, user) {
  const old = rawSession(req);
  if (old) await remove('sessions', hash(old));
  const token = randomBytes(32).toString('hex');
  await insert('sessions', { id: hash(token), userId: user.id, expires: Date.now() + sessionAge });
  res.cookie(cookieName, token, { ...cookie, maxAge: sessionAge }).json({ user: publicUser(user) });
}

app.get('/api/health', (_req, res) => res.json({
  ok: true, ai: provider() || null, image: Boolean(provider()),
  storage: process.env.MONGODB_URI ? 'mongodb' : process.env.VERCEL ? 'unconfigured' : 'sqlite',
}));
app.get('/api/demo/discount', (req, res) => {
  const question = req.query.stage === 'retry' ? discountQuestion.retry : discountQuestion;
  const { prompt, options } = question;
  res.json({ prompt, options });
});
app.post('/api/demo/discount', (req, res) => {
  const { stage, answer } = req.body;
  if (!['first', 'retry'].includes(stage)) throw fail(400, 'Mashq bosqichi noto‘g‘ri.');
  const question = stage === 'retry' ? discountQuestion.retry : discountQuestion;
  if (!Number.isInteger(answer) || answer < 0 || answer >= question.options.length)
    throw fail(400, 'Javobni tanlang.');
  const result = gradeQuestion(question, answer);
  res.json(stage === 'retry' && !result.correct ? { correct: false } : result);
});
app.post('/api/register', authLimit, async (req, res) => {
  const name = clean(req.body.name, 55);
  const username = clean(req.body.username, 32).toLowerCase();
  const password = req.body.password;
  const role = req.body.role === 'teacher' ? 'teacher' : 'student';
  if (name.length < 2 || !/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(username) ||
      typeof password !== 'string' || password.length < 8 || password.length > 128)
    throw fail(400, 'Ism, kamida 3 belgili foydalanuvchi nomi va 8 belgili parol kiriting.');
  const salt = randomBytes(16).toString('hex');
  const digest = (await scrypt(password, salt, 64)).toString('hex');
  const user = await insert('users', { id: username, name, role, grade: gradeOf(req.body.grade), theme: 'system', salt, digest });
  if (!user) throw fail(409, 'Bu foydalanuvchi nomi band.');
  await session(req, res, user);
});
app.post('/api/login', authLimit, async (req, res) => {
  const username = clean(req.body.username, 32).toLowerCase();
  const password = req.body.password;
  if (!username || typeof password !== 'string' || password.length > 128) throw fail(400, 'Kirish ma’lumotlarini tekshiring.');
  const user = await get('users', username);
  const expected = Buffer.from(user?.digest || '00'.repeat(64), 'hex');
  const actual = await scrypt(password, user?.salt || 'invalid-username', 64);
  if (!timingSafeEqual(expected, actual) || !user) throw fail(401,
    'Kira olmadik. Ro‘yxatdan o‘tishda tanlagan foydalanuvchi nomi va parolni tekshirib, qayta urin.');
  await session(req, res, user);
});
app.post('/api/logout', async (req, res) => {
  const token = rawSession(req);
  if (token) await remove('sessions', hash(token));
  res.clearCookie(cookieName, cookie).json({ ok: true });
});
app.use('/api', async (req, res, next) => {
  const token = rawSession(req);
  if (token) {
    const record = await get('sessions', hash(token));
    if (record?.expires > Date.now()) req.user = await get('users', record.userId);
    else if (record) await remove('sessions', record.id);
  }
  next();
});
app.get('/api/me', (req, res) => res.json({ user: req.user ? publicUser(req.user) : null }));
app.use('/api/voice', liveConversation(findLesson));
app.get('/api/lessons/:id', async (req, res) => res.json(publicLesson(await findLesson(req, req.params.id))));
app.post('/api/attempt', async (req, res) => {
  const lesson = await findLesson(req, clean(req.body.id, 90));
  if (!lesson.questions.length) throw fail(409, 'Bu darsning testi hali tayyor emas.');
  const { answers } = req.body;
  if (!Array.isArray(answers) || answers.length !== lesson.questions.length ||
      answers.some((answer, index) => !Number.isInteger(answer) || answer < 0 || answer >= lesson.questions[index].options.length))
    throw fail(400, 'Har bir savolga javob bering.');
  const results = lesson.questions.map((question, index) => ({
    index, skill: question.skill, ...gradeQuestion(question, answers[index]),
  }));
  const score = results.filter(result => result.correct).length;
  const assignmentId = clean(req.body.assignmentId, 90);
  let assignment;
  if (assignmentId) {
    assignment = await get('assignments', assignmentId);
    if (assignment?.lessonId !== lesson.id || !req.user || !await get('members', `${assignment.classId}:${req.user.id}`))
      throw fail(403, 'Bu topshiriq uchun sinfga qo‘shiling.');
  }
  if (req.user) {
    const id = `${req.user.id}:${lesson.id}`;
    await save('progress', { id, userId: req.user.id, lessonId: lesson.id, title: lesson.title, subject: lesson.subject, image: lesson.image || null, state: 'complete', score, total: results.length });
    await Promise.all(results.filter(result => !result.correct).map(result => {
      const reviewId = id + ':' + result.index;
      return save('reviews', { id: reviewId, userId: req.user.id, lessonId: lesson.id, title: lesson.title, subject: lesson.subject, ...result, mastered: false });
    }));
    await remove('drafts', [req.user.id, lesson.id, assignmentId].join(':'));
    if (assignment) await save('submissions', { id: assignment.id + ':' + req.user.id, assignmentId: assignment.id, classId: assignment.classId, userId: req.user.id,
      lessonId: lesson.id, title: lesson.title, score, attemptId: randomUUID(),
      results: results.map(({ index, skill, correct, diagnosis }) => ({ index, skill, correct, ...(diagnosis && { diagnosis: diagnosis.title }) })) });
  }
  res.json({ score, total: results.length, results });
});
app.get('/api/retry/:id/:index', async (req, res) => {
  const lesson = await findLesson(req, req.params.id);
  const question = lesson.questions[Number(req.params.index)];
  if (!question) throw fail(404, 'Mashq topilmadi.');
  if (!question.retry) return res.json({ available: false, skill: question.skill, study: question.study, subject: lesson.subject });
  const { prompt, options, englishSpeech } = question.retry;
  res.json({ available: true, prompt, options, skill: question.skill, subject: lesson.subject, ...(englishSpeech && { englishSpeech }) });
});
app.post('/api/retry', async (req, res) => {
  const lesson = await findLesson(req, clean(req.body.id, 90));
  const question = lesson.questions[req.body.index];
  const answer = req.body.answer;
  if (!Number.isInteger(req.body.index) || !question || !Number.isInteger(answer) || answer < 0)
    throw fail(400, 'Javobni tanlang.');
  if (!question.retry) throw fail(409, 'Bu ko‘nikma uchun yangi mashq mavjud emas.');
  if (answer >= question.retry.options.length) throw fail(400, 'Javobni tanlang.');
  const correct = answer === question.retry.correct;
  if (correct && req.user) {
    const id = `${req.user.id}:${lesson.id}:${req.body.index}`;
    const entry = await get('reviews', id);
    if (entry) await save('reviews', { ...entry, mastered: true });
    const assignmentId = clean(req.body.assignmentId, 90);
    if (assignmentId) {
      const submission = await get('submissions', assignmentId + ':' + req.user.id);
      const diagnosed = submission?.lessonId === lesson.id && submission.results.some(result =>
        result.index === req.body.index && result.diagnosis && !result.correct);
      if (diagnosed) {
        const evidenceId = submission.id + ':' + req.body.index;
        await save('corrections', { id: evidenceId, classId: submission.classId, attemptId: submission.attemptId });
      }
    }
  }
  res.json({ correct, explanation: question.retry.explanation });
});
app.get('/api/hint/:id/:index/:step', async (req, res) => {
  const lesson = await findLesson(req, req.params.id);
  const question = lesson.questions[Number(req.params.index)];
  const hint = question?.hints?.[Number(req.params.step)];
  if (!hint) throw fail(404, 'Ishora topilmadi.');
  res.json({ hint });
});

app.use('/api', (req, res, next) => req.user ? next() : next(fail(401, 'Davom etish uchun akkauntga kiring.')));
app.patch('/api/me', async (req, res) => {
  const theme = ['light','dark','system'].includes(req.body.theme) ? req.body.theme : req.user.theme;
  const grade = req.body.grade === undefined ? req.user.grade : gradeOf(req.body.grade);
  const user = await save('users', { ...req.user, theme, grade });
  res.json({ user: publicUser(user) });
});
app.get('/api/progress', async (req, res) => {
  const records = await list('progress', { userId: req.user.id });
  res.json(records);
});
app.post('/api/progress', async (req, res) => {
  const lesson = await findLesson(req, clean(req.body.id, 90));
  const id = `${req.user.id}:${lesson.id}`;
  await insert('progress', { id, userId: req.user.id, lessonId: lesson.id, title: lesson.title, subject: lesson.subject, image: lesson.image || null, state: 'reading' });
  res.json({ ok: true });
});
app.get('/api/drafts/:id', async (req, res) => {
  const lesson = await findLesson(req, req.params.id);
  const assignmentId = clean(req.query.assignment, 90);
  res.json(await get('drafts', [req.user.id, lesson.id, assignmentId].join(':')) || {});
});
app.put('/api/drafts/:id', async (req, res) => {
  const lesson = await findLesson(req, req.params.id);
  const assignmentId = clean(req.body.assignmentId, 90);
  const { phase, answers } = req.body;
  if (!['dars', 'mashq', 'test'].includes(phase) || !Array.isArray(answers) || answers.length >= lesson.questions.length ||
      answers.some((answer, index) => !Number.isInteger(answer) || answer < 0 || answer >= lesson.questions[index].options.length))
    throw fail(400, 'Dars jarayonini saqlab bo‘lmadi.');
  await save('drafts', { id: [req.user.id, lesson.id, assignmentId].join(':'), phase, answers });
  res.json({ ok: true });
});
app.get('/api/reviews', async (req, res) => res.json(await list('reviews', { userId: req.user.id })));
app.post('/api/lessons', async (req, res) => {
  const topic = clean(req.body.topic, 450);
  const grade = gradeOf(req.body.grade);
  const subject = subjects.includes(req.body.subject) ? req.body.subject : '';
  const image = req.body.image;
  if (image && (typeof image !== 'string' || image.length > 2800000 ||
      !/^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(image)))
    throw fail(400, 'JPG, PNG yoki WebP formatidagi 2 MB gacha rasm yuklang.');
  if (topic.length < 3 && !image) throw fail(400, 'Mavzu yoki surat qo‘shing.');
  const requestId = hash(JSON.stringify(['study-uz-v5', req.user.id, topic, grade, subject, image || '']));
  const existing = await get('generated', requestId);
  if (existing) return res.json(publicLesson(completeStudyRetries(existing)));
  const sampleTopic = !image && matchReadyTopic(topic, grade, subject);
  const sample = sampleTopic && catalog.find(lesson => lesson.id === sampleTopic.id);
  if (sample) return res.json(publicLesson(sample));
  if (!provider()) throw fail(503, 'Yangi mavzu va surat uchun jonli AI kerak. Tayyor darslarni Mavzular bo‘limidan oching.');
  const memberships = await list('members', { userId: req.user.id });
  const classrooms = await Promise.all(memberships.map(value => get('classes', value.classId)));
  const funded = classrooms.find(value => value?.plan === 'school');
  const quotaId = funded ? `class:${funded.id}:${tzDay().slice(0, 7)}` : `user:${req.user.id}:${tzDay()}`;
  if (!await consume(quotaId, funded ? 300 : freeDailyLessons))
    throw fail(429, funded ? 'Sinfning oylik AI darslari tugadi.' : `Bugungi ${freeDailyLessons} ta yangi AI darsi ishlatildi. Saqlangan darslar ochiq.`);
  try {
    const lesson = await generateLesson({ topic, grade, subject, image, explanationOnly: req.body.explanationOnly === true });
    lesson.id = requestId;
    lesson.createdBy = req.user.id;
    const saved = await insert('generated', lesson);
    if (!saved) await refund(quotaId);
    res.json(publicLesson(completeStudyRetries(saved || await get('generated', requestId))));
  } catch (error) {
    await refund(quotaId);
    throw error;
  }
});

const quizLimit = rateLimit({ windowMs: 60_000, limit: 6, keyGenerator: req => req.user.id,
  handler: (_req, res) => res.status(429).json({ error: 'Biroz kutib, mashqni yana so‘rab ko‘r.' }) });
app.post('/api/lessons/:id/quiz', quizLimit, async (req, res) => {
  const lesson = await findLesson(req, req.params.id);
  if (lesson.questions.length) return res.json(publicLesson(lesson));
  const result = await generateLesson({ topic: lesson.title, grade: lesson.grade, subject: lesson.subject, savedLesson: lesson });
  if (!result.questions.length) throw fail(503, 'Mashq hozir tayyorlanmadi. Dars ochiq, mashqni yana so‘rab ko‘r.');
  const saved = await saveLessonQuestions(lesson.id, completeStudyRetries(result).questions);
  if (!saved) throw fail(404, 'Dars topilmadi.');
  res.json(publicLesson(saved));
});

async function findLesson(req, id) {
  const sample = catalog.find(item => item.id === id);
  if (sample) return sample;
  if (!req.user || !/^[a-f0-9]{64}$/.test(id)) throw fail(404, 'Dars topilmadi.');
  const lesson = await get('generated', id);
  if (!lesson) throw fail(404, 'Dars topilmadi.');
  if (lesson.createdBy === req.user.id) return completeStudyRetries(lesson);
  const memberships = await list('members', { userId: req.user.id });
  for (const member of memberships) {
    if ((await list('assignments', { classId: member.classId, lessonId: id }, 1)).length) return completeStudyRetries(lesson);
  }
  throw fail(404, 'Dars topilmadi.');
}

app.get('/api/classes', async (req, res) => {
  if (req.user.role === 'teacher') return res.json(await list('classes', { ownerId: req.user.id }));
  const memberships = await list('members', { userId: req.user.id });
  const classrooms = await Promise.all(memberships.map(value => get('classes', value.classId)));
  res.json(classrooms.filter(Boolean).map(({ id, name, grade, plan }) => ({ id, name, grade, plan })));
});
app.post('/api/classes', async (req, res) => {
  teacher(req);
  const name = clean(req.body.name, 48);
  if (name.length < 2) throw fail(400, 'Sinf nomini kiriting.');
  const id = randomBytes(5).toString('hex').toUpperCase();
  const room = await insert('classes', { id, ownerId: req.user.id, name, grade: gradeOf(req.body.grade), plan: 'free' });
  if (!room) throw fail(409, 'Sinf kodi band. Yana urinib ko‘ring.');
  await insert('members', { id: id + ':' + req.user.id, userId: req.user.id, classId: id, role: 'teacher' });
  res.json(room);
});
app.post('/api/classes/join', async (req, res) => {
  student(req);
  const code = clean(req.body.code, 16).toUpperCase();
  const room = await get('classes', code);
  if (!room) throw fail(404, 'Bu sinf kodi topilmadi.');
  await insert('members', { id: code + ':' + req.user.id, userId: req.user.id, classId: code, role: 'student' });
  res.json({ id: room.id, name: room.name, grade: room.grade, plan: room.plan });
});
app.get('/api/assignments', async (req, res) => {
  const memberships = await list('members', { userId: req.user.id });
  const records = await Promise.all(memberships.map(value => list('assignments', { classId: value.classId })));
  const done = await list('submissions', { userId: req.user.id });
  const completed = new Set(done.map(value => value.assignmentId));
  res.json(records.flat().sort((a,b) => b.updatedAt - a.updatedAt).map(value => ({ ...value, done: completed.has(value.id) })));
});
app.post('/api/assignments', async (req, res) => {
  teacher(req);
  const room = await get('classes', clean(req.body.classId, 16));
  if (room?.ownerId !== req.user.id) throw fail(404, 'Sinf topilmadi.');
  const lesson = await findLesson(req, clean(req.body.lessonId, 90));
  const due = clean(req.body.due, 32);
  if (due && (!/^\d{4}-\d{2}-\d{2}$/.test(due) || !Number.isFinite(Date.parse(due)) || new Date(due).toISOString().slice(0, 10) !== due)) throw fail(400, 'Muddat sanasini tekshiring.');
  const record = await insert('assignments', { id: randomUUID(), classId: room.id, className: room.name,
    lessonId: lesson.id, due, title: lesson.title, subject: lesson.subject });
  res.json(record);
});
app.get('/api/classes/:id/report', async (req, res) => {
  teacher(req);
  const room = await get('classes', req.params.id);
  if (room?.ownerId !== req.user.id) throw fail(404, 'Sinf topilmadi.');
  const [members, assignments, submissions, corrections] = await Promise.all([
    list('members', { classId: room.id, role: 'student' }, 1000),
    list('assignments', { classId: room.id }),
    list('submissions', { classId: room.id }, 5000),
    list('corrections', { classId: room.id }, 5000),
  ]);
  const skills = new Map();
  const diagnoses = new Map();
  const assignmentId = req.query.assignment;
  if (assignmentId && !assignments.some(item => item.id === assignmentId)) throw fail(404, 'Topshiriq topilmadi.');
  const evidence = new Map(corrections.map(item => [item.id, item.attemptId]));
  for (const submission of submissions) {
    if (assignmentId && submission.assignmentId !== assignmentId) continue;
    for (const result of submission.results) {
      const item = skills.get(result.skill) || { skill: result.skill, correct: 0, total: 0 };
      item.correct += Number(result.correct);
      item.total++;
      skills.set(item.skill, item);
      if (result.diagnosis && !result.correct) {
        const group = diagnoses.get(result.diagnosis) || { title: result.diagnosis, students: new Set(), recovered: new Set() };
        group.students.add(submission.userId);
        if (submission.attemptId && evidence.get(submission.id + ':' + result.index) === submission.attemptId) group.recovered.add(submission.userId);
        diagnoses.set(result.diagnosis, group);
      }
    }
  }
  res.json({ classId: room.id, members: members.length, skills: [...skills.values()].sort((a,b) => a.correct / a.total - b.correct / b.total),
    misconceptions: [...diagnoses.values()].map(({ title, students, recovered }) => ({ title, students: students.size, recovered: recovered.size }))
      .sort((first, second) => second.students - first.students),
    completed: new Set(submissions.map(value => value.userId)).size,
    assignments: assignments.map(item => ({ ...item, completed: submissions.filter(value => value.assignmentId === item.id).length })) });
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Sahifa topilmadi.' }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status = Number.isInteger(error.status) ? error.status : 500;
  if (status === 500) console.error(error.name, error.code || '');
  res.status(status).json({ error: status === 413 ? 'Rasm hajmi juda katta.' : status === 500 ? 'Serverda muammo yuz berdi.' : error.message });
});
export default app;
