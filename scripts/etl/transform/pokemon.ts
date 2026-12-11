/**
 * pokemon.json: every team-eligible Pokémon and battle-only form, keyed by `pokemon.id`.
 *
 * Joins: `pokemon` ← `pokemon_forms.pokemon_id` (never `pokemon_forms.id`) for form flags,
 * `pokemon_species` for species-level data, the `*_past` tables for history.
 */
import type {
  AbilitySlots,
  BattleForm,
  FormKind,
  PokemonEntry,
  StatTuple,
} from '../../../src/data/schema.ts';
import { ENGLISH } from '../config.ts';
import { PRE_EVOLUTION_FORMS } from '../overrides/evolutions.ts';
import { BATTLE_FORM_BASE, BATTLE_FORM_ITEMS, isUnobtainable } from '../overrides/forms.ts';
import type { Row, Tables } from '../tables.ts';
import { groupBy, indexBy, must, uniqueSorted } from '../util.ts';
import type { EtlWarning } from '../warnings.ts';
import {
  classifyForm,
  findBattleFormBase,
  findPreEvolutionForm,
  pickFormRow,
  resolveMegaStone,
  type FormRef,
} from './forms.ts';
import {
  applyPastAbilities,
  applyPastStats,
  applyPastTypes,
  foldPast,
  toAbilitySlots,
  toTypes,
} from './history.ts';
import { dedupeItems, MEGA_STONE_CATEGORY_ID, normalizeItemSlug } from './items.ts';
import { showdownName } from './showdown.ts';
import type { TypeSlugOf } from './type-chart.ts';

export interface PokemonContext {
  readonly typeSlug: TypeSlugOf;
  /** Version group → order of the game it folds into (see `GamesBuild.gameOrderOf`). */
  readonly gameOrderOf: (versionGroupId: number) => number;
  readonly generationOfVersionGroup: (versionGroupId: number) => number;
}

export interface PokemonBuild {
  readonly entries: PokemonEntry[];
  /** Item id → battle-only Pokémon it unlocks (lowest id when one stone serves several). */
  readonly formForItem: ReadonlyMap<number, number>;
  /** Generation in which each emitted Pokémon (form) was introduced. */
  readonly generationOf: ReadonlyMap<number, number>;
  readonly warnings: EtlWarning[];
}

/** Everything known about one Pokémon before history and cross-references are attached. */
interface Base {
  readonly pokemon: Row<'pokemon'>;
  readonly species: Row<'pokemon_species'>;
  readonly form: Row<'pokemon_forms'>;
  readonly kind: FormKind;
}

const isBattleKind = (kind: FormKind): kind is BattleForm['kind'] =>
  kind === 'mega' || kind === 'primal' || kind === 'gmax' || kind === 'battle';

function toStats(rows: readonly Row<'pokemon_stats'>[], slug: string): StatTuple {
  const byStat = new Map(rows.map((r) => [r.stat_id, r.base_stat]));
  const stat = (id: number) => must(byStat, id, `stat ${String(id)} of ${slug}`);
  return [stat(1), stat(2), stat(3), stat(4), stat(5), stat(6)];
}

function englishMap<R extends { local_language_id: number }, V>(
  rows: readonly R[],
  key: (row: R) => number,
  value: (row: R) => V,
): Map<number, V> {
  return new Map(
    rows.filter((r) => r.local_language_id === ENGLISH).map((r) => [key(r), value(r)]),
  );
}

function collectBases(t: Tables): Base[] {
  const species = indexBy(t.pokemon_species, (s) => s.id);
  const formsByPokemon = groupBy(t.pokemon_forms, (f) => f.pokemon_id);
  return t.pokemon
    .filter((p) => !isUnobtainable(p.identifier))
    .map((pokemon) => {
      const sp = must(species, pokemon.species_id, 'species');
      const form = pickFormRow(formsByPokemon.get(pokemon.id) ?? []);
      if (!form) throw new Error(`Pokémon ${pokemon.identifier} has no pokemon_forms row`);
      const kind = classifyForm({
        slug: pokemon.identifier,
        speciesSlug: sp.identifier,
        isDefault: pokemon.is_default,
        battleOnly: form.is_battle_only,
        isMega: form.is_mega,
      });
      return { pokemon, species: sp, form, kind };
    });
}

