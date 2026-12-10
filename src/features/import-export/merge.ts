import { MAX_TEAM_SIZE, type ParsedMember, type TeamMember } from '@/domain';

/** How imported sets combine with the current team. */
export type ImportMode = 'replace' | 'add';

export interface ImportPlan {
  /** The team's members after the import. */
  readonly members: readonly TeamMember[];
  /** How many parsed sets made it in. */
  readonly imported: number;
  /** Parsed sets that did not fit (the team holds six). */
  readonly dropped: number;
}

/**
 * Members after importing `parsed` into a team that currently has `current`: `replace` swaps
 * the whole team, `add` appends while there is room. Imported members get fresh uids.
 */
export function planImport(
  current: readonly TeamMember[],
  parsed: readonly ParsedMember[],
  mode: ImportMode,
  newUid: () => string = () => crypto.randomUUID(),
): ImportPlan {
  const kept = mode === 'replace' ? [] : current;
  const room = Math.max(0, MAX_TEAM_SIZE - kept.length);
  const incoming = parsed
    .slice(0, room)
    .map((member): TeamMember => ({ ...member, uid: newUid() }));
  return {
    members: [...kept, ...incoming],
    imported: incoming.length,
    dropped: parsed.length - incoming.length,
  };
}

/** Free slots left for `add` mode. */
export function roomFor(current: readonly TeamMember[]): number {
  return Math.max(0, MAX_TEAM_SIZE - current.length);
}
