import { useMemo } from 'react';
import { useStore } from 'zustand';

import type { Team } from '@/domain';

import { getTeam } from './migrations';
import { useTeamsStore } from './store';

/** One team by id, or `undefined` once it no longer exists (deleted, undone). */
export function useTeam(teamId: string | undefined): Team | undefined {
  return useTeamsStore((state) =>
    teamId === undefined ? undefined : getTeam(state.teams, teamId),
  );
}

/** Every saved team, most recently edited first. */
export function useTeamsList(): readonly Team[] {
  const teams = useTeamsStore((state) => state.teams);
  return useMemo(
    () => Object.values(teams).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [teams],
  );
}

export interface TeamHistory {
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  clear: () => void;
}

const { undo, redo, clear } = useTeamsStore.temporal.getState();
const undoOnce = () => {
  undo();
};
const redoOnce = () => {
  redo();
};

/** Undo/redo over all saved teams (zundo, 50 steps). */
export function useTeamHistory(): TeamHistory {
  const canUndo = useStore(useTeamsStore.temporal, (state) => state.pastStates.length > 0);
  const canRedo = useStore(useTeamsStore.temporal, (state) => state.futureStates.length > 0);
  return { canUndo, canRedo, undo: undoOnce, redo: redoOnce, clear };
}
