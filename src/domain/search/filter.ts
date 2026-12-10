import type { PokemonEntry, StatTuple, TypeSlug } from '@/data/schema';
import type { GameContext } from '@/domain/context';
import { baseStatTotal, resolvePokemon } from '@/domain/game/resolve';
import { memoizeWeak } from '@/domain/internal/memo';
import { dexNumber, isFullyEvolved, poolIndex } from '@/domain/pool/availability';
import { learnableMoveIds } from '@/domain/pool/learnable';

export interface PokemonFilters {
  /** Free text: matches name/displayName/slug (accent-insensitive), or `#25` / `25` dex number. */
  readonly q?: string;
  /** Match Pokémon having ALL of these types (max 2). */
  readonly types?: readonly TypeSlug[];
  readonly generations?: readonly number[];
  /** `true` = only legendaries, `false` = exclude them. */
  readonly legendary?: boolean;
  /** `true` = only mythicals, `false` = exclude them. */
  readonly mythical?: boolean;
  /** `true` = only fully evolved, `false` = only not fully evolved. */
  readonly fullyEvolved?: boolean;
  readonly minBst?: number;
  /** Only Pokémon that can learn this move id in the game. */
  readonly learnsMove?: number;
}

export type SortKey = 'dex' | 'name' | 'bst' | 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe';
export type SortDir = 'asc' | 'desc';

/** Lowercase, accents stripped: "Flabébé" → "flabebe". */
export function normalizeSearch(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

const searchText = memoizeWeak((entry: PokemonEntry) =>
  [entry.name, entry.displayName, entry.slug].map(normalizeSearch),
);

const resolvedStats = (entry: PokemonEntry, ctx: GameContext): StatTuple =>
  resolvePokemon(entry, ctx.game).stats;

function matchesQuery(entry: PokemonEntry, q: string, ctx: GameContext): boolean {
  const dex = /^#?(\d+)$/.exec(q);
  if (dex) {
    const number = Number(dex[1]);
    const regional = Object.values(poolIndex(ctx.shard).get(entry.id)?.dex ?? {});
    return entry.nationalDex === number || regional.includes(number);
  }
  return searchText(entry).some((text) => text.includes(q));
}

const flagMatches = (flag: boolean | undefined, value: boolean) =>
  flag === undefined || flag === value;

/** Filters using types/stats resolved for the game. Stable: preserves input order. */
export function filterPokemon(
  entries: readonly PokemonEntry[],
  filters: PokemonFilters,
  ctx: GameContext,
): PokemonEntry[] {
  const q = normalizeSearch(filters.q ?? '');
  const { types = [], generations = [], minBst, learnsMove, fullyEvolved } = filters;
  return entries.filter((entry) => {
    if (q !== '' && !matchesQuery(entry, q, ctx)) return false;
    if (generations.length > 0 && !generations.includes(entry.generation)) return false;
    if (!flagMatches(filters.legendary, entry.isLegendary)) return false;
    if (!flagMatches(filters.mythical, entry.isMythical)) return false;
    if (types.length > 0) {
      const own: readonly TypeSlug[] = resolvePokemon(entry, ctx.game).types;
      if (!types.every((t) => own.includes(t))) return false;
    }
    if (minBst !== undefined && baseStatTotal(resolvedStats(entry, ctx)) < minBst) return false;
    if (fullyEvolved !== undefined && isFullyEvolved(entry, ctx) !== fullyEvolved) return false;
    if (learnsMove !== undefined && !learnableMoveIds(entry.id, ctx).has(learnsMove)) return false;
    return true;
  });
}

const STAT_INDEX: Readonly<Record<Exclude<SortKey, 'dex' | 'name' | 'bst'>, number>> = {
  hp: 0,
  atk: 1,
  def: 2,
  spa: 3,
  spd: 4,
  spe: 5,
};

type Comparator = (a: PokemonEntry, b: PokemonEntry) => number;

function primaryComparator(key: SortKey, ctx: GameContext): Comparator {
  switch (key) {
    case 'dex': {
      // Order by the game's dex order first (Paldea before Kitakami…), national/transfer last.
      const dexOrder = (entry: PokemonEntry) => {
        const { dex, number } = dexNumber(entry, ctx);
        const index = ctx.game.dexes.findIndex((d) => d.slug === dex);
        return [index === -1 ? ctx.game.dexes.length : index, number] as const;
      };
      return (a, b) => {
        const [ai, an] = dexOrder(a);
        const [bi, bn] = dexOrder(b);
        return ai - bi || an - bn;
      };
    }
    case 'name':
      return (a, b) => a.displayName.localeCompare(b.displayName, 'en');
    case 'bst':
      return (a, b) => baseStatTotal(resolvedStats(a, ctx)) - baseStatTotal(resolvedStats(b, ctx));
    case 'hp':
    case 'atk':
    case 'def':
    case 'spa':
    case 'spd':
    case 'spe': {
      const i = STAT_INDEX[key];
      return (a, b) => (resolvedStats(a, ctx)[i] ?? 0) - (resolvedStats(b, ctx)[i] ?? 0);
    }
  }
}

/**
 * Stable sort; `dex` uses the regional dex number when available. Ties break by national dex,
 * then pokemon id (always ascending, whatever `dir`).
 */
export function sortPokemon(
  entries: readonly PokemonEntry[],
  key: SortKey,
  dir: SortDir,
  ctx: GameContext,
): PokemonEntry[] {
  const primary = primaryComparator(key, ctx);
  const sign = dir === 'asc' ? 1 : -1;
  return entries.toSorted(
    (a, b) => sign * primary(a, b) || a.nationalDex - b.nationalDex || a.id - b.id,
  );
}
