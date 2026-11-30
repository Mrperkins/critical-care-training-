import { useState } from 'react';
import { DIAGNOSES, GUIDED_GASES, gasMetrics, pHDirection } from './guidedGases';
export function AbgGuidedCourse() {
  const [index,setIndex]=useState(0),[step,setStep]=useState(0),[answer,setAnswer]=useState(''),[revealed,setRevealed]=useState(false);
  const g=GUIDED_GASES[index], m=gasMetrics(g);
  const fmt=(n:number)=>Number.isInteger(n)?String(n):n.toFixed(1);
  const gap=fmt(m.correctedGap), pf=String(Math.round(m.pf));
  const questions=[
    {title:'1. Determine the pH direction',options:['Acidemia','Normal pH','Alkalemia'],expected:pHDirection(m.ph),detail:'pH establishes the net direction, not the diagnosis. A normal pH does not exclude a mixed or compensated disorder.'},
    {title:'2. Identify the acid–base process',options:DIAGNOSES,expected:g.diagnosis,detail:g.rationale+' '+g.compensation},
    {title:'3. Calculate the albumin-corrected anion gap',options:[fmt(m.correctedGap-5),gap,fmt(m.correctedGap+5)],expected:gap,detail:'AG = Na − Cl − HCO₃ = '+fmt(m.gap)+'. Corrected AG = AG + 2.5 × (4 − albumin) = '+gap+'. Use the local laboratory reference range.'+(m.deltaRatio!==null&&m.correctedGap>=16?' For a high-gap acidosis, delta ratio (corrected gap − 12)/(24 − HCO₃) = '+m.deltaRatio.toFixed(2)+'. A low or high ratio may suggest a second metabolic disorder; baseline values and clinical context matter.':'')},
    {title:'4. Calculate the PaO₂/FiO₂ ratio',options:[String(Math.round(m.pf/2)),pf,String(Math.round(m.pf*2))],expected:pf,detail:'PaO₂ ÷ FiO₂ (as a fraction) = '+pf+'. Interpret oxygenation with respiratory support, altitude and clinical context; a P/F ratio alone does not diagnose ARDS.'},
  ];
  const q=questions[step];
  const reset=(next:number)=>{setIndex(next);setStep(0);setAnswer('');setRevealed(false);};
  return <section className="card" aria-label="Guided arterial blood gas course">
    <div className="card-h"><span className="eyebrow">ABG Mastery · guided interpretation</span><span className="pill">Case {index+1}/{GUIDED_GASES.length}</span></div>
    <h3>Read the gas, one decision at a time</h3><p>{g.story}</p>
    <div className="abg-row"><span>pH <b>{m.ph.toFixed(2)}</b></span><span>PaCO₂ <b>{g.co2}</b></span><span>HCO₃⁻ <b>{g.hco3}</b></span><span>Na <b>{g.na}</b></span><span>Cl <b>{g.cl}</b></span><span>Albumin <b>{g.albumin}</b></span><span>PaO₂ <b>{g.pao2}</b></span><span>FiO₂ <b>{Math.round(g.fio2*100)}%</b></span></div>
    <p className="muted small">Synthetic adult cases; pressures in mmHg, bicarbonate and electrolytes in mEq/L, albumin in g/dL. Reference: pH 7.35–7.45, PaCO₂ 35–45, HCO₃⁻ 22–26.</p>
    <h4>{q.title}</h4><div className="opts">{q.options.map(option=><button key={option} className={'opt'+(revealed&&option===q.expected?' right':'')+(revealed&&answer===option&&answer!==q.expected?' wrong':'')} disabled={revealed} aria-pressed={answer===option} onClick={()=>setAnswer(option)}>{option}</button>)}</div>
    <button className="act" disabled={!answer||revealed} onClick={()=>setRevealed(true)}>Check reasoning</button>
    {revealed&&<div className="reveal" role="status"><b>{answer===q.expected?'Correct.':'Review: '+q.expected+'.'}</b><p>{q.detail}</p>{step<questions.length-1?<button className="act primary" onClick={()=>{setStep(step+1);setAnswer('');setRevealed(false);}}>Continue guided interpretation</button>:<button className="act primary" onClick={()=>reset((index+1)%GUIDED_GASES.length)}>Next case</button>}</div>}
    <p className="muted small">Educational training only. Synthetic cases and compensation rules require clinical review before release. Consider patient context, lab-specific intervals and repeat sampling when appropriate.</p>
  </section>;
}
