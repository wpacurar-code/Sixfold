import { type QueryClient } from '@tanstack/react-query';
import { createRouter } from '@tanstack/react-router';

import { routeTree } from '@/routeTree.gen';

import { ErrorPanel } from './error-panel';
import { NotFoundPanel } from './not-found';

export interface RouterContext {
  queryClient: QueryClient;
}

export function createAppRouter(queryClient: QueryClient) {
  return createRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: 'intent',
    // Loaders read through TanStack Query, which owns caching; the router shouldn't add its own.
    defaultPreloadStaleTime: 0,
    defaultPendingMs: 200,
    // Errors and missing pages render inside the shell, not instead of it.
    defaultErrorComponent: ErrorPanel,
    defaultNotFoundComponent: NotFoundPanel,
    scrollRestoration: true,
  });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
