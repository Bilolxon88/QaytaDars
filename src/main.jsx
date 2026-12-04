import React, { createContext, lazy, Suspense, useContext, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowUpRight, AudioLines, BookOpen, BookOpenCheck, Check, ChevronDown, ChevronLeft, ChevronRight, ClipboardList, Clock3, Copy, FlaskConical, GraduationCap, Lightbulb, LogOut, Menu, Mic, Moon, Paperclip, Plus, Search, Settings2, Sun, TrendingUp, UserRound, Users, X } from 'lucide-react';
import '@fontsource-variable/geist';
import '@fontsource-variable/newsreader';
import { freeDailyLessons } from '../data/plans.js';
import { matchReadyTopic, topics as catalog, subjects } from '../data/topics';
import { ListenButton, VoiceProvider, questionSpeech } from './voice.jsx';
import { englishSubject, russianSubject, lessonLanguage, lessonSpeech, questionSpeechParts, speechSubject } from '../data/speech.js';
import './style.css';
import Optics from './optics.jsx';
import Landing from './landing.jsx';
import './studio.css';

const Context = createContext(null);
const useApp = () => useContext(Context);
const grades = Array.from({ length: 11 }, (_, i) => i + 1);
const sampleFor = id => catalog.find(item => item.id === id);
const lessonLink = id => sampleFor(id) ? '/dars/' + id + '/' : '/#/dars/' + id;
const navigate = path => { location.assign(location.pathname === '/' ? '#' + path : '/' + '#' + path); };
const getRoute = () => (location.hash.startsWith('#/') ? location.hash.slice(1) : location.pathname).split('/').filter(Boolean);
const LiveConversation = lazy(() => import('./live-conversation.jsx'));
const MistakeLab = lazy(() => import('./mistake-lab.jsx'));
const DiscountStudio = lazy(() => import('./discount-studio.jsx'));

function TutorEntry({ lesson }) {
  const [open, setOpen] = useState(false);
  return <div className="tutor-entry">
    <button className="button subtle voice-button" type="button" aria-expanded={open} onClick={() => setOpen(!open)}><Mic size={17} /> {open ? 'Suhbatni yopish' : 'Mavzu haqida gaplashish'}</button>
    {open && <Suspense fallback={<Loading text="Suhbat ochilmoqda…" />}><LiveConversation lesson={lesson} /></Suspense>}
  </div>;
}
const currentTheme = () => localStorage.getItem('qd-theme') || 'system';
const dueText = due => due ? new Intl.DateTimeFormat('uz-UZ', {day:'numeric', month:'short', year:'numeric', timeZone:'UTC'}).format(new Date(due + 'T00:00:00Z')) : 'Muddat belgilanmagan';

async function api(path, body, method = body === undefined ? 'GET' : 'POST') {
  const result = await fetch('/api' + path, { method, ...(body !== undefined && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
  const value = await result.json().catch(() => null);
  if (!result.ok || !value) throw new Error(value?.error || 'Server bilan aloqa uzildi. Yana urinib ko‘ring.');
  return value;
}

function useLoad(path, initial, revision = 0) {
  const [state, set] = useState({ data: initial, loading: Boolean(path), error: '' });
  useEffect(() => {
    let active = true;
    if (path) {
      set(previous => ({ ...previous, loading: true, error: '' }));
      api(path).then(data => active && set({ data, loading: false, error: '' }))
        .catch(error => active && set(previous => ({ ...previous, loading: false, error: error.message })));
    } else set({ data: initial, loading: false, error: '' });
    return () => { active = false; };
  }, [path, revision]);
  return state;
}

function App() {
  const [route, setRoute] = useState(getRoute);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState(currentTheme);
  const [darkSystem, setDarkSystem] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  const [toast, setToast] = useState('');
  const [revision, setRevision] = useState(0);
  const [health, setHealth] = useState(null);
  const [pending, setPending] = useState(null);
  const refresh = () => setRevision(n => n + 1);

  useEffect(() => {
    const handler = () => {
      setRoute(getRoute());
      if (!location.hash || location.hash.startsWith('#/')) window.scrollTo(0, 0);
    };
    const media = matchMedia('(prefers-color-scheme: dark)');
    const system = event => setDarkSystem(event.matches);
    window.addEventListener('hashchange', handler);
    media.addEventListener('change', system);
    api('/me').then(({ user: account }) => {
      setUser(account);
      if (account) setTheme(account.theme);
    }).catch(error => setToast(error.message)).finally(() => setLoading(false));
    api('/health').then(setHealth).catch(() => {});
    return () => { window.removeEventListener('hashchange', handler); media.removeEventListener('change', system); };
  }, []);

  const dark = theme === 'dark' || (theme === 'system' && darkSystem);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]').setAttribute('content', dark ? '#162720' : '#f3f4e9');
    localStorage.setItem('qd-theme', theme);
  }, [theme, dark]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  async function changeTheme(value) {
    setTheme(value);
    if (user) {
      try { setUser((await api('/me', { theme: value }, 'PATCH')).user); }
      catch (error) { setToast(error.message); }
    }
  }

  function authenticate(account) {
    setUser(account);
    setTheme(account.theme);
    refresh();
    navigate(account.role === 'teacher' ? '/sinf' : '/yangi-dars');
  }

  const [page, id, assignmentId] = route;
  useEffect(() => {
    const lesson = page === 'dars' && sampleFor(id);
    const title = lesson?.title || ({ 'yangi-dars': 'Yangi dars', namoyish: 'Interaktiv namoyish', laboratoriya: 'Xato laboratoriyasi', ovoz: id === 'chegirma' ? 'Chegirma doskasi' : 'Jonli suhbat', mavzular: 'Tayyor darslar' }[page] || '');
    document.title = title ? title + ' | QaytaDars' : 'QaytaDars — o‘zbekcha darslar va adaptiv testlar';
  }, [page, id]);
  const guard = (element, copy) => loading ? <Loading /> : user ? element : <SignInNotice text={copy} />;
  let screen;
  switch (page) {
    case 'yangi-dars': screen = <Home />; break;
    case 'mavzular': screen = <Explore />; break;
    case 'dars': screen = <Lesson key={id + (assignmentId || '')} id={id} assignmentId={assignmentId} />; break;
    case 'namoyish': screen = <DiscountDemo />; break;
    case 'laboratoriya': screen = <Suspense fallback={<Loading text="Tajriba ochilmoqda…" />}><MistakeLab /></Suspense>; break;
    case 'ovoz': screen = <Suspense fallback={<Loading text="Ovozli suhbat ochilmoqda…" />}>{id === 'chegirma' ? <DiscountStudio /> : <LiveConversation />}</Suspense>; break;
    case 'darslarim': screen = guard(<History />, 'Darslaringni akkauntingda saqla.'); break;
    case 'xatolar': screen = guard(<Notebook />, 'Xatolar daftarini ochish uchun akkauntingga kir.'); break;
    case 'takrorlash': screen = guard(<Daily />, 'Avvalgi natijalaring asosida mashq qilish uchun akkauntingga kir.'); break;
    case 'kirish':
    case 'royxat': screen = <Auth key={page} signup={page === 'royxat'} complete={authenticate} />; break;
    case 'sinf': screen = guard(user?.role === 'teacher' ? <Teacher /> : <Classroom />, 'Sinf topshiriqlari uchun akkauntingga kir.'); break;
    case 'tariflar': screen = <Plans />; break;
    case 'sozlamalar': screen = <Preferences />; break;
    default: screen = <Landing demo={<DiscountDemo embedded />} />;
  }

  return <Context.Provider value={{ user, setUser, theme, dark, changeTheme, setToast, health, revision, refresh, page, loading, pending, setPending }}>
    <Header /><div className="site-shell" data-page={page || 'bosh'}><main id="main">{screen}</main>
    <footer className="site-footer"><Brand /><div><a href="/#/mavzular">Mavzular</a><a href="/#/ovoz">Jonli suhbat</a><a href="/#/tariflar">Tariflar</a><a href="/#/sozlamalar">Sozlamalar</a></div></footer></div>
    {toast && <div className="toast" role="status"><span>{toast}</span><button className="icon-button" aria-label="Yopish" onClick={() => setToast('')}><X size={17} /></button></div>}
  </Context.Provider>;
}

function Brand() { return <a href="/#/" className="brand" aria-label="QaytaDars bosh sahifa"><img src="/icon.svg" alt="" />QaytaDars<span>.</span></a>; }

function Header() {
  const { user, dark, changeTheme, page, setUser, setToast } = useApp();
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [page]);
  const links = [['Mavzular', 'mavzular'], ['Jonli suhbat', 'ovoz'], ['Darslarim', 'darslarim'], ['Xatolar daftari', 'xatolar'], ['Sinf', 'sinf']];
  const welcomeLinks = [['Dars tartibi', '#dars-tartibi'], ['Test sinovi', '#mini-test'], ['Laboratoriya', '#optika-tajriba'], ['Tayyor darslar', '#tayyor-mavzular'], ['Jonli suhbat', '#/ovoz']];
  async function logout() {
    try { await api('/logout', {}); setUser(null); setMenu(false); navigate('/'); }
    catch (error) { setToast(error.message); }
  }
  return <header className={page ? 'site-header' : 'site-header landing-header'}>
    <a className="skip" href="#main" onClick={event => { event.preventDefault(); const main = document.querySelector('main'); main.tabIndex = -1; main.focus(); }}>Asosiy mazmunga o‘tish</a>
    <div className="header-inner">
      <Brand />
      <nav aria-label="Asosiy menyu" className={menu ? 'site-nav open' : 'site-nav'}>{page ? links.map(([text, path]) => <a href={'#/' + path} className={(page === path ? 'active ' : '') + (path === 'ovoz' ? 'nav-voice' : '')} aria-current={page === path ? 'page' : undefined} key={path}>{path === 'ovoz' && <AudioLines size={17} />}{text}</a>)
        : welcomeLinks.map(([label, href]) => <a href={href} key={href} onClick={() => setMenu(false)}>{label}</a>)}
        <a className="mobile-only" href="#/tariflar">Tariflar</a>{user && <button className="mobile-only nav-button" onClick={logout}>Chiqish</button>}</nav>
      <div className="header-actions">
        <button className="icon-button" aria-label={dark ? 'Yorug‘ rejim' : 'Qorong‘i rejim'} onClick={() => changeTheme(dark ? 'light' : 'dark')}>{dark ? <Sun size={19} /> : <Moon size={19} />}</button>
        {user ? <><a className="avatar" aria-label="Akkaunt sozlamalari" title={user.name} href="#/sozlamalar">{user.name.at(0).toUpperCase()}</a><button className="icon-button desktop-only" aria-label="Chiqish" onClick={logout}><LogOut size={18} /></button></> : <a className="button button-small" href="#/kirish"><UserRound size={16} /> Kirish</a>}
        <button className="icon-button mobile-only" aria-label="Menyu" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X size={22} /> : <Menu size={22} />}</button>
      </div>
    </div>
  </header>;
}