/** Resolves `baseFormId` for every battle-only form. */
function resolveBattleBases(bases: readonly Base[]): Map<number, number> {
  const idBySlug = new Map(bases.map((b) => [b.pokemon.identifier, b.pokemon.id]));
  const eligibleBySpecies = groupBy(
    bases.filter((b) => !isBattleKind(b.kind)),
    (b) => b.species.id,
  );
  const result = new Map<number, number>();
  for (const b of bases) {
    if (!isBattleKind(b.kind)) continue;
    const override = BATTLE_FORM_BASE[b.pokemon.identifier];
    const candidates: FormRef[] = (eligibleBySpecies.get(b.species.id) ?? []).map((c) => ({
      id: c.pokemon.id,
      slug: c.pokemon.identifier,
      isDefault: c.pokemon.is_default,
    }));
    const baseId =
      override !== undefined
        ? must(idBySlug, override, 'battle form base override')
        : findBattleFormBase(b.pokemon.identifier, b.species.identifier, candidates)?.id;
    if (baseId === undefined) throw new Error(`No base form for ${b.pokemon.identifier}`);
    result.set(b.pokemon.id, baseId);
  }
  return result;
}

/** Resolves the transformation item of every battle-only form (overrides, then stone names). */
function resolveBattleItems(
  t: Tables,
  bases: readonly Base[],
  warnings: EtlWarning[],
): Map<number, number | null> {
  const items = dedupeItems(t.items);
  const itemIdBySlug = new Map(items.map((i) => [normalizeItemSlug(i.identifier), i.id]));
  const stones = items
    .filter((i) => i.category_id === MEGA_STONE_CATEGORY_ID)
    .map((i) => ({ id: i.id, slug: normalizeItemSlug(i.identifier) }));
  const result = new Map<number, number | null>();
  for (const b of bases) {
    if (!isBattleKind(b.kind)) continue;
    const slug = b.pokemon.identifier;
    const override = BATTLE_FORM_ITEMS[slug];
    let itemId: number | null = null;
    if (override !== undefined) {
      itemId = override === null ? null : must(itemIdBySlug, override, 'battle form item');
    } else if (b.kind === 'mega') {
      itemId = resolveMegaStone(slug, b.species.identifier, stones);
    }
    if (itemId === null && override === undefined && (b.kind === 'mega' || b.kind === 'primal')) {
      warnings.push({ code: 'stone-unresolved', scope: 'pokemon', subject: slug });
    }
    result.set(b.pokemon.id, itemId);
  }
  return result;
}

function formNaming(
  b: Base,
  speciesName: string,
  formNames: ReadonlyMap<number, { form: string | null; pokemon: string | null }>,
): Pick<PokemonEntry, 'displayName' | 'formName'> {
  if (b.pokemon.is_default) return { displayName: speciesName, formName: null };
  const names = formNames.get(b.form.id);
  const formName = names?.form ?? null;
  const displayName =
    names?.pokemon ?? (formName !== null ? `${speciesName} (${formName})` : speciesName);
  return { displayName, formName };
}

/** Upstream per-Pokémon rows, grouped by `pokemon_id`. */
interface PokemonRows {
  readonly types: Map<number, Row<'pokemon_types'>[]>;
  readonly typesPast: Map<number, Row<'pokemon_types_past'>[]>;
  readonly stats: Map<number, Row<'pokemon_stats'>[]>;
  readonly statsPast: Map<number, Row<'pokemon_stats_past'>[]>;
  readonly abilities: Map<number, Row<'pokemon_abilities'>[]>;
  readonly abilitiesPast: Map<number, Row<'pokemon_abilities_past'>[]>;
}

function groupPokemonRows(t: Tables): PokemonRows {
  return {
    types: groupBy(t.pokemon_types, (r) => r.pokemon_id),
    typesPast: groupBy(t.pokemon_types_past, (r) => r.pokemon_id),
    stats: groupBy(t.pokemon_stats, (r) => r.pokemon_id),
    statsPast: groupBy(t.pokemon_stats_past, (r) => r.pokemon_id),
    abilities: groupBy(t.pokemon_abilities, (r) => r.pokemon_id),
    abilitiesPast: groupBy(t.pokemon_abilities_past, (r) => r.pokemon_id),
  };
}

type BattleData = Pick<
  PokemonEntry,
  'types' | 'pastTypes' | 'stats' | 'pastStats' | 'abilities' | 'pastAbilities'
>;

