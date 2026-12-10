/**
 * Test harness for the team dock and member editor: a memory router with the build route
 * (`/teams/$teamId/build?edit=<uid>`), the team seeded into the real teams store, and
 * `CurrentTeamProvider` bound to the fixture game context. Not part of the feature's API.
 */
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import userEvent from '@testing-library/user-event';

import type { Team, TeamMember } from '@/domain';
import { TeamDock } from '@/features/team-dock';
import { CurrentTeamProvider, useTeam, useTeamsStore } from '@/features/teams';
import { fixtureContext, type FixtureGameSlug } from '@/test/fixtures/data';
import { renderWithProviders } from '@/test/render';

import { MemberEditorSheet } from './member-editor-sheet';

export interface BuildHarnessOptions {
  /** Member uid to open in the editor initially. */
  readonly edit?: string;
  /** Render the dock (default true). */
  readonly dock?: boolean;
}

/** Puts `team` into the teams store as the only team, with an empty undo history. */
export function seedTeam(team: Team): void {
  useTeamsStore.setState({ teams: { [team.id]: team }, order: [team.id], recovery: null });
  useTeamsStore.temporal.getState().clear();
}

/** The team as currently stored. */
export function storedTeam(teamId: string): Team {
  const team = useTeamsStore.getState().teams[teamId];
  if (!team) throw new Error(`Test: team ${teamId} is not in the store`);
  return team;
}

export function storedMember(teamId: string, uid: string): TeamMember {
  const member = storedTeam(teamId).members.find((m) => m.uid === uid);
  if (!member) throw new Error(`Test: member ${uid} is not in team ${teamId}`);
  return member;
}

export async function renderBuildHarness(team: Team, options: BuildHarnessOptions = {}) {
  seedTeam(team);
  const ctx = fixtureContext(team.game as FixtureGameSlug);

  const rootRoute = createRootRoute();
  const buildRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: 'teams/$teamId/build',
    validateSearch: (search: Record<string, unknown>): { edit?: string } =>
      typeof search.edit === 'string' ? { edit: search.edit } : {},
    component: function BuildHarness() {
      const { teamId } = buildRoute.useParams();
      const search = buildRoute.useSearch();
      const navigate = buildRoute.useNavigate();
      const current = useTeam(teamId);
      if (!current) return null;
      return (
        <CurrentTeamProvider team={current} ctx={ctx}>
          {(options.dock ?? true) && <TeamDock />}
          <MemberEditorSheet
            uid={search.edit}
            onOpenChange={(open) => {
              if (!open) void navigate({ search: {}, replace: true });
            }}
          />
        </CurrentTeamProvider>
      );
    },
  });
  const anyRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '$',
    component: () => null,
  });
  const path = `/teams/${team.id}/build${options.edit === undefined ? '' : `?edit=${options.edit}`}`;
  const router = createRouter({
    routeTree: rootRoute.addChildren([buildRoute, anyRoute]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  const user = userEvent.setup();
  const result = renderWithProviders(<RouterProvider router={router} />);
  await router.load();
  return { router, user, ctx, ...result };
}
