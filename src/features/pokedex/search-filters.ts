/**
 * Pure mapping between the build page's URL search and the domain's filter/pool options, plus
 * the small state transitions the filter controls perform.
 */
import type { TypeSlug } from '@/data/schema';
import { typeName, type GameContext, type PokemonFilters, type PoolOptions } from '@/domain';

import { MAX_TYPE_FILTERS, type BuildSearch, type BuildSearchInput } from './search-schema';

/** A partial update to the search. `undefined` removes the key from the URL. */
export type SearchPatch = Partial<BuildSearchInput>;

/** Search keys that narrow the results (everything except sort and the editor). */
export const FILTER_KEYS = [
  'q',
  'types',
  'gens',
  'dex',
  'transfers',
  'legendary',
  'mythical',
  'evolved',
  'minBst',
  'move',
] as const satisfies readonly (keyof BuildSearch)[];

export type FilterKey = (typeof FILTER_KEYS)[number];

/** Patch that resets every filter, keeping the sort and the open editor. */
export const CLEAR_FILTERS = {
  q: undefined,
  types: undefined,
  gens: undefined,
  dex: undefined,
  transfers: undefined,
  legendary: undefined,
  mythical: undefined,
  evolved: undefined,
  minBst: undefined,
  move: undefined,
} as const satisfies Record<FilterKey, undefined> & SearchPatch;

export function applySearchPatch(prev: BuildSearch, patch: SearchPatch): BuildSearchInput {
  return { ...prev, ...patch };
}

const flag = (value: 'only' | 'hide' | undefined): boolean | undefined =>
  value === undefined ? undefined : value === 'only';

/** Dex slugs from the URL that belong to the game; `'all'` when none do (or none are set). */
export function enabledDexes(
  search: Pick<BuildSearch, 'dex'>,
  ctx: GameContext,
): readonly string[] | 'all' {
  const known = search.dex?.filter((slug) => ctx.game.dexes.some((dex) => dex.slug === slug));
  return known === undefined || known.length === 0 ? 'all' : known;
}

export function toPoolOptions(
  search: Pick<BuildSearch, 'dex' | 'transfers'>,
  ctx: GameContext,
): PoolOptions {
  return { dexes: enabledDexes(search, ctx), includeTransfers: search.transfers };
}

export function toPokemonFilters(
  search: Pick<BuildSearch, Exclude<FilterKey, 'dex' | 'transfers'>>,
): PokemonFilters {
  const legendary = flag(search.legendary);
  const mythical = flag(search.mythical);
  return {
    ...(search.q === undefined ? {} : { q: search.q }),
    ...(search.types === undefined ? {} : { types: search.types }),
    ...(search.gens === undefined ? {} : { generations: search.gens }),
    ...(legendary === undefined ? {} : { legendary }),
    ...(mythical === undefined ? {} : { mythical }),
    ...(search.evolved === undefined ? {} : { fullyEvolved: search.evolved === 'final' }),
    ...(search.minBst === undefined ? {} : { minBst: search.minBst }),
    ...(search.move === undefined ? {} : { learnsMove: search.move }),
  };
}

/** Toggle a type, keeping at most two: a third replaces the oldest. */
export function toggleType(current: readonly TypeSlug[] | undefined, type: TypeSlug): TypeSlug[] {
  const list = current ?? [];
  if (list.includes(type)) return list.filter((t) => t !== type);
  return [...list, type].slice(-MAX_TYPE_FILTERS);
}

/** Toggle a number in a sorted set. */
export function toggleNumber(current: readonly number[] | undefined, value: number): number[] {
  const list = current ?? [];
  return list.includes(value)
    ? list.filter((n) => n !== value)
    : [...list, value].toSorted((a, b) => a - b);
}

/** `undefined` for an empty list, so the key leaves the URL. */
export function nonEmpty<T>(list: readonly T[]): T[] | undefined {
  return list.length === 0 ? undefined : [...list];
}

export interface ActiveFilter {
  /** Stable key for lists and tests. */
  readonly id: string;
  /** Short human label, e.g. "Fire" or "BST ≥ 500". */
  readonly label: string;
  /** Patch that removes just this filter. */
  readonly remove: SearchPatch;
}

const without = <T>(list: readonly T[] | undefined, value: T) =>
  nonEmpty((list ?? []).filter((item) => item !== value));

/** One removable chip per active filter, in rail order. */
export function activeFilters(search: BuildSearch, ctx: GameContext): ActiveFilter[] {
  const chips: ActiveFilter[] = [];
  if (search.q !== undefined)
    chips.push({ id: 'q', label: `“${search.q}”`, remove: { q: undefined } });
  for (const dex of search.dex ?? []) {
    const name = ctx.game.dexes.find((d) => d.slug === dex)?.name ?? dex;
    chips.push({
      id: `dex:${dex}`,
      label: `${name} Dex`,
      remove: { dex: without(search.dex, dex) },
    });
  }
  if (!search.transfers) {
    chips.push({ id: 'transfers', label: 'No transfers', remove: { transfers: undefined } });
  }
  for (const type of search.types ?? []) {
    chips.push({
      id: `type:${type}`,
      label: typeName(ctx.data.typeChart, type),
      remove: { types: without(search.types, type) },
    });
  }
  for (const gen of search.gens ?? []) {
    chips.push({
      id: `gen:${gen}`,
      label: `Gen ${gen}`,
      remove: { gens: without(search.gens, gen) },
    });
  }
  if (search.legendary !== undefined) {
    chips.push({
      id: 'legendary',
      label: search.legendary === 'only' ? 'Legendary only' : 'No legendaries',
      remove: { legendary: undefined },
    });
  }
  if (search.mythical !== undefined) {
    chips.push({
      id: 'mythical',
      label: search.mythical === 'only' ? 'Mythical only' : 'No mythicals',
      remove: { mythical: undefined },
    });
  }
  if (search.evolved !== undefined) {
    chips.push({
      id: 'evolved',
      label: search.evolved === 'final' ? 'Fully evolved' : 'Not fully evolved',
      remove: { evolved: undefined },
    });
  }
  if (search.minBst !== undefined) {
    chips.push({ id: 'minBst', label: `BST ≥ ${search.minBst}`, remove: { minBst: undefined } });
  }
  if (search.move !== undefined) {
    const name = ctx.data.moves.get(search.move)?.name ?? `Move ${search.move}`;
    chips.push({ id: 'move', label: `Learns ${name}`, remove: { move: undefined } });
  }
  return chips;
}

/** Changes whenever the result set's membership or order changes; keys the results crossfade. */
export function resultsSignature(search: BuildSearch): string {
  return JSON.stringify([...FILTER_KEYS.map((key) => search[key]), search.sort, search.dir]);
}
