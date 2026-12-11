import { createFileRoute, stripSearchParams } from '@tanstack/react-router';
import { useCallback } from 'react';

import { BuildPage, type SearchChangeOptions } from '@/features/pokedex/build-page';
import { BuildPageSkeleton } from '@/features/pokedex/build-page-skeleton';
import { applySearchPatch, type SearchPatch } from '@/features/pokedex/search-filters';
import { BUILD_SEARCH_DEFAULTS, BuildSearchSchema } from '@/features/pokedex/search-schema';

/**
 * `/teams/$teamId/build`: the Pokédex and team dock. Every filter, the sort and the open member
 * editor (`edit`) live in the URL; invalid values fall back to defaults, and defaults are
 * stripped so URLs stay short.
 */
export const Route = createFileRoute('/teams/$teamId/build')({
  validateSearch: BuildSearchSchema,
  search: { middlewares: [stripSearchParams(BUILD_SEARCH_DEFAULTS)] },
  pendingComponent: BuildPageSkeleton,
  component: BuildRoute,
});

function BuildRoute() {
  const search = Route.useSearch({ structuralSharing: true });
  const navigate = Route.useNavigate();
  const onSearchChange = useCallback(
    (patch: SearchPatch, { replace = false }: SearchChangeOptions = {}) => {
      void navigate({
        search: (prev) => applySearchPatch(prev, patch),
        replace,
        resetScroll: false,
      });
    },
    [navigate],
  );
  return <BuildPage search={search} onSearchChange={onSearchChange} />;
}
