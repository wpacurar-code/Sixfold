import { PanelLeftCloseIcon, SearchXIcon, SlidersHorizontalIcon } from 'lucide-react';
import { animate, useReducedMotion } from 'motion/react';
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';

import type { PokemonEntry } from '@/data/schema';
import {
  MemberEditorSheet,
  useCloseMemberEditor,
  useOpenMemberEditor,
} from '@/features/member-editor';
import { TeamDock } from '@/features/team-dock';
import { useCurrentTeam } from '@/features/teams';
import { cn } from '@/lib/cn';
import {
  Badge,
  Button,
  duration,
  easing,
  EmptyState,
  IconButton,
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetTitle,
} from '@/ui';

import { FilterRail } from './filter-rail';
import { PokemonDetailSheet } from './pokemon-detail-sheet';
import { PokemonGrid, type PokemonGridHandle } from './pokemon-grid';
import { ResultsToolbar } from './results-toolbar';
import {
  activeFilters,
  CLEAR_FILTERS,
  enabledDexes,
  resultsSignature,
  unsupportedFiltersPatch,
  type SearchPatch,
} from './search-filters';
import type { BuildSearch } from './search-schema';
import { useAddToTeam } from './use-add-to-team';
import { usePokedexResults } from './use-pokedex-results';

export interface SearchChangeOptions {
  /** Replace the history entry instead of pushing one (typing in the search field). */
  readonly replace?: boolean;
}

export interface BuildPageProps {
  readonly search: BuildSearch;
  readonly onSearchChange: (patch: SearchPatch, options?: SearchChangeOptions) => void;
}

/**
 * The app shell's sticky top bar: `min-h-14` plus its 1px border. The rail, toolbar and dock
 * stick right below it.
 */
const STICKY_TOP = 'lg:top-[57px]';
const STICKY_PANEL = 'lg:sticky lg:top-[57px] lg:h-[calc(100dvh-57px)]';

/** Bottom of the app shell's sticky top bar (the first `<header>` in the document). */
function topBarBottom(): number {
  return document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
}

/**
 * The builder: filter rail, Pokédex grid and team dock.
 *
 * - ≥1280px: rail · results · dock, the rail collapsible.
 * - 1024–1279px: results · dock; filters open in a sheet.
 * - <1024px: results only; filters in a sheet, the dock renders its own bottom bar.
 */
