import { useNavigate } from '@tanstack/react-router';
import { Share2Icon } from 'lucide-react';

import { GameSwitcher } from '@/features/game-select';
import { TeamNameField, useTeam, useTeamsStore } from '@/features/teams';
import { Button } from '@/ui';

import { useShareHandler } from './share-action';
import { TeamNav } from './team-nav';

/** Team name, view switcher, game pill and Share; rendered by the shell on team routes. */
export function TeamBar({ teamId }: { teamId: string }) {
  const team = useTeam(teamId);
  const shareHandler = useShareHandler();
  const navigate = useNavigate();
  if (!team) return null;

  const share = () => {
    if (shareHandler) shareHandler(team.id);
    else void navigate({ to: '/teams/$teamId/card', params: { teamId: team.id } });
  };
  const empty = team.members.length === 0;

  return (
    <>
      <div className="flex min-w-0 flex-1 items-center gap-1 md:flex-initial">
        <span aria-hidden className="mx-1 hidden h-5 w-px bg-strong sm:block" />
        <TeamNameField
          name={team.name}
          onRename={(name) => {
            useTeamsStore.getState().renameTeam(team.id, name);
          }}
          className="max-w-[14rem] lg:max-w-[20rem]"
        />
      </div>
      <TeamNav
        teamId={team.id}
        className="order-last w-full pb-2 md:order-none md:w-auto md:pb-0 md:[&_li]:flex-initial"
      />
      <div className="ml-auto flex items-center gap-1.5">
        <GameSwitcher
          gameSlug={team.game}
          memberCount={team.members.length}
          onSwitch={(game) => {
            useTeamsStore.getState().setGame(team.id, game);
          }}
        />
        <Button
          variant="primary"
          size="sm"
          onClick={share}
          disabled={empty}
          title={empty ? 'Add a Pokémon to share this team' : undefined}
          aria-label="Share team"
        >
          <Share2Icon aria-hidden />
          <span className="hidden lg:inline">Share</span>
        </Button>
      </div>
    </>
  );
}
