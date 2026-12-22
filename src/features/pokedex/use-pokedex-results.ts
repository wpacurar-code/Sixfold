import { useMemo } from 'react';

import type { PokemonEntry } from '@/data/schema';
import { filterPokemon, poolEntries, sortPokemon, type GameContext } from '@/domain';

import { toPokemonFilters } from './search-filters';
import { effectiveSortDir, type BuildSearch } from './search-schema';

export interface PokedexResults {
  /** The game's whole pool (before the filters). */
  readonly pool: readonly PokemonEntry[];
  /** Filtered and sorted Pokémon to show. */
  readonly results: readonly PokemonEntry[];
}

/**
 * Pool → filter → sort, each step memoised on its own inputs so that, say, changing the sort
 * never re-filters. Search arrays keep their identity across navigations (structural sharing),
 * so they are safe memo dependencies.
 */
export function usePokedexResults(search: BuildSearch, ctx: GameContext): PokedexResults {
  const { q, types, gens, legendary, mythical, evolved, minBst, move, sort } = search;
  const dir = effectiveSortDir(search);

  const pool = useMemo(() => poolEntries(ctx), [ctx]);
  const filtered = useMemo(
    () =>
      filterPokemon(
        pool,
        toPokemonFilters({ q, types, gens, legendary, mythical, evolved, minBst, move }, ctx),
        ctx,
      ),
    [pool, ctx, q, types, gens, legendary, mythical, evolved, minBst, move],
  );
  const results = useMemo(() => sortPokemon(filtered, sort, dir, ctx), [filtered, sort, dir, ctx]);

  return { pool, results };
}
