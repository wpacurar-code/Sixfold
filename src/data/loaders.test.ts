import { afterEach, describe, expect, it, vi } from 'vitest';

import { fixtureManifest, fixturePokemonFile } from '@/test/msw/fixtures';
import { serveFile } from '@/test/msw/handlers';
import { trackRequests, setupMswServer } from '@/test/msw/server';

import {
  DataLoadError,
  fetchDataFile,
  fetchManifest,
  fetchShard,
  shouldValidateFully,
} from './loaders';
import { PokemonFileSchema } from './schema';

const server = setupMswServer();

afterEach(() => {
  vi.unstubAllEnvs();
});

async function rejection(promise: Promise<unknown>): Promise<DataLoadError> {
  const error: unknown = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(DataLoadError);
  return error as DataLoadError;
}

describe('fetchManifest', () => {
  it('fetches and validates the manifest, bypassing the HTTP cache', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    await expect(fetchManifest()).resolves.toEqual(fixtureManifest);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(new URL(url as string).pathname).toBe('/data/manifest.json');
    expect(init).toMatchObject({ cache: 'no-cache' });
    fetchSpy.mockRestore();
  });

  it('throws a schema DataLoadError for an invalid manifest', async () => {
    server.use(serveFile('manifest.json', { ...fixtureManifest, source: { repo: 'x' } }));
    const error = await rejection(fetchManifest());
    expect(error.kind).toBe('schema');
    expect(error.url).toMatch(/\/data\/manifest\.json$/);
    expect(error.issues.length).toBeGreaterThan(0);
  });

  it('throws an http DataLoadError with the status on a failed response', async () => {
    server.use(serveFile('manifest.json', {}, 503));
    const error = await rejection(fetchManifest());
    expect(error).toMatchObject({ kind: 'http', status: 503 });
  });
});

describe('fetchDataFile', () => {
  it('resolves a hashed path from the manifest', async () => {
    const tracker = trackRequests(/\/data\//);
    const file = await fetchDataFile(fixtureManifest.files.pokemon, PokemonFileSchema);
    tracker.stop();
    expect(file.pokemon).toHaveLength(fixturePokemonFile.pokemon.length);
    expect(tracker.urls).toEqual([expect.stringMatching(/\/data\/pokemon\.2b3c4d5e\.json$/)]);
  });

  it('fully validates in tests and development', async () => {
    expect(shouldValidateFully()).toBe(true);
    const broken = { ...fixturePokemonFile, pokemon: [{ id: -1 }] };
    server.use(serveFile(fixtureManifest.files.pokemon, broken));
    const error = await rejection(fetchDataFile(fixtureManifest.files.pokemon, PokemonFileSchema));
    expect(error.kind).toBe('schema');
  });

  it('in production trusts the body but still rejects a schema version mismatch', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('MODE', 'production');
    expect(shouldValidateFully()).toBe(false);

    const trusted = { ...fixturePokemonFile, pokemon: [{ id: -1 }] };
    server.use(serveFile(fixtureManifest.files.pokemon, trusted));
    await expect(fetchDataFile(fixtureManifest.files.pokemon, PokemonFileSchema)).resolves.toEqual(
      trusted,
    );

    server.use(
      serveFile(fixtureManifest.files.pokemon, { ...fixturePokemonFile, schemaVersion: 2 }),
    );
    const error = await rejection(fetchDataFile(fixtureManifest.files.pokemon, PokemonFileSchema));
    expect(error.kind).toBe('schema');
    expect(error.message).toMatch(/schema version 2/);
  });

  it('reports a body that is not JSON as a parse error', async () => {
    const { http, HttpResponse } = await import('msw');
    server.use(http.get('*/data/broken.json', () => new HttpResponse('<html>', { status: 200 })));
    const error = await rejection(fetchDataFile('broken.json', PokemonFileSchema));
    expect(error.kind).toBe('parse');
  });
});

describe('fetchShard', () => {
  it('loads the shard listed in the manifest', async () => {
    const shard = await fetchShard(fixtureManifest, 'scarlet-violet');
    expect(shard.game).toBe('scarlet-violet');
  });

  it('throws a missing DataLoadError for a game without a shard', async () => {
    const error = await rejection(fetchShard(fixtureManifest, 'not-a-game'));
    expect(error.kind).toBe('missing');
  });

  it('rejects a shard that belongs to another game', async () => {
    const manifest = {
      ...fixtureManifest,
      shards: { ...fixtureManifest.shards, 'red-blue': fixtureManifest.shards['scarlet-violet']! },
    };
    const error = await rejection(fetchShard(manifest, 'red-blue'));
    expect(error.kind).toBe('schema');
  });
});
