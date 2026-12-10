/**
 * Per-game shards: the Pokémon a game offers (its pool), their regional dex numbers and the
 * learnset of each pool entry.
 *
 * Pool rule for a game:
 *   species = species in the game's pokedexes ∪ species with learnset rows in the game.
 *   For each such species, include every team-eligible Pokémon introduced by the game
 *   (`introducedOrder <= game.order`) that has learnset rows in the game. When no form of the
 *   species has rows (dex species without upstream learnsets, e.g. Champions), include the
 *   default form with an empty learnset. Colosseum/XD have no dex and rely on learnset
 *   presence alone.
 * National: every team-eligible Pokémon, with the newest available learnset.
 */
import type { Learnset, PokemonEntry, PoolEntry } from '../../../src/data/schema.ts';
import { NATIONAL_LEARNSET_FALLBACK_ONLY } from '../overrides/learnsets.ts';
import type { Row } from '../tables.ts';
import { compareTuples, groupBy, recordFrom } from '../util.ts';
import type { EtlWarning } from '../warnings.ts';
import { NATIONAL_SLUG, type GameDef } from './games.ts';
import { EMPTY_LEARNSET, type LearnsetIndex } from './learnsets.ts';

export interface PoolContext {
  /** Team-eligible (non-battle-only) Pokémon. */
  readonly eligible: readonly PokemonEntry[];
  readonly learnsets: LearnsetIndex;
  readonly dexNumbers: readonly Row<'pokemon_dex_numbers'>[];
  readonly pokedexSlug: (pokedexId: number) => string;
  /** Version groups by `order`, newest first, with their identifiers. */
  readonly versionGroupsNewestFirst: readonly { id: number; identifier: string }[];
}

export interface PoolResult {
  readonly pool: PoolEntry[];
  readonly learnsets: Record<string, Learnset>;
  /** Borrowed or missing learnsets. */
  readonly warnings: EtlWarning[];
}

interface Selected {
  readonly entry: PokemonEntry;
  readonly dex: Record<string, number>;
  /** Sort key: [index of first dex containing the species, number in it]. */
  readonly dexKey: readonly [number, number];
}

function sortPool(selected: Selected[]): Selected[] {
  return selected.sort((a, b) =>
    compareTuples(
      [...a.dexKey, a.entry.speciesId, a.entry.id],
      [...b.dexKey, b.entry.speciesId, b.entry.id],
    ),
  );
}

/**
 * Species → (pokedex slug → number) for the game's dexes, in toggle order. Number 0 is valid
 * (Victini is #000 in the Unova dexes).
 */
function dexMapsFor(def: GameDef, ctx: PoolContext): Map<number, Map<string, number>> {
  const wanted = new Set(def.pokedexIds);
  const bySpecies = new Map<number, Map<string, number>>();
  const rows = ctx.dexNumbers
    .filter((r) => wanted.has(r.pokedex_id))
    .sort((a, b) => def.pokedexIds.indexOf(a.pokedex_id) - def.pokedexIds.indexOf(b.pokedex_id));
  for (const row of rows) {
    const slug = ctx.pokedexSlug(row.pokedex_id);
    const map = bySpecies.get(row.species_id) ?? new Map<string, number>();
    map.set(slug, row.pokedex_number);
    bySpecies.set(row.species_id, map);
  }
  return bySpecies;
}

function dexKeyOf(dex: ReadonlyMap<string, number>, dexOrder: readonly string[]): [number, number] {
  for (const [index, slug] of dexOrder.entries()) {
    const number = dex.get(slug);
    if (number !== undefined) return [index, number];
  }
  return [dexOrder.length, 0];
}

function finish(
  selected: Selected[],
  learnsetOf: (entry: PokemonEntry) => Learnset,
): Omit<PoolResult, 'warnings'> {
  const sorted = sortPool(selected);
  return {
    pool: sorted.map(({ entry, dex }) => ({ id: entry.id, dex })),
    learnsets: recordFrom(
      [...sorted]
        .sort((a, b) => a.entry.id - b.entry.id)
        .map(({ entry }) => [String(entry.id), learnsetOf(entry)] as const),
    ),
  };
}

