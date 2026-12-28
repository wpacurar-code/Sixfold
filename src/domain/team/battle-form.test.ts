import { describe, expect, it } from 'vitest';

import { fixtureContext, fixtureItem, fixturePokemon } from '@/test/fixtures/data';

import {
  availableBattleForms,
  battlingEntry,
  checkBattleForm,
  isBattleFormSupported,
} from './battle-form';

const charizard = fixturePokemon('charizard');
const megaX = { pokemonId: 10034, kind: 'mega', itemId: 660, introducedOrder: 15 } as const;

describe('isBattleFormSupported', () => {
  it('depends on the mechanic and when the form was introduced', () => {
    expect(isBattleFormSupported(megaX, fixtureContext('national').game)).toBe(true);
    expect(isBattleFormSupported(megaX, fixtureContext('scarlet-violet').game)).toBe(false);
    expect(
      isBattleFormSupported({ ...megaX, kind: 'primal' }, fixtureContext('national').game),
    ).toBe(true);
    expect(
      isBattleFormSupported({ ...megaX, kind: 'battle' }, fixtureContext('red-blue').game),
    ).toBe(false);
    expect(
      isBattleFormSupported(
        { ...megaX, kind: 'battle', introducedOrder: 1 },
        fixtureContext('red-blue').game,
      ),
    ).toBe(true);
  });
});

describe('availableBattleForms', () => {
  it('lists the forms usable in the game', () => {
    const ids = (game: 'national' | 'sword-shield' | 'scarlet-violet') =>
      availableBattleForms(charizard, fixtureContext(game).game).map((f) => f.pokemonId);
    expect(ids('national')).toEqual([10034, 10035, 10196]);
    expect(ids('sword-shield')).toEqual([10196]);
    expect(ids('scarlet-violet')).toEqual([]);
  });
});

describe('checkBattleForm / battlingEntry', () => {
  const ctx = fixtureContext('national');
  const stone = fixtureItem('charizardite-x').id;

  it('resolves a legal battle form', () => {
    const member = { pokemonId: 6, battleFormId: 10034, itemId: stone };
    expect(checkBattleForm(member, ctx)).toMatchObject({
      ok: true,
      entry: { slug: 'charizard-mega-x' },
    });
    expect(battlingEntry(member, ctx)?.slug).toBe('charizard-mega-x');
  });

  it('needs no stone in games without held items', () => {
    const letsGo = {
      ...ctx,
      game: { ...ctx.game, features: { ...ctx.game.features, heldItems: false } },
    };
    const member = { pokemonId: 6, battleFormId: 10034, itemId: null };
    expect(battlingEntry(member, letsGo)?.slug).toBe('charizard-mega-x');
  });

  it('falls back to the base form when the battle form is not usable', () => {
    expect(battlingEntry({ pokemonId: 6, battleFormId: 10034, itemId: null }, ctx)?.slug).toBe(
      'charizard',
    );
    expect(battlingEntry({ pokemonId: 6, battleFormId: null, itemId: stone }, ctx)?.slug).toBe(
      'charizard',
    );
    expect(
      battlingEntry({ pokemonId: 99999, battleFormId: null, itemId: null }, ctx),
    ).toBeUndefined();
    expect(checkBattleForm({ pokemonId: 99999, battleFormId: 10034, itemId: null }, ctx)).toEqual({
      ok: false,
      problem: 'unknown',
    });
  });
});
