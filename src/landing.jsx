import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight, BookOpen, ClipboardList, FlaskConical, GraduationCap, Mic, RotateCcw } from 'lucide-react';
import '@fontsource-variable/newsreader/wght-italic.css';
import { topics } from '../data/topics.js';
import Optics from './optics.jsx';
import './landing.css';

const lessonSteps = [
  {
    title: 'O‘zingga savol ber',
    detail: 'Darslikdagi savolni yoz yoki tayyor mavzudan boshla. Tushunmagan joyingni ovozda ham so‘rashing mumkin.',
    label: 'Savol',
    illustration: 'Qalam suvga tushganda nega singandek ko‘rinadi?',
    note: 'Yorug‘lik suvdan havoga chiqayotganda yo‘nalishini o‘zgartiradi.',
    icon: Mic,
  },
  {
    title: 'Qoidani misolda ko‘r',
    detail: 'Izohni o‘qi yoki tingla. Keyin burchakni o‘zgartirib, nur qaysi tomonga burilishini kuzat.',
    label: 'Kuzatuv',
    illustration: 'Havodan suvga qiya kirgan nur normalga yaqinlashadi.',
    note: 'Normal deb ikki muhit chegarasiga tik o‘tgan chiziqqa aytiladi.',
    icon: FlaskConical,
  },
  {
    title: 'O‘zingni sinab ko‘r',
    detail: 'Qoidani yoddan aytib ko‘r, keyin test yech. Adashgan joyingni boshqa misolda mustahkamla.',
    label: 'Qoidani qo‘lla',
    illustration: 'Nur havodan suvga tik tushsa, yo‘nalishi qanday o‘zgaradi?',
    note: 'Tik tushgan nur yo‘nalishini saqlaydi. Suvda uning tezligi kamayadi.',
    icon: RotateCcw,
  },
];

function LessonPagePreview({ step }) {
  const item = lessonSteps[step];
  const Icon = item.icon;
  return <div className="welcome-notebook" data-note-step={step}>
    <div className="welcome-notebook-top"><BookOpen size={18} aria-hidden="true" /> Fizika <span>{step + 1} / {lessonSteps.length}</span></div>
    <div className="welcome-notebook-body" key={step}>
      <Icon size={27} aria-hidden="true" />
      <small>{item.label}</small>
      <strong>{item.illustration}</strong>
      <p>{item.note}</p>
    </div>
  </div>;
}

function LessonStory() {
  const [chapter, setChapter] = useState(0);
  const steps = useRef(null);
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) setChapter(Number(entry.target.dataset.step));
      }
    }, { rootMargin: '-40% 0px -45% 0px' });
    steps.current.querySelectorAll('[data-step]').forEach(step => observer.observe(step));
    return () => observer.disconnect();
  }, []);

  return <section className="welcome-chapter welcome-story" id="dars-tartibi" aria-labelledby="welcome-story-title">
    <div className="section">
      <h2 className="welcome-heading" id="welcome-story-title">Savoldan <em>tushunchagacha.</em></h2>
      <div className="welcome-story-layout">
        <ol className="welcome-story-steps" ref={steps}>
          {lessonSteps.map((item, index) => <li key={item.title} data-step={index} data-current={index === chapter}>
            <div><h3>{item.title}</h3><p>{item.detail}</p>
              {index === 0 && <a className="landing-secondary" href="/#/ovoz">Jonli suhbatni ochish <ArrowRight size={17} aria-hidden="true" /></a>}
            </div>
            <div className="welcome-mobile-note"><LessonPagePreview step={index} /></div>
          </li>)}
        </ol>
        <div className="welcome-pinned-note"><LessonPagePreview step={chapter} /></div>
      </div>
    </div>
  </section>;
}

function TopicShelf() {
  const [selected, setSelected] = useState(topics[0]);
  return <section className="welcome-chapter welcome-topics" id="tayyor-mavzular" aria-labelledby="welcome-topics-title">
    <div className="section welcome-split">
      <div className="welcome-copy">
        <h2 className="welcome-heading" id="welcome-topics-title">Bugun nimani <em>o‘rganamiz?</em></h2>
        <p>Fanni tanla va tayyor darsdan boshlagin.</p>
        <div className="welcome-subjects" role="group" aria-label="Fanni tanlash">
          {topics.map(topic => <button key={topic.id} type="button" aria-pressed={selected.id === topic.id} onClick={() => setSelected(topic)}>{topic.subject}</button>)}
        </div>
        <a className="landing-secondary" href="/#/mavzular">Barcha tayyor darslar <ArrowRight size={18} aria-hidden="true" /></a>
      </div>
      <a key={selected.id} className="welcome-topic-preview" href={'/dars/' + selected.id + '/'} aria-label={selected.title + ' darsini ochish'}>
        {selected.image ? <img src={selected.image} alt="" loading="lazy" /> : <div className="welcome-letters" lang={selected.id === 'dativ' ? 'ru' : 'en'} aria-hidden="true">{selected.lettering}</div>}
        <div><small>{selected.subject} · {selected.grade}-sinf</small><h3>{selected.title}</h3><p>{selected.summary}</p></div>
        <ArrowUpRight size={23} aria-hidden="true" />
      </a>
    </div>
  </section>;
}