/**
 * Learnset lookup that falls back to the species' default form when a form has no rows of
 * its own, recording each fallback.
 */
function learnsetResolver(
  defaultIdOf: (entry: PokemonEntry) => number,
  find: (pokemonId: number) => Learnset | undefined,
  warnings: EtlWarning[],
  scope: string,
): (entry: PokemonEntry) => Learnset {
  return (entry) => {
    const own = find(entry.id);
    if (own) return own;
    const borrowed = entry.isDefault ? undefined : find(defaultIdOf(entry));
    const code = borrowed ? 'learnset-borrowed' : 'learnset-missing';
    warnings.push({ code, scope, subject: entry.slug });
    return borrowed ?? EMPTY_LEARNSET;
  };
}

export function buildGamePool(def: GameDef, ctx: PoolContext): PoolResult {
  const { game } = def;
  const [learnsetVg] = def.versionGroupIds;
  if (learnsetVg === undefined) throw new Error(`Game ${game.slug} has no version group`);
  const vgLearnsets = ctx.learnsets.get(learnsetVg) ?? new Map<number, Learnset>();
  const warnings: EtlWarning[] = [];
  const dexMaps = dexMapsFor(def, ctx);
  const dexOrder = game.dexes.map((d) => d.slug);
  const bySpecies = groupBy(ctx.eligible, (e) => e.speciesId);

  const speciesIds = new Set(dexMaps.keys());
  for (const entry of ctx.eligible) if (vgLearnsets.has(entry.id)) speciesIds.add(entry.speciesId);

  const selected: Selected[] = [];
  for (const speciesId of speciesIds) {
    const dex = dexMaps.get(speciesId) ?? new Map<string, number>();
    const introduced = (bySpecies.get(speciesId) ?? []).filter(
      (entry) => entry.introducedOrder <= game.order,
    );
    const withRows = introduced.filter((entry) => vgLearnsets.has(entry.id));
    const chosen = withRows.length > 0 ? withRows : introduced.filter((entry) => entry.isDefault);
    for (const entry of chosen) {
      selected.push({ entry, dex: recordFrom(dex), dexKey: dexKeyOf(dex, dexOrder) });
    }
  }

  const resolve = learnsetResolver(
    defaultIdLookup(ctx.eligible),
    (id) => vgLearnsets.get(id),
    warnings,
    game.slug,
  );
  return { ...finish(selected, resolve), warnings };
}

/**
 * Version groups in the order National mode searches for a learnset: newest first, with
 * fallback-only games (spin-offs with reduced move pools, see overrides/learnsets.ts) last.
 */
export function nationalLearnsetOrder(
  newestFirst: readonly { id: number; identifier: string }[],
): number[] {
  const fallback = (vg: { identifier: string }) =>
    NATIONAL_LEARNSET_FALLBACK_ONLY.includes(vg.identifier);
  return [...newestFirst.filter((vg) => !fallback(vg)), ...newestFirst.filter(fallback)].map(
    (vg) => vg.id,
  );
}

export function buildNationalPool(ctx: PoolContext): PoolResult {
  const searchOrder = nationalLearnsetOrder(ctx.versionGroupsNewestFirst);
  const find = (pokemonId: number): Learnset | undefined => {
    for (const vg of searchOrder) {
      const learnset = ctx.learnsets.get(vg)?.get(pokemonId);
      if (learnset) return learnset;
    }
    return undefined;
  };
  const selected = ctx.eligible.map((entry) => ({
    entry,
    dex: { [NATIONAL_SLUG]: entry.speciesId },
    dexKey: [0, entry.speciesId] as const,
  }));
  const warnings: EtlWarning[] = [];
  const resolve = learnsetResolver(defaultIdLookup(ctx.eligible), find, warnings, NATIONAL_SLUG);
  return { ...finish(selected, resolve), warnings };
}

function defaultIdLookup(eligible: readonly PokemonEntry[]): (entry: PokemonEntry) => number {
  const defaults = new Map(eligible.filter((e) => e.isDefault).map((e) => [e.speciesId, e.id]));
  return (entry) => defaults.get(entry.speciesId) ?? entry.id;
}
