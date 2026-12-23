import { Link } from '@tanstack/react-router';
import { CopyIcon, DownloadIcon, ImageIcon, Link2Icon, LoaderIcon, PlusIcon } from 'lucide-react';
import { useMemo, useRef } from 'react';

import { ShowdownMenu } from '@/features/import-export';
import { copyWithToast, currentLocation, shareHint, shareUrlFor } from '@/features/share';
import { useCurrentTeam } from '@/features/teams';
import { Button, SectionLabel } from '@/ui';

import { CARD_HEIGHT, CARD_WIDTH, EXPORT_PIXEL_RATIO } from './export';
import { ScaledCard } from './scaled-card';
import { TeamCard } from './team-card';
import { useCardExport } from './use-card-export';

/** `/teams/$teamId/card`: the team card with export and share actions. */
export function CardPage() {
  const { team, ctx } = useCurrentTeam();
  const cardRef = useRef<HTMLElement>(null);
  const cardExport = useCardExport(cardRef, team.name);
  const hint = useMemo(() => shareHint(currentLocation()), []);
  const empty = team.members.length === 0;

  return (
    <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-6 px-4 py-6 md:px-6 md:py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <SectionLabel>Team card</SectionLabel>
          <h1 className="mt-1 text-xl font-semibold tracking-heading text-fg">
            Your team, ready to post
          </h1>
          <p className="mt-1 text-sm text-muted">
            {CARD_WIDTH} × {CARD_HEIGHT} · exports as a {CARD_WIDTH * EXPORT_PIXEL_RATIO} ×{' '}
            {CARD_HEIGHT * EXPORT_PIXEL_RATIO} PNG
          </p>
        </div>
        <div role="toolbar" aria-label="Card actions" className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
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
          {cardExport.canCopy && (
            <Button
              variant="outline"
              onClick={() => void cardExport.copyImage()}
              disabled={cardExport.busy !== null}
            >
              {cardExport.busy === 'copy' ? (
                <LoaderIcon aria-hidden className="animate-spin" />
              ) : (
                <ImageIcon aria-hidden />
              )}
              Copy image
            </Button>
          )}
          <Button
            variant="outline"
            disabled={empty}
            onClick={() => void copyWithToast(shareUrlFor(team), 'Share link copied')}
          >
            <Link2Icon aria-hidden />
            Copy link
          </Button>
          <ShowdownMenu team={team} size="md" />
        </div>
      </div>

      {empty && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-subtle bg-surface px-4 py-3">
          <p className="text-sm text-muted">
            Your card has six open slots. Add Pokémon in the builder and they appear here.
          </p>
          <Button asChild size="sm" variant="secondary">
            <Link to="/teams/$teamId/build" params={{ teamId: team.id }}>
              <PlusIcon aria-hidden />
              Add Pokémon
            </Link>
          </Button>
        </div>
      )}

      <div className="relative flex justify-center rounded-xl border border-subtle bg-surface-2 p-3 sm:p-6 lg:p-10">
        <ScaledCard className="drop-shadow-[0_24px_48px_oklch(0_0_0/0.14)] dark:drop-shadow-[0_24px_48px_oklch(0_0_0/0.35)]">
          <TeamCard ref={cardRef} team={team} ctx={ctx} shareHint={hint} />
        </ScaledCard>
      </div>

      <p className="flex items-center justify-center gap-1.5 text-xs text-muted">
        <CopyIcon aria-hidden className="size-3.5" />
        The share link carries the whole team: no account, nothing uploaded.
      </p>
    </div>
  );
}
