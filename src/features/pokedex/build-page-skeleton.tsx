import { Skeleton } from '@/ui';

import { PokemonGridSkeleton } from './pokemon-grid-skeleton';

/** Route-level placeholder with the build page's layout (shown while the page chunk loads). */
export function BuildPageSkeleton() {
  return (
    <div className="mx-auto grid w-full max-w-[1600px] flex-1 items-start gap-x-6 px-3 pb-[88px] md:px-6 lg:grid-cols-[minmax(0,1fr)_344px] xl:grid-cols-[264px_minmax(0,1fr)_344px]">
      <div aria-hidden className="hidden flex-col gap-6 py-5 xl:flex">
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
      <div className="flex min-w-0 flex-col gap-4 pt-5">
        <div aria-hidden className="flex gap-2">
          <Skeleton className="h-9 flex-1" />
          <Skeleton className="h-9 w-44" />
        </div>
        <Skeleton aria-hidden className="h-5 w-32" />
        <PokemonGridSkeleton className="mt-2" />
      </div>
      <div aria-hidden className="hidden flex-col gap-2 py-5 lg:flex">
        <Skeleton className="h-6 w-32" />
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    </div>
  );
}
