import type { DamageFactor, TypeChartFile, TypeSlug } from '@/data/schema';
import { notImplemented } from '@/lib/invariant';

/** Types that exist in generation `gen` (no Steel/Dark in Gen 1, no Fairy before Gen 6). */
export function typesInGen(_chart: TypeChartFile, _gen: number): TypeSlug[] {
  return notImplemented('typesInGen');
}

/** Single-type matchup in generation `gen`, applying `chart.past` overrides. */
export function matchup(
  _chart: TypeChartFile,
  _gen: number,
  _attacker: TypeSlug,
  _defender: TypeSlug,
): DamageFactor {
  return notImplemented('matchup');
}

/** Product of matchups against every defending type: one of 0, 0.25, 0.5, 1, 2, 4. */
export function effectiveness(
  _chart: TypeChartFile,
  _gen: number,
  _attacker: TypeSlug,
  _defenders: readonly TypeSlug[],
): number {
  return notImplemented('effectiveness');
}