export default function Landing({ demo }) {
  useEffect(() => {
    const hash = window.location.hash;
    if (hash && !hash.startsWith('#/')) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, []);

  return <div className="landing">
    <section className="landing-hero" aria-labelledby="welcome-title">
      <div className="section landing-hero-inner">
        <div className="landing-intro">
          <h1 id="welcome-title">Savolingdan <em>dars boshlanadi.</em></h1>
          <p>Maktab mavzularini o‘zbekcha tushun. Tajriba qil, test yech va adashgan joyingni yangi misolda mustahkamla.</p>
          <div className="landing-actions">
            <a className="landing-primary" href="/#/yangi-dars">Savol berish <ArrowRight size={19} aria-hidden="true" /></a>
            <a className="landing-secondary" href="#dars-tartibi">Dars qanday o‘tadi? <ArrowDown size={16} aria-hidden="true" /></a>
          </div>
        </div>
        <a className="landing-prism" href="#optika-tajriba">
          <img src="/media/prism.webp" width="1227" height="920" alt="" fetchPriority="high" />
          <span className="landing-prism-caption"><small>8-sinf · Fizika</small><strong>Yorug‘likning sinishi</strong><span>Tajribani ochish <ArrowDown size={16} aria-hidden="true" /></span></span>
        </a>
      </div>
    </section>
    <LessonStory />
    <section className="welcome-chapter welcome-test" id="mini-test" aria-labelledby="welcome-test-title">
      <div className="section welcome-split">
        <div className="welcome-copy">
          <h2 className="welcome-heading" id="welcome-test-title">Bitta savol. <em>Ikkinchi imkon.</em></h2>
          <p>Chegirma haqidagi savolni yech. Javobingga mos izohni ko‘r va shu qoidani boshqa narxda yana ishlat.</p>
          <a className="landing-secondary" href="/#/laboratoriya">Xato laboratoriyasini ochish <ArrowUpRight size={17} aria-hidden="true" /></a>
        </div>
        <div className="welcome-test-demo">{demo}</div>
      </div>
    </section>
    <section className="welcome-chapter welcome-lab" id="optika-tajriba" aria-labelledby="welcome-lab-title">
      <div className="section">
        <h2 className="welcome-heading welcome-lab-title" id="welcome-lab-title">Laboratoriya</h2>
        <div className="welcome-split">
          <div className="welcome-copy">
            <h3 className="welcome-heading">Nurni bur. <em>Farqni kuzat.</em></h3>
            <p>Suv va shishani almashtir. Nurning tushish burchagi bir xil turganda, qaysi muhitda nur normalga ko‘proq yaqinlashadi?</p>
            <a className="landing-secondary" href="/dars/nur/">Shu mavzuni o‘rganish <ArrowUpRight size={17} aria-hidden="true" /></a>
          </div>
          <Optics />
        </div>
      </div>
    </section>
    <TopicShelf />
    <section className="welcome-chapter welcome-teacher" id="ustozlar" aria-labelledby="welcome-teacher-title">
      <div className="section welcome-split">
        <div className="welcome-copy">
          <h2 className="welcome-heading" id="welcome-teacher-title">Sinf qayerda <em>adashayotganini ko‘r.</em></h2>
          <p>Sinf kodini o‘quvchilarga ber, topshiriq yubor va qaysi ko‘nikmani qayta tushuntirish kerakligini hisobotdan top.</p>
          <a className="landing-primary" href="/#/sinf">Sinf panelini ochish <ArrowUpRight size={18} aria-hidden="true" /></a>
        </div>
        <div className="welcome-report">
          <h3><GraduationCap size={22} aria-hidden="true" /> O‘qituvchi paneli</h3>
          <ul>
            <li><ClipboardList size={20} aria-hidden="true" /><span><strong>Topshiriqlar</strong><small>Dars va topshirish muddatini tanlash</small></span></li>
            <li><BookOpen size={20} aria-hidden="true" /><span><strong>Ko‘nikmalar hisoboti</strong><small>Ko‘p uchragan xatolarni ko‘rish</small></span></li>
            <li><RotateCcw size={20} aria-hidden="true" /><span><strong>Qayta mashq</strong><small>Yangi savolda xatosini tuzatganlarni kuzatish</small></span></li>
          </ul>
        </div>
      </div>
    </section>
    <section className="section welcome-finish" aria-labelledby="welcome-finish-title">
      <h2 className="welcome-heading" id="welcome-finish-title">Birinchi savolingni <em>yoz.</em></h2>
      <a className="landing-primary" href="/#/yangi-dars">Savol berish <ArrowRight size={18} aria-hidden="true" /></a>
    </section>
  </div>;
}
