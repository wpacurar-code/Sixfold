import { useNavigate } from '@tanstack/react-router';
import { DownloadIcon, LinkIcon, LoaderIcon, SaveIcon } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';

import { useGameContext } from '@/data/hooks';
import type { SharedTeam } from '@/domain';
import { romanGeneration } from '@/features/analysis/format';
import { currentLocation, shareHint } from '@/features/share';
import { useTeamsStore, whenTeamsHydrated } from '@/features/teams';
import { Button, GameBadge, SectionLabel, toast } from '@/ui';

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
        <ScaledCard className="drop-shadow-[0_24px_48px_oklch(0_0_0/0.14)] dark:drop-shadow-[0_24px_48px_oklch(0_0_0/0.35)]">
          <TeamCard ref={cardRef} team={team} ctx={ctx} shareHint={hint} />
        </ScaledCard>
      </div>

      <p className="text-center text-xs text-muted">
        Saving makes your own copy: edits you make won’t change the shared link.
      </p>
    </div>
  );
}
