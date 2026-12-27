import type { TypeSlug } from '@/data/schema';
import { defenderOf } from '@/domain/analysis/defense';
import type { GameContext } from '@/domain/context';
import type { TeamMember } from '@/domain/team/model';
import { matchup, typesInGen } from '@/domain/types/effectiveness';

export interface CoverageCell {
  readonly defender: TypeSlug;
  /** Best multiplier any member's own type achieves against a pure `defender`. */
  readonly best: number;
  /** Members hitting `defender` super-effectively, with the types that do. */
  readonly by: readonly { readonly memberUid: string; readonly types: readonly TypeSlug[] }[];
}

export interface OffensiveCoverage {
  readonly cells: readonly CoverageCell[];
  /** Defending types nothing hits super-effectively. */
  readonly uncovered: readonly TypeSlug[];
}

/**
 * Coverage from the members' own types (the battling form's; moves and Tera are ignored) against
 * each single type of the game's generation. `best` is 0 for an empty team.
 */
export function offensiveCoverage(
  members: readonly TeamMember[],
  ctx: GameContext,
): OffensiveCoverage {
  const { typeChart } = ctx.data;
  const gen = ctx.game.generation;
  const attackers = members.map((m) => ({
    memberUid: m.uid,
    types: defenderOf(m, ctx)?.types ?? [],
  }));
  const cells = typesInGen(typeChart, gen).map((defender): CoverageCell => {
    const factor = (type: TypeSlug) => matchup(typeChart, gen, type, defender);
    const best = Math.max(0, ...attackers.flatMap((a) => a.types.map(factor)));
    const by = attackers
      .map((a) => ({ ...a, types: a.types.filter((t) => factor(t) >= 2) }))
      .filter((a) => a.types.length > 0);
    return { defender, best, by };
  });
  return { cells, uncovered: cells.filter((c) => c.best < 2).map((c) => c.defender) };
}
