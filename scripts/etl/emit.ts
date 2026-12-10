/**
 * Writes the dataset into `public/data` as content-hashed JSON files plus `manifest.json`.
 *
 * Determinism: objects are serialised in the key order produced by the (schema-validated)
 * transforms, arrays are pre-sorted, and no timestamps are written except the pinned upstream
 * commit date. The manifest is written last so a reader never sees it reference a missing
 * file; stale hashed files are removed afterwards.
 */
import { createHash } from 'node:crypto';
import { mkdir, readdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { DATA_SCHEMA_VERSION, ManifestSchema, type Manifest } from '../../src/data/schema.ts';
import type { SourceLock } from './config.ts';
import { validated, type Dataset } from './dataset.ts';

const SHARD_DIR = 'vg';
const HASHED_FILE = /^[a-z0-9-]+\.[0-9a-f]{8}\.json$/;

export function serialize(data: unknown): string {
  return JSON.stringify(data);
}

/** First 8 hex chars of the SHA-256 of the file content. */
export function contentHash(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 8);
}

export interface OutputFile {
  /** Path relative to the output directory, POSIX separators. */
  readonly path: string;
  readonly content: string;
}

export interface EmitPlan {
  readonly manifest: Manifest;
  readonly files: readonly OutputFile[];
}

function hashed(dir: string | null, name: string, data: unknown): OutputFile {
  const content = serialize(data);
  const file = `${name}.${contentHash(content)}.json`;
  return { path: dir === null ? file : `${dir}/${file}`, content };
}

/** Computes every file and the manifest without touching the filesystem. */
export function planEmit(dataset: Dataset, source: SourceLock): EmitPlan {
  const files = {
    games: hashed(null, 'games', dataset.games),
    pokemon: hashed(null, 'pokemon', dataset.pokemon),
    moves: hashed(null, 'moves', dataset.moves),
    abilities: hashed(null, 'abilities', dataset.abilities),
    items: hashed(null, 'items', dataset.items),
    typeChart: hashed(null, 'type-chart', dataset.typeChart),
    speciesText: hashed(null, 'species-text', dataset.speciesText),
  };
  const shards = dataset.shards.map(
    (shard) => [shard.game, hashed(SHARD_DIR, shard.game, shard)] as const,
  );
  const manifest = validated(
    ManifestSchema,
    {
      schemaVersion: DATA_SCHEMA_VERSION,
      source: { repo: source.repo, sha: source.sha, committedAt: source.committedAt },
      files: Object.fromEntries(Object.entries(files).map(([key, file]) => [key, file.path])),
      shards: Object.fromEntries(shards.map(([slug, file]) => [slug, file.path])),
    },
    'manifest',
  );
  return { manifest, files: [...Object.values(files), ...shards.map(([, file]) => file)] };
}

async function removeStale(dir: string, keep: ReadonlySet<string>): Promise<string[]> {
  const removed: string[] = [];
  for (const name of await readdir(dir)) {
    if (HASHED_FILE.test(name) && !keep.has(name)) {
      await unlink(path.join(dir, name));
      removed.push(name);
    }
  }
  return removed;
}

export interface EmitResult extends EmitPlan {
  readonly removed: readonly string[];
  readonly manifestContent: string;
}

/** Writes all files, then the manifest, then deletes hashed files no longer referenced. */
export async function emitDataset(
  dataset: Dataset,
  outDir: string,
  source: SourceLock,
): Promise<EmitResult> {
  const plan = planEmit(dataset, source);
  await mkdir(path.join(outDir, SHARD_DIR), { recursive: true });
  for (const file of plan.files) {
    await writeFile(path.join(outDir, ...file.path.split('/')), file.content, 'utf8');
  }
  const manifestContent = `${JSON.stringify(plan.manifest, null, 2)}\n`;
  await writeFile(path.join(outDir, 'manifest.json'), manifestContent, 'utf8');

  const names = (dir: string | null) =>
    new Set(
      plan.files
        .filter((f) => (dir === null ? !f.path.includes('/') : f.path.startsWith(`${dir}/`)))
        .map((f) => path.posix.basename(f.path)),
    );
  const removed = [
    ...(await removeStale(outDir, names(null))),
    ...(await removeStale(path.join(outDir, SHARD_DIR), names(SHARD_DIR))).map(
      (name) => `${SHARD_DIR}/${name}`,
    ),
  ];
  return { ...plan, removed, manifestContent };
}
