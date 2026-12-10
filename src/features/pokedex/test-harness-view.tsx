/** Components for the test harness (`test-harness.tsx`). Test-only. */
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useCallback, type ReactNode } from 'react';

import type { Team } from '@/domain';
import { CurrentTeamProvider, useTeam } from '@/features/teams';
import { FIXTURE_GAME_SLUGS, fixtureContext, type FixtureGameSlug } from '@/test/fixtures/data';

import type { SearchChangeOptions } from './build-page';
import { applySearchPatch, type SearchPatch } from './search-filters';
import type { BuildSearch } from './search-schema';

export interface BuildRouteApi {
  readonly search: BuildSearch;
  readonly onSearchChange: (patch: SearchPatch, options?: SearchChangeOptions) => void;
}

function fixtureGame(slug: string): FixtureGameSlug {
  const game = FIXTURE_GAME_SLUGS.find((candidate) => candidate === slug);
  if (game === undefined) throw new Error(`Harness: "${slug}" is not a fixture game`);
  return game;
}

function LiveTeam({
  teamId,
  game,
  children,
}: {
  teamId: string;
  game: FixtureGameSlug;
  children: ReactNode;
}) {
  const team = useTeam(teamId);
  if (!team) return null;
  return (
    <CurrentTeamProvider team={team} ctx={fixtureContext(game)}>
      {children}
    </CurrentTeamProvider>
  );
}

export function BuildRouteHarness({
  team,
  render,
}: {
  team: Team;
  render: (api: BuildRouteApi) => ReactNode;
}) {
  const search = useSearch({ from: '/teams/$teamId/build', structuralSharing: true });
  const navigate = useNavigate({ from: '/teams/$teamId/build' });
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
  return (
    <LiveTeam teamId={team.id} game={fixtureGame(team.game)}>
      {render({ search, onSearchChange })}
    </LiveTeam>
  );
}
