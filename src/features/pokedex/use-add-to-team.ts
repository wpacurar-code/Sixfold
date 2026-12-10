import { useCallback, useMemo } from 'react';

import type { PokemonEntry } from '@/data/schema';
import { createMember, MAX_TEAM_SIZE } from '@/domain';
import { useCurrentTeam } from '@/features/teams';
import { toast } from '@/ui';

const TEAM_FULL_TOAST_ID = 'pokedex:team-full';

export interface AddToTeam {
  /** Adds a fresh member for `entry`; returns false (with a toast) when the team is full. */
  readonly add: (entry: PokemonEntry) => boolean;
  readonly isFull: boolean;
  /** Pokémon ids already on the team. */
  readonly onTeam: ReadonlySet<number>;
}

/**
 * Adding from the Pokédex: builds a default member for the game, confirms with a toast whose
 * "Edit" action opens the member editor, and explains a full team instead of failing silently.
 */
export function useAddToTeam(onEdit: (uid: string) => void): AddToTeam {
  const { team, ctx, actions } = useCurrentTeam();
  const isFull = team.members.length >= MAX_TEAM_SIZE;
  const onTeam = useMemo(() => new Set(team.members.map((m) => m.pokemonId)), [team.members]);

  const add = useCallback(
    (entry: PokemonEntry) => {
      const uid = crypto.randomUUID();
      const added = !isFull && actions.addMember(createMember(entry.id, uid, ctx));
      if (!added) {
        toast.warning('Your team is full', {
          id: TEAM_FULL_TOAST_ID,
          description: `Remove a member to make room for ${entry.displayName}.`,
        });
        return false;
      }
      toast(`${entry.displayName} joined the team`, {
        action: {
          label: 'Edit',
          onClick: () => {
            onEdit(uid);
          },
        },
      });
      return true;
    },
    [actions, ctx, isFull, onEdit],
  );

  return { add, isFull, onTeam };
}
