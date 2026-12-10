/**
 * The team being edited under `/teams/$teamId`, for phase 2 features (builder, editor,
 * analysis, card). Provided by the team layout route; `useCurrentTeam()` throws outside it.
 */
import { createContext, use } from 'react';

import type { GameContext, Team, TeamMember } from '@/domain';
import { invariant } from '@/lib/invariant';

import { useTeamsStore, type MemberPatch } from './store';

/** Store actions bound to the current team. Stable for the lifetime of the team route. */
export interface CurrentTeamActions {
  rename: (name: string) => void;
  setGame: (game: string) => void;
  /** Returns false when the team already has six members. */
  addMember: (member: TeamMember) => boolean;
  updateMember: (uid: string, patch: MemberPatch) => void;
  /** Returns the removed member, for an undo toast. */
  removeMember: (uid: string) => TeamMember | null;
  moveMember: (from: number, to: number) => void;
  replaceMembers: (members: readonly TeamMember[]) => void;
}

export interface CurrentTeam {
  /** Live team state; re-renders on every change. */
  team: Team;
  /** Game context for `team.game` (dataset + shard). Same instance until the game changes. */
  ctx: GameContext;
  actions: CurrentTeamActions;
}

export const CurrentTeamContext = createContext<CurrentTeam | null>(null);

export function bindTeamActions(teamId: string): CurrentTeamActions {
  const store = useTeamsStore.getState();
  return {
    rename: (name) => {
      store.renameTeam(teamId, name);
    },
    setGame: (game) => {
      store.setGame(teamId, game);
    },
    addMember: (member) => store.addMember(teamId, member),
    updateMember: (uid, patch) => {
      store.updateMember(teamId, uid, patch);
    },
    removeMember: (uid) => store.removeMember(teamId, uid),
    moveMember: (from, to) => {
      store.moveMember(teamId, from, to);
    },
    replaceMembers: (members) => {
      store.replaceMembers(teamId, members);
    },
  };
}

/** The current team, its game context and bound actions. Only valid under `/teams/$teamId`. */
export function useCurrentTeam(): CurrentTeam {
  const value = use(CurrentTeamContext);
  invariant(value, 'useCurrentTeam must be used inside the /teams/$teamId route');
  return value;
}
