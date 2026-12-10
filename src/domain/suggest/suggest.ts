import type { GameContext } from '@/domain/context';
import type { PokemonEntry } from '@/data/schema';
import type { TeamMember } from '@/domain/team/model';
import { notImplemented } from '@/lib/invariant';

export type Reason =
  | { readonly kind: 'resists'; readonly type: string; readonly count: number }
  | { readonly kind: 'immune'; readonly type: string }
  | { readonly kind: 'covers'; readonly type: string }
  | { readonly kind: 'stats'; readonly text: string };

export interface Suggestion {
  readonly pokemonId: number;
  readonly score: number;
  readonly reasons: readonly Reason[];
}

export interface SuggestOptions {
  /** Candidate pool (already filtered by the UI); defaults to the full game pool. */
  readonly candidates?: readonly PokemonEntry[];
  readonly limit?: number;
  /** Exclude legendaries/mythicals (default false). */
  readonly excludeRestricted?: boolean;
}

/**
 * Ranks candidates by how well they patch the team's shared weaknesses and coverage gaps,
 * with a small bonus for fully evolved / higher BST. Deterministic: ties break by pokemon id.
 */
export function suggest(
  _members: readonly TeamMember[],
  _ctx: GameContext,
  _opts?: SuggestOptions,
): Suggestion[] {
  return notImplemented('suggest');
}
