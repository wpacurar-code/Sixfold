/**
 * Recently used palette entries (commands and Pokémon), newest first, persisted to
 * localStorage. Reading never throws: unreadable JSON, unknown shapes and invalid entries are
 * dropped rather than surfaced.
 */
import { z } from 'zod';

export const RECENTS_STORAGE_KEY = 'sixfold:palette-recents';
export const MAX_RECENTS = 5;

const RecentSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('command'), id: z.string().min(1).max(200) }),
  z.object({ kind: z.literal('pokemon'), id: z.number().int().positive() }),
]);

export type Recent = z.infer<typeof RecentSchema>;

/** Lenient envelope: the list is validated entry by entry, so one bad entry costs only itself. */
const RecentsFileSchema = z.object({ version: z.literal(1), items: z.array(z.unknown()) });

const sameRecent = (a: Recent, b: Recent) => a.kind === b.kind && a.id === b.id;

/** Valid, de-duplicated entries from any stored value (newest first, at most `MAX_RECENTS`). */
export function parseRecents(raw: string | null): Recent[] {
  if (raw === null) return [];
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return [];
  }
  const file = RecentsFileSchema.safeParse(json);
  if (!file.success) return [];
  const recents: Recent[] = [];
  for (const item of file.data.items) {
    const parsed = RecentSchema.safeParse(item);
    if (parsed.success && !recents.some((r) => sameRecent(r, parsed.data))) {
      recents.push(parsed.data);
    }
  }
  return recents.slice(0, MAX_RECENTS);
}

export function serializeRecents(recents: readonly Recent[]): string {
  return JSON.stringify({ version: 1, items: recents.slice(0, MAX_RECENTS) });
}

/** Move (or add) `entry` to the front, keeping at most `MAX_RECENTS`. */
export function pushRecent(recents: readonly Recent[], entry: Recent): Recent[] {
  return [entry, ...recents.filter((r) => !sameRecent(r, entry))].slice(0, MAX_RECENTS);
}

type RecentsStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): RecentsStorage | null {
  try {
    return globalThis.localStorage;
  } catch {
    // Access itself can throw (sandboxed iframes, some privacy modes).
    return null;
  }
}

export function loadRecents(storage: RecentsStorage | null = defaultStorage()): Recent[] {
  try {
    return parseRecents(storage?.getItem(RECENTS_STORAGE_KEY) ?? null);
  } catch {
    return [];
  }
}

/** Record a use and persist it. Returns the new list; storage failures are ignored. */
export function recordRecent(
  entry: Recent,
  storage: RecentsStorage | null = defaultStorage(),
): Recent[] {
  const next = pushRecent(loadRecents(storage), entry);
  try {
    storage?.setItem(RECENTS_STORAGE_KEY, serializeRecents(next));
  } catch {
    // Quota or privacy mode: recents are a convenience, not data worth warning about.
  }
  return next;
}
