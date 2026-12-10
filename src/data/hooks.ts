/**
 * React bindings for the data layer. Suspense hooks expect a `<Suspense>` boundary (route
 * `pendingComponent`s provide one) and an error boundary (the route `errorComponent`).
 *
 * Route loaders should call the `ensure*` helpers so navigation waits for data instead of
 * flashing a fallback.
 */
import { useQuery, useSuspenseQuery, type QueryClient } from '@tanstack/react-query';

import type { Dataset, GameContext } from '@/domain';

import { datasetQuery, gameContextQuery, gamesQuery, speciesTextQuery } from './queries';
import type { Game, SpeciesTextFile } from './schema';

/** All global lookup maps (games, Pokémon, moves, abilities, items, type chart). Suspends. */
export function useDataset(): Dataset {
  return useSuspenseQuery(datasetQuery()).data;
}

const selectGames = (file: { games: Game[] }): readonly Game[] => file.games;

/** Every selectable game, sorted by release order with National last. Suspends. */
export function useGames(): readonly Game[] {
  return useSuspenseQuery({ ...gamesQuery(), select: selectGames }).data;
}

/** One game by slug, or `undefined` if the data has no such game. Suspends. */
export function useGame(slug: string): Game | undefined {
  return useGames().find((game) => game.slug === slug);
}

/** The `GameContext` (dataset + game + shard) for a game. Same instance on every call. Suspends. */
export function useGameContext(gameSlug: string): GameContext {
  return useSuspenseQuery(gameContextQuery(gameSlug)).data;
}

export type SpeciesText = SpeciesTextFile['species'];

const selectSpecies = (file: SpeciesTextFile): SpeciesText => file.species;

/**
 * Genus and flavour text by species id. Lazy and non-suspending: the file is only requested
 * once a component using this hook mounts (with `enabled`), and the UI renders without it.
 */
export function useSpeciesText(options: { enabled?: boolean } = {}) {
  return useQuery({
    ...speciesTextQuery(),
    select: selectSpecies,
    enabled: options.enabled ?? true,
  });
}

// ---------------------------------------------------------------------------------------------
// Prefetch helpers for route loaders
// ---------------------------------------------------------------------------------------------

/** Games list only (small): enough for the home page and game pickers. */
export function ensureGames(queryClient: QueryClient): Promise<readonly Game[]> {
  return queryClient.query(gamesQuery()).then(selectGames);
}

/** Everything a team page needs for `gameSlug`: the dataset plus the game's shard. */
export function ensureGameData(queryClient: QueryClient, gameSlug: string): Promise<GameContext> {
  return queryClient.query(gameContextQuery(gameSlug));
}

/** Warm the dataset in the background (e.g. on the home page, before a team is opened). */
export function prefetchDataset(queryClient: QueryClient): Promise<void> {
  // A failed prefetch is not an error: the route that needs the data will retry and report it.
  return queryClient.query(datasetQuery()).then(
    () => undefined,
    () => undefined,
  );
}
