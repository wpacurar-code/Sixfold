import { Skeleton } from '@/ui';

/** Placeholder in the shape of the builder: filter rail, Pokémon grid, team dock. */
export function TeamLayoutSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading team"
      className="mx-auto grid w-full max-w-[1600px] gap-6 px-4 py-6 md:px-6 lg:grid-cols-[232px_minmax(0,1fr)_300px]"
    >
      <div className="hidden flex-col gap-5 lg:flex">
        <Skeleton className="h-9 w-full" />
        {[0, 1, 2].map((group) => (
          <div key={group} className="flex flex-col gap-2">
            <Skeleton className="h-3 w-20" />
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-6 w-16 rounded-sm" />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 flex-1" />
          <Skeleton className="h-9 w-28" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 12 }, (_, i) => (
            <div
              key={i}
              className="flex flex-col gap-3 rounded-lg border border-subtle bg-surface p-3"
            >
              <Skeleton className="aspect-square w-full rounded-md" />
              <Skeleton className="h-4 w-3/4" />
              <div className="flex gap-1.5">
                <Skeleton className="h-5 w-14 rounded-sm" />
                <Skeleton className="h-5 w-14 rounded-sm" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="hidden flex-col gap-2 lg:flex">
        <Skeleton className="mb-2 h-3 w-24" />
        {Array.from({ length: 6 }, (_, i) => (
          <div
            key={i}
            className="flex items-center gap-3 rounded-lg border border-subtle bg-surface p-2.5"
          >
            <Skeleton className="size-11 rounded-full" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-3.5 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
        ))}
      </div>
      <span className="sr-only">Loading team…</span>
    </div>
  );
}
