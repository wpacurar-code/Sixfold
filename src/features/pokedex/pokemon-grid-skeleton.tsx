import { cn } from '@/lib/cn';
import { Skeleton } from '@/ui';

import { CARD_HEIGHT, CARD_MIN_WIDTH, GRID_GAP } from './grid-math';

function CardSkeleton() {
  return (
    <div
      style={{ height: CARD_HEIGHT }}
      className="flex flex-col rounded-lg border border-subtle bg-surface p-3"
    >
      <Skeleton className="h-3 w-12" />
      <Skeleton className="mx-auto mt-3 size-24 rounded-full" />
      <Skeleton className="mt-4 h-4 w-3/5" />
      <div className="mt-2 flex gap-1">
        <Skeleton className="h-5 w-14 rounded-sm" />
        <Skeleton className="h-5 w-14 rounded-sm" />
      </div>
      <Skeleton className="mt-auto h-1.5 w-full rounded-full" />
    </div>
  );
}

/** Placeholder with the grid's exact card geometry, so nothing shifts when results arrive. */
export function PokemonGridSkeleton({
  count = 12,
  className,
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-label="Loading Pokémon"
      className={cn('grid', className)}
      style={{
        gap: GRID_GAP,
        gridTemplateColumns: `repeat(auto-fill, minmax(${CARD_MIN_WIDTH}px, 1fr))`,
      }}
    >
      {Array.from({ length: count }, (_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  );
}
