/**
 * The open team dialog itself (Showdown import/export, Share). Loaded on demand by
 * `<TeamDialogs />`, so the dialogs, the Showdown parser and the share codec stay out of the
 * initial bundle.
 */
import { useGameContext } from '@/data/hooks';
import type { Team } from '@/domain';
import { ShareDialog } from '@/features/share';
import { useTeam } from '@/features/teams';

import { ShowdownExportDialog } from './showdown-export-dialog';
import { ShowdownImportDialog } from './showdown-import-dialog';
import { closeTeamDialog, type TeamDialogState } from './team-dialogs-store';

export default function TeamDialogView({ state }: { state: TeamDialogState }) {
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
