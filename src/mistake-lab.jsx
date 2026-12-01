import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronLeft, FlaskConical, Lightbulb } from 'lucide-react';
import { discountOutcome, labScenarios, transferScenario } from '../data/discount-lab.js';

const money = value => new Intl.NumberFormat('uz-UZ').formatToParts(value)
  .map(part => part.type === 'group' ? ' ' : part.value).join('') + ' so‘m';
const stages = ['Savolni tanla', 'Sababni tekshir', 'Yangi vaziyat'];
const baseline = discountOutcome({ price: 100000, percent: 50 });

export default function MistakeLab() {
  const [stage, setStage] = useState(0);
  const [picked, setPicked] = useState(null);
  const [tested, setTested] = useState(null);
  const [answer, setAnswer] = useState('');
  const [tries, setTries] = useState(0);
  const [message, setMessage] = useState('');
  const heading = useRef(null);
  const pending = labScenarios.find(scenario => scenario.id === picked);
  const result = tested && discountOutcome(tested);
  useEffect(() => { heading.current?.focus(); }, [stage]);

  function solve(event) {
    event.preventDefault();
    const digits = answer.replace(/\s/g, '');
    if (!/^\d+$/.test(digits)) { setMessage('Summani raqam bilan yoz.'); return; }
    setTries(tries + 1);
    if (Number(digits) !== discountOutcome(transferScenario).payment) {
      setMessage('Avval chegirmani hisobla. Keyin uni asl narxdan ayir va qolgan summani yoz.');
      return;
    }
    setMessage('');
    setStage(3);
  }

  return <section className="section page demo-page mistake-lab">
    <a className="back" href="/#/namoyish"><ChevronLeft size={17} /> Namoyishga qaytish</a>
    <header className="demo-intro">
      <span className="tag">Matematika · Interaktiv tajriba</span>
      <h1>Xato laboratoriyasi</h1>
      <p>To‘g‘ri javob har doim ham to‘g‘ri fikrlash degani emas. Qaysi savol farqni ko‘rsatadi?</p>
    </header>
    <ol className="steps demo-steps" aria-label="Tajriba bosqichlari">{stages.map((label, index) =>
      <li key={label} className={index === stage ? 'current' : index < stage ? 'done' : ''} aria-current={index === stage ? 'step' : undefined}>
        <span>{index < stage ? <Check size={15} /> : index + 1}</span>{label}
      </li>)}</ol>
    <article className="quiz-wrap demo-card lab-card">
      {stage === 0 && <>
        <div className="lab-case"><span>100 000 so‘m · 50% chegirma</span><strong>{money(baseline.payment)}</strong><p>Ikki fikrlash usuli bir xil javob berdi: biri chegirmani, biri to‘lovni hisobladi.</p></div>
        <h2 ref={heading} tabIndex={-1}>Farqni ochadigan savolni tanla</h2>
        <div className="options" role="group" aria-label="Sinov savollari">
          {labScenarios.map(scenario => <button className={'option' + (picked === scenario.id ? ' selected' : '')} key={scenario.id} type="button"
            aria-pressed={picked === scenario.id} onClick={() => { setPicked(scenario.id); setTested(null); }}>
            <span>{scenario.percent}%</span>{money(scenario.price)} · {scenario.percent}% chegirma
          </button>)}
        </div>
        <button className="button" disabled={!pending} onClick={() => { setTested(pending); setStage(1); }}>Savolni sinab ko‘r <ArrowRight size={17} /></button>
      </>}
      {stage === 1 && <>
        <span className="tag">{money(tested.price)} · {tested.percent}% chegirma</span>
        <h2 ref={heading} tabIndex={-1}>{result.distinguishes ? 'Bu savol xatoni ajratdi' : 'Bu savol xatoni yashirib qoldirdi'}</h2>
        <dl className="demo-recap lab-comparison">
          <div><dt>Chegirmani to‘lov deb oldi</dt><dd>{money(result.saved)}</dd></div>
          <div><dt>Chegirmani asl narxdan ayirdi</dt><dd>{money(result.payment)}</dd></div>
        </dl>
        <div className={'note' + (result.distinguishes ? ' success' : '')}><Lightbulb size={21} /><p>{result.distinguishes
          ? 'Javoblar har xil. Demak, bu savolda o‘quvchi chegirma bilan to‘lovni ajrata olishini tekshirish mumkin.'
          : '50 foizda ayiriladigan pul ham, qoladigan pul ham narxning yarmi. Faqat narxni almashtirish yordam bermaydi.'}</p></div>
        <div className="button-row">
          {result.distinguishes
            ? <button className="button" onClick={() => setStage(2)}>Endi o‘zim yechaman <ArrowRight size={17} /></button>
            : <button className="button" onClick={() => { setPicked(null); setStage(0); }}>Boshqa savol tanlash <ArrowRight size={17} /></button>}
        </div>
      </>}
      {stage === 2 && <form className="form" onSubmit={solve}>
        <h2 ref={heading} tabIndex={-1}>Daftarlar to‘plamiga qancha to‘laysan?</h2>
        <p>Asl narxi {money(transferScenario.price)}. Do‘konda {transferScenario.percent}% chegirma bor. Yakuniy to‘lovni variantlarsiz yoz.</p>
        <label>Yakuniy to‘lov (so‘m)<input inputMode="numeric" maxLength={12} value={answer} onChange={event => { setAnswer(event.target.value); setMessage(''); }} /></label>
        {message && <p className="alert" role="alert">{message}</p>}
        <div><button className="button" disabled={!answer.trim()}>Javobni tekshir</button></div>
      </form>}
      {stage === 3 && <>
        <h2 ref={heading} tabIndex={-1}>Tajriba natijasi</h2>
        <div className="note success"><Check size={21} /><p>{tries === 1 ? 'Yangi vaziyatni birinchi urinishda mustaqil yechding.' : 'Yangi vaziyatni ishoradan keyin to‘g‘ri yechding.'}</p></div>
        <ol className="lab-proof">
          <li>50% da ikki usul bir xil javob berishi mumkin.</li>
          <li>20% li savolda chegirma va to‘lov boshqa-boshqa qiymat berdi.</li>
          <li>Yangi vaziyatda variantlarsiz {money(discountOutcome(transferScenario).payment)} to‘g‘ri topildi.</li>
        </ol>
        <button className="button subtle" type="button" onClick={() => { setPicked(null); setTested(null); setAnswer(''); setTries(0); setStage(0); }}><FlaskConical size={17} /> Qayta boshlash</button>
      </>}
    </article>
    <p className="demo-footnote">Tajriba ikki fikrlash usulini simulyatsiya qiladi. Akkaunt yoki jonli AI kerak emas.</p>
  </section>;
}
