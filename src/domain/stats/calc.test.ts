import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import type { StatTuple } from '@/data/schema';

import {
  calcStats,
  defaultEvs,
  defaultIvs,
  gen12Dvs,
  STAT_LABEL_LIST,
  type StatInput,
} from './calc';

const GARCHOMP: StatTuple = [108, 130, 95, 80, 85, 102];
const SNORLAX: StatTuple = [160, 110, 65, 65, 110, 30];
const SHEDINJA: StatTuple = [1, 90, 45, 30, 30, 40];
const IV31: StatTuple = [31, 31, 31, 31, 31, 31];
const ZERO: StatTuple = [0, 0, 0, 0, 0, 0];

describe('calcStats (modern)', () => {
  // Hand-checked: HP = ⌊(2·108+31+1)·100/100⌋+100+10 = 358; Atk = ⌊(⌊(260+31+63)⌋+5)·1.1⌋ = 394…
  it('Adamant 4 HP / 252 Atk / 252 Spe Garchomp at L100', () => {
    const input: StatInput = {
      level: 100,
      ivs: IV31,
      evs: [4, 252, 0, 0, 0, 252],
      nature: 'adamant',
    };
    expect(calcStats(GARCHOMP, input, 'modern')).toEqual([358, 394, 226, 176, 206, 303]);
  });

  it('Jolly variant', () => {
    const input: StatInput = {
      level: 100,
      ivs: IV31,
      evs: [4, 252, 0, 0, 0, 252],
      nature: 'jolly',
    };
    expect(calcStats(GARCHOMP, input, 'modern')).toEqual([358, 359, 226, 176, 206, 333]);
  });

  it('neutral, uninvested Garchomp at L50', () => {
    const input: StatInput = { level: 50, ivs: IV31, evs: ZERO, nature: null };
    expect(calcStats(GARCHOMP, input, 'modern')).toEqual([183, 150, 115, 100, 105, 122]);
  });

  it('0 IVs at L1', () => {
    const input: StatInput = { level: 1, ivs: ZERO, evs: ZERO, nature: 'hardy' };
    expect(calcStats(GARCHOMP, input, 'modern')).toEqual([13, 7, 6, 6, 6, 7]);
  });

  it('gives Shedinja exactly 1 HP', () => {
    const input: StatInput = { level: 100, ivs: IV31, evs: [252, 0, 0, 0, 0, 0], nature: null };
    expect(calcStats(SHEDINJA, input, 'modern')[0]).toBe(1);
    expect(calcStats(SHEDINJA, input, 'gen12')[0]).toBe(1);
  });

  it('is monotone in EVs', () => {
    const ev = fc.integer({ min: 0, max: 252 });
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100 }),
        fc.integer({ min: 0, max: 5 }),
        ev,
        ev,
        (level, stat, a, b) => {
          const [lo, hi] = a <= b ? [a, b] : [b, a];
          const with_ = (value: number): StatTuple =>
            ZERO.map((_, i) => (i === stat ? value : 0)) as StatTuple;
          const low = calcStats(
            GARCHOMP,
            { level, ivs: IV31, evs: with_(lo), nature: 'adamant' },
            'modern',
          );
          const high = calcStats(
            GARCHOMP,
            { level, ivs: IV31, evs: with_(hi), nature: 'adamant' },
            'modern',
          );
          expect(high[stat]).toBeGreaterThanOrEqual(low[stat] ?? 0);
        },
      ),
    );
  });
});

describe('calcStats (gen12)', () => {
  it('max DV / max stat exp Snorlax at L100', () => {
    const input: StatInput = {
      level: 100,
      ivs: [15, 15, 15, 15, 15, 15],
      evs: [252, 252, 252, 252, 252, 252],
      nature: null,
    };
    // HP = (175·2 + 63)·1 + 110 = 523; Spe = (45·2 + 63) + 5 = 158.
    expect(calcStats(SNORLAX, input, 'gen12')).toEqual([523, 318, 228, 228, 318, 158]);
  });

  it('derives the HP DV from the other DVs and shares the Special DV', () => {
    expect(gen12Dvs([15, 14, 15, 15, 0, 14])).toEqual([5, 14, 15, 15, 15, 14]);
    expect(gen12Dvs([0, 15, 15, 15, 15, 15])).toEqual([15, 15, 15, 15, 15, 15]);
    expect(gen12Dvs([0, 31, -3, 15, 15, 15])).toEqual([11, 15, 0, 15, 15, 15]);
    const input: StatInput = {
      level: 100,
      ivs: [15, 14, 15, 15, 0, 15],
      evs: ZERO,
      nature: 'adamant',
    };
    const stats = calcStats(SNORLAX, input, 'gen12');
    // HP DV = 0b0111 = 7 → (167·2)·1 + 110 = 444; nature ignored.
    expect(stats[0]).toBe(444);
    expect(stats[1]).toBe((110 + 14) * 2 + 5);
    expect(stats[4]).toBe((110 + 15) * 2 + 5);
  });
});

describe('calcStats (simplified)', () => {
  it('ignores the spread and nature', () => {
    const input: StatInput = {
      level: 50,
      ivs: ZERO,
      evs: [252, 252, 0, 0, 0, 0],
      nature: 'adamant',
    };
    expect(calcStats(GARCHOMP, input, 'simplified')).toEqual([183, 150, 115, 100, 105, 122]);
  });
});

describe('defaults and labels', () => {
  it('depend on the stat system', () => {
    expect(defaultIvs('modern')).toEqual(IV31);
    expect(defaultIvs('gen12')).toEqual([15, 15, 15, 15, 15, 15]);
    expect(defaultEvs('modern')).toEqual(ZERO);
    expect(defaultEvs('gen12')).toEqual([252, 252, 252, 252, 252, 252]);
    expect(STAT_LABEL_LIST).toEqual(['HP', 'Atk', 'Def', 'SpA', 'SpD', 'Spe']);
  });
});
