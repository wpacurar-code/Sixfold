import { useMemo, type ReactNode } from 'react';

import type { GameContext, Team } from '@/domain';

import { bindTeamActions, CurrentTeamContext, type CurrentTeam } from './current-team';

export function CurrentTeamProvider({
  team,
  ctx,
  children,
}: {
  team: Team;
  ctx: GameContext;
  children: ReactNode;
}) {
  const teamId = team.id;
  const actions = useMemo(() => bindTeamActions(teamId), [teamId]);
  const value = useMemo<CurrentTeam>(() => ({ team, ctx, actions }), [team, ctx, actions]);
  return <CurrentTeamContext value={value}>{children}</CurrentTeamContext>;
}
