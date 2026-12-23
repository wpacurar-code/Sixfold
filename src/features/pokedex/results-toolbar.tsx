import { ArrowDownWideNarrowIcon, ArrowUpNarrowWideIcon, XIcon } from 'lucide-react';
import { memo, useCallback, type ReactNode } from 'react';

import type { SortDir, SortKey } from '@/domain';
import { cn } from '@/lib/cn';
import {
  Button,
  IconButton,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ui';

import { SearchField } from './search-field';
import type { ActiveFilter, SearchPatch } from './search-filters';
import { effectiveSortDir, SORT_KEYS, SORT_LABELS, type BuildSearch } from './search-schema';

export interface ResultsToolbarProps {
  readonly search: BuildSearch;
  readonly onSearchChange: (patch: SearchPatch, options?: { replace?: boolean }) => void;
  readonly filters: readonly ActiveFilter[];
  readonly onClearFilters: () => void;
  /** Filtered count and the size of the browsable pool. */
  readonly count: number;
  readonly total: number;
  /** "Filters" button for layouts where the rail is not visible. */
  readonly filterButton?: ReactNode;
  readonly className?: string;
}

const isSortKey = (value: string): value is SortKey =>
  (SORT_KEYS as readonly string[]).includes(value);

function countText(count: number): string {
  if (count === 0) return 'No Pokémon match';
  return `${count} Pokémon`;
}

/** Search, sort, the result count and the active filter chips above the grid. */
export function ResultsToolbar({
  search,
  onSearchChange,
  filters,
  onClearFilters,
  count,
  total,
  filterButton,
  className,
}: ResultsToolbarProps) {
  const commitQuery = useCallback(
    (q: string | undefined) => {
      onSearchChange({ q }, { replace: true });
    },
    [onSearchChange],
  );
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <div className="flex flex-wrap items-center gap-2">
        <SearchField
          value={search.q}
          onCommit={commitQuery}
          className="order-first basis-full sm:flex-1 sm:basis-auto"
        />
        {filterButton}
        <SortControl
          sort={search.sort}
          dir={effectiveSortDir(search)}
          onSearchChange={onSearchChange}
        />
      </div>
      <div className="flex min-h-7 flex-wrap items-center gap-x-3 gap-y-2">
        <p className="flex items-baseline gap-1.5 text-sm">
          <span aria-hidden className="flex items-baseline gap-1.5">
            <span className="numeric text-md font-semibold text-fg">{count}</span>
            <span className="text-muted">
              Pokémon
              {count !== total && <span className="text-faint"> of {total}</span>}
            </span>
          </span>
          <span role="status" aria-live="polite" className="sr-only">
            {countText(count)}
          </span>
        </p>
        {filters.length > 0 && (
          <ul aria-label="Active filters" className="flex flex-wrap items-center gap-1.5">
            {filters.map((filter) => (
              <li key={filter.id}>
                <button
                  type="button"
                  aria-label={`Remove filter: ${filter.label}`}
                  onClick={() => {
                    onSearchChange(filter.remove);
                  }}
                  className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-sm border border-subtle bg-surface pr-1 pl-2 text-xs font-medium text-fg transition-colors duration-120 ease-standard hover:border-strong hover:bg-surface-2"
                >
                  {filter.label}
                  <XIcon aria-hidden className="size-3 text-muted" />
                </button>
              </li>
            ))}
            <li>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs"
                onClick={onClearFilters}
              >
                Clear all
              </Button>
            </li>
          </ul>
        )}
      </div>
    </div>
  );
}

const SortControl = memo(function SortControl({
  sort,
  dir,
  onSearchChange,
}: Pick<ResultsToolbarProps, 'onSearchChange'> & { sort: SortKey; dir: SortDir }) {
  const next = dir === 'asc' ? 'desc' : 'asc';
  return (
    <div className="ml-auto flex items-center gap-1 sm:ml-0">
      <Select
        value={sort}
        onValueChange={(value) => {
          // A new sort starts in its natural direction (strongest first for stats).
          if (isSortKey(value)) onSearchChange({ sort: value, dir: undefined });
        }}
      >
        <SelectTrigger aria-label="Sort by" className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end">
          {SORT_KEYS.map((key) => (
            <SelectItem key={key} value={key}>
              {SORT_LABELS[key]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <IconButton
        label={next === 'asc' ? 'Sort ascending' : 'Sort descending'}
        icon={dir === 'asc' ? <ArrowUpNarrowWideIcon /> : <ArrowDownWideNarrowIcon />}
        variant="outline"
        onClick={() => {
          onSearchChange({ dir: next });
        }}
      />
    </div>
  );
});
