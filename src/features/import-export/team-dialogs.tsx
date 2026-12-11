import { useParams } from '@tanstack/react-router';
import { lazy, Suspense, useEffect, useState } from 'react';

import { EXPORT_SHOWDOWN_EVENT, IMPORT_SHOWDOWN_EVENT } from '@/features/command-palette/events';
import { useRegisterShareHandler } from '@/features/shell/share-action';
import { whenIdle } from '@/lib/idle';

import {
  openShareDialog,
  openShowdownExport,
  openShowdownImport,
  registerHost,
  useIsPrimaryHost,
  useTeamDialogState,
} from './team-dialogs-store';

/** The dialogs themselves load on first use (or when the browser is idle). */
const loadView = () => import('./team-dialog-view');
const TeamDialogView = lazy(loadView);

/**
 * Renders whichever team dialog is open (`openShowdownImport`, `openShowdownExport`,
 * `openShareDialog`). While mounted it also:
 * - makes the top bar's Share button open the Share dialog;
 * - opens the import/export dialogs on the command palette's `IMPORT_SHOWDOWN_EVENT` /
 *   `EXPORT_SHOWDOWN_EVENT`, for the team in the current route (`$teamId`).
 *
 * This component is light: the dialogs (and the Showdown and share code behind them) are loaded
 * the first time one opens, and preloaded when the browser is idle.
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
  useEffect(() => whenIdle(() => void loadView()), []);
  const state = useTeamDialogState();
  if (!state) return null;
  return (
    <Suspense fallback={null}>
      <TeamDialogView state={state} />
    </Suspense>
  );
}
