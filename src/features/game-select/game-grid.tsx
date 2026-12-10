import { GlobeIcon } from 'lucide-react';
import { RadioGroup } from 'radix-ui';

import type { Game } from '@/data/schema';
import { cn } from '@/lib/cn';
import { Badge, SectionLabel } from '@/ui';

import { groupGames } from './group';

export interface GameGridProps {
  games: readonly Game[];
  value: string | null;
  onValueChange: (slug: string) => void;
  'aria-label'?: string;
  className?: string;
}

const cardBase =
  'group relative flex w-full cursor-pointer items-start gap-3 rounded-md border border-subtle bg-surface py-2.5 pr-3 pl-4 text-left transition-[border-color,background-color,box-shadow] duration-120 ease-standard hover:border-strong hover:bg-surface-2 data-[state=checked]:border-accent data-[state=checked]:bg-accent-soft/40 data-[state=checked]:shadow-raised';

function GameCard({ game }: { game: Game }) {
  return (
    <RadioGroup.Item value={game.slug} className={cardBase}>
      <span
        aria-hidden
        className="absolute inset-y-2 left-1.5 w-1 rounded-full"
        style={{ backgroundColor: game.accent }}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm leading-snug font-medium text-fg">{game.name}</span>
        <span className="flex items-center gap-1.5 text-xs text-muted">
          <span className="numeric">{game.shortName}</span>
          <span aria-hidden>·</span>
          <span>Gen {game.generation}</span>
          {game.limitedData && (
            <Badge
              variant="warning"
              className="ml-1"
              title="Upstream data for this game is incomplete"
            >
              Limited data
            </Badge>
          )}
        </span>
      </span>
    </RadioGroup.Item>
  );
}

/**
 * Game picker as a single radio group: National Dex first as its own option, then every game
 * grouped by generation, newest first. Arrow keys move between games.
 */
export function GameGrid({
  games,
  value,
  onValueChange,
  'aria-label': ariaLabel = 'Game',
  className,
}: GameGridProps) {
  const { national, generations } = groupGames(games);
  return (
    <RadioGroup.Root
      aria-label={ariaLabel}
      value={value ?? ''}
      onValueChange={onValueChange}
      loop={false}
      className={cn('flex flex-col gap-5', className)}
    >
      {national && (
        <RadioGroup.Item
          value={national.slug}
          className={cn(cardBase, 'items-center gap-3 py-3 pl-3')}
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-md border border-subtle bg-surface-2 text-muted group-data-[state=checked]:text-accent-text">
            <GlobeIcon aria-hidden className="size-4" />
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-sm font-medium text-fg">{national.name}</span>
            <span className="text-xs text-muted">
              Every Pokémon, with the latest moves and mechanics. No game restrictions.
            </span>
          </span>
        </RadioGroup.Item>
      )}
      {generations.map((group) => (
        <section key={group.generation} aria-label={group.label} className="flex flex-col gap-2">
          <SectionLabel>{group.label}</SectionLabel>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {group.games.map((game) => (
              <GameCard key={game.slug} game={game} />
            ))}
          </div>
        </section>
      ))}
    </RadioGroup.Root>
  );
}
