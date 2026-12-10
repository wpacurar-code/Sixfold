import { describe, expect, it } from 'vitest';

import {
  AbilitiesFileSchema,
  DATA_SCHEMA_VERSION,
  GameShardSchema,
  GamesFileSchema,
  ItemsFileSchema,
  MovesFileSchema,
  PokemonFileSchema,
  TypeChartFileSchema,
} from '@/data/schema';
import {
  FIXTURE_GAME_SLUGS,
  fixtureContext,
  fixtureDataset,
  fixtureFiles,
  fixtureShards,
} from '@/test/fixtures/data';

import { createGameContext } from './context';

const v = DATA_SCHEMA_VERSION;

describe('fixture dataset', () => {
  it('conforms to the data contract', () => {
    expect(() =>
      GamesFileSchema.parse({ schemaVersion: v, games: fixtureFiles.games }),
    ).not.toThrow();
    expect(() =>
      PokemonFileSchema.parse({ schemaVersion: v, pokemon: fixtureFiles.pokemon }),
    ).not.toThrow();
    expect(() =>
      MovesFileSchema.parse({ schemaVersion: v, moves: fixtureFiles.moves }),
    ).not.toThrow();
    expect(() =>
      AbilitiesFileSchema.parse({ schemaVersion: v, abilities: fixtureFiles.abilities }),
    ).not.toThrow();
    expect(() =>
      ItemsFileSchema.parse({ schemaVersion: v, items: fixtureFiles.items }),
    ).not.toThrow();
    expect(() => TypeChartFileSchema.parse(fixtureFiles.typeChart)).not.toThrow();
    for (const slug of FIXTURE_GAME_SLUGS) {
      expect(() => GameShardSchema.parse(fixtureShards[slug])).not.toThrow();
    }
  });

  it('has unique ids and slugs', () => {
    for (const rows of [
      fixtureFiles.pokemon,
      fixtureFiles.moves,
      fixtureFiles.abilities,
      fixtureFiles.items,
    ]) {
      expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
      expect(new Set(rows.map((r) => r.slug)).size).toBe(rows.length);
    }
  });

  it('only references known pokemon, moves and items from shards', () => {
    for (const slug of FIXTURE_GAME_SLUGS) {
      const shard = fixtureShards[slug];
      for (const entry of shard.pool) {
        const pokemon = fixtureDataset.pokemon.get(entry.id);
        expect(pokemon, `${slug} pool ${entry.id}`).toBeDefined();
        expect(pokemon?.battleOnly).toBe(false);
      }
      for (const [id, ls] of Object.entries(shard.learnsets)) {
        expect(fixtureDataset.pokemon.has(Number(id))).toBe(true);
        const moveIds = [
          ...ls.levelUp.map(([m]) => m),
          ...ls.machine,
          ...ls.egg,
          ...ls.tutor,
          ...ls.other,
        ];
        for (const moveId of moveIds)
          expect(fixtureDataset.moves.has(moveId), `move ${moveId}`).toBe(true);
      }
      for (const itemId of shard.items) expect(fixtureDataset.items.has(itemId)).toBe(true);
    }
  });

  it('links battle forms both ways', () => {
    for (const p of fixtureFiles.pokemon) {
      for (const form of p.battleForms) {
        expect(fixtureDataset.pokemon.get(form.pokemonId)?.baseFormId).toBe(p.id);
      }
    }
  });
});

describe('createDataset / createGameContext', () => {
  it('indexes default forms by species', () => {
    expect(fixtureDataset.defaultFormBySpecies.get(479)).toBe(479);
    expect(fixtureDataset.defaultFormBySpecies.get(26)).toBe(26);
  });

  it('caches fixture contexts per game', () => {
    expect(fixtureContext('scarlet-violet')).toBe(fixtureContext('scarlet-violet'));
  });

  it('rejects a shard from another game', () => {
    const game = fixtureContext('red-blue').game;
    expect(() => createGameContext(fixtureDataset, game, fixtureShards['scarlet-violet'])).toThrow(
      /does not belong/,
    );
  });
});
