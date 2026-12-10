import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';

import { dataHandlers } from './handlers';

/** Node request interception serving the fixture data set at `/data/*`. */
export const server = setupServer(...dataHandlers());

/**
 * Register the MSW lifecycle for the calling test file. Unhandled requests fail the test, so a
 * typo in a data path cannot silently hit the network.
 *
 * In the `node` project there is no `location`; loaders resolve `/data/...` against it, so a
 * localhost origin is stubbed for the duration of the file.
 */
export function setupMswServer(): typeof server {
  beforeAll(() => {
    if (typeof location === 'undefined') {
      vi.stubGlobal('location', new URL('http://localhost/'));
    }
    server.listen({ onUnhandledFrame: 'error' });
  });
  afterEach(() => {
    server.resetHandlers();
  });
  afterAll(() => {
    server.close();
    vi.unstubAllGlobals();
  });
  return server;
}

/** Count requests whose URL matches `pattern` while the returned spy is attached. */
export function trackRequests(pattern: RegExp): { readonly urls: string[]; stop: () => void } {
  const urls: string[] = [];
  const listener = ({ request }: { request: Request }) => {
    if (pattern.test(request.url)) urls.push(request.url);
  };
  server.events.on('request:start', listener);
  return {
    urls,
    stop: () => {
      server.events.removeListener('request:start', listener);
    },
  };
}
