/**
 * Test-only harness: mounts a component at `/teams/$teamId/build` inside a memory router that
 * validates search params exactly like the real route, with the team in the real store and the
 * fixture game context. Not imported by app code.
 */
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  defaultStringifySearch,
  RouterProvider,
  stripSearchParams,
} from '@tanstack/react-router';
import type { ReactNode } from 'react';

import type { Team } from '@/domain';
import { useTeamsStore } from '@/features/teams';
import { renderWithProviders } from '@/test/render';

import { BUILD_SEARCH_DEFAULTS, BuildSearchSchema, type BuildSearchInput } from './search-schema';
import { BuildRouteHarness, type BuildRouteApi } from './test-harness-view';

export type { BuildRouteApi };

export async function renderBuildRoute(
  render: (api: BuildRouteApi) => ReactNode,
  { team, search = {} }: { team: Team; search?: BuildSearchInput },
) {
  useTeamsStore.setState({ teams: { [team.id]: team }, order: [team.id] });
  const rootRoute = createRootRoute();
  const buildRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/teams/$teamId/build',
    validateSearch: BuildSearchSchema,
    search: { middlewares: [stripSearchParams(BUILD_SEARCH_DEFAULTS)] },
    component: () => <BuildRouteHarness team={team} render={render} />,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([buildRoute]),
    history: createMemoryHistory({
      initialEntries: [`/teams/${team.id}/build${defaultStringifySearch(search)}`],
    }),
  });
  const result = renderWithProviders(<RouterProvider router={router} />);
  await router.load();
  /** The search as the URL holds it right now (defaults stripped). */
  const currentSearch = (): Record<string, unknown> => ({ ...router.state.location.search });
  return { router, currentSearch, ...result };
}
