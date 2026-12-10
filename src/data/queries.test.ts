import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it } from 'vitest';

import { fixtureManifest } from '@/test/msw/fixtures';
import { serveFile } from '@/test/msw/handlers';
import { trackRequests, setupMswServer } from '@/test/msw/server';

import { ensureGameData, ensureGames } from './hooks';
import { DataLoadError } from './loaders';
import { dataKeys, datasetQuery, gameContextQuery, shardQuery } from './queries';

const server = setupMswServer();

let client: QueryClient;
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

describe('data queries', () => {
  it('resolves every global file through the manifest, fetching the manifest once', async () => {
    const tracker = trackRequests(/\/data\//);
    const dataset = await client.query(datasetQuery());
    tracker.stop();

    const paths = tracker.urls.map((url) => new URL(url).pathname).sort();
    const { files } = fixtureManifest;
    expect(paths).toEqual(
      [
        'manifest.json',
        files.games,
        files.pokemon,
        files.moves,
        files.abilities,
        files.items,
        files.typeChart,
      ]
        .map((path) => `/data/${path}`)
        .sort(),
    );
    expect(dataset.games.get('scarlet-violet')?.shortName).toBe('SV');
    expect(dataset.pokemon.size).toBeGreaterThan(0);
  });

  it('builds the dataset once and serves the same instance afterwards', async () => {
    const tracker = trackRequests(/\/data\//);
    const first = await client.query(datasetQuery());
    const requestsAfterFirst = tracker.urls.length;
    const [second, third] = await Promise.all([
      client.query(datasetQuery()),
      client.query(datasetQuery()),
    ]);
    tracker.stop();

    expect(second).toBe(first);
    expect(third).toBe(first);
    expect(tracker.urls).toHaveLength(requestsAfterFirst);
  });

  it('shares one GameContext per game, reusing the dataset across games', async () => {
    const sv = await ensureGameData(client, 'scarlet-violet');
    const again = await ensureGameData(client, 'scarlet-violet');
    const rb = await ensureGameData(client, 'red-blue');

    expect(again).toBe(sv);
    expect(sv.game.slug).toBe('scarlet-violet');
    expect(sv.shard.game).toBe('scarlet-violet');
    expect(rb.data).toBe(sv.data);
    expect(client.getQueryData(shardQuery('red-blue').queryKey)?.game).toBe('red-blue');
  });

  it('keeps every key under one root so the whole data cache can be targeted', () => {
    for (const key of [dataKeys.manifest(), dataKeys.dataset(), dataKeys.shard('x')]) {
      expect(key[0]).toBe('data');
    }
  });

  it('lists games without loading the large files', async () => {
    const tracker = trackRequests(/\/data\//);
    const games = await ensureGames(client);
    tracker.stop();
    expect(games.at(-1)?.slug).toBe('national');
    expect(tracker.urls).toHaveLength(2);
  });

  it('surfaces a schema failure in any file as a DataLoadError', async () => {
    server.use(serveFile(fixtureManifest.files.moves, { schemaVersion: 1, moves: [] }));
    await expect(client.query(datasetQuery())).rejects.toBeInstanceOf(DataLoadError);
  });

  it('fails clearly for a game the data does not know', async () => {
    const error: unknown = await client
      .query(gameContextQuery('not-a-game'))
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DataLoadError);
    expect((error as DataLoadError).kind).toBe('missing');
  });
});
