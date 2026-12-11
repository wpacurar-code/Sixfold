import { describe, expect, it } from 'vitest';

import type { GameShard, PokemonEntry } from '@/data/schema';
import { createDataset, createGameContext } from '@/domain/context';
import {
  fixtureContext,
  fixtureFiles,
  fixtureMove,
  fixturePokemon,
  fixtureShards,
} from '@/test/fixtures/data';

import { learnableMoveIds, learnableMoves, learnsetFor } from './learnable';

const sv = fixtureContext('scarlet-violet');
const id = (slug: string) => fixtureMove(slug).id;
const sourcesOf = (pokemon: string, move: string, ctx = sv) =>
  learnableMoves(fixturePokemon(pokemon).id, ctx).find((m) => m.moveId === id(move))?.sources;

describe('learnableMoves', () => {
  it('includes own moves by every method', () => {
    expect(sourcesOf('garchomp', 'stone-edge')).toEqual([
      { method: 'machine', level: null, via: null },
      { method: 'machine', level: null, via: 444 },
      { method: 'machine', level: null, via: 443 },
    ]);
    expect(sourcesOf('garchomp', 'dig')?.[0]).toEqual({ method: 'level-up', level: 46, via: null });
  });

  it('inherits moves from the whole pre-evolution chain', () => {
    expect(sourcesOf('garchomp', 'dragon-claw')).toEqual([
      { method: 'level-up', level: 36, via: 443 },
    ]);
    expect(sourcesOf('garchomp', 'outrage')).toEqual([{ method: 'egg', level: null, via: 443 }]);
  });

  it('excludes moves nobody in the chain learns', () => {
    expect(sourcesOf('garchomp', 'spore')).toBeUndefined();
  });

  it('sorts by move name', () => {
    const names = learnableMoves(445, sv).map(
      (m) => fixtureFiles.moves.find((x) => x.id === m.moveId)?.name ?? '',
    );
    expect(names).toEqual(names.toSorted((a, b) => a.localeCompare(b, 'en')));
    expect(names[0]).toBe('Bulldoze');
  });

  it("falls back to the species' default form when a form has no learnset", () => {
    const swsh = fixtureContext('sword-shield');
    expect(learnsetFor(10009, swsh)).toBe(swsh.shard.learnsets['479']);
    expect(sourcesOf('rotom-wash', 'thunderbolt', swsh)).toEqual([
      { method: 'machine', level: null, via: null },
    ]);
    expect(sourcesOf('rotom-wash', 'hydro-pump', swsh)).toBeUndefined();
    expect(sourcesOf('rotom-wash', 'hydro-pump')).toEqual([
      { method: 'other', level: null, via: null },
    ]);
    expect(learnsetFor(99999, sv)).toBeUndefined();
  });

  it('lets regional forms inherit from the default pre-evolution when no regional one exists', () => {
    expect(sourcesOf('raichu-alola', 'psychic')).toEqual([
      { method: 'level-up', level: 1, via: null },
      { method: 'machine', level: null, via: null },
    ]);
    expect(sourcesOf('raichu-alola', 'thunder-punch')).toEqual([
      { method: 'machine', level: null, via: 25 },
    ]);
  });

  it('keeps walking past pre-evolutions absent from the game', () => {
    const rb = fixtureContext('red-blue');
    const sources = learnableMoves(26, rb).flatMap((m) => m.sources.map((s) => s.via));
    expect(new Set(sources)).toEqual(new Set([null, 25]));
  });

  it('prefers the matching regional pre-evolution form when the shard has one', () => {
    const pikachuAlola: PokemonEntry = {
      ...fixturePokemon('pikachu'),
      id: 99001,
      slug: 'pikachu-alola',
      displayName: 'Alolan Pikachu',
      formKind: 'regional',
      isDefault: false,
    };
    const data = createDataset({
      ...fixtureFiles,
      pokemon: [...fixtureFiles.pokemon, pikachuAlola],
    });
    const shard: GameShard = {
      ...fixtureShards['scarlet-violet'],
      learnsets: {
        ...fixtureShards['scarlet-violet'].learnsets,
        '99001': { levelUp: [[id('surf'), 1]], machine: [], egg: [], tutor: [], other: [] },
      },
    };
    const ctx = createGameContext(data, sv.game, shard);
    const moves = learnableMoves(10100, ctx);
    expect(moves.find((m) => m.moveId === id('surf'))?.sources).toEqual([
      { method: 'level-up', level: 1, via: 99001 },
    ]);
    expect(moves.some((m) => m.moveId === id('thunder-punch'))).toBe(false);
  });

  describe('pre-evolution forms', () => {
    const pikachuAlola: PokemonEntry = {
      ...fixturePokemon('pikachu'),
      id: 99001,
      slug: 'pikachu-alola',
      formKind: 'regional',
      isDefault: false,
    };
    const shard: GameShard = {
      ...fixtureShards['scarlet-violet'],
      learnsets: {
        ...fixtureShards['scarlet-violet'].learnsets,
        '99001': { levelUp: [[id('surf'), 1]], machine: [], egg: [], tutor: [], other: [] },
      },
    };
    const contextWith = (...extra: PokemonEntry[]) => {
      const replaced = new Set(extra.map((p) => p.id));
      const data = createDataset({
        ...fixtureFiles,
        pokemon: [...fixtureFiles.pokemon.filter((p) => !replaced.has(p.id)), ...extra],
      });
      return createGameContext(data, sv.game, shard);
    };
    const viaOf = (pokemonId: number, ctx: ReturnType<typeof contextWith>) =>
      new Set(learnableMoves(pokemonId, ctx).flatMap((m) => m.sources.map((s) => s.via)));

    it('follows evolvesFromPokemonId for a default form that evolves from a regional one', () => {
      // Like Clodsire ← Paldean Wooper: a default form whose only pre-evolution is regional.
      const raichu = { ...fixturePokemon('raichu'), evolvesFromPokemonId: 99001 };
      const ctx = contextWith(pikachuAlola, raichu);
      // The fake Alolan Pikachu keeps Pikachu's own link to Pichu (172).
      expect(viaOf(raichu.id, ctx)).toEqual(new Set([null, 99001, 172]));
    });

    it('inherits nothing when evolvesFromPokemonId is null', () => {
      const raichu = { ...fixturePokemon('raichu'), evolvesFromPokemonId: null };
      expect(viaOf(raichu.id, contextWith(raichu))).toEqual(new Set([null]));
    });

    it('matches the regional token, not the whole suffix, without evolvesFromPokemonId', () => {
      // Like Galarian Darmanitan (`darmanitan-galar-standard`) ← `darumaka-galar`.
      const raichuAlola = { ...fixturePokemon('raichu-alola'), slug: 'raichu-alola-standard' };
      expect(raichuAlola).not.toHaveProperty('evolvesFromPokemonId');
      expect(viaOf(raichuAlola.id, contextWith(pikachuAlola, raichuAlola))).toEqual(
        new Set([null, 99001, 172]),
      );
    });
  });

  it('skips moves missing from the dataset and unknown pokemon', () => {
    const shard: GameShard = {
      ...fixtureShards['scarlet-violet'],
      learnsets: {
        '445': {
          levelUp: [[99999, 1]],
          machine: [id('earthquake')],
          egg: [],
          tutor: [],
          other: [],
        },
      },
    };
    const ctx = createGameContext(sv.data, sv.game, shard);
    expect(learnableMoves(445, ctx).map((m) => m.moveId)).toEqual([id('earthquake')]);
    expect(learnableMoves(99999, sv)).toEqual([]);
  });

  it('returns a fresh array from the memoised result', () => {
    const first = learnableMoves(445, sv);
    first.length = 0;
    expect(learnableMoves(445, sv).length).toBeGreaterThan(0);
  });
});

describe('learnableMoveIds', () => {
  it('matches learnableMoves', () => {
    const ids = learnableMoveIds(445, sv);
    expect(ids.has(id('earthquake'))).toBe(true);
    expect(ids.has(id('spore'))).toBe(false);
    expect(learnableMoveIds(445, sv)).toBe(ids);
  });
});
