import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';

import { SharedTeamPage } from '@/features/team-card/shared-team-page';
// Light module: the pending state must not pull the card renderer into the route's main chunk.
import { SharedTeamSkeleton, ShareLinkError } from '@/features/team-card/shared-team-states';

/** `t` is the share payload; anything that isn't a string reads as "no payload". */
const ShareSearchSchema = z.object({ t: z.string().catch('') });

export const Route = createFileRoute('/share')({
  validateSearch: (search) => ShareSearchSchema.parse(search),
  loaderDeps: ({ search }) => ({ t: search.t }),
  // The decoder (lz-string, the share codec) loads with the page rather than the app.
  loader: async ({ deps, context }) => {
    const { loadSharedTeam } = await import('@/features/share/load');
    return loadSharedTeam(deps.t, context.queryClient);
  },
  pendingComponent: SharedTeamSkeleton,
  component: SharePage,
});

function SharePage() {
  const result = Route.useLoaderData();
  switch (result.status) {
    case 'ok':
      return <SharedTeamPage team={result.team} />;
    case 'empty':
      return <ShareLinkError reason="empty" />;
    case 'invalid':
      return (
        <ShareLinkError
          reason="invalid"
          detail={
            result.error.kind === 'unsupported-version'
              ? `link version ${result.error.version}`
              : result.error.detail
          }
        />
      );
    case 'unknown-game':
      return <ShareLinkError reason="unknown-game" detail={`game "${result.game}"`} />;
  }
}
