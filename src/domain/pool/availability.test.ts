import { describe, expect, it } from 'vitest';

import { fixtureContext, fixturePokemon, type FixtureGameSlug } from '@/test/fixtures/data';

import { dexNumber, FULL_POOL, isFullyEvolved, isInPool, poolEntries } from './availability';

const sv = fixtureContext('scarlet-violet');
const slugs = (game: FixtureGameSlug, opts: Parameters<typeof poolEntries>[1]) =>
  poolEntries(fixtureContext(game), opts).map((p) => p.slug);

describe('poolEntries', () => {
  it('returns the whole pool in shard order', () => {
    const all = slugs('scarlet-violet', FULL_POOL);
    expect(all).toHaveLength(31);
    expect(all[0]).toBe('sprigatito');
    expect(all.at(-1)).toBe('raichu-alola');
  });

  it.each<[readonly string[], boolean, number]>([
    [['paldea'], false, 22],
    [['kitakami'], false, 5],
    [['paldea', 'kitakami'], false, 24],
    [['paldea', 'kitakami', 'blueberry'], false, 30],
    [[], true, 1],
    [[], false, 0],
  ])('dexes %j, transfers %s → %i entries', (dexes, includeTransfers, count) => {
    expect(slugs('scarlet-violet', { dexes, includeTransfers })).toHaveLength(count);
  });

  it('treats transfer-only entries separately from dex toggles', () => {
    expect(slugs('scarlet-violet', { dexes: 'all', includeTransfers: false })).not.toContain(
      'raichu-alola',
    );
    expect(slugs('sword-shield', { dexes: ['crown-tundra'], includeTransfers: false })).toEqual([
      'gible',
      'gabite',
      'garchomp',
    ]);
  });

  it('ignores dex toggles in games without dexes (National)', () => {
    const national = slugs('national', { dexes: [], includeTransfers: false });
    expect(national).toContain('garchomp');
    expect(national).not.toContain('charizard-mega-x');
  });

  it('skips pool ids missing from the dataset', () => {
    const ctx = { ...sv, shard: { ...sv.shard, pool: [{ id: 99999, dex: { paldea: 1 } }] } };
    expect(poolEntries(ctx, FULL_POOL)).toEqual([]);
  });
});

describe('isInPool', () => {
  it('checks shard membership', () => {
    expect(isInPool(445, sv)).toBe(true);
    expect(isInPool(292, sv)).toBe(false);
  });
});

describe('isFullyEvolved', () => {
  it.each<[string, FixtureGameSlug, boolean]>([
    ['scyther', 'red-blue', true],
    ['scyther', 'sword-shield', false],
    ['scyther', 'national', false],
    ['snorlax', 'red-blue', true],
    ['clefairy', 'red-blue', false],
    ['garchomp', 'scarlet-violet', true],
    ['gabite', 'scarlet-violet', false],
    ['pichu', 'scarlet-violet', false],
    ['raichu', 'scarlet-violet', true],
    ['gengar', 'national', true],
    // Evolutions missing from the dataset (Magneton, Floragato) are assumed to exist.
    ['magnemite', 'scarlet-violet', false],
    ['sprigatito', 'scarlet-violet', false],
  ])('%s in %s → %s', (slug, game, expected) => {
    expect(isFullyEvolved(fixturePokemon(slug), fixtureContext(game))).toBe(expected);
  });
});

describe('dexNumber', () => {
  it('uses the first game dex that numbers the entry', () => {
    expect(dexNumber(fixturePokemon('gengar'), sv)).toEqual({ dex: 'paldea', number: 249 });
    expect(dexNumber(fixturePokemon('clefable'), sv)).toEqual({ dex: 'kitakami', number: 100 });
    expect(dexNumber(fixturePokemon('gastly'), fixtureContext('sword-shield'))).toEqual({
      dex: 'galar',
      number: 315,
    });
  });

  it('honours enabled dexes', () => {
    expect(dexNumber(fixturePokemon('gengar'), sv, ['kitakami'])).toEqual({
      dex: 'kitakami',
      number: 194,
    });
    expect(dexNumber(fixturePokemon('garchomp'), sv, ['kitakami'])).toEqual({
      dex: 'national',
      number: 445,
    });
  });

  it('falls back to the national number', () => {
    expect(dexNumber(fixturePokemon('raichu-alola'), sv)).toEqual({ dex: 'national', number: 26 });
    expect(dexNumber(fixturePokemon('garchomp'), fixtureContext('national'))).toEqual({
      dex: 'national',
      number: 445,
    });
    expect(dexNumber(fixturePokemon('shedinja'), sv)).toEqual({ dex: 'national', number: 292 });
  });
});
