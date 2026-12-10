import type { GameContext } from '@/domain/context';
import type { Team, TeamMember } from '@/domain/team/model';
import { notImplemented } from '@/lib/invariant';

export type IssueField =
  | 'pokemon'
  | 'level'
  | 'ability'
  | 'item'
  | 'nature'
  | 'evs'
  | 'ivs'
  | 'moves'
  | 'teraType'
  | 'battleForm'
  | 'team';

export interface Issue {
  readonly field: IssueField;
  /** Stable machine code, e.g. `ev-total-exceeded`, `move-not-learnable`. */
  readonly code: string;
  readonly message: string;
  readonly severity: 'error' | 'warning';
  /** Move slot / stat index the issue refers to, when applicable. */
  readonly index?: number;
}

/** Legality and sanity checks for one member in the game's context. */
export function validateMember(_member: TeamMember, _ctx: GameContext): Issue[] {
  return notImplemented('validateMember');
}

/** Member issues plus team-level ones (size, duplicate species → warning, duplicate items in Gen 3+ → warning). */
export function validateTeam(_team: Team, _ctx: GameContext): Issue[] {
  return notImplemented('validateTeam');
}
