/**
 * Showdown import/export and the team dialog host.
 *
 * Opening dialogs from anywhere (e.g. the command palette):
 * - `openShowdownImport(teamId)` – paste Showdown text; replace the team or add to it (undo toast).
 * - `openShowdownExport(teamId)` – the team as canonical Showdown text with a copy button.
 * - `openShareDialog(teamId)` – the team's share link with a copy button.
 *
 * These render through `<TeamDialogs />`, which must be mounted under the router (the Analysis
 * and Card pages mount one; mount one in the team layout to cover every team view; mounting
 * more than one is safe, only the first is active). While a `<TeamDialogs />` is mounted:
 * - the top bar's Share button opens the Share dialog;
 * - the command palette's `IMPORT_SHOWDOWN_EVENT` / `EXPORT_SHOWDOWN_EVENT` window events open
 *   the import/export dialogs for the route's `$teamId`.
 *
 * The dialogs are also exported as controlled components for direct use.
 */
export { copyShowdownText } from './copy';
export { planImport, roomFor, type ImportMode, type ImportPlan } from './merge';
export { ShowdownExportDialog, type ShowdownExportDialogProps } from './showdown-export-dialog';
export { ShowdownImportDialog, type ShowdownImportDialogProps } from './showdown-import-dialog';
export { ShowdownMenu, type ShowdownMenuProps } from './showdown-menu';
export { TeamDialogs } from './team-dialogs';
export {
  closeTeamDialog,
  openShareDialog,
  openShowdownExport,
  openShowdownImport,
  openTeamDialog,
  useTeamDialogState,
  type TeamDialogKind,
  type TeamDialogState,
} from './team-dialogs-store';
