import { getRouteApi } from '@tanstack/react-router';
import { useMemo } from 'react';

import { MAX_TEAM_SIZE, type TeamMember } from '@/domain';
import { useCurrentTeam, useTeamsStore } from '@/features/teams';
import { toast } from '@/ui';

import { insertMember, slotName, slotInfo } from './dock-model';

const buildRoute = getRouteApi('/teams/$teamId/build');

/** Id of the Pokédex search input on the build page; empty slots focus it. */
export const POKEDEX_SEARCH_ID = 'pokedex-search';

export interface DockActions {
  /** Open the member editor (`?edit=<uid>` on the build route). */
  edit: (uid: string) => void;
  /** Remove with an Undo toast that re-inserts the member at the same position. */
  remove: (uid: string) => void;
  /** Insert a copy (fresh uid) right after the member. */
  duplicate: (uid: string) => void;
  move: (from: number, to: number) => void;
  /** Remove every member, with an Undo toast. */
  clear: () => void;
  /** Focus the Pokédex search so the user can add a Pokémon. */
  focusSearch: () => void;
}

/** Slot actions bound to the current team, with undo toasts. Stable for the team route. */
export function useDockActions(): DockActions {
  const { team, ctx, actions } = useCurrentTeam();
  const navigate = buildRoute.useNavigate();
  const teamId = team.id;

  return useMemo((): DockActions => {
    /** Members as stored right now (undo handlers run long after this render). */
    const liveMembers = (): readonly TeamMember[] =>
      useTeamsStore.getState().teams[teamId]?.members ?? [];

    return {
      edit: (uid) => {
        void navigate({ search: (prev) => ({ ...prev, edit: uid }), resetScroll: false });
      },
      remove: (uid) => {
        const index = liveMembers().findIndex((m) => m.uid === uid);
        const removed = actions.removeMember(uid);
        if (!removed) return;
        const name = slotName(slotInfo(removed, ctx));
        toast(`${name} removed`, {
          id: `team-dock:remove:${uid}`,
          action: {
            label: 'Undo',
            onClick: () => {
              const members = liveMembers();
              const next = insertMember(members, removed, index);
              if (next === members) {
                toast.error(`Couldn't restore ${name}`, {
                  description: 'The team is already full.',
                });
                return;
              }
              actions.replaceMembers(next);
            },
          },
        });
      },
      duplicate: (uid) => {
        const members = liveMembers();
        const index = members.findIndex((m) => m.uid === uid);
        const source = members[index];
        if (!source || members.length >= MAX_TEAM_SIZE) return;
        actions.replaceMembers(
          insertMember(members, { ...source, uid: crypto.randomUUID() }, index + 1),
        );
      },
      move: (from, to) => {
        actions.moveMember(from, to);
      },
      clear: () => {
        const previous = liveMembers();
        if (previous.length === 0) return;
        actions.replaceMembers([]);
        toast('Team cleared', {
          id: 'team-dock:clear',
          action: {
            label: 'Undo',
            onClick: () => {
              if (liveMembers().length > 0) {
                toast.error("Couldn't restore the team", {
                  description: 'Pokémon were added after it was cleared. Use Undo (Ctrl+Z).',
                });
                return;
              }
              actions.replaceMembers(previous);
            },
          },
        });
      },
      focusSearch: () => {
        const input = document.getElementById(POKEDEX_SEARCH_ID);
        if (!input) {
          window.scrollTo({ top: 0 });
          return;
        }
        input.scrollIntoView({ block: 'center' });
        input.focus();
      },
    };
  }, [actions, ctx, navigate, teamId]);
}
