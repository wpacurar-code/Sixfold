import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';

import { loadSharedTeam } from '@/features/share';
import { SharedTeamPage, SharedTeamSkeleton, ShareLinkError } from '@/features/team-card';

/** `t` is the share payload; anything that isn't a string reads as "no payload". */
const ShareSearchSchema = z.object({ t: z.string().catch('') });

export const Route = createFileRoute('/share')({
  validateSearch: (search) => ShareSearchSchema.parse(search),
  loaderDeps: ({ search }) => ({ t: search.t }),
  loader: ({ deps, context }) => loadSharedTeam(deps.t, context.queryClient),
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
