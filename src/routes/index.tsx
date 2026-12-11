import { useQueryClient } from '@tanstack/react-query';
import { createFileRoute, useRouter } from '@tanstack/react-router';
import { PlusIcon } from 'lucide-react';
import { useEffect, useState } from 'react';

import { ensureGames, prefetchDataset } from '@/data/hooks';
import { SixfoldMark } from '@/features/shell';
import { NEW_TEAM_EVENT } from '@/features/command-palette/events';
import { NewTeamDialog, SavedTeams, useTeamsList, whenTeamsHydrated } from '@/features/teams';
import { whenIdle } from '@/lib/idle';
import { Button } from '@/ui';

export const Route = createFileRoute('/')({
  loader: async ({ context }) => {
    await Promise.all([ensureGames(context.queryClient), whenTeamsHydrated()]);
  },
  component: HomePage,
});

const STEPS = [
  {
    title: 'Pick a game',
    body: 'Only what you can actually catch, with the moves and mechanics of that game.',
  },
  {
    title: 'Draft six',
    body: 'Search by name, type or stats. Natures, items and EVs where the game has them.',
  },
  {
    title: 'Find the gaps',
    body: 'Shared weaknesses and coverage holes, spelled out before your opponent finds them.',
  },
] as const;

/**
 * Once the home page is idle, warm what the next click most likely needs: the most recent team's
 * builder (its route code, the team bar and the game data), or for a first visit the dataset and
 * the builder's code. Skipped when the user asked the browser to save data.
 */
function usePreloadNextPage(latestTeamId: string | undefined) {
  const router = useRouter();
  const queryClient = useQueryClient();
  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } })
      .connection;
    if (connection?.saveData) return;
    return whenIdle(() => {
      if (latestTeamId !== undefined) {
        router
          .preloadRoute({ to: '/teams/$teamId/build', params: { teamId: latestTeamId } })
          .catch(() => undefined);
      } else {
        void prefetchDataset(queryClient);
        void router
          .loadRouteChunk(router.routesById['/teams/$teamId/build'])
          ?.catch(() => undefined);
      }
    });
  }, [latestTeamId, queryClient, router]);
}

function HomePage() {
  const [creating, setCreating] = useState(false);
  usePreloadNextPage(useTeamsList()[0]?.id);
  const openCreate = () => {
    setCreating(true);
  };

  // The command palette navigates here and then asks for the new-team dialog.
  useEffect(() => {
    const open = () => {
      setCreating(true);
    };
    window.addEventListener(NEW_TEAM_EVENT, open);
    return () => {
      window.removeEventListener(NEW_TEAM_EVENT, open);
    };
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-14 px-4 pt-12 pb-16 md:px-6 md:pt-20">
      <section aria-labelledby="hero-title" className="relative flex flex-col gap-10">
        <SixfoldMark className="pointer-events-none absolute -top-6 right-0 hidden size-56 opacity-[0.07] md:block" />
        <div className="flex max-w-2xl flex-col gap-4">
          <h1 id="hero-title" className="text-2xl font-semibold text-fg md:text-3xl">
            Build six that actually work.
          </h1>
          <p className="max-w-xl text-md text-muted">
            Pick a game, draft from what's really in it, and see your team's weaknesses before your
            opponent does.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Button variant="primary" size="lg" onClick={openCreate}>
              <PlusIcon aria-hidden />
              New team
            </Button>
            <span className="text-sm text-muted">Saved in this browser. No account needed.</span>
          </div>
        </div>
        <ol className="grid gap-px overflow-hidden rounded-lg border border-subtle bg-subtle sm:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex flex-col gap-1.5 bg-surface p-4">
              <span className="numeric text-xs text-accent-text">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="text-base font-medium text-fg">{step.title}</span>
              <span className="text-sm text-muted">{step.body}</span>
            </li>
          ))}
        </ol>
      </section>

      <SavedTeams onCreate={openCreate} />
      <NewTeamDialog open={creating} onOpenChange={setCreating} />
    </div>
  );
}
