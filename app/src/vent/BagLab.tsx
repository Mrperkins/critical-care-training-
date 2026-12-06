import { useEffect, useMemo, useState } from 'react';
import { BAG_DEFAULT, bagBreaths, type BagSettings, type BagSample, type BagMode } from './bagModel';
import { BAG_CHAPTERS } from '../lessons/bag';
import './bagLab.css';

function Trace({ name, unit, color, field, samples, t }: {name:string;unit:string;color:string;field:'p'|'q'|'v';samples:BagSample[];t:number}) {
  const max = Math.max(field==='p'?40:field==='q'?60:600,...samples.map(s=>s[field]));
  const min = field==='q' ? -Math.max(60,...samples.map(s=>-s.q)) : 0;
  const end = samples[samples.length-1].t;
  const x = (v:number)=>46+v/end*276, y=(v:number)=>65-(v-min)/(max-min)*49;
  const path = samples.filter(s=>s.t<=t).map((s,i)=>`${i?'L':'M'}${x(s.t).toFixed(1)} ${y(s[field]).toFixed(1)}`).join(' ');
  return <svg viewBox="0 0 330 81" role="img" aria-label={name+' waveform, '+unit} className="bag-trace">
    <text x="3" y="10" fill="currentColor" fontSize="10">{name} · {unit}</text>
    <text x="3" y="23" fill="currentColor" fontSize="9">{Math.round(max)}</text>
    <text x="3" y="68" fill="currentColor" fontSize="9">{Math.round(min)}</text>
    <path d={`M46 16 V65 H322 M46 ${y(0)} H322`} stroke="currentColor" opacity=".3" fill="none"/>
    {samples.filter((s,i)=>s.phase==='squeeze' && (i===0||samples[i-1].phase!=='squeeze')).map(s=><path key={s.cycle} d={`M${x(s.t)} 16 V65`} stroke="currentColor" opacity=".18" strokeDasharray="3 3"/>)}
    <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round"/>
    <text x="46" y="78" fill="currentColor" fontSize="9">0 s</text><text x="322" y="78" textAnchor="end" fill="currentColor" fontSize="9">{end.toFixed(1)} s</text>
  </svg>;
}
export function BagLab({chapterId}:{chapterId:string}) {
  const chapter=BAG_CHAPTERS.find(c=>c.id===chapterId)??BAG_CHAPTERS[0];
  const [settings,setSettings]=useState<BagSettings>(()=>({...BAG_DEFAULT,...chapter.preset}));
  const [count,setCount]=useState(1); const [time,setTime]=useState(0); const [playing,setPlaying]=useState(false);
  const result=useMemo(()=>bagBreaths(settings,count),[settings,count]);
  const duration=count*result.cycle;
  useEffect(()=>{if(!playing)return; let frame=0;let start:number|undefined; const loop=(now:number)=>{if(start===undefined)start=now; const t=Math.min(duration,(now-start)/1000);setTime(t);if(t<duration)frame=requestAnimationFrame(loop);else setPlaying(false);};frame=requestAnimationFrame(loop);return()=>cancelAnimationFrame(frame);},[playing,duration]);
  const reset=()=>{setPlaying(false);setTime(0);};
  const patch=(p:Partial<BagSettings>)=>{reset();setSettings(s=>({...s,...p}));};
  const play=(n:number)=>{setPlaying(false);setCount(n);setTime(0); if(playing){return;} setPlaying(true);};
  const active=result.samples.reduce((a,s)=>s.t<=time?s:a,result.samples[0]);
  const started=time>0; const finished=time>=duration;
  const lungScale=1+Math.min(0.35,active.v/2200);
  const compression=started&&active.phase==='squeeze'?Math.min(0.35,active.v/2200):0;
  const controls: {key:Exclude<keyof BagSettings,'mode'>;label:string;unit:string;min:number;max:number;step:number}[]=[
    ...(settings.mode==='PC'?[{key:'pressure' as const,label:'Pressure above PEEP',unit:'cmH₂O',min:5,max:25,step:1}]:[{key:'volume' as const,label:'Measured squeeze volume',unit:'mL',min:200,max:700,step:25}]),
    {key:'squeeze',label:'Squeeze time',unit:'s',min:0.4,max:1.4,step:0.1},{key:'rate',label:'Squeezes per minute',unit:'/min',min:6,max:30,step:1},
    {key:'hold',label:'Ideal inspiratory hold',unit:'s',min:0,max:0.4,step:0.1},{key:'peep',label:'Expiratory PEEP valve',unit:'cmH₂O',min:0,max:15,step:1},
    {key:'compliance',label:'Compliance',unit:'mL/cmH₂O',min:15,max:80,step:5},{key:'resistance',label:'Airway resistance',unit:'cmH₂O/L/s',min:5,max:40,step:5}
  ];
  return <section className="bag-lab" aria-label="Beyond the Bag interactive lab">
    <header><span className="bag-kicker">BEYOND THE BAG · {BAG_CHAPTERS.indexOf(chapter)+1} / {BAG_CHAPTERS.length}</span><h2>{chapter.title}</h2><p>{chapter.task}</p></header>
    <div className="bag-modes" role="group" aria-label="Breath controller">{([['manual','Manual BVM'],['VC','Auto · Volume'],['PC','Auto · Pressure']] as [BagMode,string][]).map(([id,title])=><button key={id} type="button" aria-pressed={settings.mode===id} onClick={()=>patch({mode:id})}>{title}</button>)}</div>
    <div className="bag-visual">
      <svg viewBox="0 0 330 155" role="img" aria-label="Illustrative bag connected to passive lungs; size follows modeled volume">
        <g transform={`translate(66 73) scale(1 ${1-compression}) translate(-66 -73)`}>
          <path d="M32 40 Q15 73 32 106 Q66 124 100 106 Q117 73 100 40 Q66 22 32 40Z" fill="#326c89" stroke="#9bd3e5" strokeWidth="2"/>
          <path d="M44 40 Q31 73 44 106 M65 35 Q55 73 65 111 M86 40 Q99 73 86 106" fill="none" stroke="#9bd3e5" opacity=".55"/>
        </g>
        <rect x="106" y="65" width="17" height="16" rx="3" fill="#8797ab"/>
        <path d="M123 73 H153 V27 H246 V55 M246 55 V79 L220 96 M246 79 L272 96" fill="none" stroke="#8797ab" strokeWidth="8" strokeLinejoin="round"/>
        {started&&!finished&&<path d="M126 73 H153 V27 H246 V79" fill="none" stroke={active.q>=0?'#62dfc5':'#f6ba73'} strokeWidth="3" strokeDasharray="5 6" opacity={Math.min(1,Math.abs(active.q)/15)}/>}
        <g transform={`translate(246 96) scale(${lungScale}) translate(-246 -96)`}>
          <path d="M239 58 Q219 45 205 76 Q183 122 217 127 Q237 125 239 111Z M253 58 Q273 45 287 76 Q309 122 275 127 Q255 125 253 111Z" fill="#b66c81" stroke="#f3a8b7" strokeWidth="1.5"/>
        </g>
        <g fill="currentColor" textAnchor="middle" fontSize="10"><text x="66" y="144">{settings.mode==='manual'?'Your hand':'Automated controller'}</text><text x="246" y="144">Passive test lung</text></g>
      </svg>
      <div className="bag-status" aria-live="polite">{finished?'Breath sequence complete':started?({squeeze:'Squeeze · inspiration',hold:'Hold · zero flow',release:'Release · expiration'}[active.phase]):'Ready to squeeze'}</div>
      <div className="bag-modes"><button type="button" disabled={playing} onClick={()=>play(1)}>{settings.mode==='manual'?'Squeeze once':'Run one breath'}</button><button type="button" disabled={playing} onClick={()=>play(3)}>{settings.mode==='manual'?'Repeat 3 squeezes':'Run 3 breaths'}</button><button type="button" onClick={reset}>Reset trace</button></div>
    </div>
    <div className="bag-metrics">
      {([['Peak',result.peak,'cmH₂O'],['Plateau estimate',result.plateau,'cmH₂O'],['Tidal volume',result.tidal,'mL'],['End-exp. intrinsic PEEP',result.endAuto,'cmH₂O'],['Time constant',result.tau,'s'],['Release time',result.te,'s'],['Retained volume',result.residual,'mL'],['Mean inspired minute volume',result.minuteVolume,'L/min']] as [string,number,string][]).map(([label,value,unit])=><div key={label}><small>{label}</small><strong>{finished?value.toFixed(unit==='mL'?0:1):'—'}</strong><small>{unit}</small></div>)}
    </div>
    <div className="bag-waves"><Trace name="Pressure" unit="cmH₂O" color="#74c8ed" field="p" samples={result.samples} t={time}/><Trace name="Flow" unit="L/min" color="#f6ba73" field="q" samples={result.samples} t={time}/><Trace name="Volume above PEEP equilibrium" unit="mL" color="#62dfc5" field="v" samples={result.samples} t={time}/></div>
    <div className="bag-presets" role="group" aria-label="Test lung presets"><button type="button" onClick={()=>patch({compliance:50,resistance:10})}>Normal</button><button type="button" onClick={()=>patch({compliance:20,resistance:10})}>Stiff</button><button type="button" onClick={()=>patch({compliance:50,resistance:35})}>Obstructed</button></div>
    <div className="bag-controls">{controls.map(c=><label key={c.key}><span>{c.label}<b>{settings[c.key]} {c.unit}</b></span><input type="range" min={c.min} max={c.max} step={c.step} value={settings[c.key]} onChange={e=>patch({[c.key]:Number(e.target.value)})}/></label>)}</div>
    <p className="bag-note">Predict first, then run. Peak, plateau estimate and tidal volume describe the final inspiration; retained volume and intrinsic PEEP describe its end-expiration. An actual plateau requires a valid zero-flow hold. Model assumes a passive, sealed, linear test lung with ideal gas delivery and no pressure safety cutoff. No patient effort, gas exchange, leak, recruitment or circulatory simulation. Not a clinical settings calculator.</p>
    {chapter.bridge&&<p className="bag-note"><strong>Transfer to the real simulator:</strong> {chapter.bridge}.</p>}
    <details className="bag-note"><summary>Mechanics references</summary><a href="https://academic.oup.com/ehjacc/article/14/8/494/8195106" target="_blank" rel="noreferrer">The equation of motion: a brief guide to ventilator adjustment</a><br/><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8993478/" target="_blank" rel="noreferrer">Ventilator Management 101 and Noninvasive Ventilation</a></details>
  </section>;
}
