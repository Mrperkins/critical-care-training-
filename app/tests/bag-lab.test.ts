import { describe, expect, it } from 'vitest';
import { BAG_DEFAULT, bagBreaths } from '../src/vent/bagModel';
import { BAG_CHAPTERS, BAG_LESSON } from '../src/lessons/bag';
import { VENT_LESSONS } from '../src/lessons/vent';
import { MODULE_BY_ID, stepKey, stepDone } from '../src/library/modules';
import { CATALOG_BY_ID } from '../src/curriculum/catalog';

describe('Beyond the Bag teaching mechanics', () => {
  const s = {...BAG_DEFAULT, hold:0.3};
  it('matches the equation of motion and converts units', () => {
    const a=bagBreaths(s,1);
    expect(a.tidal).toBeCloseTo(450); expect(a.plateau).toBeCloseTo(14);
    expect(a.peak).toBeCloseTo(18.5); expect(a.tau).toBeCloseTo(0.5);
    expect(a.samples.filter(f=>f.phase==='hold').every(f=>f.q===0&&Math.abs(f.p-14)<1e-8)).toBe(true);
  });
  it('isolates resistive and elastic loads in volume targeting', () => {
    const a=bagBreaths(s,1), r=bagBreaths({...s,resistance:35},1), c=bagBreaths({...s,compliance:20},1), fast=bagBreaths({...s,squeeze:0.5},1);
    expect(r.peak).toBeGreaterThan(a.peak); expect(r.plateau).toBeCloseTo(a.plateau);
    expect(c.plateau).toBeGreaterThan(a.plateau); expect(c.peak-c.plateau).toBeCloseTo(a.peak-a.plateau);
    expect(fast.peak).toBeGreaterThan(a.peak); expect(fast.plateau).toBeCloseTo(a.plateau);
  });
  it('pressure control fixes airway pressure and changes volume', () => {
    const a=bagBreaths({...s,mode:'PC'},1), b=bagBreaths({...s,mode:'PC',compliance:20},1), r=bagBreaths({...s,mode:'PC',resistance:35},1);
    expect(a.peak).toBeCloseTo(b.peak); expect(a.peak).toBeCloseTo(r.peak);
    expect(b.tidal).toBeLessThan(a.tidal); expect(r.tidal).toBeLessThan(a.tidal);
    expect(a.tidal).toBeCloseTo(12*50*(1-Math.exp(-2)));
  });
  it('retains gas breath to breath and clears with more expiration', () => {
    const fast={...s,rate:30,resistance:35};
    const one=bagBreaths(fast,1), three=bagBreaths(fast,3), slow=bagBreaths({...fast,rate:8},3);
    expect(three.endAuto).toBeGreaterThan(one.endAuto); expect(slow.endAuto).toBeLessThan(three.endAuto);
    expect(three.auto).toBeGreaterThan(0); expect(three.samples.filter(f=>f.phase==='release').every(f=>f.q<=0)).toBe(true);
  });
  it('PEEP shifts pressure without changing linear tidal volume', () => {
    const a=bagBreaths(s,1), b=bagBreaths({...s,peep:10},1);
    expect(b.peak-a.peak).toBeCloseTo(5); expect(b.plateau-a.plateau).toBeCloseTo(5);expect(b.tidal).toBeCloseTo(a.tidal);
  });
  it('all chapter presets and UI timing extremes are finite and valid', () => {
    for(const c of BAG_CHAPTERS) {
      const a=bagBreaths({...BAG_DEFAULT,...c.preset},3);
      expect(a.te,c.id).toBeGreaterThan(0); expect(a.samples.every(f=>[f.t,f.p,f.q,f.v].every(Number.isFinite)),c.id).toBe(true);
    }
    expect(bagBreaths({...s,rate:30,squeeze:1.4,hold:0.4}).te).toBeCloseTo(0.2);
  });
  it('is discoverable and first in the foundations playlist', () => {
    expect(BAG_CHAPTERS).toHaveLength(20); expect(new Set(BAG_CHAPTERS.map(c=>c.id)).size).toBe(20);
    expect(VENT_LESSONS[0]).toBe(BAG_LESSON); expect(CATALOG_BY_ID[BAG_LESSON.id].module).toBe('vent');
    expect(stepKey('vent-foundations',1)).toBe('vent-foundations#0');
    expect(stepDone('vent-foundations',0,{}, {}, {'vent-foundations#0':'2026-12-05'})).toBe(false);
    expect(MODULE_BY_ID['vent-foundations'].steps[0]).toMatchObject({kind:'lesson',ref:BAG_LESSON.id});
  });
});
