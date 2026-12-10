import { describe, expect, it } from 'vitest';

import { FULL_POOL, poolEntries } from '@/domain';
import { fixtureContext, fixturePokemon } from '@/test/fixtures/data';

import { fuzzyScore, pokemonKeywords, rankByQuery, searchPool } from './search';

const ctx = fixtureContext('scarlet-violet');
const pool = poolEntries(ctx, FULL_POOL);
const names = (q: string, limit?: number) =>
  searchPool(pool, q, ctx, limit).map((entry) => entry.slug);

describe('searchPool', () => {
  it('returns nothing for an empty query', () => {
    expect(names('')).toEqual([]);
    expect(names('   ')).toEqual([]);
  });

  it('finds by name prefix first', () => {
    const result = names('garch');
    expect(result[0]).toBe('garchomp');
  });

  it('ranks prefix matches above infix matches', () => {
    // Gabite, Garchomp, Gastly… start with "ga"; Pokémon that merely contain it come after.
    const result = names('ga');
    const prefixed = result.filter((slug) => slug.startsWith('ga'));
    expect(prefixed.length).toBeGreaterThan(1);
    expect(result.slice(0, prefixed.length)).toEqual(prefixed);
  });

  it('finds by national and regional dex number', () => {
    expect(names('445')).toEqual(['garchomp']);
    // Paldea #382 is Garchomp.
    expect(names('#382')).toEqual(['garchomp']);
  });

  it('adds fuzzy matches when substring search leaves room', () => {
    expect(names('grchmp')).toContain('garchomp');
  });

  it('is accent-insensitive', () => {
    expect(names('GARCHOMP')).toEqual(['garchomp']);
  });

  it('only searches the game pool', () => {
    // Bulbasaur is in Scarlet & Violet (via the Blueberry dex).
    expect(names('bulba')).toEqual(['bulbasaur']);
    expect(names('zzzz')).toEqual([]);
  });

  it('caps the results', () => {
    expect(names('a', 3)).toHaveLength(3);
    expect(names('a', 0)).toEqual([]);
  });
});

describe('pokemonKeywords', () => {
  it('includes the display name, slug and every dex number', () => {
    expect(pokemonKeywords(fixturePokemon('garchomp'), ctx)).toEqual([
      'Garchomp',
      'garchomp',
      '445',
      '382',
    ]);
  });
});

describe('rankByQuery', () => {
  const items = [
    { label: 'Home', keywords: ['your teams'] },
    { label: 'Analyze', keywords: ['coverage', 'weaknesses'] },
    { label: 'Switch to dark theme', keywords: ['appearance'] },
  ];

  it('keeps every item in order for an empty query', () => {
    expect(rankByQuery(items, '').map(({ item }) => item.label)).toEqual([
      'Home',
      'Analyze',
      'Switch to dark theme',
    ]);
  });

  it('matches labels and keywords, best first', () => {
    expect(rankByQuery(items, 'dark').map(({ item }) => item.label)).toEqual([
      'Switch to dark theme',
    ]);
    expect(rankByQuery(items, 'coverage').map(({ item }) => item.label)).toEqual(['Analyze']);
  });

  it('drops items that do not match', () => {
    expect(rankByQuery(items, 'qqq')).toEqual([]);
  });
});

describe('fuzzyScore', () => {
  it('scores closer matches higher', () => {
    expect(fuzzyScore('Garchomp', 'garch')).toBeGreaterThan(fuzzyScore('Garchomp', 'gcp'));
    expect(fuzzyScore('Garchomp', 'xyz')).toBe(0);
  });
});
