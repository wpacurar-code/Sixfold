import type { StatTuple } from '@/data/schema';
import type { GameContext } from '@/domain/context';
import type { TeamMember } from '@/domain/team/model';
import { notImplemented } from '@/lib/invariant';

export type Role =
  | 'physical-sweeper'
  | 'special-sweeper'
  | 'mixed-attacker'
  | 'physical-wall'
  | 'special-wall'
  | 'tank'
  | 'speedster'
  | 'support';

export interface TeamSummary {
  /** Average resolved base stats across members. */
  readonly averageBase: StatTuple;
  readonly averageBst: number;
  readonly roles: readonly { readonly memberUid: string; readonly role: Role }[];
  /** Short human-readable insights, most important first, e.g. "3 members are weak to Ground". */
  readonly insights: readonly { readonly tone: 'good' | 'warn' | 'bad'; readonly text: string }[];
}

export function teamSummary(_members: readonly TeamMember[], _ctx: GameContext): TeamSummary {
  return notImplemented('teamSummary');
}
