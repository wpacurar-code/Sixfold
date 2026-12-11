import { createFileRoute, notFound, Outlet } from '@tanstack/react-router';
import { Suspense } from 'react';

import { ensureGameData, useGameContext } from '@/data/hooks';
import type { Team } from '@/domain';
// A light host: the dialogs themselves load on first use (see TeamDialogs).
import { TeamDialogs } from '@/features/import-export/team-dialogs';
import { loadTeamBar } from '@/features/shell/load-team-bar';
import {
  CurrentTeamProvider,
  loadTeam,
  TeamLayoutSkeleton,
  TeamNotFound,
  useTeam,
} from '@/features/teams';

export const Route = createFileRoute('/teams/$teamId')({
  loader: async ({ params, context }) => {
    // The shell's team bar is lazy; fetch it in parallel with the team's data.
    void loadTeamBar();
    // The store hydrates from localStorage; wait for it rather than reading an empty store.
    const team = await loadTeam(params.teamId);
    // Router control flow: `notFound()` is designed to be thrown.
    // eslint-disable-next-line @typescript-eslint/only-throw-error
    if (!team) throw notFound();
    await ensureGameData(context.queryClient, team.game);
  },
  pendingComponent: TeamLayoutSkeleton,
  component: TeamLayout,
  notFoundComponent: TeamNotFound,
});

function TeamLayout() {
  const { teamId } = Route.useParams();
  const team = useTeam(teamId);
  // The team can disappear while open (deleted in another tab, or its creation undone).
  if (!team) return <TeamNotFound />;
  return (
    <Suspense fallback={<TeamLayoutSkeleton />}>
      <TeamContext team={team} />
    </Suspense>
  );
}

function TeamContext({ team }: { team: Team }) {
  const ctx = useGameContext(team.game);
  return (
    <CurrentTeamProvider team={team} ctx={ctx}>
      <Outlet />
      {/* Share / Showdown dialogs for every team view (top-bar Share, command palette). */}
      <TeamDialogs />
    </CurrentTeamProvider>
  );
}