function Loading({ text = 'Yuklanmoqda…' }) { return <div className="loading" role="status"><span className="spinner" />{text}</div>; }
function Alert({ text }) { return text ? <p className="alert" role="alert">{text}</p> : null; }
function Empty({ icon: Icon = BookOpen, title, body, href, button }) {
  return <div className="empty"><span className="tile-icon"><Icon size={25} /></span><h2>{title}</h2><p>{body}</p>{href && <a className="button" href={href}>{button}</a>}</div>;
}
function SignInNotice({ text }) { return <div className="section page"><Empty icon={UserRound} title="Akkauntingga kir" body={text} href="#/kirish" button="Kirish" /></div>; }
function Select({ children, ...props }) { return <span className="select"><select {...props}>{children}</select><ChevronDown size={15} aria-hidden="true" /></span>; }
function GradeSelect(props) { return <Select {...props}>{grades.map(grade => <option key={grade} value={grade}>{grade}-sinf</option>)}</Select>; }
function PageHeading({ title, detail, children }) { return <div className="page-heading"><div><h1>{title}</h1>{detail && <p>{detail}</p>}</div>{children}</div>; }
const topicTone = subject => ['Fizika', 'Kimyo', 'Tabiiy fanlar'].includes(subject) ? 'lavender'
  : ['Tarix', 'Geografiya', 'Adabiyot'].includes(subject) ? 'peach'
    : ['Matematika', 'Algebra', 'Geometriya', 'Informatika'].includes(subject) ? 'sun' : 'mint';
function LinkCard({ item }) {
  return <a href={lessonLink(item.id)} className="topic-card" data-tone={topicTone(item.subject)}>
    {item.image && <img src={item.image} alt="" loading="lazy" />}
    {!item.image && item.lettering && <div className="language-tile" lang={item.subject === 'Rus tili' ? 'ru' : 'en'} aria-hidden="true">{item.lettering}</div>}
    <div className="topic-copy"><span className="tag">{item.subject} · {item.grade}-sinf</span><h3>{item.title}</h3><p>{item.summary}</p><span className="card-open" aria-hidden="true"><ArrowUpRight size={19} /></span></div>
  </a>;
}

