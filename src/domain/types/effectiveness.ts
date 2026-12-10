import { TYPE_SLUGS, type DamageFactor, type TypeChartFile, type TypeSlug } from '@/data/schema';

const typeGeneration = (chart: TypeChartFile, type: TypeSlug): number | undefined =>
  chart.types.find((t) => t.slug === type)?.generation;

const existsInGen = (chart: TypeChartFile, type: TypeSlug, gen: number): boolean => {
  const introduced = typeGeneration(chart, type);
  return introduced !== undefined && introduced <= gen;
};

/**
 * Types that exist in generation `gen` (no Steel/Dark in Gen 1, no Fairy before Gen 6), in the
 * canonical display order.
 */
export function typesInGen(chart: TypeChartFile, gen: number): TypeSlug[] {
  return TYPE_SLUGS.filter((type) => existsInGen(chart, type, gen));
}

/**
 * Single-type matchup in generation `gen`, applying `chart.past` overrides: a past row holds the
 * factor that applied up to and including its `untilGen`, so the row with the smallest
 * `untilGen ≥ gen` wins. Matchups involving a type that does not exist yet are neutral.
 */
export function matchup(
  chart: TypeChartFile,
  gen: number,
  attacker: TypeSlug,
  defender: TypeSlug,
): DamageFactor {
  if (!existsInGen(chart, attacker, gen) || !existsInGen(chart, defender, gen)) return 1;
  let override: { untilGen: number; factor: DamageFactor } | undefined;
  for (const row of chart.past) {
    if (row.attacker !== attacker || row.defender !== defender || row.untilGen < gen) continue;
    if (!override || row.untilGen < override.untilGen) override = row;
  }
  return override?.factor ?? chart.current[attacker][defender] ?? 1;
}

/** Product of matchups against every defending type: one of 0, 0.25, 0.5, 1, 2, 4. */
export function effectiveness(
  chart: TypeChartFile,
  gen: number,
  attacker: TypeSlug,
  defenders: readonly TypeSlug[],
): number {
  return defenders.reduce(
    (product, defender) => product * matchup(chart, gen, attacker, defender),
    1,
  );
}

/** Display name of a type ("Fire"), falling back to a capitalised slug. */
export function typeName(chart: TypeChartFile, type: TypeSlug | 'stellar'): string {
  const name = chart.types.find((t) => t.slug === type)?.name;
  return name ?? type.charAt(0).toUpperCase() + type.slice(1);
}
