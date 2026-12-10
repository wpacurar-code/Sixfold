/**
 * Network loaders for the static data files in `public/data`.
 *
 * Every file except `manifest.json` is content-hashed, so the manifest is the only request that
 * must bypass the HTTP cache; everything else can be cached forever by the browser.
 *
 * Validation policy
 * - The manifest is tiny and decides which files are fetched, so it is always fully validated.
 * - Data files are validated by the ETL before they are written (the build fails on bad data),
 *   and the app ships with the exact files it was built against. Re-parsing ~1.5 MB of JSON with
 *   Zod on every cold start would cost hundreds of milliseconds on a mid-range phone for no
 *   gain, so production only checks `schemaVersion` (which catches a stale cached app talking to
 *   newer data). Development and tests run the full parse, so a contract drift between the ETL
 *   and the app surfaces immediately where it is cheap to fix.
 */
import type { z } from 'zod';

import {
  DATA_SCHEMA_VERSION,
  GameShardSchema,
  ManifestSchema,
  type GameShard,
  type Manifest,
} from './schema';

export type DataLoadErrorKind =
  /** The request never produced a response (offline, DNS, CORS, aborted). */
  | 'network'
  /** The server answered with a non-2xx status. */
  | 'http'
  /** The body was not JSON. */
  | 'parse'
  /** The JSON did not match the data contract. */
  | 'schema'
  /** The manifest has no entry for the requested file. */
  | 'missing';

export interface DataLoadErrorOptions {
  kind: DataLoadErrorKind;
  url: string;
  status?: number;
  /** Zod issues for `schema` failures (first few only). */
  issues?: readonly z.core.$ZodIssue[];
  cause?: unknown;
}

/** Thrown by every loader. Carries enough detail for the error panel's "copy details". */
export class DataLoadError extends Error {
  override readonly name = 'DataLoadError';
  readonly kind: DataLoadErrorKind;
  readonly url: string;
  readonly status: number | undefined;
  readonly issues: readonly z.core.$ZodIssue[];

  constructor(message: string, options: DataLoadErrorOptions) {
    super(message, { cause: options.cause });
    this.kind = options.kind;
    this.url = options.url;
    this.status = options.status;
    this.issues = options.issues ?? [];
  }
}

export function isDataLoadError(error: unknown): error is DataLoadError {
  return error instanceof DataLoadError;
}

/** Absolute URL of a file under `/data/`, honouring Vite's `base`. */
export function dataUrl(path: string): string {
  return new URL(`${import.meta.env.BASE_URL}data/${path}`, location.href).href;
}

/**
 * Whether data files get a full Zod parse. Read at call time (not module load) so tests can
 * exercise the production path with `vi.stubEnv`.
 */
export function shouldValidateFully(): boolean {
  return import.meta.env.DEV || import.meta.env.MODE === 'test';
}

const MAX_REPORTED_ISSUES = 5;

async function fetchJson(url: string, init: RequestInit): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (cause) {
    throw new DataLoadError(`Could not reach ${url}`, { kind: 'network', url, cause });
  }
  if (!response.ok) {
    throw new DataLoadError(`Request for ${url} failed with HTTP ${response.status}`, {
      kind: 'http',
      url,
      status: response.status,
    });
  }
  try {
    return (await response.json()) as unknown;
  } catch (cause) {
    throw new DataLoadError(`${url} is not valid JSON`, { kind: 'parse', url, cause });
  }
}

function parseOrThrow<S extends z.ZodType>(schema: S, json: unknown, url: string): z.output<S> {
  const result = schema.safeParse(json);
  if (!result.success) {
    throw new DataLoadError(`${url} does not match the data contract`, {
      kind: 'schema',
      url,
      issues: result.error.issues.slice(0, MAX_REPORTED_ISSUES),
      cause: result.error,
    });
  }
  return result.data;
}

function readSchemaVersion(json: unknown): unknown {
  return typeof json === 'object' && json !== null && 'schemaVersion' in json
    ? json.schemaVersion
    : undefined;
}

export interface LoadOptions {
  signal?: AbortSignal;
}

/** Fetch and fully validate `/data/manifest.json`, bypassing the HTTP cache. */
export async function fetchManifest(options: LoadOptions = {}): Promise<Manifest> {
  const url = dataUrl('manifest.json');
  const json = await fetchJson(url, { cache: 'no-cache', signal: options.signal ?? null });
  return parseOrThrow(ManifestSchema, json, url);
}

/**
 * Fetch a content-hashed data file. Fully validated in development and tests; production trusts
 * the ETL-validated file and only checks `schemaVersion` (see the module comment).
 */
export async function fetchDataFile<S extends z.ZodType>(
  path: string,
  schema: S,
  options: LoadOptions = {},
): Promise<z.output<S>> {
  const url = dataUrl(path);
  const json = await fetchJson(url, { signal: options.signal ?? null });
  if (shouldValidateFully()) return parseOrThrow(schema, json, url);

  const version = readSchemaVersion(json);
  if (version !== DATA_SCHEMA_VERSION) {
    throw new DataLoadError(
      `${url} has schema version ${String(version)}, expected ${DATA_SCHEMA_VERSION}`,
      { kind: 'schema', url },
    );
  }
  // Trusted: the ETL validated this exact file against `schema` before it was emitted.
  return json as z.output<S>;
}

/** Fetch the shard of one game, resolving its hashed path through the manifest. */
export async function fetchShard(
  manifest: Manifest,
  gameSlug: string,
  options: LoadOptions = {},
): Promise<GameShard> {
  const path = manifest.shards[gameSlug];
  if (path === undefined) {
    const url = dataUrl(`vg/${gameSlug}`);
    throw new DataLoadError(`No data shard is published for "${gameSlug}"`, {
      kind: 'missing',
      url,
    });
  }
  const shard = await fetchDataFile(path, GameShardSchema, options);
  if (shard.game !== gameSlug) {
    throw new DataLoadError(`Shard ${path} belongs to "${shard.game}", not "${gameSlug}"`, {
      kind: 'schema',
      url: dataUrl(path),
    });
  }
  return shard;
}
