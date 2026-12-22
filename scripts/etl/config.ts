/**
 * Static configuration of the ETL: filesystem locations, upstream source pinning and the
 * handful of PokeAPI constants the transforms rely on.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { z } from 'zod';

export const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..');
export const OUTPUT_DIR = path.join(REPO_ROOT, 'public', 'data');
export const SOURCE_LOCK_PATH = path.join(import.meta.dirname, 'source.lock.json');
export const CACHE_ROOT = path.join(REPO_ROOT, '.cache', 'pokeapi');

/** `local_language_id` / `language_id` of English in every PokeAPI `*_names` / `*_prose` table. */
export const ENGLISH = 9;

/** Shadow moves (spin-off only, never emitted) live at ids >= 10000 and use the `shadow` type 10002. */
export const SHADOW_MOVE_MIN_ID = 10000;

/** Upstream ids of the 18 battle types (1–18); 19 is Stellar, 10001/10002 are unknown/shadow. */
export const BATTLE_TYPE_MAX_ID = 18;

export const SourceLockSchema = z.object({
  repo: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  sha: z.string().regex(/^[0-9a-f]{40}$/),
  committedAt: z.iso.datetime(),
});
export type SourceLock = z.infer<typeof SourceLockSchema>;

export async function readSourceLock(file = SOURCE_LOCK_PATH): Promise<SourceLock> {
  return SourceLockSchema.parse(JSON.parse(await readFile(file, 'utf8')));
}

/** Raw URL of one canonical CSV table at the pinned commit. */
export function tableUrl(lock: SourceLock, table: string): string {
  return `https://raw.githubusercontent.com/${lock.repo}/${lock.sha}/data/v2/csv/${table}.csv`;
}
