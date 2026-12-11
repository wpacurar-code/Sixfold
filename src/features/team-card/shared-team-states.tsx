import { Link } from '@tanstack/react-router';
import { HouseIcon, LinkIcon } from 'lucide-react';

import { Button, EmptyState, Skeleton } from '@/ui';

/*
 * The `/share` page's loading and error states. Kept apart from `SharedTeamPage` so the route can
 * show them without loading the card renderer and its PNG export.
 */

export interface ShareLinkErrorProps {
  reason: 'empty' | 'invalid' | 'unknown-game';
  /** Technical detail, shown small (e.g. the decoder's message or the game slug). */
  detail?: string;
}

const COPY: Readonly<Record<ShareLinkErrorProps['reason'], { title: string; body: string }>> = {
  empty: {
    title: 'This share link has no team in it',
    body: 'The link may have been cut off when it was copied. Ask for the full link, or build your own team.',
  },
  invalid: {
    title: 'This link is incomplete or from a newer version of Sixfold',
    body: 'Part of the link may be missing, or it was made by a newer Sixfold. Ask the sender to copy it again.',
  },
  'unknown-game': {
    title: 'This team is from a game Sixfold doesn’t know',
    body: 'The link was probably made with a newer version of Sixfold. Reload the page to get the latest version.',
  },
};

/** Friendly error state for unusable share links; never a crash. */
export function ShareLinkError({ reason, detail }: ShareLinkErrorProps) {
  const copy = COPY[reason];
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-16">
      <EmptyState
        role="alert"
        icon={<LinkIcon aria-hidden />}
        title={copy.title}
        description={
          <>
            {copy.body}
            {detail && (
              <span className="mt-2 block numeric text-xs text-faint">Details: {detail}</span>
            )}
          </>
        }
        action={
          <Button asChild variant="primary">
            <Link to="/">
              <HouseIcon aria-hidden />
              Go to your teams
            </Link>
          </Button>
        }
      />
    </div>
  );
}

/** Loading placeholder in the shape of the shared card page. */
export function SharedTeamSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading shared team"
      className="mx-auto flex w-full max-w-[1320px] flex-col gap-6 px-4 py-6 md:px-6 md:py-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-5 w-80" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-40" />
          <Skeleton className="h-9 w-36" />
        </div>
      </div>
      <div className="flex justify-center rounded-xl border border-subtle bg-surface-2 p-3 sm:p-6 lg:p-10">
        <Skeleton className="aspect-[1200/630] w-full max-w-[1200px] rounded-[28px]" />
      </div>
    </div>
  );
}
