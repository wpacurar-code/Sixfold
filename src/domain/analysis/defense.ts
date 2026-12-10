import type { TypeSlug } from '@/data/schema';
import type { GameContext } from '@/domain/context';
import type { TeamMember } from '@/domain/team/model';
import { notImplemented } from '@/lib/invariant';

export interface DefensiveRow {
  readonly attacker: TypeSlug;
  /** Multiplier per member (team order), with ability modifiers applied. */
  readonly perMember: readonly number[];
  readonly weak: number;
  readonly resist: number;
  readonly immune: number;
}

export interface DefensiveProfile {
  /** One row per attacking type that exists in the game's generation. */
  readonly rows: readonly DefensiveRow[];
  /** Attacking types that at least `threshold` (default 3) members are weak to and few resist. */
  readonly sharedWeaknesses: readonly TypeSlug[];
}

/**
 * Ability modifiers considered (when the game has abilities): Levitate, Flash Fire, Water/Volt
 * Absorb, Lightning Rod, Storm Drain, Motor Drive, Sap Sipper, Dry Skin, Thick Fat, Heatproof,
 * Purifying Salt, Earth Eater, Well-Baked Body, Wonder Guard.
 */
export function defensiveProfile(
  _members: readonly TeamMember[],
  _ctx: GameContext,
): DefensiveProfile {
  return notImplemented('defensiveProfile');
}
