/**
 * type-chart.json: the 18 battle types, current matchups (non-neutral cells only) and
 * historical overrides from `type_efficacy_past`.
 */
import {
  TYPE_SLUGS,
  TypeChartFileSchema,
  TypeSlugSchema,
  type DamageFactor,
  type TypeChartFile,
  type TypeSlug,
} from '../../../src/data/schema.ts';
import { BATTLE_TYPE_MAX_ID, ENGLISH } from '../config.ts';
import type { Tables } from '../tables.ts';
import { must } from '../util.ts';

/** Resolves an upstream type id to a battle-type slug (throws for Stellar/unknown/shadow). */
export type TypeSlugOf = (typeId: number) => TypeSlug;

export function typeSlugResolver(t: Tables): TypeSlugOf {
  const slugs = new Map<number, TypeSlug>();
  for (const type of t.types) {
    if (type.id <= BATTLE_TYPE_MAX_ID) slugs.set(type.id, TypeSlugSchema.parse(type.identifier));
  }
  return (typeId) => must(slugs, typeId, 'battle type');
}

const FACTORS: Readonly<Record<number, DamageFactor>> = { 0: 0, 50: 0.5, 100: 1, 200: 2 };

/** Upstream factors are percentages (0/50/100/200). */
export function toDamageFactor(percent: number): DamageFactor {
  const factor = FACTORS[percent];
  if (factor === undefined) throw new Error(`Unexpected damage factor ${String(percent)}`);
  return factor;
}

const typeIndex = (slug: TypeSlug) => TYPE_SLUGS.indexOf(slug);

export function buildTypeChart(
  t: Tables,
  typeSlug: TypeSlugOf,
): Omit<TypeChartFile, 'schemaVersion'> {
  const isBattleType = (id: number) => id <= BATTLE_TYPE_MAX_ID;
  const names = new Map(
    t.type_names.filter((r) => r.local_language_id === ENGLISH).map((r) => [r.type_id, r.name]),
  );
  const battleTypes = t.types
    .filter((type) => isBattleType(type.id))
    .map((type) => ({
      slug: typeSlug(type.id),
      name: must(names, type.id, 'type name'),
      generation: type.generation_id,
    }))
    .sort((a, b) => typeIndex(a.slug) - typeIndex(b.slug));

  const matrix = new Map<TypeSlug, Partial<Record<TypeSlug, DamageFactor>>>(
    TYPE_SLUGS.map((slug) => [slug, {}]),
  );
  const cells = t.type_efficacy
    .filter((r) => isBattleType(r.damage_type_id) && isBattleType(r.target_type_id))
    .map((r) => ({
      attacker: typeSlug(r.damage_type_id),
      defender: typeSlug(r.target_type_id),
      factor: toDamageFactor(r.damage_factor),
    }))
    .sort(
      (a, b) =>
        typeIndex(a.attacker) - typeIndex(b.attacker) ||
        typeIndex(a.defender) - typeIndex(b.defender),
    );
  for (const cell of cells) {
    const row = matrix.get(cell.attacker);
    if (row && cell.factor !== 1) row[cell.defender] = cell.factor;
  }
  // Every attacker key is present (possibly empty); the schema parse proves it to the compiler.
  const current = TypeChartFileSchema.shape.current.parse(Object.fromEntries(matrix));

  const past = t.type_efficacy_past
    .map((r) => ({
      untilGen: r.generation_id,
      attacker: typeSlug(r.damage_type_id),
      defender: typeSlug(r.target_type_id),
      factor: toDamageFactor(r.damage_factor),
    }))
    .sort(
      (a, b) =>
        a.untilGen - b.untilGen ||
        typeIndex(a.attacker) - typeIndex(b.attacker) ||
        typeIndex(a.defender) - typeIndex(b.defender),
    );

  return { types: battleTypes, current, past };
}
