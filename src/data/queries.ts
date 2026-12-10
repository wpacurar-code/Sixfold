/**
 * TanStack Query option factories for the static data files.
 *
 * - The manifest is resolved first; every other file is fetched through its hashed path.
 * - Data is immutable within a session (`staleTime: 'static'`, `gcTime: Infinity`), so each
 *   file is fetched at most once and derived structures are built at most once. `static` (unlike
 *   `Infinity`) also survives `invalidateQueries`, which is right for content-hashed files.
 * - Dependent reads inside a `queryFn` use `client.query(...)`, which returns cached data when
 *   it is fresh (the successor of `ensureQueryData`).
 * - Structural sharing is disabled: the payloads are large, never refetched, and comparing them
 *   deeply would only cost time.
 */
import { queryOptions, type QueryClient } from '@tanstack/react-query';

import { createDataset, createGameContext, type Dataset, type GameContext } from '@/domain';

import { DataLoadError, dataUrl, fetchDataFile, fetchManifest, fetchShard } from './loaders';
import {
  AbilitiesFileSchema,
  GamesFileSchema,
  ItemsFileSchema,
  MovesFileSchema,
  PokemonFileSchema,
  SpeciesTextFileSchema,
  TypeChartFileSchema,
  type Manifest,
} from './schema';

/** Every data query key, in one place. */
export const dataKeys = {
  all: ['data'] as const,
  manifest: () => [...dataKeys.all, 'manifest'] as const,
  file: (file: keyof Manifest['files']) => [...dataKeys.all, 'file', file] as const,
  shard: (gameSlug: string) => [...dataKeys.all, 'shard', gameSlug] as const,
  dataset: () => [...dataKeys.all, 'dataset'] as const,
  gameContext: (gameSlug: string) => [...dataKeys.all, 'game-context', gameSlug] as const,
};

const immutable = { staleTime: 'static', gcTime: Infinity, structuralSharing: false } as const;

export const manifestQuery = () =>
  queryOptions({
    queryKey: dataKeys.manifest(),
    queryFn: ({ signal }) => fetchManifest({ signal }),
    ...immutable,
  });

function manifestOf(client: QueryClient): Promise<Manifest> {
  return client.query(manifestQuery());
}

export const gamesQuery = () =>
  queryOptions({
    queryKey: dataKeys.file('games'),
    queryFn: async ({ client, signal }) => {
      const manifest = await manifestOf(client);
      return fetchDataFile(manifest.files.games, GamesFileSchema, { signal });
    },
    ...immutable,
  });

export const pokemonQuery = () =>
  queryOptions({
    queryKey: dataKeys.file('pokemon'),
    queryFn: async ({ client, signal }) => {
      const manifest = await manifestOf(client);
      return fetchDataFile(manifest.files.pokemon, PokemonFileSchema, { signal });
    },
    ...immutable,
  });

export const movesQuery = () =>
  queryOptions({
    queryKey: dataKeys.file('moves'),
    queryFn: async ({ client, signal }) => {
      const manifest = await manifestOf(client);
      return fetchDataFile(manifest.files.moves, MovesFileSchema, { signal });
    },
    ...immutable,
  });

export const abilitiesQuery = () =>
  queryOptions({
    queryKey: dataKeys.file('abilities'),
    queryFn: async ({ client, signal }) => {
      const manifest = await manifestOf(client);
      return fetchDataFile(manifest.files.abilities, AbilitiesFileSchema, { signal });
    },
    ...immutable,
  });

export const itemsQuery = () =>
  queryOptions({
    queryKey: dataKeys.file('items'),
    queryFn: async ({ client, signal }) => {
      const manifest = await manifestOf(client);
      return fetchDataFile(manifest.files.items, ItemsFileSchema, { signal });
    },
    ...immutable,
  });

export const typeChartQuery = () =>
  queryOptions({
    queryKey: dataKeys.file('typeChart'),
    queryFn: async ({ client, signal }) => {
      const manifest = await manifestOf(client);
      return fetchDataFile(manifest.files.typeChart, TypeChartFileSchema, { signal });
    },
    ...immutable,
  });

/** Genus and flavour text. Not part of the dataset: only the detail sheet needs it. */
export const speciesTextQuery = () =>
  queryOptions({
    queryKey: dataKeys.file('speciesText'),
    queryFn: async ({ client, signal }) => {
      const manifest = await manifestOf(client);
      return fetchDataFile(manifest.files.speciesText, SpeciesTextFileSchema, { signal });
    },
    ...immutable,
  });

/** One game's pool, learnsets and held items. */
export const shardQuery = (gameSlug: string) =>
  queryOptions({
    queryKey: dataKeys.shard(gameSlug),
    queryFn: async ({ client, signal }) => {
      const manifest = await manifestOf(client);
      return fetchShard(manifest, gameSlug, { signal });
    },
    ...immutable,
  });

/**
 * The global lookup maps. The six files load in parallel (each cached under its own key) and
 * the maps are built once per session: the dataset itself is cached forever.
 */
export const datasetQuery = () =>
  queryOptions({
    queryKey: dataKeys.dataset(),
    queryFn: async ({ client }): Promise<Dataset> => {
      const [games, pokemon, moves, abilities, items, typeChart] = await Promise.all([
        client.query(gamesQuery()),
        client.query(pokemonQuery()),
        client.query(movesQuery()),
        client.query(abilitiesQuery()),
        client.query(itemsQuery()),
        client.query(typeChartQuery()),
      ]);
      return createDataset({
        games: games.games,
        pokemon: pokemon.pokemon,
        moves: moves.moves,
        abilities: abilities.abilities,
        items: items.items,
        typeChart,
      });
    },
    ...immutable,
  });

/**
 * The `GameContext` for one game, cached so every component (and every domain memo keyed on
 * the context object) sees the same instance.
 */
export const gameContextQuery = (gameSlug: string) =>
  queryOptions({
    queryKey: dataKeys.gameContext(gameSlug),
    queryFn: async ({ client }): Promise<GameContext> => {
      const [data, shard] = await Promise.all([
        client.query(datasetQuery()),
        client.query(shardQuery(gameSlug)),
      ]);
      const game = data.games.get(gameSlug);
      if (!game) {
        throw new DataLoadError(`"${gameSlug}" is not a game in the current data`, {
          kind: 'missing',
          url: dataUrl('manifest.json'),
        });
      }
      return createGameContext(data, game, shard);
    },
    ...immutable,
  });