export function BuildPage({ search, onSearchChange }: BuildPageProps) {
  const { ctx } = useCurrentTeam();
  // Filtering 1,000+ Pokémon must never block typing: results render from a deferred search.
  const deferredSearch = useDeferredValue(search);
  const { pool, results } = usePokedexResults(deferredSearch, ctx);
  const filters = activeFilters(search, ctx);

  // After a game switch (or from a stale link) the URL may hold dexes, types or generations
  // the game lacks. They are already ignored when filtering; drop them from the URL too.
  useEffect(() => {
    const patch = unsupportedFiltersPatch(search, ctx);
    if (patch) onSearchChange(patch, { replace: true });
  }, [search, ctx, onSearchChange]);

  const gridRef = useRef<PokemonGridHandle>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [railOpen, setRailOpen] = useState(true);
  const [filtersSheetOpen, setFiltersSheetOpen] = useState(false);

  // Open and close are symmetric history operations (see editor-navigation.ts), shared with
  // the dock so every way into the editor behaves the same on Back.
  const pushEditor = useOpenMemberEditor();
  const closeEditor = useCloseMemberEditor();
  const openEditor = useCallback(
    (uid: string) => {
      setDetailId(null);
      pushEditor(uid);
    },
    [pushEditor],
  );
  const { add, isFull, onTeam } = useAddToTeam(openEditor);
  const openDetails = useCallback((entry: PokemonEntry) => {
    setDetailId(entry.id);
  }, []);
  const clearFilters = useCallback(() => {
    onSearchChange(CLEAR_FILTERS);
  }, [onSearchChange]);

  const getStickyInset = useCallback(() => {
    const toolbar = toolbarRef.current;
    const toolbarSticky = toolbar !== null && getComputedStyle(toolbar).position === 'sticky';
    return Math.max(topBarBottom(), toolbarSticky ? toolbar.getBoundingClientRect().bottom : 0);
  }, []);

  useResultsTransition(resultsRef, resultsSignature(deferredSearch), getStickyInset);

  const filterCount = filters.length;
  const filtersButton = (
    <Button
      variant="outline"
      className={cn(railOpen && 'xl:hidden')}
      onClick={() => {
        if (window.matchMedia('(min-width: 1280px)').matches) setRailOpen(true);
        else setFiltersSheetOpen(true);
      }}
    >
      <SlidersHorizontalIcon aria-hidden />
      Filters
      {filterCount > 0 && (
        <Badge variant="accent" className="numeric">
          {filterCount}
        </Badge>
      )}
    </Button>
  );

  return (
    <div
      className={cn(
        'mx-auto grid w-full max-w-[1600px] flex-1 items-start gap-x-6 px-3 pb-[88px] md:px-6 lg:grid-cols-[minmax(0,1fr)_344px] lg:pb-10',
        railOpen && 'xl:grid-cols-[264px_minmax(0,1fr)_344px]',
      )}
    >
      {railOpen && (
        <aside
          aria-label="Filters"
          className={cn(
            'hidden overflow-y-auto overscroll-contain py-5 pr-1 xl:block',
            STICKY_PANEL,
          )}
        >
          <FilterRail
            search={search}
            ctx={ctx}
            onSearchChange={onSearchChange}
            headerAction={
              <IconButton
                label="Hide filters"
                icon={<PanelLeftCloseIcon />}
                size="sm"
                onClick={() => {
                  setRailOpen(false);
                }}
              />
            }
          />
        </aside>
      )}

      <section aria-label="Pokédex" className="min-w-0">
        <div
          ref={toolbarRef}
          className={cn(
            'z-20 -mx-1 bg-bg/95 px-1 pt-5 pb-4 backdrop-blur-md lg:sticky',
            STICKY_TOP,
          )}
        >
          <ResultsToolbar
            search={search}
            onSearchChange={onSearchChange}
            filters={filters}
            onClearFilters={clearFilters}
            count={results.length}
            total={pool.length}
            filterButton={filtersButton}
          />
        </div>
        <div
          ref={resultsRef}
          aria-busy={deferredSearch !== search}
          className="transition-opacity duration-120 aria-busy:opacity-70"
        >
          {results.length > 0 ? (
            <PokemonGrid
              ref={gridRef}
              entries={results}
              ctx={ctx}
              dexes={enabledDexes(deferredSearch, ctx)}
              onTeam={onTeam}
              onAdd={add}
              onOpen={openDetails}
              getStickyInset={getStickyInset}
            />
          ) : (
            <NoResults onClear={filterCount > 0 ? clearFilters : undefined} />
          )}
        </div>
      </section>

      <aside aria-label="Your team" className={cn('lg:py-5', STICKY_PANEL)}>
        <TeamDock />
      </aside>

      <Sheet open={filtersSheetOpen} onOpenChange={setFiltersSheetOpen}>
        <SheetContent side="left" className="gap-0 p-0">
          <SheetDescription className="sr-only">
            Narrow the Pokédex. Changes apply immediately.
          </SheetDescription>
          <FilterRail
            search={search}
            ctx={ctx}
            onSearchChange={onSearchChange}
            heading={<SheetTitle className="text-md">Filters</SheetTitle>}
            headerClassName="pr-10"
            className="flex-1 overflow-y-auto overscroll-contain p-6"
          />
          <SheetFooter className="mt-0 border-t border-subtle px-6 py-4">
            <SheetClose asChild>
              <Button variant="primary">
                {results.length === 0 ? 'No Pokémon match' : `Show ${results.length} Pokémon`}
              </Button>
            </SheetClose>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <PokemonDetailSheet
        pokemonId={detailId}
        ctx={ctx}
        onTeam={onTeam}
        teamFull={isFull}
        onOpenChange={(open) => {
          if (!open) setDetailId(null);
        }}
        onSelect={openDetails}
        onAdd={add}
        onReturnFocus={() => gridRef.current?.focus()}
      />

      <MemberEditorSheet
        uid={search.edit}
        onOpenChange={(open) => {
          if (!open) closeEditor();
        }}
      />
    </div>
  );
}

function NoResults({ onClear }: { onClear: (() => void) | undefined }): ReactNode {
  return (
    <EmptyState
      icon={<SearchXIcon />}
      title="No Pokémon match these filters"
      description={
        onClear
          ? 'Try removing a filter, or clear them all to see the full Pokédex.'
          : 'This game has no Pokémon in the selected dexes.'
      }
      action={
        onClear && (
          <Button variant="primary" onClick={onClear}>
            Clear filters
          </Button>
        )
      }
      className="py-16"
    />
  );
}

/**
 * When the result set changes: fade the new results in (skipped for reduced motion) and, if the
 * user had scrolled past the top of the results, bring it back into view.
 */
function useResultsTransition(
  ref: RefObject<HTMLDivElement | null>,
  signature: string,
  getStickyInset: () => number,
) {
  const reduceMotion = useReducedMotion();
  const previous = useRef(signature);
  useEffect(() => {
    const element = ref.current;
    if (!element || previous.current === signature) return;
    previous.current = signature;
    const top = element.getBoundingClientRect().top - getStickyInset();
    if (top < 0) window.scrollTo({ top: window.scrollY + top });
    if (reduceMotion) return;
    const controls = animate(
      element,
      { opacity: [0.25, 1] },
      { duration: duration.base, ease: easing },
    );
    return () => {
      controls.stop();
    };
  }, [ref, signature, getStickyInset, reduceMotion]);
}
