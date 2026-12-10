import { describe, expect, it } from 'vitest';

import type { Game, TypeSlug } from '@/data/schema';
import { fixtureContext, fixtureMove, fixturePokemon } from '@/test/fixtures/data';

import { baseStatTotal, preSplitCategory, resolveMove, resolvePokemon } from './resolve';

const rb = fixtureContext('red-blue').game;
const swsh = fixtureContext('sword-shield').game;
const sv = fixtureContext('scarlet-violet').game;

/** A hypothetical game of another generation, built from Scarlet & Violet's features. */
const gameAt = (
  generation: number,
  order: number,
  overrides: Partial<Game['features']> = {},
): Game => ({
  ...sv,
  slug: `gen-${generation}`,
  generation,
  order,
  features: { ...sv.features, ...overrides },
});

describe('resolvePokemon', () => {
  it('applies past types up to and including untilGen', () => {
    const clefairy = fixturePokemon('clefairy');
    expect(resolvePokemon(clefairy, rb).types).toEqual(['normal']);
    expect(resolvePokemon(clefairy, gameAt(5, 12)).types).toEqual(['normal']);
    expect(resolvePokemon(clefairy, gameAt(6, 15)).types).toEqual(['fairy']);
    const magnemite = fixturePokemon('magnemite');
    expect(resolvePokemon(magnemite, rb).types).toEqual(['electric']);
    expect(resolvePokemon(magnemite, gameAt(2, 3)).types).toEqual(['electric', 'steel']);
  });

  it('applies past stats', () => {
    const pikachu = fixturePokemon('pikachu');
    expect(resolvePokemon(pikachu, rb).stats).toEqual([35, 55, 30, 50, 40, 90]);
    expect(resolvePokemon(pikachu, sv).stats).toEqual([35, 55, 40, 50, 50, 90]);
    expect(resolvePokemon(fixturePokemon('farfetchd'), gameAt(7, 17)).stats[1]).toBe(65);
    expect(resolvePokemon(fixturePokemon('farfetchd'), swsh).stats[1]).toBe(90);
  });

  it('picks the narrowest past entry when several apply', () => {
    const layered = {
      ...fixturePokemon('pikachu'),
      pastStats: [
        {
          untilGen: 5,
          stats: [1, 1, 1, 1, 1, 1] as [number, number, number, number, number, number],
        },
        {
          untilGen: 1,
          stats: [2, 2, 2, 2, 2, 2] as [number, number, number, number, number, number],
        },
      ],
    };
    expect(resolvePokemon(layered, rb).stats[0]).toBe(2);
    expect(resolvePokemon(layered, gameAt(3, 5)).stats[0]).toBe(1);
  });

  it('applies past abilities and hides abilities where the game has none', () => {
    const gengar = fixturePokemon('gengar');
    expect(resolvePokemon(gengar, gameAt(6, 15)).abilities.primary).toBe(26);
    expect(resolvePokemon(gengar, swsh).abilities.primary).toBe(130);
    expect(resolvePokemon(gengar, rb).abilities).toEqual({
      primary: null,
      secondary: null,
      hidden: null,
    });
  });

  it('drops hidden abilities in games without them', () => {
    const garchomp = fixturePokemon('garchomp');
    expect(resolvePokemon(garchomp, sv).abilities.hidden).toBe(24);
    const noHidden = gameAt(4, 8, { hiddenAbilities: false });
    expect(resolvePokemon(garchomp, noHidden).abilities).toEqual({
      primary: 8,
      secondary: null,
      hidden: null,
    });
  });
});

describe('resolveMove', () => {
  it('applies the type history (Bite was Normal in Gen 1)', () => {
    const bite = fixtureMove('bite');
    expect(resolveMove(bite, rb)).toMatchObject({ type: 'normal', category: 'physical' });
    const gsc = gameAt(2, 3, { physSpecSplit: false });
    expect(resolveMove(bite, gsc)).toMatchObject({ type: 'dark', category: 'special' });
    expect(resolveMove(bite, sv)).toMatchObject({ type: 'dark', category: 'physical' });
  });

  it('derives pre-split categories from the type', () => {
    const adv = gameAt(3, 5, { physSpecSplit: false });
    expect(resolveMove(fixtureMove('shadow-ball'), adv).category).toBe('physical');
    expect(resolveMove(fixtureMove('dragon-claw'), adv).category).toBe('special');
    expect(resolveMove(fixtureMove('swords-dance'), adv).category).toBe('status');
  });

  it('resolves each field from the earliest later change that recorded it', () => {
    const tackle = fixtureMove('tackle');
    expect(resolveMove(tackle, rb)).toMatchObject({ power: 35, accuracy: 95 });
    expect(resolveMove(tackle, gameAt(5, 11))).toMatchObject({ power: 50, accuracy: 100 });
    expect(resolveMove(tackle, sv)).toMatchObject({ power: 40, accuracy: 100 });

    const vineWhip = fixtureMove('vine-whip');
    expect(resolveMove(vineWhip, rb)).toMatchObject({ power: 35, pp: 10 });
    expect(resolveMove(vineWhip, gameAt(4, 8))).toMatchObject({ power: 35, pp: 15 });
    expect(resolveMove(vineWhip, sv)).toMatchObject({ power: 45, pp: 25 });
  });

  it('keeps current values without history', () => {
    const eq = fixtureMove('earthquake');
    expect(resolveMove(eq, rb)).toEqual({
      move: eq,
      type: 'ground',
      category: 'physical',
      power: 100,
      accuracy: 100,
      pp: 10,
    });
    expect(resolveMove(fixtureMove('thunderbolt'), rb).power).toBe(95);
    expect(resolveMove(fixtureMove('thunderbolt'), sv).power).toBe(90);
  });
});

describe('preSplitCategory', () => {
  it.each<[TypeSlug, 'physical' | 'special']>([
    ['normal', 'physical'],
    ['ghost', 'physical'],
    ['steel', 'physical'],
    ['fire', 'special'],
    ['dark', 'special'],
    ['dragon', 'special'],
  ])('%s → %s', (type, category) => {
    expect(preSplitCategory(type)).toBe(category);
  });
});

describe('baseStatTotal', () => {
  it('sums the six stats', () => {
    expect(baseStatTotal(fixturePokemon('garchomp').stats)).toBe(600);
  });
});
