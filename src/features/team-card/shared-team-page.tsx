import { Link, useNavigate } from '@tanstack/react-router';
import { DownloadIcon, HouseIcon, LinkIcon, LoaderIcon, SaveIcon } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';

import { useGameContext } from '@/data/hooks';
import type { SharedTeam } from '@/domain';
import { romanGeneration } from '@/features/analysis/format';
import { currentLocation, shareHint } from '@/features/share';
import { useTeamsStore, whenTeamsHydrated } from '@/features/teams';
import { Button, EmptyState, GameBadge, SectionLabel, Skeleton, toast } from '@/ui';

import { ScaledCard } from './scaled-card';
import { TeamCard } from './team-card';
import { useCardExport } from './use-card-export';

export interface SharedTeamPageProps {
  team: SharedTeam;
}

/** Read-only view of a shared team: the card, "Save to my teams" and PNG download. */
export function SharedTeamPage({ team }: SharedTeamPageProps) {
  const ctx = useGameContext(team.game);
  const navigate = useNavigate();
  const cardRef = useRef<HTMLElement>(null);
  const cardExport = useCardExport(cardRef, team.name);
  const hint = useMemo(() => shareHint(currentLocation()), []);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await whenTeamsHydrated();
      const teamId = useTeamsStore.getState().importTeam(team);
      toast.success(`Saved “${team.name}” to your teams`);
      await navigate({ to: '/teams/$teamId/build', params: { teamId } });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-6 px-4 py-6 md:px-6 md:py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <SectionLabel className="flex items-center gap-1.5">
            <LinkIcon aria-hidden className="size-3" />
            Shared team
          </SectionLabel>
          <h1 className="mt-1 truncate text-2xl font-semibold tracking-heading text-fg">
            {team.name}
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted">
            <GameBadge
              name={ctx.game.name}
              shortName={ctx.game.shortName}
              accent={ctx.game.accent}
            />
            {ctx.game.name} · Generation {romanGeneration(ctx.game.generation)} ·{' '}
            {team.members.length} Pokémon
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" onClick={() => void save()} disabled={saving}>
            {saving ? (
              <LoaderIcon aria-hidden className="animate-spin" />
            ) : (
              <SaveIcon aria-hidden />
            )}
            Save to my teams
          </Button>
          <Button
            variant="outline"
            onClick={() => void cardExport.download()}
            disabled={cardExport.busy !== null}
          >
            {cardExport.busy === 'download' ? (
              <LoaderIcon aria-hidden className="animate-spin" />
            ) : (
              <DownloadIcon aria-hidden />
            )}
            Download PNG
          </Button>
        </div>
      </div>

      <div className="flex justify-center rounded-xl border border-subtle bg-surface-2 p-3 sm:p-6 lg:p-10">
        <ScaledCard className="drop-shadow-[0_24px_48px_oklch(0_0_0/0.35)]">
          <TeamCard ref={cardRef} team={team} ctx={ctx} shareHint={hint} />
        </ScaledCard>
      </div>

      <p className="text-center text-xs text-muted">
        Saving makes your own copy: edits you make won’t change the shared link.
      </p>
    </div>
  );
}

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
