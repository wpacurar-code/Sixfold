import type { GameContext } from '@/domain/context';
import type { Team, TeamMember } from '@/domain/team/model';
import { notImplemented } from '@/lib/invariant';

export interface CreateTeamInput {
  readonly id: string;
  readonly name: string;
  readonly game: string;
  /** ISO timestamp. */
  readonly now: string;
}

export function createTeam(_input: CreateTeamInput): Team {
  return notImplemented('createTeam');
}

/**
 * A sensible default member: level 50 (100 in Gen 1/2), first ability, neutral spread
 * (IV 31 / DV 15, EV 0), no nature/item, first four level-up moves learnt at or below the level
 * (most recent first), tera type = primary type in games with Tera.
 */
export function createMember(_pokemonId: number, _uid: string, _ctx: GameContext): TeamMember {
  return notImplemented('createMember');
}
