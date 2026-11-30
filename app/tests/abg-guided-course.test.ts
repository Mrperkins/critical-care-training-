import { describe, expect, it } from 'vitest';
import { DIAGNOSES, GUIDED_GASES, gasMetrics, pHDirection } from '../src/abg/guidedGases';
const get=(id:string)=>GUIDED_GASES.find(g=>g.id===id)!;
describe('guided ABG curriculum',()=>{
  it('covers primary, mixed and normal-pH cases with coherent values',()=>{
    expect(new Set(GUIDED_GASES.map(g=>g.id)).size).toBe(GUIDED_GASES.length);
    expect(new Set(GUIDED_GASES.map(g=>g.diagnosis))).toEqual(new Set(DIAGNOSES));
    for(const g of GUIDED_GASES){const m=gasMetrics(g);expect(m.ph).toBeGreaterThan(6.7);expect(m.ph).toBeLessThan(7.8);expect(m.pf).toBeGreaterThan(0);expect(g.fio2).toBeGreaterThanOrEqual(.21);}
    expect(pHDirection(gasMetrics(get('mixed-normal')).ph)).toBe('Normal pH');
  });
  it('handles Winter compensation, albumin correction, and delta ratios',()=>{
    expect(gasMetrics(get('dka')).winter).toEqual([21,25]);
    const low=gasMetrics(get('low-albumin'));expect(low.gap).toBe(12);expect(low.correctedGap).toBe(17);
    expect(gasMetrics(get('delta-low')).deltaRatio).toBeCloseTo(8/14);
    expect(gasMetrics(get('delta-high')).deltaRatio).toBeCloseTo(22/6);
    expect(gasMetrics(get('mixed-acid')).pf).toBe(160);
  });
});
