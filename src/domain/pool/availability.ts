import type { PokemonEntry } from '@/data/schema';
import type { GameContext } from '@/domain/context';
import { notImplemented } from '@/lib/invariant';

export interface PoolOptions {
  /** Enabled dex slugs; `'all'` enables every dex of the game. */
  readonly dexes: readonly string[] | 'all';
  /** Include Pokémon obtainable only by transfer (empty `dex` in the shard). */
  readonly includeTransfers: boolean;
}

/** Team-eligible Pokémon for the game, in shard order. */
export function poolEntries(_ctx: GameContext, _opts: PoolOptions): PokemonEntry[] {
  return notImplemented('poolEntries');
}

/** True when no evolution of this species exists in the game's generation. */
export function isFullyEvolved(_entry: PokemonEntry, _ctx: GameContext): boolean {
  return notImplemented('isFullyEvolved');
}

/** Regional dex number to display for the entry (first enabled dex), else national. */
export function dexNumber(
  _entry: PokemonEntry,
  _ctx: GameContext,
): { dex: string; number: number } {
  return notImplemented('dexNumber');
}
