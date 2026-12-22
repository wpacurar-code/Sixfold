import { describe, expect, it } from 'vitest';

import { fixtureContext, fixturePokemon, type FixtureGameSlug } from '@/test/fixtures/data';

import { dexNumber, isFullyEvolved, isInPool, poolEntries } from './availability';

const sv = fixtureContext('scarlet-violet');
const slugs = (game: FixtureGameSlug) => poolEntries(fixtureContext(game)).map((p) => p.slug);

describe('poolEntries', () => {
  it('returns the whole pool, DLC dexes and transfers included, in shard order', () => {
    const all = slugs('scarlet-violet');
    expect(all).toHaveLength(31);
    expect(all[0]).toBe('sprigatito');
    expect(all).toContain('clefable'); // Kitakami (DLC) only
    expect(all.at(-1)).toBe('raichu-alola'); // transfer only
  });

  it('skips pool ids missing from the dataset', () => {
    const ctx = { ...sv, shard: { ...sv.shard, pool: [{ id: 99999, dex: { paldea: 1 } }] } };
    expect(poolEntries(ctx)).toEqual([]);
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

  it('falls back to the national number', () => {
    expect(dexNumber(fixturePokemon('raichu-alola'), sv)).toEqual({ dex: 'national', number: 26 });
    expect(dexNumber(fixturePokemon('garchomp'), fixtureContext('national'))).toEqual({
      dex: 'national',
      number: 445,
    });
    expect(dexNumber(fixturePokemon('shedinja'), sv)).toEqual({ dex: 'national', number: 292 });
  });
});
