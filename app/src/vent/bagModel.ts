/** Beyond the Bag: deliberately transparent passive, single-compartment teaching model.
 * L, seconds, cmH2O internally. No gas exchange, effort, leaks or clinical pressure limit.
 * BVM mode assumes an ideal measured constant-flow squeeze through a sealed airway.
 */
export type BagMode = 'manual' | 'VC' | 'PC';
export interface BagSettings { mode: BagMode; volume: number; pressure: number; compliance: number; resistance: number; peep: number; rate: number; squeeze: number; hold: number }
export const BAG_DEFAULT: BagSettings = { mode: 'manual', volume: 450, pressure: 12, compliance: 50, resistance: 10, peep: 5, rate: 12, squeeze: 1, hold: 0 };
export interface BagSample { t: number; p: number; q: number; v: number; phase: 'squeeze' | 'hold' | 'release'; cycle: number }
export function bagBreaths(s: BagSettings, count = 3, initialMl = 0) {
  const c = s.compliance / 1000, r = s.resistance, tau = r * c;
  const cycle = 60 / s.rate, ti = s.squeeze, hold = s.hold, te = cycle - ti - hold;
  if (!(c > 0 && r > 0 && ti > 0 && te > 0 && hold >= 0)) throw new Error('Invalid teaching breath timing or mechanics');
  const samples: BagSample[] = [];
  let start = Math.max(0, initialMl / 1000), peak = 0, plateau = 0, tidal = 0, auto = 0, final = start, delivered = 0;
  for (let k = 0; k < count; k++) {
    const target = s.pressure * c, q = s.volume / 1000 / ti;
    const vAt = (t: number) => s.mode === 'PC' ? target + (start - target) * Math.exp(-t / tau) : start + q * t;
    const end = vAt(ti);
    const add = (phase: BagSample['phase'], duration: number, offset: number, calc: (t: number) => { p: number; q: number; v: number }) => {
      if (!duration) return;
      const n = Math.ceil(duration / 0.025);
      for (let i = 0; i <= n; i++) { const t = duration * i / n; const f = calc(t); samples.push({ ...f, q: f.q * 60, v: f.v * 1000, t: k * cycle + offset + t, phase, cycle: k }); }
    };
    add('squeeze', ti, 0, t => { const v = vAt(t); const flow = s.mode === 'PC' ? (target - v) / tau : q; return { v, q: flow, p: s.mode === 'PC' ? s.peep + s.pressure : s.peep + v / c + r * flow }; });
    add('hold', hold, ti, () => ({ v: end, q: 0, p: s.peep + end / c }));
    add('release', te, ti + hold, t => { const v = end * Math.exp(-t / tau); return { v, q: -v / tau, p: s.peep }; });
    peak = s.mode === 'PC' ? s.peep + s.pressure : s.peep + end / c + r * q;
    plateau = s.peep + end / c; tidal = (end - start) * 1000; auto = start / c; final = end * Math.exp(-te / tau); delivered += tidal;
    start = final;
  }
  return { samples, peak, plateau, tidal, auto, residual: final * 1000, endAuto: final / c, tau, te, cycle, minuteVolume: delivered / count * s.rate / 1000 };
}