/**
 * Current and historical types, stats and abilities. A Pokémon without ability rows (five
 * Legends: Z-A Megas upstream) inherits them from `inheritAbilitiesFrom`.
 */
function battleData(
  b: Base,
  rows: PokemonRows,
  typeSlug: TypeSlugOf,
  inheritAbilitiesFrom: number,
  warnings: EtlWarning[],
): BattleData {
  const id = b.pokemon.id;
  const slotsOf = (pokemonId: number): AbilitySlots | null => {
    const own = rows.abilities.get(pokemonId);
    return own ? toAbilitySlots(own) : null;
  };
  let abilities = slotsOf(id);
  if (abilities === null) {
    warnings.push({ code: 'abilities-inherited', scope: 'pokemon', subject: b.pokemon.identifier });
    abilities = slotsOf(inheritAbilitiesFrom) ?? { primary: null, secondary: null, hidden: null };
  }
  const types = toTypes(must(rows.types, id, 'types'), typeSlug);
  const stats = toStats(must(rows.stats, id, 'stats'), b.pokemon.identifier);
  return {
    types,
    pastTypes: foldPast(types, rows.typesPast.get(id) ?? [], applyPastTypes(typeSlug)).map((s) => ({
      untilGen: s.untilGen,
      types: s.value,
    })),
    stats,
    pastStats: foldPast(stats, rows.statsPast.get(id) ?? [], applyPastStats).map((s) => ({
      untilGen: s.untilGen,
      stats: s.value,
    })),
    abilities,
    pastAbilities: foldPast(abilities, rows.abilitiesPast.get(id) ?? [], applyPastAbilities).map(
      (s) => ({ untilGen: s.untilGen, abilities: s.value }),
    ),
  };
}

/**
 * Resolves `evolvesFromPokemonId`: the curated override (`overrides/evolutions.ts`), else the
 * pre-evolution species' form with the same regional token, else its default form. Overrides
 * apply only to Pokémon present in the input; the committed-data tests check every key.
 */
function resolvePreEvolutions(bases: readonly Base[]): Map<number, number | null> {
  const idBySlug = new Map(bases.map((b) => [b.pokemon.identifier, b.pokemon.id]));
  const eligibleBySpecies = groupBy(
    bases.filter((b) => !isBattleKind(b.kind)),
    (b) => b.species.id,
  );
  const result = new Map<number, number | null>();
  for (const b of bases) {
    const slug = b.pokemon.identifier;
    const override = PRE_EVOLUTION_FORMS[slug];
    const preSpeciesId = b.species.evolves_from_species_id;
    if (override !== undefined) {
      result.set(
        b.pokemon.id,
        override === null ? null : must(idBySlug, override, 'pre-evolution'),
      );
      continue;
    }
    if (preSpeciesId === null) {
      result.set(b.pokemon.id, null);
      continue;
    }
    const candidates = eligibleBySpecies.get(preSpeciesId) ?? [];
    const preSpeciesSlug = candidates[0]?.species.identifier;
    const found =
      preSpeciesSlug === undefined
        ? null
        : findPreEvolutionForm(
            slug,
            b.species.identifier,
            preSpeciesSlug,
            candidates.map((c) => ({
              id: c.pokemon.id,
              slug: c.pokemon.identifier,
              isDefault: c.pokemon.is_default,
            })),
          );
    // `null` only when the pre-evolution species has no emitted forms (partial fixtures);
    // the invariants reject it for the real data.
    result.set(b.pokemon.id, found?.id ?? null);
  }
  return result;
}

/** Groups battle-only forms under their base Pokémon, sorted by id. */
function groupBattleForms(
  bases: readonly Base[],
  baseFormOf: ReadonlyMap<number, number>,
  battleItemOf: ReadonlyMap<number, number | null>,
  gameOrderOf: (versionGroupId: number) => number,
): Map<number, BattleForm[]> {
  const byBase = new Map<number, BattleForm[]>();
  for (const b of [...bases].sort((x, y) => x.pokemon.id - y.pokemon.id)) {
    if (!isBattleKind(b.kind)) continue;
    const baseId = must(baseFormOf, b.pokemon.id, 'battle form base');
    const list = byBase.get(baseId) ?? [];
    list.push({
      pokemonId: b.pokemon.id,
      kind: b.kind,
      itemId: battleItemOf.get(b.pokemon.id) ?? null,
      introducedOrder: gameOrderOf(b.form.introduced_in_version_group_id),
    });
    byBase.set(baseId, list);
  }
  return byBase;
}

