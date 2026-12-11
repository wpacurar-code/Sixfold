import { describe, expect, it } from 'vitest';

import { fixtureContext, fixtureMove } from '@/test/fixtures/data';

import {
  activeFilters,
  applySearchPatch,
  CLEAR_FILTERS,
  enabledDexes,
  nonEmpty,
  resultsSignature,
  toggleNumber,
  toggleType,
  toPokemonFilters,
  toPoolOptions,
  unsupportedFiltersPatch,
} from './search-filters';
import { parseBuildSearch } from './search-schema';

const sv = fixtureContext('scarlet-violet');

describe('toPokemonFilters', () => {
  it('maps nothing to no filters', () => {
    expect(toPokemonFilters(parseBuildSearch({}), sv)).toEqual({});
  });

  it('maps every URL filter to the domain shape', () => {
    const search = parseBuildSearch({
      q: 'chomp',
      types: ['dragon'],
      gens: [4],
      legendary: 'hide',
      mythical: 'only',
      evolved: 'unevolved',
      minBst: 400,
      move: 89,
    });
    expect(toPokemonFilters(search, sv)).toEqual({
      q: 'chomp',
      types: ['dragon'],
      generations: [4],
      legendary: false,
      mythical: true,
      fullyEvolved: false,
      minBst: 400,
      learnsMove: 89,
    });
  });
});

describe('filters the game cannot express', () => {
  const rb = fixtureContext('red-blue');
  const stale = parseBuildSearch({ dex: ['kitakami'], types: ['fairy', 'fire'], gens: [1, 9] });

  it('are ignored when filtering', () => {
    expect(toPokemonFilters(stale, rb)).toEqual({ types: ['fire'] });
    expect(toPokemonFilters(stale, sv)).toEqual({ types: ['fairy', 'fire'], generations: [1, 9] });
  });

  it('get no chips, and no chip ever shows a dex slug', () => {
    expect(activeFilters(stale, rb).map((chip) => chip.label)).toEqual(['Fire']);
    expect(activeFilters(parseBuildSearch({ dex: ['nowhere'] }), sv)).toEqual([]);
  });

  it('are dropped by a patch, which is null when there is nothing to drop', () => {
    expect(unsupportedFiltersPatch(stale, rb)).toEqual({
      dex: undefined,
      types: ['fire'],
      gens: undefined,
    });
    expect(unsupportedFiltersPatch(stale, sv)).toBeNull();
  });
});

describe('pool options', () => {
  it('enables every dex when none (or only unknown ones) are selected', () => {
    expect(enabledDexes({}, sv)).toBe('all');
    expect(enabledDexes({ dex: ['galar'] }, sv)).toBe('all');
  });

  it('keeps only dexes of the game', () => {
    expect(enabledDexes({ dex: ['kitakami', 'galar'] }, sv)).toEqual(['kitakami']);
  });

  it('carries the transfer toggle', () => {
    expect(toPoolOptions(parseBuildSearch({ transfers: false }), sv)).toEqual({
      dexes: 'all',
      includeTransfers: false,
    });
  });
});

describe('toggles', () => {
  it('keeps at most two types, replacing the oldest', () => {
    expect(toggleType(undefined, 'fire')).toEqual(['fire']);
    expect(toggleType(['fire'], 'water')).toEqual(['fire', 'water']);
    expect(toggleType(['fire', 'water'], 'grass')).toEqual(['water', 'grass']);
    expect(toggleType(['fire', 'water'], 'fire')).toEqual(['water']);
  });

  it('keeps generations sorted', () => {
    expect(toggleNumber([3], 1)).toEqual([1, 3]);
    expect(toggleNumber([1, 3], 3)).toEqual([1]);
  });

  it('turns empty lists into undefined so the key leaves the URL', () => {
    expect(nonEmpty([])).toBeUndefined();
    expect(nonEmpty([1])).toEqual([1]);
  });
});

describe('activeFilters', () => {
  it('lists one removable chip per filter, labelled for people', () => {
    const search = parseBuildSearch({
      q: 'g',
      dex: ['kitakami'],
      transfers: false,
      types: ['dragon', 'ground'],
      gens: [4],
      legendary: 'only',
      mythical: 'hide',
      evolved: 'final',
      minBst: 500,
      move: fixtureMove('earthquake').id,
    });
    const chips = activeFilters(search, sv);
    expect(chips.map((chip) => chip.label)).toEqual([
      '“g”',
      'Kitakami Dex',
      'No transfers',
      'Dragon',
      'Ground',
      'Gen 4',
      'Legendary only',
      'No mythicals',
      'Fully evolved',
      'BST ≥ 500',
      'Learns Earthquake',
    ]);
    const dragon = chips.find((chip) => chip.id === 'type:dragon');
    expect(dragon?.remove).toEqual({ types: ['ground'] });
    const gen = chips.find((chip) => chip.id === 'gen:4');
    expect(gen?.remove).toEqual({ gens: undefined });
  });

  it('is empty for the default search', () => {
    expect(activeFilters(parseBuildSearch({}), sv)).toEqual([]);
  });
});

describe('patches', () => {
  it('clears filters but keeps the sort and the open editor', () => {
    const search = parseBuildSearch({ q: 'a', types: ['fire'], sort: 'bst', edit: 'm1' });
    expect(parseBuildSearch(applySearchPatch(search, CLEAR_FILTERS))).toEqual({
      transfers: true,
      sort: 'bst',
      edit: 'm1',
    });
  });

  it('changes the results signature only when results can change', () => {
    const base = parseBuildSearch({ types: ['fire'] });
    expect(resultsSignature(base)).toBe(resultsSignature({ ...base, edit: 'm1' }));
    expect(resultsSignature(base)).not.toBe(resultsSignature({ ...base, sort: 'bst' }));
    expect(resultsSignature(base)).not.toBe(resultsSignature({ ...base, types: ['water'] }));
  });
});
