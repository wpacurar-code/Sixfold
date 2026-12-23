/** View model of a Pokédex card, resolved once per game, when the card is first shown. */
import type { PokemonEntry, TypeSlug } from '@/data/schema';
import { memoizeWeak } from '@/domain/internal/memo';
import { baseStatTotal, dexNumber, poolIndex, resolvePokemon, type GameContext } from '@/domain';
import { typeLabel } from '@/ui';

export interface PokemonCardData {
  readonly entry: PokemonEntry;
  readonly types: readonly TypeSlug[];
  readonly bst: number;
  /** Number shown on the card: regional when the game numbers it, else national. */
  readonly dexNumber: number;
  /** Name of the regional dex when it is not the game's main one (e.g. "Kitakami"). */
  readonly dexLabel: string | null;
  readonly transferOnly: boolean;
}

const cardCache = memoizeWeak((ctx: GameContext) =>
  memoizeWeak((entry: PokemonEntry) => resolveCard(entry, ctx)),
);

/** What a card shows for `entry` in the game. The same object every time, so cards can skip. */
export function cardData(entry: PokemonEntry, ctx: GameContext): PokemonCardData {
  return cardCache(ctx)(entry);
}

function resolveCard(entry: PokemonEntry, ctx: GameContext): PokemonCardData {
  const resolved = resolvePokemon(entry, ctx.game);
  const { dex, number } = dexNumber(entry, ctx);
  const regional = poolIndex(ctx.shard).get(entry.id)?.dex ?? {};
  const mainDex = ctx.game.dexes[0]?.slug;
  return {
    entry,
    types: resolved.types,
    bst: baseStatTotal(resolved.stats),
    dexNumber: number,
    dexLabel:
      dex === 'national' || dex === mainDex
        ? null
        : (ctx.game.dexes.find((d) => d.slug === dex)?.name ?? null),
    // Games without regional dexes (National) have no notion of transfer-only.
    transferOnly: ctx.game.dexes.length > 0 && Object.keys(regional).length === 0,
  };
}

/** Accessible summary read when the cell becomes active. */
export function cardLabel(data: PokemonCardData, onTeam: boolean): string {
  return [
    data.entry.displayName,
    data.types.map(typeLabel).join(' and '),
    `base stat total ${data.bst}`,
    ...(data.transferOnly ? ['transfer only'] : []),
    ...(onTeam ? ['on your team'] : []),
  ].join(', ');
}
