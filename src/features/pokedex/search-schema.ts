/**
 * URL search params of `/teams/$teamId/build`. Every field degrades to its default on bad input
 * (`.catch`), so a hand-edited or stale URL can never crash the page.
 */
import { z } from 'zod';

import { TypeSlugSchema } from '@/data/schema';
import type { SortDir, SortKey } from '@/domain';

export const SORT_KEYS = [
  'dex',
  'name',
  'bst',
  'hp',
  'atk',
  'def',
  'spa',
  'spd',
  'spe',
] as const satisfies readonly SortKey[];

export const SORT_LABELS: Readonly<Record<SortKey, string>> = {
  dex: 'Dex number',
  name: 'Name',
  bst: 'Base stat total',
  hp: 'HP',
  atk: 'Attack',
  def: 'Defense',
  spa: 'Special Attack',
  spd: 'Special Defense',
  spe: 'Speed',
};

/** Highest base stat total of any Pokémon (Eternamax Eternatus aside), the slider's maximum. */
export const MAX_BST = 720;
export const BST_STEP = 10;
export const MAX_QUERY_LENGTH = 64;
export const MAX_TYPE_FILTERS = 2;

/** Well above the most dexes any game has (5). */
const MAX_DEX_FILTERS = 20;
/** Member uids are UUIDs (36 chars); legacy ids are shorter. */
const MAX_EDIT_UID_LENGTH = 64;
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const BuildSearchSchema = z.object({
  /** Free-text search: name or dex number. */
  q: z.string().trim().min(1).max(MAX_QUERY_LENGTH).optional().catch(undefined),
  /** Pokémon must have all of these types. */
  types: z.array(TypeSlugSchema).min(1).max(MAX_TYPE_FILTERS).optional().catch(undefined),
  /** Generations the species was introduced in. */
  gens: z.array(z.int().min(1).max(9)).min(1).max(9).optional().catch(undefined),
  /** Enabled dex slugs; absent means every dex of the game. */
  dex: z.array(slug.max(64)).min(1).max(MAX_DEX_FILTERS).optional().catch(undefined),
  /** Include Pokémon obtainable only by transfer. */
  transfers: z.boolean().default(true).catch(true),
  legendary: z.enum(['only', 'hide']).optional().catch(undefined),
  mythical: z.enum(['only', 'hide']).optional().catch(undefined),
  evolved: z.enum(['final', 'unevolved']).optional().catch(undefined),
  minBst: z.int().min(BST_STEP).max(MAX_BST).optional().catch(undefined),
  /** Learns this move id. */
  move: z.int().positive().optional().catch(undefined),
  sort: z.enum(SORT_KEYS).default('dex').catch('dex'),
  /** Absent means the sort's natural direction (see `effectiveSortDir`). */
  dir: z.enum(['asc', 'desc']).optional().catch(undefined),
  /** Uid of the team member open in the member editor (contract with `team-dock`). */
  edit: z.string().min(1).max(MAX_EDIT_UID_LENGTH).optional().catch(undefined),
});

/** Validated search (defaults applied). */
export type BuildSearch = z.output<typeof BuildSearchSchema>;
/** What a navigation may pass (every key optional). */
export type BuildSearchInput = z.input<typeof BuildSearchSchema>;

/** Values `stripSearchParams` removes from the URL because they are the defaults. */
export const BUILD_SEARCH_DEFAULTS = {
  transfers: true,
  sort: 'dex',
} as const satisfies Partial<BuildSearch>;

/** Parse anything (e.g. a raw search object) into a valid `BuildSearch`. Never throws. */
export function parseBuildSearch(raw: unknown): BuildSearch {
  const result = BuildSearchSchema.safeParse(raw);
  return result.success ? result.data : BuildSearchSchema.parse({});
}

/** Stats read best strongest-first; dex order and names read best ascending. */
export function naturalSortDir(sort: SortKey): SortDir {
  return sort === 'dex' || sort === 'name' ? 'asc' : 'desc';
}

export function effectiveSortDir(search: Pick<BuildSearch, 'sort' | 'dir'>): SortDir {
  return search.dir ?? naturalSortDir(search.sort);
}
