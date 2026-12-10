import { describe, expect, it } from 'vitest';

import { fixtureContext, fixtureMove, fixturePokemon } from '@/test/fixtures/data';

import { FULL_POOL, poolEntries } from '@/domain/pool/availability';

import {
  filterPokemon,
  normalizeSearch,
  sortPokemon,
  type PokemonFilters,
  type SortKey,
} from './filter';

const sv = fixtureContext('scarlet-violet');
const rb = fixtureContext('red-blue');
const svPool = poolEntries(sv, FULL_POOL);
const filtered = (filters: PokemonFilters, ctx = sv, pool = svPool) =>
  filterPokemon(pool, filters, ctx).map((p) => p.slug);

describe('normalizeSearch', () => {
  it('lowercases and strips accents', () => {
    expect(normalizeSearch('  Flabébé ')).toBe('flabebe');
  });
});

describe('filterPokemon', () => {
  it('returns everything without filters, preserving order', () => {
    expect(filtered({})).toEqual(svPool.map((p) => p.slug));
    expect(filtered({ q: '   ', types: [], generations: [] })).toHaveLength(svPool.length);
  });

  it.each<[string, string[]]>([
    ['chomp', ['garchomp']],
    ['GARCH', ['garchomp']],
    ['flabebe', ['flabebe']],
    ['Flabé', ['flabebe']],
    ['alolan', ['raichu-alola']],
    ['wash', ['rotom-wash']],
    ['ting-lu', ['ting-lu']],
    ['445', ['garchomp']],
    ['#445', ['garchomp']],
    ['#0445', ['garchomp']],
    // National and regional numbers: Paldea #1 is Sprigatito, Blueberry #145 is Bulbasaur.
    ['1', ['sprigatito', 'bulbasaur']],
    ['145', ['bulbasaur']],
    ['26', ['raichu', 'raichu-alola']],
    ['zzz', []],
  ])('q = %j', (q, expected) => {
    expect(filtered({ q })).toEqual(expected);
  });

  it('matches resolved types (all of them)', () => {
    expect(filtered({ types: ['dragon', 'ground'] })).toEqual(['gible', 'gabite', 'garchomp']);
    expect(filtered({ types: ['fairy'] })).toEqual(['flabebe', 'clefairy', 'clefable']);
    const rbPool = poolEntries(rb, FULL_POOL);
    expect(filtered({ types: ['fairy'] }, rb, rbPool)).toEqual([]);
    expect(filtered({ types: ['normal'] }, rb, rbPool)).toEqual([
      'clefairy',
      'clefable',
      'farfetchd',
      'tauros',
      'snorlax',
    ]);
  });

  it('filters by generation, legendary/mythical flags and BST', () => {
    expect(filtered({ generations: [9] })).toEqual([
      'sprigatito',
      'garganacl',
      'dondozo',
      'orthworm',
      'ting-lu',
    ]);
    expect(filtered({ legendary: true })).toEqual(['ting-lu']);
    expect(filtered({ legendary: false })).not.toContain('ting-lu');
    expect(filtered({ mythical: true })).toEqual([]);
    expect(filtered({ mythical: false })).toHaveLength(svPool.length);
    expect(filtered({ minBst: 590 })).toEqual(['garchomp']);
    // Pikachu's Gen 1 stats are lower (BST 300 vs 320).
    expect(filtered({ q: 'pikachu', minBst: 320 })).toEqual(['pikachu']);
    expect(filtered({ q: 'pikachu', minBst: 320 }, rb, poolEntries(rb, FULL_POOL))).toEqual([]);
  });

  it('filters by fully evolved and learnable moves', () => {
    expect(filtered({ types: ['dragon'], fullyEvolved: true })).toEqual(['garchomp']);
    expect(filtered({ types: ['dragon'], fullyEvolved: false })).toEqual(['gible', 'gabite']);
    expect(filtered({ learnsMove: fixtureMove('dragon-claw').id })).toEqual([
      'gible',
      'gabite',
      'garchomp',
      'charmander',
      'charmeleon',
      'charizard',
    ]);
    expect(filtered({ learnsMove: fixtureMove('spore').id })).toEqual([]);
  });
});

describe('sortPokemon', () => {
  const sorted = (key: SortKey, dir: 'asc' | 'desc' = 'asc') =>
    sortPokemon(svPool, key, dir, sv).map((p) => p.slug);

  it('sorts by regional dex in dex order, transfers last', () => {
    const order = sorted('dex');
    expect(order.slice(0, 3)).toEqual(['sprigatito', 'garganacl', 'pichu']);
    expect(order.indexOf('clefairy')).toBeGreaterThan(order.indexOf('ting-lu'));
    expect(order.indexOf('bulbasaur')).toBeGreaterThan(order.indexOf('clefable'));
    expect(order.at(-1)).toBe('raichu-alola');
    // Rotom and Wash Rotom share Paldea #278: ties break by national dex, then id.
    expect(order.indexOf('rotom-wash')).toBe(order.indexOf('rotom') + 1);
    expect(sorted('dex', 'desc')[0]).toBe('raichu-alola');
  });

  it('sorts by name and stats using resolved values', () => {
    expect(sorted('name').slice(0, 3)).toEqual(['raichu-alola', 'bulbasaur', 'charizard']);
    expect(sorted('bst', 'desc')[0]).toBe('garchomp');
    expect(sorted('hp', 'desc').slice(0, 2)).toEqual(['snorlax', 'ting-lu']);
    expect(sorted('spe', 'desc').slice(0, 3)).toEqual(['raichu', 'raichu-alola', 'gengar']);
    expect(sorted('def', 'desc')[0]).toBe('orthworm');
    expect(sorted('atk', 'desc')[0]).toBe('scizor');
    expect(sorted('spa', 'desc')[0]).toBe('gengar');
    expect(sorted('spd', 'desc').slice(0, 2)).toEqual(['snorlax', 'rotom-wash']);
  });

  it('is stable and breaks ties by national dex, then id', () => {
    const entries = [
      fixturePokemon('raichu-alola'),
      fixturePokemon('pikachu'),
      fixturePokemon('raichu'),
    ];
    expect(sortPokemon(entries, 'spe', 'desc', sv).map((p) => p.slug)).toEqual([
      'raichu',
      'raichu-alola',
      'pikachu',
    ]);
    expect(sortPokemon(entries, 'hp', 'asc', sv).map((p) => p.slug)).toEqual([
      'pikachu',
      'raichu',
      'raichu-alola',
    ]);
  });
});
