import type { PokemonEntry, TypeSlug } from '@/data/schema';
import type { GameContext } from '@/domain/context';
import { notImplemented } from '@/lib/invariant';

export interface PokemonFilters {
  /** Free text: matches name/displayName/slug (accent-insensitive), or `#25` / `25` dex number. */
  readonly q?: string;
  /** Match Pokémon having ALL of these types (max 2). */
  readonly types?: readonly TypeSlug[];
  readonly generations?: readonly number[];
  readonly legendary?: boolean;
  readonly mythical?: boolean;
  /** `true` = only fully evolved, `false` = only not fully evolved. */
  readonly fullyEvolved?: boolean;
  readonly minBst?: number;
  /** Only Pokémon that can learn this move id in the game. */
  readonly learnsMove?: number;
}

export type SortKey = 'dex' | 'name' | 'bst' | 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe';
export type SortDir = 'asc' | 'desc';

/** Filters using types/stats resolved for the game. Stable: preserves input order. */
export function filterPokemon(
  _entries: readonly PokemonEntry[],
  _filters: PokemonFilters,
  _ctx: GameContext,
): PokemonEntry[] {
  return notImplemented('filterPokemon');
}

/** Stable sort; `dex` uses the regional dex number when available. Ties break by national dex. */
export function sortPokemon(
  _entries: readonly PokemonEntry[],
  _key: SortKey,
  _dir: SortDir,
  _ctx: GameContext,
): PokemonEntry[] {
  return notImplemented('sortPokemon');
}
