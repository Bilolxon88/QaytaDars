import React, { useState } from 'react';
import { ArrowDown, ArrowUpRight, AudioLines, ChevronLeft } from 'lucide-react';
import { discountValues, money, studioExample } from '../data/spoken-math.js';
import VoiceTutor from './voice-tutor.jsx';
import { ListenButton } from './voice.jsx';

const initial = { price: 160000, percent: 20 };
const lesson = { id: 'foiz', simple: 'Chegirma — asl narxdan ayiriladigan pul.' };

function PriceCard({ tone, number, label, value, formula }) {
  return <div className={'studio-price ' + tone}>
    <span><b>{number}</b> {label}</span><strong>{money(value)} <small>so‘m</small></strong><p>{formula}</p>
  </div>;
}

export function DiscountBoard({ scenario, onPercent }) {
  const { price, percent } = scenario;
  const { saved, payment } = discountValues(scenario);
  return <section className="studio-board" aria-label="Chegirma hisobi">
    <header><span>HISOB DOSKASI</span></header>
    <PriceCard tone="original" number="1" label="Asl narx" value={price} formula="Chegirmadan oldingi narx" />
    <div className="studio-flow" aria-hidden="true"><ArrowDown size={16} /><span>{percent}% ayiriladi</span></div>
    <div className="studio-result" aria-live="polite">
      <PriceCard tone="saved" number="2" label="Chegirma" value={saved} formula={money(price) + ' × ' + percent + ' ÷ 100'} />
      <PriceCard tone="payment" number="3" label="To‘lov" value={payment} formula={money(price) + ' − ' + money(saved)} />
    </div>
    <div className="studio-meter" aria-hidden="true"><span style={{ width: percent + '%' }} /></div>
    <label className="studio-slider">Chegirma foizini o‘zgartir <output>{percent}%</output>
      <input type="range" min="0" max="100" value={percent} onChange={event => onPercent(Number(event.target.value))} />
    </label>
  </section>;
}

export default function DiscountStudio() {
  const [scenario, setScenario] = useState(initial);
  return <section className="section page studio-page">
    <a className="back" href="/#/"><ChevronLeft size={17} /> Bosh sahifa</a>
    <header className="studio-intro">
      <span className="studio-kicker"><AudioLines size={16} /> OVOZLI MATEMATIKA</span>
      <h1>Gapir. Hisobni <em>ko‘r.</em></h1>
      <p>Narx bilan chegirma foizini ayt yoki yoz. QaytaDars qancha tejashingni va qancha to‘lashingni ovozda tushuntiradi.</p>
    </header>
    <div className="studio-grid">
      <div className="studio-conversation">
        <VoiceTutor lesson={lesson} scenario={scenario} onScenario={setScenario} />
        <ListenButton text={studioExample} label="Namunaviy savolni tingla" />
      </div>
      <DiscountBoard scenario={scenario} onPercent={percent => setScenario(previous => ({ ...previous, percent }))} />
    </div>
    <div className="studio-next"><p>Hisob qoidasini alohida mashq qilmoqchisanmi?</p><a className="simple-link" href="/dars/foiz/">Foiz va chegirma darsi <ArrowUpRight size={16} /></a></div>
  </section>;
}
