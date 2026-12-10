import { useQueryClient } from '@tanstack/react-query';
import { Command } from 'cmdk';
import { CheckIcon, ChevronDownIcon, LoaderIcon, SearchIcon } from 'lucide-react';
import { useState } from 'react';

import { ensureGameData, useGames } from '@/data/hooks';
import type { Game } from '@/data/schema';
import { cn } from '@/lib/cn';
import {
  Badge,
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  GameBadge,
  Popover,
  PopoverContent,
  PopoverTrigger,
  toast,
} from '@/ui';

import { groupGames } from './group';

export interface GameSwitcherProps {
  /** The team's current game slug. */
  gameSlug: string;
  /** Members on the team; switching a non-empty team asks for confirmation first. */
  memberCount: number;
  /** Called after the new game's data has loaded. */
  onSwitch: (gameSlug: string) => void;
  className?: string;
}

const itemClass =
  'relative flex cursor-pointer items-center gap-2.5 rounded-sm py-1.5 pr-8 pl-2 text-base outline-none select-none data-[selected=true]:bg-surface-2';
const groupClass =
  '[&_[cmdk-group-heading]]:section-label [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:pb-1';

function GameRow({ game, current }: { game: Game; current: boolean }) {
  return (
    <>
      <span
        aria-hidden
        className="size-2 shrink-0 rounded-full"
        style={{ backgroundColor: game.accent }}
      />
      <span className="min-w-0 flex-1 truncate">{game.name}</span>
      {game.limitedData && <Badge variant="warning">Limited</Badge>}
      <span className="numeric text-xs text-faint">{game.shortName}</span>
      {current && <CheckIcon aria-hidden className="absolute right-2 size-4 text-accent-text" />}
    </>
  );
}

/**
 * The game pill in the team bar. Opens a searchable list grouped by generation. Members are
 * never removed on a switch; validation flags the ones the new game doesn't have.
 */
export function GameSwitcher({ gameSlug, memberCount, onSwitch, className }: GameSwitcherProps) {
  const games = useGames();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<Game | null>(null);
  const [loading, setLoading] = useState<string | null>(null);

  const current = games.find((game) => game.slug === gameSlug);
  const { national, generations } = groupGames(games);

  const switchTo = async (game: Game) => {
    setPending(null);
    setLoading(game.slug);
    try {
      // Load first so the builder never flashes a skeleton mid-switch.
      await ensureGameData(queryClient, game.slug);
      onSwitch(game.slug);
      toast.success(`Switched to ${game.name}`);
    } catch {
      toast.error(`Couldn't load ${game.name}`, {
        description: 'Check your connection and try again. Your team is unchanged.',
      });
    } finally {
      setLoading(null);
    }
  };

  const choose = (game: Game) => {
    setOpen(false);
    if (game.slug === gameSlug) return;
    if (memberCount > 0) setPending(game);
    else void switchTo(game);
  };

  const renderItem = (game: Game) => (
    <Command.Item
      key={game.slug}
      value={game.slug}
      keywords={[game.name, game.shortName, `gen ${game.generation}`]}
      onSelect={() => {
        choose(game);
      }}
      className={itemClass}
    >
      <GameRow game={game} current={game.slug === gameSlug} />
    </Command.Item>
  );

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={`Game: ${current?.name ?? gameSlug}. Change game`}
            disabled={loading !== null}
            className={cn(
              'group inline-flex h-8 cursor-pointer items-center gap-1 rounded-full pr-1.5 transition-colors duration-120 ease-standard hover:bg-surface-2 disabled:cursor-progress',
              className,
            )}
          >
            <GameBadge
              name={current?.name ?? gameSlug}
              shortName={current?.shortName ?? gameSlug}
              accent={current?.accent ?? 'var(--text-faint)'}
              className="group-hover:border-strong"
            />
            {loading === null ? (
              <ChevronDownIcon aria-hidden className="size-3.5 text-muted" />
            ) : (
              <LoaderIcon aria-hidden className="size-3.5 animate-spin text-muted" />
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-[22rem] p-0">
          <Command loop label="Search games" defaultValue={gameSlug}>
            <div className="flex items-center gap-2 border-b border-subtle px-3">
              <SearchIcon aria-hidden className="size-4 shrink-0 text-faint" />
              <Command.Input
                placeholder="Search games…"
                className="h-10 w-full bg-transparent text-base text-fg outline-none placeholder:text-faint"
              />
            </div>
            <Command.List className="max-h-80 scroll-py-1 overflow-y-auto p-1">
              <Command.Empty className="px-2 py-6 text-center text-sm text-muted">
                No game matches that.
              </Command.Empty>
              {national && (
                <Command.Group heading="No restrictions" className={groupClass}>
                  {renderItem(national)}
                </Command.Group>
              )}
              {generations.map((group) => (
                <Command.Group key={group.generation} heading={group.label} className={groupClass}>
                  {group.games.map(renderItem)}
                </Command.Group>
              ))}
            </Command.List>
          </Command>
        </PopoverContent>
      </Popover>

      <Dialog
        open={pending !== null}
        onOpenChange={(next) => {
          if (!next) setPending(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Switch to {pending?.name}?</DialogTitle>
            <DialogDescription>
              Members not available in {pending?.name} will be flagged. Nothing is removed, and you
              can switch back at any time.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost">Keep {current?.shortName ?? 'current game'}</Button>
            </DialogClose>
            <Button
              variant="primary"
              onClick={() => {
                if (pending) void switchTo(pending);
              }}
            >
              Switch game
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
