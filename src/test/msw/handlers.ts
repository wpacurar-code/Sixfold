import { http, HttpResponse } from 'msw';

import { fixtureFileMap } from './fixtures';

/** Matches `/data/<path>` on any origin (jsdom serves from `http://localhost:3000`). */
export const DATA_ROUTE = '*/data/*';

/** Serves the fixture data set; unknown paths are 404, like the static host. */
export function dataHandlers(files: ReadonlyMap<string, unknown> = fixtureFileMap()) {
  return [
    http.get(DATA_ROUTE, ({ request }) => {
      const path = new URL(request.url).pathname.replace(/^.*?\/data\//, '');
      const body = files.get(path);
      return body === undefined
        ? new HttpResponse(null, { status: 404 })
        : HttpResponse.json(body as Record<string, unknown>);
    }),
  ];
}

/** Override a single served file (e.g. with a schema-invalid body) for one test. */
export function serveFile(path: string, body: unknown, status = 200) {
  return http.get(`*/data/${path}`, () =>
    HttpResponse.json(body as Record<string, unknown>, { status }),
  );
}
