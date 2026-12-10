import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useId, useState, type SubmitEvent } from 'react';

import { prefetchDataset, useGames } from '@/data/hooks';
import { defaultGame, GameGrid } from '@/features/game-select';
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  ScrollArea,
} from '@/ui';

import { useTeamsList } from './hooks';
import { MAX_TEAM_NAME_LENGTH, normalizeTeamName, useTeamsStore } from './store';

export interface NewTeamDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** "Scarlet & Violet team", or "Scarlet & Violet team 2" if that name is taken. */
function suggestName(gameName: string, taken: ReadonlySet<string>): string {
  const base = normalizeTeamName(`${gameName} team`);
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) {
    const candidate = normalizeTeamName(`${gameName} team ${n}`);
    if (!taken.has(candidate)) return candidate;
  }
}

export function NewTeamDialog({ open, onOpenChange }: NewTeamDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(760px,calc(100dvh-2rem))] max-w-2xl flex-col gap-0 p-0">
        {open && (
          <NewTeamForm
            onDone={() => {
              onOpenChange(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function NewTeamForm({ onDone }: { onDone: () => void }) {
  const games = useGames();
  const teams = useTeamsList();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const nameId = useId();

  // Start from the game of the most recently edited team, else the newest mainline game.
  const [gameSlug, setGameSlug] = useState<string | null>(
    () =>
      games.find((game) => game.slug === teams[0]?.game)?.slug ?? defaultGame(games)?.slug ?? null,
  );
  const [customName, setCustomName] = useState<string | null>(null);

  const game = games.find((candidate) => candidate.slug === gameSlug);
  const suggested = suggestName(game?.name ?? 'New', new Set(teams.map((team) => team.name)));
  const name = customName ?? suggested;

  // Warm the large shared files while the user is choosing.
  useEffect(() => {
    void prefetchDataset(queryClient);
  }, [queryClient]);

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!game) return;
    const teamId = useTeamsStore
      .getState()
      .createTeam({ name: normalizeTeamName(name, suggested), game: game.slug });
    onDone();
    void navigate({ to: '/teams/$teamId/build', params: { teamId } });
  };

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <DialogHeader className="px-6 pt-6">
        <DialogTitle>New team</DialogTitle>
        <DialogDescription>
          Pick the game you're playing. The Pokédex, moves and mechanics follow it, and you can
          switch later.
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-1.5 px-6 pt-5 pb-4">
        <Label htmlFor={nameId}>Name</Label>
        <Input
          id={nameId}
          value={name}
          maxLength={MAX_TEAM_NAME_LENGTH}
          onChange={(event) => {
            setCustomName(event.target.value);
          }}
          onFocus={(event) => {
            if (customName === null) event.target.select();
          }}
        />
      </div>
      <div className="min-h-0 flex-1 border-y border-subtle bg-bg">
        <ScrollArea className="h-full max-h-[440px]">
          <GameGrid
            games={games}
            value={gameSlug}
            onValueChange={setGameSlug}
            aria-label="Game"
            className="px-6 py-4"
          />
        </ScrollArea>
      </div>
      <DialogFooter className="items-center px-6 py-4">
        <p className="mr-auto hidden text-sm text-muted sm:block">
          {game ? (
            <>
              Building for <span className="font-medium text-fg">{game.name}</span>
            </>
          ) : (
            'Choose a game to continue'
          )}
        </p>
        <DialogClose asChild>
          <Button variant="ghost">Cancel</Button>
        </DialogClose>
        <Button type="submit" variant="primary" disabled={!game}>
          Create team
        </Button>
      </DialogFooter>
    </form>
  );
}
