import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readSourceLock, tableUrl } from '../config.ts';
import { ensureTables, fetchText, mapWithConcurrency } from '../fetch.ts';

const ok = (body: string) => new Response(body, { status: 200 });
const status = (code: number) => new Response('', { status: code });

describe('fetchText', () => {
  it('retries 5xx responses and network errors with backoff', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(status(503))
      .mockRejectedValueOnce(new Error('ECONNRESET'))
      .mockResolvedValueOnce(ok('a,b\n'));
    await expect(fetchText('https://x/t.csv', { fetchImpl, backoffMs: 1 })).resolves.toBe('a,b\n');
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('fails fast on non-retryable responses', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(status(404));
    await expect(fetchText('https://x/missing.csv', { fetchImpl, backoffMs: 1 })).rejects.toThrow(
      /HTTP 404/,
    );
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('gives up after the last attempt', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockRejectedValue('offline');
    await expect(
      fetchText('https://x/t.csv', { fetchImpl, attempts: 2, backoffMs: 1 }),
    ).rejects.toThrow(/failed/);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});

describe('mapWithConcurrency', () => {
  it('keeps result order and never exceeds the limit', async () => {
    let active = 0;
    let peak = 0;
    const results = await mapWithConcurrency([5, 1, 4, 2, 3], 2, async (n) => {
      active++;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, n));
      active--;
      return n * 10;
    });
    expect(results).toEqual([50, 10, 40, 20, 30]);
    expect(peak).toBe(2);
  });
});

describe('ensureTables', () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'sixfold-fetch-'));
  });
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('downloads only missing tables into the cache', async () => {
    await writeFile(path.join(dir, 'cached.csv'), 'id\n1\n');
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockImplementation((url) =>
        Promise.resolve(ok(`url=${url instanceof Request ? url.url : url.toString()}`)),
      );
    const log = vi.fn();
    const count = await ensureTables(['cached', 'fresh'], dir, (t) => `https://x/${t}.csv`, {
      fetchImpl,
      log,
    });
    expect(count).toBe(1);
    expect(fetchImpl).toHaveBeenCalledOnce();
    expect(await readFile(path.join(dir, 'fresh.csv'), 'utf8')).toBe('url=https://x/fresh.csv');
    expect(log).toHaveBeenCalledWith('downloading fresh.csv');
    expect(await ensureTables(['cached', 'fresh'], dir, (t) => t, { fetchImpl })).toBe(0);
  });
});

describe('source lock', () => {
  it('pins a full commit SHA and builds raw CSV URLs from it', async () => {
    const lock = await readSourceLock();
    expect(lock.sha).toMatch(/^[0-9a-f]{40}$/);
    expect(tableUrl(lock, 'pokemon')).toBe(
      `https://raw.githubusercontent.com/PokeAPI/pokeapi/${lock.sha}/data/v2/csv/pokemon.csv`,
    );
  });
});
