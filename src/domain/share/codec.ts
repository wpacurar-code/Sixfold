import type { Team } from '@/domain/team/model';
import { notImplemented } from '@/lib/invariant';

export type ShareError =
  | { readonly kind: 'unsupported-version'; readonly version: string }
  | { readonly kind: 'malformed'; readonly detail: string };

export type Result<T, E> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

/** Shared payload: a team without local metadata (ids/timestamps are reassigned on import). */
export type SharedTeam = Pick<Team, 'name' | 'game' | 'members'>;

/** `v1.` + lz-string (URI-safe) of a compact tuple encoding. Deterministic. */
export function encodeShare(_team: SharedTeam): string {
  return notImplemented('encodeShare');
}

/** Inverse of `encodeShare`; validates with Zod; never throws. Member uids are regenerated as `m0`…`m5`. */
export function decodeShare(_payload: string): Result<SharedTeam, ShareError> {
  return notImplemented('decodeShare');
}