function Home() {
  const { user, health, revision, pending, setPending } = useApp();
  const [topic, setTopic] = useState(pending?.topic || '');
  const [grade, setGrade] = useState(pending?.grade || user?.grade || 9);
  const [subject, setSubject] = useState(pending?.subject || '');
  const [image, setImage] = useState(pending?.image || '');
  const [fileName, setFileName] = useState(pending?.fileName || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const file = useRef(null);
  const topicBox = useRef(null);
  const progress = useLoad(user && '/progress', [], revision);
  const recent = progress.data[0];

  async function addImage(event) {
    const imageFile = event.target.files[0];
    if (!imageFile) return;
    if (!['image/jpeg','image/png','image/webp'].includes(imageFile.type) || imageFile.size > 2 * 1024 * 1024) {
      setError('JPG, PNG yoki WebP rasm tanlang. Hajmi 2 MB gacha bo‘lsin.');
      event.target.value = '';
      return;
    }
    try {
      const value = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(imageFile);
      });
      setImage(value); setFileName(imageFile.name); setError('');
    } catch { setError('Rasmni o‘qib bo‘lmadi.'); }
  }

  async function start(event) {
    event.preventDefault();
    setError('');
    if (topic.trim().length < 3 && !image) { setError('Mavzuni yozing yoki darslik rasmini qo‘shing.'); return; }
    const sample = !image && matchReadyTopic(topic, grade, subject);
    if (sample) { setPending(null); navigate('/dars/' + sample.id); return; }
    if (!user) { setPending({ topic, grade, subject, image, fileName }); navigate('/kirish'); return; }
    setBusy(true);
    try {
      const lesson = await api('/lessons', { topic, grade, subject: subject || undefined, image: image || undefined, explanationOnly: true });
      setPending(null);
      navigate('/dars/' + lesson.id);
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }

  return <>
    <section className="hero section">
      <div className="hero-inner">
        <div className="hero-copy">
          <h1>Yangi <em>dars yarat.</em></h1>
          <p>Savolingni yoz. Mavzuni o‘zbekcha misol bilan o‘rgan, keyin o‘zingni testda sinab ko‘r.</p>
          <a className="compact-studio-link" href="#/ovoz"><Mic size={18} /> Jonli suhbat <ArrowUpRight size={16} /></a>
          <form className="prompt-box" onSubmit={start}>
            <label className="sr-only" htmlFor="topic">Mavzu yoki savoling</label>
            <textarea id="topic" ref={topicBox} value={topic} onChange={event => setTopic(event.target.value)} placeholder="Masalan, nega oy shakli o‘zgaradi?" maxLength={450} rows={3} />
            {fileName && <div className="file-name"><Paperclip size={15} />{fileName}<button type="button" className="icon-button" aria-label="Rasmni olib tashlash" onClick={() => { setImage(''); setFileName(''); file.current.value = ''; }}><X size={15} /></button></div>}
            <div className="prompt-controls"><div><GradeSelect aria-label="Sinf" value={grade} onChange={event => setGrade(Number(event.target.value))} />
              <Select aria-label="Dars fani" value={subject} onChange={event => setSubject(event.target.value)}>
                <option value="">Fan: avtomatik</option><option value={englishSubject}>{englishSubject}</option><option value={russianSubject}>{russianSubject}</option>
              </Select>
              <button type="button" title="Rasm qo‘shish" aria-label="Rasm qo‘shish" className="button subtle attach" onClick={() => file.current.click()}><Paperclip size={17} /><span>Rasm</span></button>
              <input className="sr-only" type="file" ref={file} accept="image/jpeg,image/png,image/webp" onChange={addImage} tabIndex={-1} aria-label="Rasm yuklash" /></div>
              <button className="button" disabled={busy} type="submit">{busy ? 'Dars tayyorlanmoqda…' : 'Darsni boshlash'}</button></div>
          </form>
          <Alert text={error} />
          {error && <a className="simple-link" href="#/mavzular">Tayyor darsni ochish</a>}
          {health && !health.ai && <p className="mode-label"><span /> Namoyish rejimi <b>·</b> <a href="#/mavzular">Tayyor darslarni ochish</a></p>}
          <div className="quick-topics" aria-label="Mavzu misollari">{['Foiz va chegirma', 'Yorug‘likning sinishi'].map(item => <button key={item} onClick={() => {setTopic(item); setSubject(''); topicBox.current.focus();}}>{item}</button>)}</div>
        </div>
        <Optics />
      </div>
    </section>
    <div className="section return-grid">
      <a className="return-card" href={recent ? '#/dars/' + recent.lessonId : '#/mavzular'}><span className="tile-icon"><BookOpenCheck size={23} /></span><span><strong>{recent ? 'Davom ettirish' : 'Mavzularni ko‘rish'}</strong><small>{recent ? recent.title : 'Fan va sinf bo‘yicha darslar'}</small></span><ChevronRight size={20} /></a>
      <a className="return-card" href="#/takrorlash"><span className="tile-icon amber"><Clock3 size={23} /></span><span><strong>Bugungi 5 daqiqa</strong><small>Avvalgi xatolaring asosida qisqa mashq</small></span><ChevronRight size={20} /></a>
      <a className="return-card" href="#/namoyish"><span className="tile-icon"><FlaskConical size={22} /></span><span><strong>1 daqiqalik namoyish</strong><small>Xatodan keyingi yangi mashq</small></span><ChevronRight size={20} /></a>
    </div>
    <section className="section discovery"><div className="section-heading"><h2>Tayyor darslar</h2><a className="simple-link" href="#/mavzular">Barcha mavzular <ArrowUpRight size={17} /></a></div>
      <div className="topic-grid">{[catalog[1],catalog[0],catalog[2]].map(item => <LinkCard key={item.id} item={item} />)}</div></section>
  </>;
}

function Explore() {
  const [subject, setSubject] = useState('');
  const [grade, setGrade] = useState('');
  const [query, setQuery] = useState('');
  const items = catalog.filter(item => (!subject || item.subject === subject) && (!grade || Number(grade) === item.grade) &&
    (item.title + ' ' + item.subject).toLowerCase().includes(query.toLowerCase().trim()));
  return <section className="section page">
    <PageHeading title="Mavzular" detail="Tayyor darsni och yoki o‘zingga kerak mavzuni yoz."><a href="#/yangi-dars" className="button"><Plus size={17} /> Yangi dars</a></PageHeading>
    <div className="filter-row"><label className="search"><Search size={18} /><input aria-label="Mavzu qidirish" value={query} onChange={event => setQuery(event.target.value)} placeholder="Mavzu qidirish" /></label>
      <Select aria-label="Fan" value={subject} onChange={event => setSubject(event.target.value)}><option value="">Barcha fanlar</option>{subjects.map(item => <option key={item}>{item}</option>)}</Select>
      <Select aria-label="Sinf" value={grade} onChange={event => setGrade(event.target.value)}><option value="">Barcha sinflar</option>{grades.map(item => <option value={item} key={item}>{item}-sinf</option>)}</Select>
      <span className="filter-count" aria-live="polite">{items.length} ta dars</span></div>
    {items.length ? <div className="topic-grid">{items.map(item => <LinkCard key={item.id} item={item} />)}</div> :
      <Empty icon={Search} title="Tayyor dars topilmadi" body="Mavzuni yozib, sinfingga mos yangi dars so‘rashing mumkin." href="#/yangi-dars" button="Mavzu yozish" />}
  </section>;
}

function Auth({ signup, complete }) {
  const [role, setRole] = useState('student');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError('');
    const body = Object.fromEntries(new FormData(event.currentTarget));
    body.username = body.username.trim();
    try { complete((await api(signup ? '/register' : '/login', { ...body, role })).user); }
    catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  return <section className="section page auth-layout">
    <aside className="auth-visual"><img src="/media/prism.webp" alt="" /><div><BookOpen size={30} /><p>Darslaringni istalgan qurilmadan davom ettir.</p></div></aside>
    <div className="auth-panel"><h1>{signup ? 'Ro‘yxatdan o‘tish' : 'Akkauntga kirish'}</h1>
      <form className="form" onSubmit={submit}>
        {signup && <><div className="segments" aria-label="Akkaunt turi">{[['student','O‘quvchi'],['teacher','O‘qituvchi']].map(([id,label]) => <button type="button" key={id} className={role === id ? 'selected' : ''} aria-pressed={role === id} onClick={() => setRole(id)}>{label}</button>)}</div>
          <label>Ism<input name="name" autoComplete="given-name" required minLength={2} maxLength={55} /></label></>}
        <label>Foydalanuvchi nomi<input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} autoCorrect="off" aria-describedby="auth-username-hint" required minLength={3} maxLength={32} /></label>
        <small id="auth-username-hint">{signup ? 'Lotin harflari, raqam, nuqta, pastki chiziq yoki tire ishlating.' : 'Ro‘yxatdan o‘tishda tanlagan foydalanuvchi nomingni yoz. Bu to‘liq isming emas.'}</small>
        <div className="auth-password">
          <label>Parol<input type={showPassword ? 'text' : 'password'} name="password" autoComplete={signup ? 'new-password' : 'current-password'} autoCapitalize="none" spellCheck={false} autoCorrect="off" required minLength={signup ? 8 : 1} maxLength={128} /></label>
          <button className="button subtle" type="button" onClick={() => setShowPassword(previous => !previous)}>{showPassword ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}</button>
        </div>
        {signup && role === 'student' && <label>Sinf<GradeSelect name="grade" defaultValue={9} /></label>}
        <Alert text={error} /><button className="button" disabled={busy}>{busy ? 'Biroz kuting…' : signup ? 'Akkaunt yaratish' : 'Kirish'}</button>
      </form>
      <p>{signup ? 'Akkauntingiz bormi?' : 'Birinchi marta kirdingizmi?'} <a className="simple-link" href={signup ? '#/kirish' : '#/royxat'}>{signup ? 'Kirish' : 'Ro‘yxatdan o‘tish'}</a></p></div>
  </section>;
}

