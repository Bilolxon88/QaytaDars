import React, { useId, useState } from 'react';
import { ArrowUpRight, FlaskConical } from 'lucide-react';

const media = [{ name: 'Suv', index: 1.333 }, { name: 'Shisha', index: 1.5 }];
const radians = Math.PI / 180;

export default function Optics({ next, preset }) {
  const [manual, setManual] = useState(null);
  const override = manual?.preset === preset ? manual : null;
  const angle = override?.angle ?? preset?.angle ?? 45;
  const medium = override?.medium ?? media.find(item => item.name === preset?.medium) ?? media[0];
  const prefix = useId().replace(/[^a-z0-9_-]/gi, '');
  const bent = Math.asin(Math.sin(angle * radians) / medium.index);
  const result = Math.round(bent / radians);
  const startX = 220 - 113 * Math.sin(angle * radians);
  const startY = 118 - 113 * Math.cos(angle * radians);
  const endX = 220 + 112 * Math.sin(bent);
  const endY = 118 + 112 * Math.cos(bent);
  const path = 'M' + startX + ' ' + startY + ' L220 118 L' + endX + ' ' + endY;
  const Title = next ? 'h1' : 'h2';
  return <section className="optics" aria-labelledby={prefix + '-title'}>
    <header><span><FlaskConical size={16} /> Optika laboratoriyasi</span>
      <div className="optics-media" role="group" aria-label="Muhitni tanlash">{media.map(item =>
        <button key={item.name} type="button" aria-pressed={item === medium} onClick={() => setManual({ preset, angle, medium: item })}>{item.name}</button>)}</div>
    </header>
    <Title id={prefix + '-title'}>Nur qanday sinadi?</Title>
    <svg className="optics-diagram" viewBox="0 0 440 242" role="img" aria-label={'Tushish burchagi ' + angle + ' daraja, ' + medium.name + ' ichida sinish burchagi ' + result + ' daraja.'}>
      <defs><pattern id={prefix + '-grid'} width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="#a7b5f2" strokeOpacity=".18" /></pattern>
        <linearGradient id={prefix + '-water'} x2="1" y2="1" gradientUnits="objectBoundingBox"><stop stopColor={medium === media[0] ? '#17627d' : '#397065'} /><stop offset="1" stopColor="#21475b" /></linearGradient></defs>
      <rect width="440" height="242" fill="#183638" /><rect y="118" width="440" height="124" fill={'url(#' + prefix + '-water)'} />
      <rect width="440" height="242" fill={'url(#' + prefix + '-grid)'} />
      <path d="M0 118H440" stroke="#92d4ef" /><path d="M220 8V234" stroke="#c5dbff" strokeDasharray="3 5" />
      <circle cx="220" cy="118" r="50" stroke="#c7d3eb" strokeOpacity=".32" fill="none" strokeDasharray="1 5" />
      <path d={path} fill="none" stroke="#ffd98d" strokeOpacity=".16" strokeWidth="11" strokeLinejoin="round" />
      {preset && <path d={path} fill="none" stroke="#ffd98d" strokeOpacity=".72" strokeWidth="2" strokeLinejoin="round" />}
      <path key={preset ? preset.angle + preset.medium : 'ray'} className={preset ? 'optics-preset-ray' : undefined} pathLength="1" d={path} fill="none" stroke="#ffd98d" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={startX} cy={startY} r="4" fill="#ffe7a9" /><circle cx="220" cy="118" r="4" fill="#fff" />
      <g fill="#eff5ff" fontSize="14"><text x="15" y="30">Havo</text><text x="15" y="146">{medium.name}</text>
        <text x="425" y="225" textAnchor="end">{result}°</text></g>
    </svg>
    <div className="optics-control"><label htmlFor={prefix + '-angle'}>Tushish burchagi</label><output htmlFor={prefix + '-angle'}>{angle}°</output>
      <input id={prefix + '-angle'} type="range" min="0" max="75" step="1" value={angle} aria-valuetext={angle + ' daraja'} onChange={event => setManual({ preset, angle: Number(event.target.value), medium })} /></div>
    <footer><span>Sinish burchagi <strong>{result}°</strong></span>{next ? <button className="optics-link" onClick={next}>Testga o‘tish <ArrowUpRight size={16} /></button>
      : <a className="optics-link" href="/dars/nur/">Darsni ochish <ArrowUpRight size={16} /></a>}</footer>
  </section>;
}
