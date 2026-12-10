import type { GameFeatures, StatTuple } from '@/data/schema';
import type { TeamMember } from '@/domain/team/model';
import { notImplemented } from '@/lib/invariant';

export type StatInput = Pick<TeamMember, 'level' | 'evs' | 'ivs' | 'nature'>;

/**
 * Final stats.
 * - `modern`: Gen 3+ formula with IVs/EVs/nature.
 * - `gen12`: DV (ivs interpreted as 0–15) + stat-experience formula (evs interpreted as
 *   0–252 EV-equivalents: statExp = ev² scaled — documented in the implementation).
 * - `simplified`: modern formula with IV 31, EV 0, neutral nature.
 */
export function calcStats(
  _base: StatTuple,
  _input: StatInput,
  _system: GameFeatures['statSystem'],
): StatTuple {
  return notImplemented('calcStats');
}