const readingStyles = [['simple','Sodda'],['detail','Batafsil'],['example','Hayotiy misol']];

function LessonAudio({ text, label, lesson }) {
  return <ListenButton text={text} label={label} clips={lesson.id === 'present'}
    parts={lessonSpeech(text, lesson.subject)} />;
}

function QuestionAudio({ question, lesson }) {
  return <ListenButton text={questionSpeech(question)} label="Savol va variantlarni tingla" clips={lesson.id === 'present'}
    parts={questionSpeechParts(question, lesson.subject, question.englishSpeech)} />;
}

function LanguageExamples({ lesson }) {
  const language = lessonLanguage(lesson.subject);
  if (!language || !lesson.examples?.length) return null;
  return <section className="language-examples" aria-label="Tarjimali misollar">
    <h2>Misol va tarjima</h2>
    {lesson.examples.map(({ phrase, meaning, why }) => <article className="language-example" key={phrase}>
      <p className="language-phrase" lang={language}>{phrase}</p>
      <p>{meaning}</p>
      <p className="language-why">{why}</p>
      <ListenButton text={phrase} parts={[{ text: phrase, language }]} label="Talaffuzni tingla" />
    </article>)}
  </section>;
}

function Preparation({ lesson, questions }) {
  const [practice, setPractice] = useState(false);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const card = questions[index];
  function move(step) {
    setIndex(value => value + step);
    setRevealed(false);
  }
  const language = speechSubject(lesson.subject);
  const spoken = questions.map(({ skill, study }) => [englishSubject, russianSubject].includes(language) ? study : skill + '. ' + study).join('\n');
  return <section aria-label="Testga tayyorgarlik" className="test-preparation">
    <h2>Testdan oldin bilib ol</h2>
    {lesson.example && <div className="note"><Lightbulb size={21} aria-hidden="true" /><div><strong>Yechilgan misol</strong>
      <p className="lesson-text">{lesson.example}</p><LessonAudio text={lesson.example} label="Misolni tingla" lesson={lesson} />
    </div></div>}
    {questions.length > 0 && <><h3>Testda kerak bo‘ladigan qoidalar</h3>
      <LessonAudio text={spoken} label="Qoidalarni tingla" lesson={lesson} />
      <div className="study-switch"><button type="button" className="button subtle" aria-pressed={practice} onClick={() => { setPractice(!practice); setRevealed(false); }}>{practice ? 'Barcha qoidalarni ko‘rish' : 'Qoidalarni yoddan aytib ko‘rish'}</button></div>
      {practice && card ? <div className="recall-card">
        <div aria-live="polite"><small>{index + 1} / {questions.length}</small><h4>{card.skill}</h4>
          <p>{revealed ? card.study : 'Shu qoidani o‘z so‘zing bilan ayt. Keyin javobingni dars bilan solishtir.'}</p></div>
        <div className="button-row"><button type="button" className="button subtle" onClick={() => setRevealed(!revealed)}>{revealed ? 'Qoidani yashirish' : 'Qoidani ochish'}</button>
          <button type="button" className="icon-button" aria-label="Oldingi qoida" disabled={index === 0} onClick={() => move(-1)}><ChevronLeft size={18} /></button>
          <button type="button" className="icon-button" aria-label="Keyingi qoida" disabled={index === questions.length - 1} onClick={() => move(1)}><ChevronRight size={18} /></button></div>
      </div> : <ol className="lesson-text">{questions.map(({ index, skill, study }) => <li key={index}><strong>{skill}:</strong> {study}</li>)}</ol>}
    </>}
  </section>;
}

