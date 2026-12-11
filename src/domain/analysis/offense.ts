import type { Move, TypeSlug } from '@/data/schema';
import type { GameContext } from '@/domain/context';
import { preSplitCategory, resolveMove, type ResolvedMove } from '@/domain/game/resolve';
import { HIDDEN_POWER_SLUG, hasHiddenPower, hiddenPowerType } from '@/domain/stats/calc';
import type { TeamMember } from '@/domain/team/model';
import { matchup, typesInGen } from '@/domain/types/effectiveness';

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

interface Attack {
  readonly memberUid: string;
  readonly move: ResolvedMove;
}

/**
 * A move as one member uses it in the game: `resolveMove`, plus Hidden Power's type from the
 * member's IVs (Gen 2–7; before the physical/special split its category follows that type).
 * Use it wherever a member's move type is shown or analysed.
 */
export function resolveMemberMove(
  move: Move,
  member: Pick<TeamMember, 'ivs'>,
  ctx: GameContext,
): ResolvedMove {
  const resolved = resolveMove(move, ctx.game);
  if (move.slug !== HIDDEN_POWER_SLUG || !hasHiddenPower(ctx.game)) return resolved;
  const type = hiddenPowerType(member.ivs, ctx.game.features.statSystem);
  const category =
    resolved.category === 'status' || ctx.game.features.physSpecSplit
      ? resolved.category
      : preSplitCategory(type);
  return { ...resolved, type, category };
}

/** Damaging moves (variable-power ones included) of every member, resolved for the game. */
export function damagingMoves(members: readonly TeamMember[], ctx: GameContext): Attack[] {
  const attacks: Attack[] = [];
  for (const member of members) {
    const seen = new Set<number>();
    for (const moveId of member.moves) {
      const move = moveId === null || seen.has(moveId) ? undefined : ctx.data.moves.get(moveId);
      if (!move) continue;
      seen.add(move.id);
      const resolved = resolveMemberMove(move, member, ctx);
      if (resolved.category !== 'status') attacks.push({ memberUid: member.uid, move: resolved });
    }
  }
  return attacks;
}

/**
 * Coverage from the members' damaging moves (status moves ignored) against each single type
 * of the game's generation, by move type only (no special cases such as Freeze-Dry). `best` is
 * 0 when the team has no damaging move.
 */
export function offensiveCoverage(
  members: readonly TeamMember[],
  ctx: GameContext,
): OffensiveCoverage {
  const { typeChart } = ctx.data;
  const gen = ctx.game.generation;
  const attacks = damagingMoves(members, ctx);
  const cells = typesInGen(typeChart, gen).map((defender): CoverageCell => {
    const scored = attacks.map((a) => ({
      a,
      factor: matchup(typeChart, gen, a.move.type, defender),
    }));
    const best = Math.max(0, ...scored.map((s) => s.factor));
    const by = scored
      .filter((s) => s.factor === best && best > 0)
      .map(({ a }) => ({ memberUid: a.memberUid, moveId: a.move.move.id }));
    return { defender, best, by };
  });
  return { cells, uncovered: cells.filter((c) => c.best < 2).map((c) => c.defender) };
}
