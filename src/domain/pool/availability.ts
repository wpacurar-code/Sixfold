import type { GameShard, PokemonEntry, PoolEntry } from '@/data/schema';
import type { GameContext } from '@/domain/context';
import { memoizeWeak } from '@/domain/internal/memo';

/** Shard pool entries keyed by pokemon id. */
export const poolIndex = memoizeWeak(
  (shard: GameShard): ReadonlyMap<number, PoolEntry> => new Map(shard.pool.map((p) => [p.id, p])),
);

/** True when the pokemon id is part of the game's pool (any dex, or transfer-only). */
export function isInPool(pokemonId: number, ctx: GameContext): boolean {
  return poolIndex(ctx.shard).has(pokemonId);
}

/** Team-eligible Pokémon for the game (every dex, DLC and transfers included), in shard order. */
export function poolEntries(ctx: GameContext): PokemonEntry[] {
  return ctx.shard.pool.flatMap((entry) => {
    const pokemon = ctx.data.pokemon.get(entry.id);
    return pokemon ? [pokemon] : [];
  });
}

/**
 * True when no evolution of this species exists in the game's generation (in National mode:
 * no evolution at all). Evolutions into species missing from the dataset are assumed to exist,
 * so a gap in the data never marks a Pokémon as fully evolved by mistake.
 *
 * Evolution links are per species, so forms that evolve differently from their species (e.g.
 * Galarian Farfetch’d) inherit the species' answer.
 */
export function isFullyEvolved(entry: PokemonEntry, ctx: GameContext): boolean {
  const { game, data } = ctx;
  if (game.kind === 'national') return entry.evolvesTo.length === 0;
  return !entry.evolvesTo.some((speciesId) => {
    const formId = data.defaultFormBySpecies.get(speciesId);
    const evolution = formId === undefined ? undefined : data.pokemon.get(formId);
    return evolution === undefined || evolution.generation <= game.generation;
  });
}

/**
 * Regional dex number to display for the entry: the first of the game's dexes (in game order)
 * that numbers it; otherwise the national number.
 */
export function dexNumber(entry: PokemonEntry, ctx: GameContext): { dex: string; number: number } {
  const numbers = poolIndex(ctx.shard).get(entry.id)?.dex ?? {};
  for (const { slug } of ctx.game.dexes) {
    const number = numbers[slug];
    if (number !== undefined) {
      return { dex: slug, number };
    }
  }
  return { dex: 'national', number: entry.nationalDex };
}
