import type { PokemonEntry, TypeSlug, Types } from '@/data/schema';
import { defenseMultiplier } from '@/domain/analysis/matchups';
import type { GameContext } from '@/domain/context';
import { resolvePokemon } from '@/domain/game/resolve';
import { battlingEntry } from '@/domain/team/battle-form';
import type { TeamMember } from '@/domain/team/model';
import { typesInGen } from '@/domain/types/effectiveness';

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

export interface DefensiveProfileOptions {
  /** Minimum number of weak members for a shared weakness (default 3). */
  readonly threshold?: number;
}

/** What a member defends with: its battling form's types and its effective ability. */
export interface Defender {
  readonly types: Types;
  readonly abilityId: number | null;
}

/** Mega/Primal forms replace the ability; Gigantamax and other battle forms keep it. */
const replacesAbility = (entry: PokemonEntry) =>
  entry.formKind === 'mega' || entry.formKind === 'primal';

/**
 * The member as a defender: the battle form's types when a legal battle form is set (Mega,
 * Primal, Gigantamax), else the base form's types as of the game. Tera is ignored here: a team
 * sheet shows typings before anyone Terastallizes.
 */
export function defenderOf(member: TeamMember, ctx: GameContext): Defender | null {
  const entry = battlingEntry(member, ctx);
  if (!entry) return null;
  const resolved = resolvePokemon(entry, ctx.game);
  const abilityId = replacesAbility(entry)
    ? (resolved.abilities.primary ?? member.abilityId)
    : member.abilityId;
  return { types: resolved.types, abilityId };
}

/**
 * Team weaknesses per attacking type, with ability modifiers (when the game has abilities):
 * Levitate, Flash Fire, Water/Volt Absorb, Lightning Rod, Storm Drain, Motor Drive, Sap Sipper,
 * Dry Skin, Thick Fat, Heatproof, Purifying Salt, Earth Eater, Well-Baked Body, Wonder Guard.
 * Unknown pokemon count as neutral.
 */
export function defensiveProfile(
  members: readonly TeamMember[],
  ctx: GameContext,
  options: DefensiveProfileOptions = {},
): DefensiveProfile {
  const threshold = options.threshold ?? 3;
  const defenders = members.map((m) => defenderOf(m, ctx));
  const rows = typesInGen(ctx.data.typeChart, ctx.game.generation).map((attacker): DefensiveRow => {
    const perMember = defenders.map((d) =>
      d ? defenseMultiplier(attacker, d.types, d.abilityId, ctx) : 1,
    );
    return {
      attacker,
      perMember,
      weak: perMember.filter((x) => x > 1).length,
      resist: perMember.filter((x) => x > 0 && x < 1).length,
      immune: perMember.filter((x) => x === 0).length,
    };
  });
  const sharedWeaknesses = rows
    .filter((row) => row.weak >= threshold && row.weak > row.resist + row.immune)
    .map((row) => row.attacker);
  return { rows, sharedWeaknesses };
}
