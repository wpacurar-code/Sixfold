/**
 * Palette search: cmdk's fuzzy scorer (`defaultFilter`, the same one `<Command>` uses) applied
 * by hand, so results can be capped and grouped before anything is rendered.
 */
import { defaultFilter } from 'cmdk';

import type { PokemonEntry } from '@/data/schema';
import { filterPokemon, normalizeSearch, poolIndex, type GameContext } from '@/domain';

/** Visible Pokémon rows at most; the pool can hold over a thousand entries. */
export const MAX_POKEMON_RESULTS = 50;

/** cmdk's fuzzy score of `query` against `text` (0 = no match, 1 = exact). Accent-insensitive. */
export function fuzzyScore(text: string, query: string): number {
  const q = normalizeSearch(query);
  if (q === '') return 1;
  return defaultFilter(normalizeSearch(text), q);
}

/** Search terms for a Pokémon row: display name, slug and every dex number it has in the game. */
export function pokemonKeywords(entry: PokemonEntry, ctx: GameContext): string[] {
  const regional = Object.values(poolIndex(ctx.shard).get(entry.id)?.dex ?? {});
  const numbers = [...new Set([entry.nationalDex, ...regional])].map(String);
  return [entry.displayName, entry.slug, ...numbers];
}

/** Best fuzzy score over separate fields, so letters cannot be "found" across two of them. */
export function bestScore(fields: readonly string[], query: string): number {
  return fields.reduce((best, field) => Math.max(best, fuzzyScore(field, query)), 0);
}

/**
 * Pool entries matching `query`, best first, at most `limit`.
 *
 * Substring and dex-number matches (`filterPokemon`) come first, ordered by fuzzy score so
 * prefixes beat infix matches. When those leave room, fuzzy-only name matches ("grch" →
 * Garchomp) fill the rest. An empty query returns nothing: the palette shows commands and
 * recents then.
 */
export function searchPool(
  pool: readonly PokemonEntry[],
  query: string,
  ctx: GameContext,
  limit = MAX_POKEMON_RESULTS,
): PokemonEntry[] {
  const q = query.trim();
  if (q === '' || limit <= 0) return [];
  const byScore =
    (fields: (entry: PokemonEntry) => readonly string[]) => (entries: readonly PokemonEntry[]) =>
      entries
        .map((entry) => ({ entry, score: bestScore(fields(entry), q) }))
        .sort((a, b) => b.score - a.score);

  const exact = filterPokemon(pool, { q }, ctx);
  const results = byScore((entry) => pokemonKeywords(entry, ctx))(exact).map(({ entry }) => entry);
  // Dex numbers are exact lookups; only names get fuzzy matches.
  if (results.length >= limit || /^#?\d+$/.test(q)) return results.slice(0, limit);

  const seen = new Set(exact.map((entry) => entry.id));
  const fuzzy = byScore((entry) => [entry.displayName, entry.slug])(
    pool.filter((entry) => !seen.has(entry.id)),
  )
    .filter(({ score }) => score > 0)
    .map(({ entry }) => entry);
  return [...results, ...fuzzy].slice(0, limit);
}

export interface Scored<T> {
  readonly item: T;
  readonly score: number;
}

/**
 * Items whose label or keywords match `query`, best first (stable), with their scores. An
 * empty query keeps every item, in order, with score 1.
 */
export function rankByQuery<T extends { label: string; keywords: readonly string[] }>(
  items: readonly T[],
  query: string,
): Scored<T>[] {
  if (query.trim() === '') return items.map((item) => ({ item, score: 1 }));
  return items
    .map((item) => ({ item, score: bestScore([item.label, ...item.keywords], query) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score);
}
