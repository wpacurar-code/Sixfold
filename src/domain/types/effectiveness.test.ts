import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { TYPE_SLUGS, type TypeSlug } from '@/data/schema';
import { fixtureFiles } from '@/test/fixtures/data';

import { effectiveness, matchup, typeName, typesInGen } from './effectiveness';

const chart = fixtureFiles.typeChart;

describe('typesInGen', () => {
  it.each([
    [1, 15],
    [2, 17],
    [5, 17],
    [6, 18],
    [9, 18],
  ])('gen %i has %i types', (gen, count) => {
    expect(typesInGen(chart, gen)).toHaveLength(count);
  });

  it('keeps the canonical order and drops later types', () => {
    const gen1 = typesInGen(chart, 1);
    expect(gen1).not.toContain('steel');
    expect(gen1).not.toContain('dark');
    expect(gen1).not.toContain('fairy');
    expect(typesInGen(chart, 9)).toEqual([...TYPE_SLUGS]);
  });
});

describe('matchup', () => {
  it.each<[number, TypeSlug, TypeSlug, number]>([
    // Gen 1 quirks
    [1, 'ghost', 'psychic', 0],
    [1, 'poison', 'bug', 2],
    [1, 'bug', 'poison', 2],
    [1, 'ice', 'fire', 1],
    [2, 'ghost', 'psychic', 2],
    [2, 'poison', 'bug', 1],
    [2, 'bug', 'poison', 0.5],
    [2, 'ice', 'fire', 0.5],
    // Steel lost its Ghost/Dark resistance in Gen 6
    [5, 'ghost', 'steel', 0.5],
    [5, 'dark', 'steel', 0.5],
    [6, 'ghost', 'steel', 1],
    [6, 'dark', 'steel', 1],
    // Current chart
    [9, 'electric', 'ground', 0],
    [9, 'dragon', 'fairy', 0],
    [9, 'fighting', 'dark', 2],
    [9, 'fire', 'grass', 2],
    [9, 'normal', 'normal', 1],
  ])('gen %i: %s → %s = %d', (gen, atk, def, expected) => {
    expect(matchup(chart, gen, atk, def)).toBe(expected);
  });

  it('is neutral when a type does not exist yet', () => {
    expect(matchup(chart, 5, 'dragon', 'fairy')).toBe(1);
    expect(matchup(chart, 1, 'fighting', 'dark')).toBe(1);
    expect(matchup(chart, 1, 'steel', 'ice')).toBe(1);
  });

  it('applies the narrowest past row containing the generation', () => {
    const layered = {
      ...chart,
      past: [
        { untilGen: 5, attacker: 'fire', defender: 'water', factor: 1 } as const,
        { untilGen: 2, attacker: 'fire', defender: 'water', factor: 2 } as const,
      ],
    };
    expect(matchup(layered, 1, 'fire', 'water')).toBe(2);
    expect(matchup(layered, 3, 'fire', 'water')).toBe(1);
    expect(matchup(layered, 6, 'fire', 'water')).toBe(0.5);
  });
});

describe('effectiveness', () => {
  it.each<[TypeSlug, TypeSlug[], number]>([
    ['ice', ['dragon', 'ground'], 4],
    ['fire', ['bug', 'steel'], 4],
    ['fighting', ['ghost', 'normal'], 0],
    ['grass', ['fire', 'dragon'], 0.25],
    ['water', ['water', 'ground'], 1],
    ['rock', ['fire', 'flying'], 4],
    ['electric', [], 1],
  ])('%s vs %j = %d', (atk, defs, expected) => {
    expect(effectiveness(chart, 9, atk, defs)).toBe(expected);
  });

  it('only ever yields standard multipliers', () => {
    const type = fc.constantFrom(...TYPE_SLUGS);
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 9 }),
        type,
        fc.uniqueArray(type, { minLength: 1, maxLength: 2 }),
        (gen, atk, defs) => {
          expect([0, 0.25, 0.5, 1, 2, 4]).toContain(effectiveness(chart, gen, atk, defs));
        },
      ),
    );
  });
});

describe('typeName', () => {
  it('uses chart names and capitalises unknown slugs', () => {
    expect(typeName(chart, 'fire')).toBe('Fire');
    expect(typeName(chart, 'stellar')).toBe('Stellar');
  });
});
