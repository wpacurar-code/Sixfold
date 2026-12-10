import { describe, expect, it } from 'vitest';

import {
  BuildSearchSchema,
  effectiveSortDir,
  naturalSortDir,
  parseBuildSearch,
  type BuildSearch,
} from './search-schema';

const DEFAULTS: BuildSearch = { transfers: true, sort: 'dex' };

describe('BuildSearchSchema', () => {
  it('fills defaults for an empty search', () => {
    expect(parseBuildSearch({})).toEqual(DEFAULTS);
  });

  it('accepts a fully specified search', () => {
    const search = {
      q: 'chomp',
      types: ['dragon', 'ground'],
      gens: [4, 9],
      dex: ['paldea', 'kitakami'],
      transfers: false,
      legendary: 'hide',
      mythical: 'only',
      evolved: 'final',
      minBst: 500,
      move: 89,
      sort: 'bst',
      dir: 'asc',
      edit: 'member-1',
    };
    expect(BuildSearchSchema.parse(search)).toEqual(search);
  });

  it('trims the query and drops blank ones', () => {
    expect(parseBuildSearch({ q: '  pika ' }).q).toBe('pika');
    expect(parseBuildSearch({ q: '   ' }).q).toBeUndefined();
  });

  it.each([
    ['q', 42],
    ['q', 'x'.repeat(65)],
    ['types', ['fire', 'water', 'grass']],
    ['types', ['shadow']],
    ['types', []],
    ['types', 'fire'],
    ['gens', [0]],
    ['gens', [10]],
    ['gens', [1.5]],
    ['dex', ['Not A Slug']],
    ['legendary', 'yes'],
    ['mythical', true],
    ['evolved', 'mega'],
    ['minBst', 5],
    ['minBst', 721],
    ['minBst', '500'],
    ['move', -1],
    ['move', 'earthquake'],
    ['dir', 'up'],
    ['edit', ''],
  ])('drops an invalid %s (%j) and keeps the rest', (key, value) => {
    const parsed: Record<string, unknown> = parseBuildSearch({ [key]: value, sort: 'name' });
    expect(parsed[key]).toBeUndefined();
    expect(parsed.sort).toBe('name');
  });

  it('falls back to defaults for invalid defaulted keys', () => {
    expect(parseBuildSearch({ sort: 'weight', transfers: 'no' })).toEqual(DEFAULTS);
  });

  it('never throws, even for non-object input', () => {
    expect(parseBuildSearch(null)).toEqual(DEFAULTS);
    expect(parseBuildSearch('types=fire')).toEqual(DEFAULTS);
  });
});

describe('sort direction', () => {
  it('reads dex and name ascending, stats strongest first', () => {
    expect(naturalSortDir('dex')).toBe('asc');
    expect(naturalSortDir('name')).toBe('asc');
    expect(naturalSortDir('bst')).toBe('desc');
    expect(naturalSortDir('spe')).toBe('desc');
  });

  it('lets an explicit direction win', () => {
    expect(effectiveSortDir({ sort: 'bst', dir: 'asc' })).toBe('asc');
    expect(effectiveSortDir({ sort: 'bst' })).toBe('desc');
  });
});
