import type { Dataset, GameContext } from '@/domain/context';
import type { TeamMember } from '@/domain/team/model';
import { notImplemented } from '@/lib/invariant';

/** Pokémon Showdown's id normalisation: lowercase, strip everything but a–z and 0–9. */
export function toID(_text: string): string {
  return notImplemented('toID');
}

export interface ParseResult {
  /** Members without `uid`s — the caller assigns them. */
  readonly members: readonly Omit<TeamMember, 'uid'>[];
  /** Human-readable warnings for unrecognised species/moves/items (those lines are skipped). */
  readonly warnings: readonly string[];
}

/** Parses Showdown "export" text (up to 6 sets). Never throws on user input. */
export function parseShowdown(_text: string, _ctx: GameContext): ParseResult {
  return notImplemented('parseShowdown');
}

/** Serialises members in canonical Showdown export format. */
export function serializeShowdown(
  _members: readonly TeamMember[],
  _data: Dataset,
  _ctx?: GameContext,
): string {
  return notImplemented('serializeShowdown');
}
