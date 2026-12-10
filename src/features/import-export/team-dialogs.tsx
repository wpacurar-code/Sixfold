import { useParams } from '@tanstack/react-router';
import { Suspense, useEffect, useState } from 'react';

import { useGameContext } from '@/data/hooks';
import type { Team } from '@/domain';
import { EXPORT_SHOWDOWN_EVENT, IMPORT_SHOWDOWN_EVENT } from '@/features/command-palette';
import { ShareDialog } from '@/features/share';
import { useRegisterShareHandler } from '@/features/shell';
import { useTeam } from '@/features/teams';

import { ShowdownExportDialog } from './showdown-export-dialog';
import { ShowdownImportDialog } from './showdown-import-dialog';
import {
  closeTeamDialog,
  openShareDialog,
  openShowdownExport,
  openShowdownImport,
  registerHost,
  useIsPrimaryHost,
  useTeamDialogState,
  type TeamDialogState,
} from './team-dialogs-store';

/**
 * Renders whichever team dialog is open (`openShowdownImport`, `openShowdownExport`,
 * `openShareDialog`). While mounted it also:
 * - makes the top bar's Share button open the Share dialog;
 * - opens the import/export dialogs on the command palette's `IMPORT_SHOWDOWN_EVENT` /
 *   `EXPORT_SHOWDOWN_EVENT`, for the team in the current route (`$teamId`).
 *
 * Mount it under a router (ideally once in the team layout; the Analysis and Card pages mount
 * one too). Mounting several is safe: only the first mounted instance is active.
 */
export function TeamDialogs() {
  const [id] = useState(() => Symbol('team-dialogs'));
  useEffect(() => registerHost(id), [id]);
  const primary = useIsPrimaryHost(id);
  return primary ? <ActiveHost /> : null;
}

/** Palette events carry no detail: they act on the team of the current route. */
function usePaletteEvents() {
  const { teamId } = useParams({ strict: false });
  useEffect(() => {
    if (teamId === undefined) return;
    const onImport = () => {
      openShowdownImport(teamId);
    };
    const onExport = () => {
      openShowdownExport(teamId);
    };
    window.addEventListener(IMPORT_SHOWDOWN_EVENT, onImport);
    window.addEventListener(EXPORT_SHOWDOWN_EVENT, onExport);
    return () => {
      window.removeEventListener(IMPORT_SHOWDOWN_EVENT, onImport);
      window.removeEventListener(EXPORT_SHOWDOWN_EVENT, onExport);
    };
  }, [teamId]);
}

function ActiveHost() {
  useRegisterShareHandler(openShareDialog);
  usePaletteEvents();
  const state = useTeamDialogState();
  if (!state) return null;
  return (
    <Suspense fallback={null}>
      <DialogForTeam state={state} />
    </Suspense>
  );
}

function DialogForTeam({ state }: { state: TeamDialogState }) {
  const team = useTeam(state.teamId);
  if (!team) return null;
  return <TeamDialog state={state} team={team} />;
}

function TeamDialog({ state, team }: { state: TeamDialogState; team: Team }) {
  const ctx = useGameContext(team.game);
  const onOpenChange = (open: boolean) => {
    if (!open) closeTeamDialog();
  };
  switch (state.kind) {
    case 'import':
      return (
        <ShowdownImportDialog
          // A fresh dialog (empty text, default mode) per team.
          key={team.id}
          open={state.open}
          onOpenChange={onOpenChange}
          team={team}
          ctx={ctx}
        />
      );
    case 'export':
      return (
        <ShowdownExportDialog open={state.open} onOpenChange={onOpenChange} team={team} ctx={ctx} />
      );
    case 'share':
      return <ShareDialog open={state.open} onOpenChange={onOpenChange} team={team} />;
  }
}