/** Item id → the battle form it unlocks; the lowest form id wins for shared stones. */
function formForItems(battleItemOf: ReadonlyMap<number, number | null>): Map<number, number> {
  const formForItem = new Map<number, number>();
  for (const [pokemonId, itemId] of [...battleItemOf].sort(([a], [b]) => a - b)) {
    if (itemId !== null && !formForItem.has(itemId)) formForItem.set(itemId, pokemonId);
  }
  return formForItem;
}

export function buildPokemon(t: Tables, ctx: PokemonContext): PokemonBuild {
  const warnings: EtlWarning[] = [];
  const bases = collectBases(t);
  const baseFormOf = resolveBattleBases(bases);
  const preEvolutionOf = resolvePreEvolutions(bases);
  const battleItemOf = resolveBattleItems(t, bases, warnings);
  const battleForms = groupBattleForms(bases, baseFormOf, battleItemOf, ctx.gameOrderOf);
  const rows = groupPokemonRows(t);
  const speciesNames = englishMap(
    t.pokemon_species_names,
    (r) => r.pokemon_species_id,
    (r) => r.name,
  );
  const formNames = englishMap(
    t.pokemon_form_names,
    (r) => r.pokemon_form_id,
    (r) => ({ form: r.form_name, pokemon: r.pokemon_name }),
  );
  const colors = new Map(t.pokemon_colors.map((c) => [c.id, c.identifier]));
  const evolvesTo = groupBy(
    t.pokemon_species.filter((s) => s.evolves_from_species_id !== null),
    (s) => s.evolves_from_species_id,
  );
  const defaultBySpecies = new Map(
    bases.filter((b) => b.pokemon.is_default).map((b) => [b.species.id, b]),
  );

  const entries = bases.map((b): PokemonEntry => {
    const { pokemon, species, form, kind } = b;
    const speciesName = must(speciesNames, species.id, 'species name') ?? species.identifier;
    const defaultBase = must(defaultBySpecies, species.id, 'default form');
    const baseFormId = baseFormOf.get(pokemon.id) ?? null;
    return {
      id: pokemon.id,
      slug: pokemon.identifier,
      speciesId: species.id,
      speciesSlug: species.identifier,
      name: speciesName,
      ...formNaming(b, speciesName, formNames),
      showdownName: showdownName({
        slug: pokemon.identifier,
        speciesSlug: species.identifier,
        speciesName,
        isDefault: pokemon.is_default,
        defaultSlug: defaultBase.pokemon.identifier,
      }),
      nationalDex: species.id,
      generation: species.generation_id,
      formKind: kind,
      isDefault: pokemon.is_default,
      battleOnly: isBattleKind(kind),
      introducedOrder: ctx.gameOrderOf(form.introduced_in_version_group_id),
      ...battleData(b, rows, ctx.typeSlug, baseFormId ?? defaultBase.pokemon.id, warnings),
      battleForms: battleForms.get(pokemon.id) ?? [],
      baseFormId,
      isLegendary: species.is_legendary,
      isMythical: species.is_mythical,
      isBaby: species.is_baby,
      genderRate: species.gender_rate,
      evolvesFrom: species.evolves_from_species_id,
      evolvesFromPokemonId: preEvolutionOf.get(pokemon.id) ?? null,
      evolvesTo: uniqueSorted((evolvesTo.get(species.id) ?? []).map((s) => s.id)),
      evolutionChainId: species.evolution_chain_id,
      heightDm: pokemon.height,
      weightHg: pokemon.weight,
      color: must(colors, species.color_id, 'color'),
    };
  });

  const formOrder = new Map(bases.map((b) => [b.pokemon.id, b.form.form_order]));
  entries.sort(
    (a, b) =>
      a.speciesId - b.speciesId ||
      Number(b.isDefault) - Number(a.isDefault) ||
      (formOrder.get(a.id) ?? 0) - (formOrder.get(b.id) ?? 0) ||
      a.id - b.id,
  );
  const generationOf = new Map(
    bases.map((b) => [
      b.pokemon.id,
      ctx.generationOfVersionGroup(b.form.introduced_in_version_group_id),
    ]),
  );
  return { entries, formForItem: formForItems(battleItemOf), generationOf, warnings };
}
