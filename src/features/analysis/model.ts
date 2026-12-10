/**
 * View-model helpers shared by the analysis page and the team card. Pure functions over the
 * domain layer; React-free so they are unit-testable.
 */
import type { PokemonEntry, StatTuple, TypeSlug, TypeChartFile } from '@/data/schema';
import {
  battlingEntry,
  calcStats,
  getNature,
  resolvePokemon,
  type GameContext,
  type Reason,
  type Role,
  type TeamMember,
} from '@/domain';

/** Nickname when set, else the Pokémon's display name (e.g. "Alolan Raichu"). */
export function memberName(member: TeamMember, ctx: GameContext): string {
  const nickname = member.nickname?.trim() ?? '';
  if (nickname !== '') return nickname;
  return ctx.data.pokemon.get(member.pokemonId)?.displayName ?? `Pokémon #${member.pokemonId}`;
}

/** The entry that battles (legal Mega / Gigantamax form, else the member itself). */
export function battlerOf(member: TeamMember, ctx: GameContext): PokemonEntry | undefined {
  return battlingEntry(member, ctx);
}

/** Final stats of the battling form in the game's stat system; `null` for unknown Pokémon. */
export function finalStats(member: TeamMember, ctx: GameContext): StatTuple | null {
  const entry = battlerOf(member, ctx);
  if (!entry) return null;
  const base = resolvePokemon(entry, ctx.game).stats;
  return calcStats(base, member, ctx.game.features.statSystem);
}

export interface SpeedTier {
  readonly member: TeamMember;
  readonly name: string;
  /** Sprite id: the battling form's id. */
  readonly spriteId: number;
  readonly speed: number;
  /** Nature effect on Speed, when the game has natures. */
  readonly nature: 'up' | 'down' | null;
}

/** Members by final Speed, fastest first (ties keep team order). Unknown Pokémon are skipped. */
export function speedTiers(members: readonly TeamMember[], ctx: GameContext): SpeedTier[] {
  return members
    .flatMap((member): SpeedTier[] => {
      const entry = battlerOf(member, ctx);
      const stats = finalStats(member, ctx);
      if (!entry || !stats) return [];
      const nature =
        ctx.game.features.natures && member.nature !== null ? getNature(member.nature) : null;
      return [
        {
          member,
          name: memberName(member, ctx),
          spriteId: entry.id,
          speed: stats[5],
          nature: nature?.plus === 'spe' ? 'up' : nature?.minus === 'spe' ? 'down' : null,
        },
      ];
    })
    .toSorted((a, b) => b.speed - a.speed);
}

/** Type slug for a display name from the type chart ("Ground" → `ground`). */
export function typeSlugByName(chart: TypeChartFile, name: string): TypeSlug | undefined {
  return chart.types.find((t) => t.name === name)?.slug;
}

/** Chip text for a suggestion reason. */
export function reasonText(reason: Reason): string {
  switch (reason.kind) {
    case 'resists':
      return `Resists ${reason.type}`;
    case 'immune':
      return `Immune to ${reason.type}`;
    case 'covers':
      return `Covers ${reason.type}`;
    case 'stats':
      return reason.text;
  }
}

/** Short role labels for `Role` values. */
export const ROLE_LABELS: Readonly<Record<Role, string>> = {
  'physical-sweeper': 'Physical sweeper',
  'special-sweeper': 'Special sweeper',
  'mixed-attacker': 'Mixed attacker',
  'physical-wall': 'Physical wall',
  'special-wall': 'Special wall',
  tank: 'Tank',
  speedster: 'Speedster',
  support: 'Support',
};
