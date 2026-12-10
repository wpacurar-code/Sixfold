import type { TypeSlug } from '@/data/schema';
import type { GameContext } from '@/domain/context';
import type { TeamMember } from '@/domain/team/model';
import { notImplemented } from '@/lib/invariant';

export interface CoverageCell {
  readonly defender: TypeSlug;
  /** Best multiplier any damaging move on the team achieves against a pure `defender`. */
  readonly best: number;
  readonly by: readonly { readonly memberUid: string; readonly moveId: number }[];
}

export interface OffensiveCoverage {
  readonly cells: readonly CoverageCell[];
  /** Defending types nothing hits super-effectively. */
  readonly uncovered: readonly TypeSlug[];
}

/** Coverage from the members' damaging moves (status moves ignored). */
export function offensiveCoverage(
  _members: readonly TeamMember[],
  _ctx: GameContext,
): OffensiveCoverage {
  return notImplemented('offensiveCoverage');
}