function Lesson({ id, assignmentId }) {
  const { user, refresh, revision } = useApp();
  const data = useLoad(id && '/lessons/' + id, null, user?.id || '');
  const assignmentLoad = useLoad(assignmentId && user && '/assignments', [], revision);
  const [phase, setPhase] = useState('dars');
  const [mode, setMode] = useState('simple');
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [selection, setSelection] = useState(null);
  const [result, setResult] = useState(null);
  const [review, setReview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [prepared, setPrepared] = useState(null);
  const lesson = prepared && prepared.id === data.data?.id ? prepared : data.data;
  const [restoring, setRestoring] = useState(Boolean(user));
  const draftQueue = useRef(Promise.resolve());

  useEffect(() => {
    let active = true;
    if (!user || !lesson) { setRestoring(Boolean(user)); return; }
    setRestoring(true);
    const path = '/drafts/' + lesson.id + '?assignment=' + encodeURIComponent(assignmentId || '');
    api(path).then(draft => {
      if (!active || !draft.phase) return;
      setPhase(draft.phase);
      setAnswers(draft.answers);
      setIndex(draft.answers.length);
    }).catch(() => {}).finally(() => { if (active) setRestoring(false); });
    return () => { active = false; };
  }, [user?.id, lesson?.id, assignmentId]);

  function saveDraft(value, choices = []) {
    if (!user) return;
    draftQueue.current = draftQueue.current.then(() => api('/drafts/' + id, { assignmentId, phase: value, answers: choices }, 'PUT')).catch(() => {});
  }

  useEffect(() => {
    if (user && lesson) api('/progress', { id: lesson.id }).then(refresh).catch(() => {});
  }, [user?.id, lesson?.id]);

  function changePhase(value) {
    if (['dars', 'mashq', 'test'].includes(value)) saveDraft(value);
    setError(''); setPhase(value); window.scrollTo(0, 0);
  }
  function beginQuiz() {
    setAnswers([]); setIndex(0); setSelection(null); setResult(null); setReview(null);
    changePhase('test');
  }
  async function beginPractice() {
    if (busy) return;
    if (lesson.questions.length) { changePhase('mashq'); return; }
    setBusy(true); setError('');
    try {
      const ready = await api('/lessons/' + id + '/quiz', {});
      setPrepared(ready);
      changePhase('mashq');
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  async function submitQuiz() {
    if (selection === null) return;
    const next = [...answers, selection];
    if (next.length < lesson.questions.length) {
      setAnswers(next); setIndex(index + 1); setSelection(null); saveDraft('test', next); return;
    }
    setBusy(true); setError('');
    try {
      await draftQueue.current;
      const value = await api('/attempt', { id, assignmentId, answers: next });
      setResult(value); refresh(); changePhase('natija');
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  function openReview(item) { setReview(item); changePhase('qayta'); }
  if (data.loading || (lesson && restoring)) return <Loading text="Dars yuklanmoqda…" />;
  if (!lesson) return <div className="section page"><Empty title="Darsni ochib bo‘lmadi" body={data.error || 'Dars topilmadi.'} href="#/mavzular" button="Mavzular" /></div>;

  const course = ['dars', 'mashq', 'test', 'natija', 'qayta'];
  const phaseIndex = course.indexOf(phase);
  const assignment = assignmentLoad.data.find(item => item.id === assignmentId);
  const nextMistake = result?.results.find(item => !item.correct && item.index > (review?.index ?? -1));
  const studyQuestions = lesson.questions.filter(question => question.study);
  const availableModes = readingStyles.filter(([value]) => lesson[value]);
  const practiceQuestion = lesson.questions.find(question => question.retryAvailable !== false) ?? lesson.questions[0];
  return <section className="section page lesson-page" data-tone={topicTone(lesson.subject)} data-phase={phase}>
    <a className="back" href={assignmentId ? '#/sinf' : '#/mavzular'}><ChevronLeft size={17} />{assignmentId ? 'Sinf topshiriqlari' : 'Mavzular'}</a>
    {assignment && <p className="assignment-note"><ClipboardList size={17} /> {assignment.className} · {dueText(assignment.due)}</p>}
    <ol className="steps" aria-label="Dars bosqichlari">{['Dars','Mashq','Test','Natija','Qayta mashq'].slice(0, phaseIndex > 2 ? phaseIndex + 1 : 3).map((text,i) => <li key={text} className={i === phaseIndex ? 'current' : i < phaseIndex ? 'done' : ''} aria-current={i === phaseIndex ? 'step' : undefined}><span>{i < phaseIndex ? <Check size={16} /> : i + 1}</span>{text}</li>)}</ol>
    {phase === 'dars' && <div className="reading-layout">
      <aside className="reading-nav"><strong>Tushuntirish uslubi</strong>{availableModes.map(([value,label]) => <button className={mode === value ? 'selected' : ''} aria-pressed={mode === value} key={value} onClick={() => setMode(value)}>{label}</button>)}</aside>
      <article className="reading-card">
        <div><span className="tag">{lesson.subject} · {lesson.grade}-sinf</span><h1>{lesson.title}</h1>
          <div className="segments reading-tabs" aria-label="Tushuntirish uslubi">{availableModes.map(([value,label]) => <button key={value} aria-pressed={mode === value} className={mode === value ? 'selected' : ''} onClick={() => setMode(value)}>{label}</button>)}</div>
          <div className="lesson-text">{lesson[mode]}</div>
          <LessonAudio text={lesson[mode]} label="Darsni tingla" lesson={lesson} />
          <LanguageExamples lesson={lesson} />
          <TutorEntry lesson={lesson} />
          {(lesson.example || studyQuestions.length > 0) && <Preparation lesson={lesson} questions={studyQuestions} />}
          <Alert text={error} />
          <button className="button" disabled={busy} onClick={beginPractice}>{busy ? 'Mashq tayyorlanmoqda…' : 'Mashqni boshlash'}</button></div>
        {lesson.image && <img src={lesson.image} alt="" />}
      </article>
    </div>}
    {phase === 'mashq' && <>
      <details className="live-transcript"><summary>Testdan oldin qoida va misolni takrorla</summary><Preparation lesson={lesson} questions={studyQuestions} /></details>
      {lesson.simulation ? <Optics next={beginQuiz} /> : <Practice key={id} id={id} question={practiceQuestion} next={beginQuiz} />}
    </>}
    {phase === 'test' && <div className="quiz-wrap">
      <div className="quiz-top"><span className="tag">{lesson.subject}</span><span>Savol {index + 1} / {lesson.questions.length}</span></div><progress value={index} max={lesson.questions.length} aria-label="Test jarayoni" />
      <h1>{lesson.questions[index].prompt}</h1>
      <QuestionAudio question={lesson.questions[index]} lesson={lesson} />
      <Options options={lesson.questions[index].options} selection={selection} choose={setSelection} />
      <Alert text={error} />
      <button className="button" disabled={selection === null || busy} onClick={submitQuiz}>{busy ? 'Tekshirilmoqda…' : index + 1 === lesson.questions.length ? 'Natijani ko‘rish' : 'Keyingi savol'}</button>
    </div>}
    {phase === 'natija' && result && <div className="result-wrap">
      <PageHeading title="Natijalar" detail={lesson.title} />
      <div className="score-card"><div><strong>{result.score} / {result.total}</strong><p>{result.score === result.total ? 'Barchasi to‘g‘ri!' : result.score <= 1 ? 'Asosiy qoidaga qaytamiz' : 'Xatolar ustida ishlaymiz'}</p></div><div><span>Umumiy natija</span><progress value={result.score} max={result.total} aria-label="Umumiy natija" /><span>{Math.round(result.score / result.total * 100)}%</span></div></div>
      {result.score <= 1 && <div className="note"><Lightbulb size={21} /><div><strong>Avval asosiy tushuncha</strong><p>{lesson.simple}</p></div></div>}
      <div className="result-grid">
        <div className="panel"><h2><Check size={21} /> Tushungan joylaring</h2>{result.results.filter(item => item.correct).map(item => <p key={item.index}>{item.skill}</p>)}{result.score === 0 && <p>Qayta mashq bilan boshlash mumkin.</p>}</div>
        <div className="panel"><h2><BookOpenCheck size={21} /> Qayta mashq qilamiz</h2>{result.results.filter(item => !item.correct).map(item => <button className="row-button" key={item.index} onClick={() => openReview(item)}>{item.skill} <ChevronRight size={17} /></button>)}{result.score === result.total && <p>Bu darsdagi barcha savollarni yechding.</p>}</div>
      </div>
      <div className="button-row"><button className="button subtle" onClick={beginQuiz}>Testni qayta yechish</button><a className="button" href={assignmentId ? '#/sinf' : '#/xatolar'}>{assignmentId ? 'Sinfga qaytish' : 'Xatolar daftariga o‘tish'}</a></div>
    </div>}
    {phase === 'qayta' && review && <div className="quiz-wrap">
      <button className="back text-button" onClick={() => changePhase('natija')}><ChevronLeft size={17}/> Natijaga qaytish</button>
      <h1>{review.skill}</h1><MistakeFeedback key={review.index} review={review} lesson={lesson} />
      <Retry key={review.index} id={id} index={review.index} assignmentId={assignmentId} onSuccess={refresh} />
      {nextMistake && <button className="button subtle spaced" onClick={() => openReview(nextMistake)}>Keyingi xatoni ko‘rish</button>}
    </div>}
  </section>;
}

const sumFormat = new Intl.NumberFormat('uz-UZ');
const sumText = value => sumFormat.formatToParts(value).map(part => part.type === 'group' ? '\u00a0' : part.value).join('') + ' so‘m';

function DiscountLab() {
  const [percent, setPercent] = useState(20);
  const price = 100000;
  const discount = price * percent / 100;
  const payment = price - discount;
  return <figure className="discount-lab">
    <figcaption><span>Chegirma simulyatori</span><strong>Asl narx: {sumText(price)}</strong></figcaption>
    <div className="discount-track" aria-hidden="true"><span style={{ width: percent + '%' }} /><span /></div>
    <dl className="discount-amounts">
      <div><dt>Chegirma · {percent}%</dt><dd>{sumText(discount)}</dd></div>
      <div><dt>To‘lov · {100 - percent}%</dt><dd>{sumText(payment)}</dd></div>
    </dl>
    <label>Chegirma foizini o‘zgartir<input type="range" min="0" max="100" value={percent} onChange={event => setPercent(Number(event.target.value))} aria-valuetext={percent + ' foiz'} /></label>
  </figure>;
}

function MistakeFeedback({ review, lesson = { id: review.lessonId, subject: review.subject } }) {
  const explanation = review.diagnosis?.detail || review.explanation;
  return <>
    <div className="note"><Lightbulb size={22} /><div><strong>{review.diagnosis?.title || 'Tanlagan javobing · ' + review.choice}</strong><p>{explanation}</p><LessonAudio text={explanation} label="Izohni tingla" lesson={lesson} /></div></div>
    {review.diagnosis && <DiscountLab />}
  </>;
}

function DemoQuestion({ stage, onResult }) {
  const { data, error, loading } = useLoad('/demo/discount?stage=' + stage, null);
  const [selection, setSelection] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [missed, setMissed] = useState(false);
  async function submit(event) {
    event.preventDefault();
    if (busy || selection === null) return;
    setBusy(true); setMessage('');
    try {
      const result = await api('/demo/discount', { stage, answer: selection });
      if (stage === 'retry' && !result.correct) {
        setMissed(true); setSelection(null);
        setMessage('Avval chegirma miqdorini top, keyin uni asl narxdan ayir.');
        return;
      }
      onResult({ ...result, firstTry: !missed });
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }
  if (loading) return <Loading text="Savol yuklanmoqda…" />;
  if (!data) return <Alert text={error} />;
  return <form onSubmit={submit}>
    <h2>{data.prompt}</h2>
    <ListenButton text={questionSpeech(data)} label="Savol va variantlarni tingla" />
    <Options options={data.options} selection={selection} choose={answer => { setSelection(answer); setMessage(''); }} disabled={busy} />
    <Alert text={message} />
    <button className="button" disabled={selection === null || busy}>{busy ? 'Tekshirilmoqda…' : 'Javobni tekshirish'}</button>
  </form>;
}

const demoSteps = [['first', 'Javob ber'], ['explain', 'Farqni ko‘r'], ['retry', 'Yangi misol']];

function DiscountDemo({ embedded = false }) {
  const [stage, setStage] = useState('first');
  const [first, setFirst] = useState(null);
  const [result, setResult] = useState(null);
  const heading = useRef(null);
  const activeStep = stage === 'done' ? demoSteps.length : demoSteps.findIndex(([value]) => value === stage);
  useEffect(() => { if (!embedded || stage !== 'first') heading.current?.focus({ preventScroll: embedded }); }, [stage, embedded]);
  return <section className={embedded ? 'demo-page demo-embedded' : 'section page demo-page'}>
    {!embedded && <a className="back" href="#/"><ChevronLeft size={17} /> Bosh sahifa</a>}
    {embedded ? <h3 className="demo-embedded-title" ref={heading} tabIndex={-1}>Foiz va chegirma</h3> : <div className="demo-intro">
      <span className="tag">1 daqiqalik namoyish · Matematika</span>
      <h1 ref={heading} tabIndex={-1}>Xato nimadan chiqdi?</h1>
      <p>QaytaDars javobingga mos tushuntiradi va yangi misolda tushunganingni tekshiradi.</p>
    </div>}
    <ol className="steps demo-steps" aria-label="Namoyish bosqichlari">{demoSteps.map(([value, label], index) =>
      <li key={value} className={index === activeStep ? 'current' : index < activeStep ? 'done' : ''} aria-current={index === activeStep ? 'step' : undefined}>
        <span>{index < activeStep ? <Check size={16} /> : index + 1}</span>{label}
      </li>)}</ol>
    <div className="quiz-wrap demo-card">
      {stage === 'first' && <DemoQuestion key="first" stage="first" onResult={value => { setFirst(value); setStage('explain'); }} />}
      {stage === 'explain' && <>
        <h2>{first.correct ? 'Nega bu javob to‘g‘ri?' : 'Javobing: ' + first.choice}</h2>
        {first.correct ? <><div className="note success"><Check size={21} /><div><p>{first.explanation}</p><ListenButton text={first.explanation} label="Izohni tingla" /></div></div><DiscountLab /></> : <MistakeFeedback review={first} />}
        <TutorEntry lesson={{ id: 'foiz', example: '80 000 so‘mning 15 foizi 12 000 so‘m. 80 000 dan 12 000 ni ayiramiz. To‘lov 68 000 so‘m bo‘ladi.' }} />
        <button className="button" onClick={() => setStage('retry')}>Yangi misolni yechish <ChevronRight size={17} /></button>
      </>}
      {stage === 'retry' && <DemoQuestion key="retry" stage="retry" onResult={value => { setResult(value); setStage('done'); }} />}
      {stage === 'done' && <div className="demo-success">
        <div className="note success"><Check size={24} /><div><h2>{result.firstTry ? 'Yangi misolni mustaqil yechding!' : 'Yangi misolni to‘g‘ri yechding!'}</h2><p>{result.explanation}</p><ListenButton text={result.explanation} label="Izohni tingla" /></div></div>
        <dl className="demo-recap"><div><dt>Birinchi javob</dt><dd>{first.choice}</dd></div><div><dt>Yangi misoldagi to‘g‘ri javob</dt><dd>{result.choice}</dd></div></dl>
        <div className="button-row"><button className="button subtle" onClick={() => { setFirst(null); setResult(null); setStage('first'); }}>Qayta boshlash</button><a className="button" href={lessonLink('foiz')}>To‘liq darsni ochish</a></div>
      </div>}
    </div>
    <p className="demo-footnote">Bu namoyish uchun akkaunt yoki jonli AI kerak emas.</p>
    {!embedded && <a className="lab-link simple-link" href="#/ovoz">Ovozli suhbatni ochish <ArrowUpRight size={16} /></a>}
  </section>;
}

function Options({ options, selection, choose, disabled = false }) {
  return <div className="options" role="group" aria-label="Javob variantlari">{options.map((value,index) => <button type="button" aria-pressed={selection === index} disabled={disabled} className={selection === index ? 'option selected' : 'option'} onClick={() => choose(index)} key={index}><span>{String.fromCharCode(65 + index)}</span>{value}</button>)}</div>;
}

function Retry({ id, index, assignmentId, onSuccess, onSkip }) {
  const { data, error, loading } = useLoad('/retry/' + id + '/' + index, null);
  const [selected, setSelected] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function answer() {
    setBusy(true); setMessage('');
    try {
      const value = await api('/retry', { id, index, answer: selected, assignmentId });
      setResult(value);
      if (value.correct) onSuccess?.();
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }
  if (loading) return <Loading />;
  if (!data) return <Alert text={error} />;
  const lesson = { id, subject: data.subject };
  if (data.available === false) return <div className="retry">
    <div className="note"><Lightbulb size={21} /><div><strong>Qoidani takrorla</strong><p>Bu ko‘nikma uchun yangi savol tayyor bo‘lmadi.</p>{data.study && <><p>{data.study}</p><LessonAudio text={data.study} label="Qoidani tingla" lesson={lesson} /></>}</div></div>
    {onSkip && <button className="button subtle spaced" onClick={onSkip}>Davom etish</button>}
  </div>;
  return <div className="retry"><h2>{data.prompt}</h2><QuestionAudio question={data} lesson={lesson} /><Options options={data.options} selection={selected} choose={value => { setSelected(value); setResult(null); }} disabled={Boolean(result?.correct)} />
    {result && <div className={result.correct ? 'note success' : 'note'}>{result.correct ? <Check size={21} /> : <Lightbulb size={21} />}<div><strong>{result.correct ? 'To‘g‘ri!' : 'Yana urinib ko‘r'}</strong><p>{result.explanation}</p><LessonAudio text={result.explanation} label="Izohni tingla" lesson={lesson} /></div></div>}
    <Alert text={message} />{!result?.correct && <button className="button" onClick={answer} disabled={selected === null || busy || Boolean(result)}>Javobni tekshirish</button>}</div>;
}

function Practice({ id, question, next }) {
  const [hints, setHints] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canPractice = question && question.retryAvailable !== false;
  async function hint() {
    setBusy(true); setError('');
    try { setHints([...hints, (await api('/hint/' + id + '/' + question.index + '/' + hints.length)).hint]); }
    catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  return <div className="quiz-wrap"><span className="tag">Qadamli yordam</span>
    {hints.map((item,i) => <div className="note" key={i}><Lightbulb size={20} /><p>{item}</p></div>)}
    {canPractice ? <Retry id={id} index={question.index} /> : <div className="note"><Lightbulb size={21} /><div><strong>Qo‘shimcha mashq tayyor bo‘lmadi</strong>{question?.study && <p>{question.study}</p>}<p>Testni boshlashing mumkin.</p></div></div>}
    <div className="button-row">{canPractice && hints.length < 2 && <button className="button subtle" onClick={hint} disabled={busy}><Lightbulb size={17} /> {hints.length ? 'Keyingi ishora' : 'Ishora olish'}</button>}<button className="button subtle" onClick={next}>Testga o‘tish</button></div><Alert text={error} /></div>;
}

function History() {
  const { revision } = useApp();
  const list = useLoad('/progress', [], revision);
  return <section className="section page"><PageHeading title="Mening darslarim" detail="Boshlagan darslaring va test natijalaring." /><Alert text={list.error} />
    {list.loading ? <Loading /> : list.data.length ? <div className="list-panel">{list.data.map(item => <a className="list-row" href={'#/dars/' + item.lessonId} key={item.id}><span className="tile-icon"><BookOpen size={21} /></span><span><strong>{item.title}</strong><small>{item.subject}</small></span><span className="tag">{item.state === 'complete' ? item.score + ' / ' + item.total : 'Boshlangan'}</span><ChevronRight size={18} /></a>)}</div> :
    <Empty title="Birinchi darsingni boshlashga tayyormisan?" body="Boshlagan dars shu yerda saqlanadi." href="#/yangi-dars" button="Yangi dars" />}</section>;
}

function Notebook() {
  const { revision, refresh } = useApp();
  const list = useLoad('/reviews', [], revision);
  const [mastered, setMastered] = useState(false);
  const [selected, setSelected] = useState(null);
  const items = list.data.filter(item => item.mastered === mastered);
  return <section className="section page">
    <PageHeading title="Xatolar daftari" detail="Avval qayerda adashganingni ko‘r va yangi misolda o‘zingni sinab ko‘r."><a href="#/takrorlash" className="button"><Clock3 size={18} /> Bugungi 5 daqiqa</a></PageHeading>
    <div className="segments">{[[false,'Takrorlash kerak'],[true,'O‘zlashtirilgan']].map(([value,text]) => <button key={text} aria-pressed={mastered === value} className={mastered === value ? 'selected' : ''} onClick={() => { setMastered(value); setSelected(null); }}>{text}</button>)}</div>
    <Alert text={list.error} />
    {selected ? <div className="quiz-wrap embedded"><button className="back text-button" onClick={() => setSelected(null)}><ChevronLeft size={17}/> Daftarga qaytish</button><h1>{selected.skill}</h1><MistakeFeedback key={selected.id} review={selected} /><Retry key={selected.id} id={selected.lessonId} index={selected.index} onSuccess={refresh} /></div> :
    list.loading ? <Loading /> : items.length ? <div className="list-panel">{items.map(item => <button className="list-row" key={item.id} onClick={() => setSelected(item)}><span className="tile-icon">{mastered ? <Check size={22} /> : <Lightbulb size={22} />}</span><span><strong>{item.skill}</strong><small>{item.title}</small></span><span className="tag">Qayta mashq</span><ChevronRight size={18} /></button>)}</div> :
    <Empty icon={BookOpenCheck} title={mastered ? 'O‘zlashtirilgan xatolar hali yo‘q' : 'Takrorlanadigan xato yo‘q'} body={mastered ? 'Qayta mashqni to‘g‘ri yechsang, shu bo‘limga o‘tadi.' : 'Testda adashgan joylaring bu yerda saqlanadi.'} href="#/mavzular" button="Dars tanlash" />}
  </section>;
}

function Daily() {
  const list = useLoad('/reviews', []);
  const { refresh } = useApp();
  const [position, setPosition] = useState(0);
  const [done, setDone] = useState(false);
  const items = list.data.filter(item => !item.mastered).slice(0, 3);
  const item = items[position];
  const next = () => { setDone(false); setPosition(position + 1); };
  return <section className="section page"><PageHeading title="Bugungi 5 daqiqa" detail="Oldin qiynalgan ko‘nikmalaringni qisqa mashq bilan mustahkamla." /><Alert text={list.error} />
    {list.loading ? <Loading /> : item ? <div className="quiz-wrap embedded"><div className="quiz-top"><span className="tag">{item.title}</span><span>{position + 1} / {items.length}</span></div>
    <progress value={position + Number(done)} max={items.length} aria-label="Takrorlash jarayoni" /><h2>{item.skill}</h2><Retry key={item.id} id={item.lessonId} index={item.index} onSuccess={() => {setDone(true); refresh();}} onSkip={next} />
    {done && <button className="button subtle spaced" onClick={next}>{position + 1 < items.length ? 'Keyingi mashq' : 'Mashqni yakunlash'}</button>}</div> :
    <Empty icon={Check} title={position ? 'Bugungi mashq tugadi' : 'Hozircha mashq yo‘q'} body={position ? 'Mashq natijalaring Xatolar daftarida saqlandi.' : 'Testdan keyin qayta mashqlar shu yerda chiqadi.'} href="#/xatolar" button="Xatolar daftari" />}</section>;
}

function Preferences() {
  const { user, theme, changeTheme, setUser, setToast } = useApp();
  async function setGrade(value) {
    try { setUser((await api('/me', { grade: value }, 'PATCH')).user); }
    catch (error) { setToast(error.message); }
  }
  return <section className="section page"><PageHeading title="Sozlamalar" />
    <div className="panel settings-panel"><h2><Settings2 size={22} /> Ko‘rinish</h2>
    <div className="segments">{[['light','Yorug‘'],['dark','Qorong‘i'],['system','Tizimga mos']].map(([value,label]) => <button key={value} className={theme === value ? 'selected' : ''} aria-pressed={theme === value} onClick={() => changeTheme(value)}>{label}</button>)}</div>
    {user && <><h2><UserRound size={22} /> {user.name}</h2><p>{user.role === 'teacher' ? 'O‘qituvchi' : 'O‘quvchi'} · {user.id}</p>{user.role === 'student' && <GradeSelect aria-label="Sinf" value={user.grade} onChange={event => setGrade(Number(event.target.value))} />}</>}</div></section>;
}

function Classroom() {
  const { revision, refresh, setToast } = useApp();
  const classrooms = useLoad('/classes', [], revision);
  const assignments = useLoad('/assignments', [], revision);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function join(event) {
    event.preventDefault(); setBusy(true); setError('');
    const form = event.currentTarget;
    try { const room = await api('/classes/join', { code: new FormData(form).get('code') }); form.reset(); refresh(); setToast(room.name + ' sinfiga qo‘shilding.'); }
    catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  return <section className="section page"><PageHeading title="Mening sinfim" detail="O‘qituvching bergan kodni kirit va topshiriqlarni ko‘r."/>
    <div className="class-grid"><div className="panel"><h2><Users size={22} /> Sinfga qo‘shilish</h2>
    <form className="form" onSubmit={join}><label>Sinf kodi<input name="code" placeholder="Masalan, 7CD2A…" autoCapitalize="characters" maxLength={16} required /></label><button className="button" disabled={busy}>Qo‘shilish</button><Alert text={error} /></form></div>
    <div className="panel"><h2><GraduationCap size={22} /> Sinflarim</h2><Alert text={classrooms.error} />{classrooms.loading ? <Loading /> : classrooms.data.map(room => <p key={room.id}><strong>{room.name}</strong> <span className="tag">{room.plan === 'school' ? 'Maktab' : 'Bepul'}</span></p>)}{!classrooms.loading && !classrooms.data.length && <p>Qo‘shilgan sinflaring shu yerda chiqadi.</p>}</div></div>
    <div className="section-heading spaced"><h2>Topshiriqlar</h2></div><Alert text={assignments.error} />
    {assignments.loading ? <Loading /> : assignments.data.length ? <div className="list-panel">{assignments.data.map(item => <a className="list-row" key={item.id} href={`#/dars/${item.lessonId}/${item.id}`}><span className="tile-icon"><ClipboardList size={21} /></span><span><strong>{item.title}</strong><small>{item.className} · {dueText(item.due)}</small></span><span className="tag">{item.done ? 'Bajarilgan' : 'Boshlash'}</span><ChevronRight size={17} /></a>)}</div> :
    <Empty icon={ClipboardList} title="Topshiriq yo‘q" body="O‘qituvching yuborgan darslar shu yerda ko‘rinadi." />}</section>;
}

function Teacher() {
  const { revision, refresh, setToast } = useApp();
  const classrooms = useLoad('/classes', [], revision);
  const progress = useLoad('/progress', [], revision);
  const [selected, setSelected] = useState('');
  const [assignmentFilter, setAssignmentFilter] = useState('');
  const [showAssignment, setShowAssignment] = useState(false);
  const [showClass, setShowClass] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const room = classrooms.data.find(item => item.id === selected) || classrooms.data[0];
  const report = useLoad(room && '/classes/' + room.id + '/report' + (assignmentFilter ? '?assignment=' + encodeURIComponent(assignmentFilter) : ''), null, revision);
  const data = !report.error && report.data?.classId === room?.id ? report.data : null;
  const topics = [...catalog, ...progress.data.filter(item => !sampleFor(item.lessonId)).map(item => ({ id: item.lessonId, title: item.title }))];

  async function createClass(event) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const value = await api('/classes', Object.fromEntries(new FormData(event.currentTarget)));
      setSelected(value.id); setAssignmentFilter(''); refresh(); setShowClass(false); setToast('Sinf yaratildi.');
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  async function createAssignment(event) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      await api('/assignments', { ...Object.fromEntries(new FormData(event.currentTarget)), classId: room.id });
      refresh(); setShowAssignment(false); setToast('Topshiriq sinfga yuborildi.');
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  async function copyCode() {
    try { await navigator.clipboard.writeText(room.id); setToast('Sinf kodi nusxalandi.'); }
    catch { setToast('Sinf kodi · ' + room.id); }
  }

  return <section className="section page">
    <PageHeading title={room ? room.name + ' sinf' : 'O‘qituvchi paneli'} detail="Sinf topshiriqlari va ko‘nikmalar bo‘yicha natijalar.">
      <div className="button-row"><button className="button subtle" onClick={() => {setShowClass(!showClass); setError('');}}><Plus size={18} /> Sinf yaratish</button>{room && <button className="button" onClick={() => {setShowAssignment(!showAssignment); setError('');}}><ClipboardList size={18} /> Topshiriq yaratish</button>}</div>
    </PageHeading>
    <Alert text={classrooms.error || report.error || error} />
    {(showClass || (!classrooms.loading && !room && !classrooms.error)) && <form className="panel form inline-form" onSubmit={createClass}>
      <label>Sinf nomi<input name="name" placeholder="9-A" required minLength={2} maxLength={48} /></label><label>Sinf darajasi<GradeSelect name="grade" defaultValue={9} /></label><button className="button" disabled={busy}>Sinfni saqlash</button></form>}
    {classrooms.loading && !room && <Loading />}
    {room && <>
    <div className="class-toolbar"><Select value={room.id} aria-label="Sinfni tanlash" onChange={event => {setSelected(event.target.value); setAssignmentFilter(''); setShowAssignment(false);}}>{classrooms.data.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</Select>
      <button className="button subtle" onClick={copyCode}><Copy size={16} /> Sinf kodi <strong>{room.id}</strong></button><a className="tag" href="#/tariflar">{room.plan === 'school' ? 'Maktab tarifi' : 'Bepul tarif'}</a></div>
    {showAssignment && <form className="panel form inline-form" onSubmit={createAssignment}><label>Mavzu<Select name="lessonId" required>{topics.map(item => <option value={item.id} key={item.id}>{item.title}</option>)}</Select></label>
      <label>Muddat<input type="date" name="due" /></label><button className="button" disabled={busy}>Sinfga yuborish</button></form>}
    {report.loading && !data ? <Loading text="Sinf natijalari yuklanmoqda…" /> : data && <>
      <div className="metrics"><div className="panel"><Users size={21} /><strong>{data.members}</strong><span>O‘quvchi</span></div><div className="panel"><ClipboardList size={21} /><strong>{data.assignments.length}</strong><span>Topshiriq</span></div><div className="panel"><Check size={21} /><strong>{data.completed}</strong><span>Test topshirgan</span></div></div>
      {data.assignments.length > 0 && <label className="report-filter">Tahlil uchun topshiriq
        <Select value={assignmentFilter} onChange={event => setAssignmentFilter(event.target.value)}>
          <option value="">Barcha topshiriqlar</option>
          {data.assignments.map((item, index) => <option key={item.id} value={item.id}>{item.title} · {item.due || new Date(item.updatedAt).toLocaleDateString('uz-UZ')} · №{data.assignments.length - index}</option>)}
        </Select></label>}
      <div className="panel skill-panel" aria-busy={report.loading}>
        <h2><Lightbulb size={22} /> Sinf nimada adashyapti?</h2>
        {data.misconceptions?.length ? data.misconceptions.map(({ title, students, recovered }) =>
          <div className="misconception" key={title}><strong>{title}</strong><p>{students} nafar adashdi · {recovered} nafar yangi misolni to‘g‘ri yechdi</p><progress value={recovered} max={students} aria-label={title + ': yangi misolda to‘g‘ri yechganlar'} /></div>
        ) : <p>Topshiriqdagi xato aniqlansa, shu yerda jamlangan natija ko‘rinadi.</p>}
      </div>
      <div className="panel skill-panel"><h2><TrendingUp size={22} /> Ko‘nikmalar bo‘yicha</h2>
        {data.skills.length ? <>{data.skills[0].correct < data.skills[0].total && <div className="note"><Lightbulb size={21} /><div><strong>Takrorlash uchun ko‘nikma</strong><p>{data.skills[0].skill}</p></div></div>}
        {data.skills.map(item => <div className="skill-row" key={item.skill}><strong>{item.skill}</strong><progress value={item.correct} max={item.total} aria-label={item.skill} /><span>{Math.round(item.correct / item.total * 100)}%</span></div>)}</> : <p>O‘quvchilar topshiriqni bajargach, ko‘nikmalar bo‘yicha natijalar shu yerda chiqadi.</p>}
      </div>
      <div className="section-heading spaced"><h2>So‘nggi topshiriqlar</h2></div>
      {data.assignments.length ? <div className="list-panel">{data.assignments.map(item => <div className="list-row" key={item.id}><span className="tile-icon"><ClipboardList size={21} /></span><span><strong>{item.title}</strong><small>{dueText(item.due)}</small></span><span className="tag">{item.completed} / {data.members}</span></div>)}</div> : <Empty icon={ClipboardList} title="Hali topshiriq berilmagan" body="Tayyor darsni tanlab sinfga yuboring." />}
    </>}</>}
  </section>;
}

function Plans() {
  return <section className="section page">
    <PageHeading title="Tariflar" detail="Tayyor darslar, testlar va qayta mashqlar barcha akkauntlarda ochiq." />
    <div className="plan-grid">
      <div className="panel plan"><span className="tile-icon"><BookOpen size={24} /></span><h2>Bepul</h2><p>Mustaqil o‘rganish uchun. AI provayderining kvotasi alohida.</p><ul><li><Check size={18}/> Kuniga {freeDailyLessons} ta yangi AI dars</li><li><Check size={18}/> Test va qayta mashq</li><li><Check size={18}/> Xatolar daftari</li></ul><a className="button subtle" href="#/royxat">Akkaunt yaratish</a></div>
      <div className="panel plan featured-plan"><span className="tile-icon"><GraduationCap size={24} /></span><h2>Maktab</h2><p>Bitta sinf uchun umumiy AI limiti.</p><ul><li><Check size={18}/> Har oy sinfga 300 ta yangi AI dars</li><li><Check size={18}/> Sinf kodi va topshiriqlar</li><li><Check size={18}/> Ko‘nikmalar bo‘yicha hisobot</li></ul><span className="tag">Administrator faollashtiradi</span></div>
    </div>
  </section>;
}

createRoot(document.getElementById('root')).render(<VoiceProvider><App /></VoiceProvider>);
