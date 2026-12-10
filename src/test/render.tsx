/**
 * Render helpers for component tests (jsdom). Data requests are served by MSW: call
 * `useMswServer()` from `@/test/msw/server` in the test file.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { render, type RenderOptions } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';

import { UiProvider } from '@/ui';
import { installDomShims } from '@/ui/test-utils';

installDomShims();

/** A client like the app's, without retries so failures surface immediately. */
export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity, gcTime: Infinity, refetchOnWindowFocus: false },
    },
  });
}

export interface ProviderOptions extends Omit<RenderOptions, 'wrapper'> {
  queryClient?: QueryClient;
}

/** Render inside the app's query and UI providers (no router). */
export function renderWithProviders(
  ui: ReactElement,
  { queryClient = createTestQueryClient(), ...options }: ProviderOptions = {},
) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <UiProvider>{children}</UiProvider>
    </QueryClientProvider>
  );
  return { queryClient, ...render(ui, { wrapper, ...options }) };
}

/**
 * Render a component that uses router hooks or `Link`s. It is mounted at `path` inside a memory
 * router whose catch-all route records navigations in `router.state.location`.
 */
export async function renderWithRouter(
  ui: ReactElement,
  { queryClient = createTestQueryClient(), path = '/' }: ProviderOptions & { path?: string } = {},
) {
  const rootRoute = createRootRoute();
  const pageRoute = createRoute({ getParentRoute: () => rootRoute, path, component: () => ui });
  const anyRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '$',
    component: () => null,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([pageRoute, anyRoute]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  const result = renderWithProviders(<RouterProvider router={router} />, { queryClient });
  await router.load();
  return { router, ...result };
}
