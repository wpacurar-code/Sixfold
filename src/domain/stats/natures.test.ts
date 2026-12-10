import { describe, expect, it } from 'vitest';

import { NATURE_SLUGS, type NatureSlug } from '@/domain/team/model';

import { getNature, NATURE_GRID_STATS, NATURES, natureModifier } from './natures';

describe('NATURES', () => {
  it('lists all 25 natures exactly once', () => {
    expect(NATURES).toHaveLength(25);
    expect(new Set(NATURES.map((n) => n.slug))).toEqual(new Set(NATURE_SLUGS));
  });

  it('is laid out as a 5×5 grid (row = boosted, column = lowered)', () => {
    NATURES.forEach((nature, i) => {
      const row = Math.floor(i / 5);
      const col = i % 5;
      if (row === col) {
        expect(nature).toMatchObject({ plus: null, minus: null });
      } else {
        expect(nature.plus).toBe(NATURE_GRID_STATS[row]);
        expect(nature.minus).toBe(NATURE_GRID_STATS[col]);
      }
    });
    expect(NATURES.slice(0, 5).map((n) => n.name)).toEqual([
      'Hardy',
      'Lonely',
      'Adamant',
      'Naughty',
      'Brave',
    ]);
  });

  it.each<[NatureSlug, string | null, string | null]>([
    ['adamant', 'atk', 'spa'],
    ['jolly', 'spe', 'spa'],
    ['modest', 'spa', 'atk'],
    ['timid', 'spe', 'atk'],
    ['bold', 'def', 'atk'],
    ['calm', 'spd', 'atk'],
    ['serious', null, null],
  ])('%s: +%s −%s', (slug, plus, minus) => {
    expect(getNature(slug)).toMatchObject({ plus, minus });
  });
});

describe('getNature', () => {
  it('throws on an unknown slug', () => {
    expect(() => getNature('grumpy' as NatureSlug)).toThrow(/Unknown nature/);
  });
});

describe('natureModifier', () => {
  it('returns percentages', () => {
    expect(natureModifier('adamant', 'atk')).toBe(110);
    expect(natureModifier('adamant', 'spa')).toBe(90);
    expect(natureModifier('adamant', 'spe')).toBe(100);
    expect(natureModifier('adamant', 'hp')).toBe(100);
    expect(natureModifier(null, 'atk')).toBe(100);
  });
});
