import { Link, useNavigate } from '@tanstack/react-router';
import { CopyIcon, EllipsisIcon, FolderOpenIcon, Trash2Icon } from 'lucide-react';

import type { Game } from '@/data/schema';
import { MAX_TEAM_SIZE, type Team } from '@/domain';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  GameBadge,
  IconButton,
  Sprite,
  toast,
} from '@/ui';

import { formatRelativeTime } from './relative-time';
import { useTeamsStore } from './store';

export interface TeamTileProps {
  team: Team;
  /** `undefined` when the saved game no longer exists in the data. */
  game: Game | undefined;
  /** Pokémon display names by id, when the dataset has loaded. */
  pokemonName: (pokemonId: number) => string | undefined;
  now: number;
}

export function TeamTile({ team, game, pokemonName, now }: TeamTileProps) {
  const navigate = useNavigate();
  const accent = game?.accent ?? 'var(--text-faint)';
  const names = team.members.map((m) => m.nickname ?? pokemonName(m.pokemonId)).filter(Boolean);
  const empty = MAX_TEAM_SIZE - team.members.length;
  const rosterLabel =
    team.members.length === 0
      ? 'No Pokémon yet'
      : `${names.join(', ')}${empty > 0 ? `, ${empty} open slot${empty === 1 ? '' : 's'}` : ''}`;

  const remove = () => {
    const { deleteTeam, restoreTeam } = useTeamsStore.getState();
    const deleted = deleteTeam(team.id);
    if (!deleted) return;
    toast(`Deleted "${team.name}"`, {
      action: {
        label: 'Undo',
        onClick: () => {
          restoreTeam(deleted);
        },
      },
    });
  };

  const duplicate = () => {
    const copyId = useTeamsStore.getState().duplicateTeam(team.id);
    if (copyId) toast.success(`Duplicated "${team.name}"`);
  };

  return (
    <article className="group relative flex w-full flex-col gap-4 overflow-hidden rounded-lg border border-subtle bg-surface p-4 pt-5 shadow-raised transition-[border-color,box-shadow] duration-120 ease-standard focus-within:border-strong hover:border-strong">
      <span
        aria-hidden
        className="absolute inset-x-0 top-0 h-0.5"
        style={{ backgroundColor: accent }}
      />
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          <GameBadge
            name={game?.name ?? team.game}
            shortName={game?.shortName ?? team.game}
            accent={accent}
            className="self-start"
          />
          <h3 className="truncate text-md font-medium text-fg">
            <Link
              to="/teams/$teamId/build"
              params={{ teamId: team.id }}
              className="outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus"
            >
              {team.name}
            </Link>
          </h3>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <IconButton
              label={`Actions for ${team.name}`}
              icon={<EllipsisIcon />}
              size="sm"
              className="relative z-10 -mt-1 -mr-1"
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onSelect={() => {
                void navigate({ to: '/teams/$teamId/build', params: { teamId: team.id } });
              }}
            >
              <FolderOpenIcon aria-hidden />
              Open
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={duplicate}>
              <CopyIcon aria-hidden />
              Duplicate
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="danger" onSelect={remove}>
              <Trash2Icon aria-hidden />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div role="img" aria-label={rosterLabel} className="flex items-center gap-1.5">
        {Array.from({ length: MAX_TEAM_SIZE }, (_, slot) => {
          const member = team.members[slot];
          return (
            <span key={member?.uid ?? `empty-${slot}`} className="size-10">
              {member ? (
                <span className="grid size-10 place-items-center rounded-full bg-surface-2">
                  <Sprite
                    pokemonId={member.battleFormId ?? member.pokemonId}
                    shiny={member.shiny}
                    alt=""
                    size={40}
                  />
                </span>
              ) : (
                <span className="block size-10 rounded-full border border-dashed border-strong" />
              )}
            </span>
          );
        })}
      </div>

      <p className="flex items-center justify-between gap-2 text-xs text-muted">
        <span>
          Updated <time dateTime={team.updatedAt}>{formatRelativeTime(team.updatedAt, now)}</time>
        </span>
        <span className="numeric">
          {team.members.length}/{MAX_TEAM_SIZE}
        </span>
      </p>
    </article>
  );
}
