/**
 * Which team dialog is open. Module-level so any part of the app (pages, the command palette,
 * the shell's Share button) can open a dialog with a plain function call; `<TeamDialogs />`
 * renders it.
 */
import { useSyncExternalStore } from 'react';

export type TeamDialogKind = 'import' | 'export' | 'share';

export interface TeamDialogState {
  readonly kind: TeamDialogKind;
  readonly teamId: string;
  /** False while the dialog animates out; kind/team are kept so the content stays put. */
  readonly open: boolean;
}

let state: TeamDialogState | null = null;
const listeners = new Set<() => void>();

function setState(next: TeamDialogState | null) {
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => state;

/** Open a team dialog. Requires a mounted `<TeamDialogs />` (team pages mount one). */
export function openTeamDialog(kind: TeamDialogKind, teamId: string): void {
  setState({ kind, teamId, open: true });
}

/** Paste Showdown text into the team (replace or add). */
export function openShowdownImport(teamId: string): void {
  openTeamDialog('import', teamId);
}

/** Show the team as Showdown text with a copy button. */
export function openShowdownExport(teamId: string): void {
  openTeamDialog('export', teamId);
}

/** Show the team's share link with a copy button. */
export function openShareDialog(teamId: string): void {
  openTeamDialog('share', teamId);
}

export function closeTeamDialog(): void {
  if (state?.open) setState({ ...state, open: false });
}

/** The current dialog, or `null` when none has been opened. */
export function useTeamDialogState(): TeamDialogState | null {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

// ---------------------------------------------------------------------------------------------
// Host election: several `<TeamDialogs />` may be mounted (a page and the command palette); only
// the first one renders dialogs and owns the shell's share handler.
// ---------------------------------------------------------------------------------------------

const hosts: symbol[] = [];
const hostListeners = new Set<() => void>();

function emitHosts() {
  for (const listener of hostListeners) listener();
}

export function registerHost(id: symbol): () => void {
  hosts.push(id);
  emitHosts();
  return () => {
    const index = hosts.indexOf(id);
    if (index !== -1) hosts.splice(index, 1);
    emitHosts();
  };
}

function subscribeHosts(listener: () => void) {
  hostListeners.add(listener);
  return () => {
    hostListeners.delete(listener);
  };
}

/** True while `id` is the elected (first registered) host. */
export function useIsPrimaryHost(id: symbol): boolean {
  return useSyncExternalStore(
    subscribeHosts,
    () => hosts[0] === id,
    () => false,
  );
}
