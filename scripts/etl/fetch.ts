/**
 * Downloads upstream CSV tables into a content-addressed disk cache
 * (`.cache/pokeapi/<sha>/<table>.csv`). A pinned SHA never changes, so a cached file is reused
 * forever; partial downloads are written to a temp file and renamed atomically.
 */
import { mkdir, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

export interface FetchOptions {
  /** Maximum simultaneous downloads. */
  readonly concurrency?: number;
  /** Attempts per file (first try included). */
  readonly attempts?: number;
  /** Base delay of the exponential backoff, in ms. */
  readonly backoffMs?: number;
  readonly fetchImpl?: typeof fetch;
  readonly log?: (message: string) => void;
  /** Per-attempt timeout covering the request and the body, in ms. */
  readonly timeoutMs?: number;
  /** Largest accepted body, in bytes (the biggest upstream CSV is ~18.7 MB). */
  readonly maxBytes?: number;
}

export const DEFAULT_TIMEOUT_MS = 30_000;
export const DEFAULT_MAX_BYTES = 50 * 1024 * 1024;

/** A response we will never accept, however often we retry (too large). */
class FatalFetchError extends Error {}

/**
 * Reads the body as UTF-8, refusing it as soon as it exceeds `maxBytes`: up front from
 * `content-length` when the server sends one, otherwise while streaming.
 */
async function readCapped(response: Response, url: string, maxBytes: number): Promise<string> {
  const tooLarge = () =>
    new FatalFetchError(`GET ${url} -> body larger than ${String(maxBytes)} bytes`);
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) {
    await response.body?.cancel();
    throw tooLarge();
  }
  if (!response.body) return '';
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let received = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > maxBytes) {
      await reader.cancel();
      throw tooLarge();
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

async function exists(file: string): Promise<boolean> {
  try {
    return (await stat(file)).size > 0;
  } catch {
    return false;
  }
}

/**
 * Fetches `url` as text, retrying network errors, timeouts and 5xx/429 responses with backoff.
 * Each attempt is aborted after `timeoutMs`; bodies over `maxBytes` fail without a retry.
 */
export async function fetchText(
  url: string,
  {
    attempts = 4,
    backoffMs = 500,
    fetchImpl = fetch,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxBytes = DEFAULT_MAX_BYTES,
  }: FetchOptions = {},
): Promise<string> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (response.ok) return await readCapped(response, url, maxBytes);
      const retryable = response.status >= 500 || response.status === 429;
      lastError = new Error(`GET ${url} -> HTTP ${String(response.status)}`);
      if (!retryable) break;
    } catch (error) {
      if (error instanceof FatalFetchError) throw error;
      lastError = error;
    }
    if (attempt < attempts) await sleep(backoffMs * 2 ** (attempt - 1));
  }
  throw lastError instanceof Error ? lastError : new Error(`GET ${url} failed`);
}

/** Runs `worker` over `items` with at most `limit` promises in flight. */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  // One iterator shared by all lanes: each `next()` hands out a distinct item.
  const queue = items.entries();
  const lane = async (): Promise<void> => {
    for (const [index, item] of queue) results[index] = await worker(item);
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane));
  return results;
}

/**
 * Ensures every table is present in `cacheDir`, downloading missing ones.
 *
 * @returns the number of files downloaded (0 when fully cached — the offline path).
 */
export async function ensureTables(
  tables: readonly string[],
  cacheDir: string,
  urlFor: (table: string) => string,
  options: FetchOptions = {},
): Promise<number> {
  await mkdir(cacheDir, { recursive: true });
  const downloaded = await mapWithConcurrency(tables, options.concurrency ?? 6, async (table) => {
    const target = path.join(cacheDir, `${table}.csv`);
    if (await exists(target)) return false;
    options.log?.(`downloading ${table}.csv`);
    const body = await fetchText(urlFor(table), options);
    const temp = `${target}.${String(process.pid)}.tmp`;
    await writeFile(temp, body, 'utf8');
    await rename(temp, target);
    return true;
  });
  return downloaded.filter(Boolean).length;
}
