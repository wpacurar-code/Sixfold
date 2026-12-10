import { describe, expect, it } from 'vitest';

import type { StatTuple } from '@/data/schema';

import {
  applyPreset,
  effectiveIvs,
  isPresetActive,
  setEv,
  setIv,
  spreadLimits,
  sumStats,
} from './spread';

const evs = (...values: StatTuple): StatTuple => values;

describe('setEv', () => {
  it('stores values within the per-stat limit and the budget', () => {
    expect(setEv(evs(0, 0, 0, 0, 0, 0), 1, 252, 'modern')).toEqual({
      evs: [0, 252, 0, 0, 0, 0],
      value: 252,
      capped: false,
      cappedByBudget: false,
    });
  });

  it('clamps to 252 per stat and to 0 from below', () => {
    expect(setEv(evs(0, 0, 0, 0, 0, 0), 0, 300, 'modern').value).toBe(252);
    expect(setEv(evs(0, 0, 0, 0, 0, 0), 0, 300, 'modern').capped).toBe(true);
    expect(setEv(evs(0, 0, 0, 0, 0, 0), 0, -12, 'modern').value).toBe(0);
    expect(setEv(evs(0, 0, 0, 0, 0, 0), 0, Number.NaN, 'modern').value).toBe(0);
  });

  it('caps a stat at what the 510 budget leaves over', () => {
    const result = setEv(evs(4, 252, 0, 0, 0, 252), 0, 252, 'modern');
    expect(result.value).toBe(6);
    expect(result.cappedByBudget).toBe(true);
    expect(sumStats(result.evs)).toBe(510);
  });

  it('lets an over-budget spread be reduced', () => {
    const result = setEv(evs(252, 252, 252, 0, 0, 0), 2, 100, 'modern');
    expect(result.value).toBe(6);
    expect(setEv(evs(252, 252, 252, 0, 0, 0), 2, 0, 'modern').evs).toEqual([252, 252, 0, 0, 0, 0]);
  });

  it('has no total cap for Gen 1/2 stat experience', () => {
    const result = setEv(evs(252, 252, 252, 252, 252, 0), 5, 252, 'gen12');
    expect(result.value).toBe(252);
    expect(sumStats(result.evs)).toBe(1512);
  });
});

describe('setIv', () => {
  it('clamps IVs to 0–31 in modern games', () => {
    expect(setIv([31, 31, 31, 31, 31, 31], 5, 40, 'modern')[5]).toBe(31);
    expect(setIv([31, 31, 31, 31, 31, 31], 5, 0, 'modern')[5]).toBe(0);
  });

  it('clamps DVs to 0–15, mirrors the Special DV and ignores the derived HP DV', () => {
    const ivs: StatTuple = [15, 15, 15, 15, 15, 15];
    expect(setIv(ivs, 1, 20, 'gen12')[1]).toBe(15);
    expect(setIv(ivs, 3, 8, 'gen12')).toEqual([15, 15, 15, 8, 8, 15]);
    expect(setIv(ivs, 4, 9, 'gen12')).toEqual([15, 15, 15, 9, 9, 15]);
    expect(setIv(ivs, 0, 0, 'gen12')).toBe(ivs);
  });

  it('derives the HP DV from the other DVs', () => {
    expect(effectiveIvs([15, 14, 15, 15, 15, 15], 'gen12')[0]).toBe(7);
    expect(effectiveIvs([1, 2, 3, 4, 5, 6], 'modern')).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('presets', () => {
  it('applies EV presets and keeps the IVs', () => {
    const current = { evs: evs(0, 0, 0, 0, 0, 0), ivs: evs(31, 0, 31, 31, 31, 31) };
    expect(applyPreset('max-atk-spe', current, 'modern')).toEqual({
      evs: [4, 252, 0, 0, 0, 252],
      ivs: [31, 0, 31, 31, 31, 31],
    });
    for (const id of ['max-atk-spe', 'max-spa-spe', 'bulky'] as const) {
      expect(sumStats(applyPreset(id, current, 'modern').evs)).toBeLessThanOrEqual(510);
    }
  });

  it('resets to the system defaults', () => {
    const current = { evs: evs(4, 252, 0, 0, 0, 252), ivs: evs(0, 0, 0, 0, 0, 0) };
    expect(applyPreset('reset', current, 'modern')).toEqual({
      evs: [0, 0, 0, 0, 0, 0],
      ivs: [31, 31, 31, 31, 31, 31],
    });
    expect(applyPreset('reset', current, 'gen12')).toEqual({
      evs: [252, 252, 252, 252, 252, 252],
      ivs: [15, 15, 15, 15, 15, 15],
    });
  });

  it('reports which preset is active', () => {
    const current = { evs: evs(4, 252, 0, 0, 0, 252), ivs: evs(31, 31, 31, 31, 31, 31) };
    expect(isPresetActive('max-atk-spe', current, 'modern')).toBe(true);
    expect(isPresetActive('bulky', current, 'modern')).toBe(false);
    expect(isPresetActive('reset', current, 'modern')).toBe(false);
  });

  it('exposes limits per system', () => {
    expect(spreadLimits('modern')).toEqual({ ivMax: 31, evMax: 252, evTotal: 510 });
    expect(spreadLimits('gen12')).toEqual({ ivMax: 15, evMax: 252, evTotal: null });
  });
});
