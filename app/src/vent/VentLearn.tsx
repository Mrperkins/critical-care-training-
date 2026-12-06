import { BAG_LESSON_ID } from '../lessons/bag';
import { session } from './session';
import { useUI } from '../app/store';
import { VENT_LESSONS, type Lesson, type StepSetup } from '../lessons/vent';
import { loadVentScenario, VentNumbersCard, GasCard, GasFold, Interventions, VentSettingsFold } from './VentPanel';
import { Fold } from '../scene/pane';
import { Loops } from './Waveforms';
import { LessonShell } from '../app/LessonShell';
import { VENT_WORKFLOWS } from '../workflows/chestTube';
import { DrainCard } from '../workflows/DrainCard';
import { NeedleCard } from '../procedures/NeedleCard';
import { NEEDLE_LESSON } from '../director/lessons/needle';
import { useDirector } from '../director/director';
import { VENT_TIMELINES } from '../director/lessons/vent';
import { PEDS_AIRWAY_LESSON } from '../director/lessons/populations';
import { AirwayCard } from '../populations/Cards';
import { VentNormals } from '../app/Normals';
import { useEffect } from 'react';
import { usePlayerUI, type Trace } from '../library/playerUI';

/** Tell the player what this scene is about: which traces to show and which numbers to put on the scene. */
function LessonFocus({ focus }: { focus?: string[] }) {
  const key = (focus ?? []).join(',');
  useEffect(() => {
    const f = focus ?? []; const tr = f.map((x) => ({ pressure: 'p', flow: 'q', volume: 'v' } as Record<string, Trace>)[x]).filter(Boolean) as Trace[];
    usePlayerUI.getState().set({ focus: f, traces: tr.length ? tr : null, allTraces: false });
    return () => usePlayerUI.getState().set({ focus: null, traces: null });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Apply a lesson up to step i: the last scenario load, then every settings change after it, then this step's action. */
export function applyLessonStep(lesson: Lesson, i: number) {
  if (lesson.id === BAG_LESSON_ID) return; // isolated teaching lab; never mutate the live clinical session
  let start = 0; for (let k = i; k >= 0; k--) if (lesson.steps[k].setup?.scenario) { start = k; break; }
  const acc: StepSetup = {}; let dyss: StepSetup['dyss'] = null;
  for (let k = start; k <= i; k++) { const s = lesson.steps[k].setup; if (!s) continue; if (s.dyss !== undefined) dyss = s.dyss; if (s.scenario) acc.scenario = s.scenario; if (s.view) acc.view = s.view; if (s.pmus !== undefined) acc.pmus = s.pmus; acc.settings = { ...(acc.settings ?? {}), ...(s.settings ?? {}) }; }
  const cur = lesson.steps[i].setup ?? {};
  if (acc.scenario && (cur.scenario || cur.dyss !== undefined || session.sc.id !== acc.scenario || session.dyss !== (dyss ?? null))) loadVentScenario(acc.scenario, dyss ?? null);
  if (acc.settings) session.set(acc.settings);
  for (let k = start; k < i; k++) { const a = lesson.steps[k].setup?.act; if (a && !(a === 'bronchodilator' && session.bdT >= 0)) session.intervene(a); }
  if (cur.act) session.intervene(cur.act);
  if (cur.hold) setTimeout(() => session.hold(cur.hold!), 1200);
  if (cur.ff) session.fastForward(cur.ff);
  const ui = useUI.getState(); ui.set({ ventView: acc.view ?? ui.ventView, showPmus: acc.pmus ?? session.m.pt.pmax > 0, pulse: ui.pulse + 1 });
}

export function VentLearn() {
  return (
    <LessonShell lessons={VENT_LESSONS} apply={applyLessonStep} timelines={[...VENT_TIMELINES, NEEDLE_LESSON, PEDS_AIRWAY_LESSON]} timelineChildren={() => <TimelineCards />} workflows={VENT_WORKFLOWS} workflowChildren={(w) => <>{w.id === 'wf-drain-check' && <DrainCard />}{w.id === 'wf-chest-tube' && <NeedleCard />}<VentNumbersCard /><GasFold group="vent-learn" /></>} reference={() => <VentNormals />} intro="Start with Beyond the Bag, a BVM-first interactive course. The narrator changes the ventilator and the patient; everything you see is the simulation responding. Pause at any point and take the controls.">
      {(l, i) => { if (l.id === BAG_LESSON_ID) return <section className="card"><h3>Try it on the bag</h3><p>Open the scene to adjust the squeeze, run a breath and compare pressure, flow and volume. Pause narration while experimenting. The live patient simulator is separate.</p></section>; const st = l.steps[i]; return <>
        <LessonFocus focus={st.focus} />
        {st.focus && <p className="focus">Watch: {st.focus.map((f) => ({ pressure: 'pressure trace', flow: 'flow trace', volume: 'volume trace', loops: 'loops', numbers: 'numbers', lungs: 'the lungs', gas: 'SpO₂ and blood gas' }[f])).join(' · ')}</p>}
        <VentNumbersCard />
        {st.focus?.includes('loops') && <section className="card"><Loops /></section>}
        {st.focus?.includes('gas') ? <GasCard /> : <GasFold group="vent-learn" />}
        <VentSettingsFold group="vent-learn" title="Take the controls" />
        <Fold group="vent-learn" id="act" title="Interventions"><Interventions /></Fold>
      </>; }}
    </LessonShell>
  );
}

function TimelineCards() { const id = useDirector((s) => s.tl?.id); return <>{id === NEEDLE_LESSON.id && <NeedleCard />}{id === PEDS_AIRWAY_LESSON.id && <AirwayCard />}<VentNumbersCard /><GasFold group="vent-learn" /></>; }
