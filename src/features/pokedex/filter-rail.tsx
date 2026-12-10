import { RotateCcwIcon } from 'lucide-react';
import { useId, useMemo, type ReactNode } from 'react';

import { typesInGen, type GameContext } from '@/domain';
import { DexToggles } from '@/features/game-select';
import { cn } from '@/lib/cn';
import { Button, SectionLabel } from '@/ui';

import {
  ChoiceFilter,
  FilterSection,
  GenerationChips,
  MinBstSlider,
  MoveFilter,
  TypeChips,
} from './filter-controls';
import { poolMoves } from './pokemon-info';
import {
  activeFilters,
  CLEAR_FILTERS,
  nonEmpty,
  toggleNumber,
  toggleType,
  type SearchPatch,
} from './search-filters';
import type { BuildSearch } from './search-schema';

export interface FilterRailProps {
  readonly search: BuildSearch;
  readonly ctx: GameContext;
  readonly onSearchChange: (patch: SearchPatch) => void;
  /** Extra control in the header, e.g. "Hide filters" on desktop. */
  readonly headerAction?: ReactNode;
  /** The "Filters" heading; a sheet passes its `SheetTitle` here. */
  readonly heading?: ReactNode;
  /** Classes for the header row (e.g. room for a sheet's close button). */
  readonly headerClassName?: string;
  readonly className?: string;
}

type Tri = 'all' | 'only' | 'hide';
const TRI_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'only', label: 'Only' },
  { value: 'hide', label: 'Hide' },
] as const;

type Evolution = 'all' | 'final' | 'unevolved';
const EVOLUTION_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'final', label: 'Fully evolved' },
  { value: 'unevolved', label: 'Can evolve' },
] as const;

const fromTri = (value: Tri) => (value === 'all' ? undefined : value);

/** Pool has Pokémon with no regional dex number (only obtainable by transfer). */
const hasTransferOnly = (ctx: GameContext) =>
  ctx.shard.pool.some((entry) => Object.keys(entry.dex).length === 0);

/** Every Pokédex filter, URL-driven. Rendered as a sticky rail on desktop and in a sheet below. */
export function FilterRail({
  search,
  ctx,
  onSearchChange,
  headerAction,
  heading = <h2 className="text-md font-semibold">Filters</h2>,
  headerClassName,
  className,
}: FilterRailProps) {
  const moveFieldId = useId();
  const { game } = ctx;
  const types = useMemo(() => typesInGen(ctx.data.typeChart, game.generation), [ctx, game]);
  const moves = useMemo(() => poolMoves(ctx), [ctx]);
  const showDexes = game.dexes.length > 1 || (game.dexes.length === 1 && hasTransferOnly(ctx));
  const filterCount = activeFilters(search, ctx).length;

  return (
    <div className={cn('flex flex-col gap-6', className)}>
      <div className={cn('flex items-center justify-between gap-2', headerClassName)}>
        {heading}
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            disabled={filterCount === 0}
            onClick={() => {
              onSearchChange(CLEAR_FILTERS);
            }}
          >
            <RotateCcwIcon aria-hidden />
            Reset
          </Button>
          {headerAction}
        </div>
      </div>

      {showDexes && (
        <DexToggles
          dexes={game.dexes.length > 1 ? game.dexes : []}
          value={search.dex ?? []}
          onChange={(dex) => {
            onSearchChange({ dex: nonEmpty(dex) });
          }}
          includeTransfers={search.transfers}
          onIncludeTransfersChange={(transfers) => {
            onSearchChange({ transfers });
          }}
        />
      )}

      <FilterSection label="Type" aside={<span className="text-2xs text-faint">Up to 2</span>}>
        {(labelId) => (
          <TypeChips
            labelledBy={labelId}
            types={types}
            selected={search.types ?? []}
            onToggle={(type) => {
              onSearchChange({ types: nonEmpty(toggleType(search.types, type)) });
            }}
          />
        )}
      </FilterSection>

      {game.generation > 1 && (
        <FilterSection label="Generation">
          {(labelId) => (
            <GenerationChips
              labelledBy={labelId}
              maxGeneration={game.generation}
              selected={search.gens ?? []}
              onToggle={(gen) => {
                onSearchChange({ gens: nonEmpty(toggleNumber(search.gens, gen)) });
              }}
            />
          )}
        </FilterSection>
      )}

      <FilterSection label="Legendary">
        {() => (
          <ChoiceFilter<Tri>
            label="Legendary"
            value={search.legendary ?? 'all'}
            options={TRI_OPTIONS}
            onChange={(value) => {
              onSearchChange({ legendary: fromTri(value) });
            }}
          />
        )}
      </FilterSection>

      <FilterSection label="Mythical">
        {() => (
          <ChoiceFilter<Tri>
            label="Mythical"
            value={search.mythical ?? 'all'}
            options={TRI_OPTIONS}
            onChange={(value) => {
              onSearchChange({ mythical: fromTri(value) });
            }}
          />
        )}
      </FilterSection>

      <FilterSection label="Evolution">
        {() => (
          <ChoiceFilter<Evolution>
            label="Evolution"
            value={search.evolved ?? 'all'}
            options={EVOLUTION_OPTIONS}
            onChange={(value) => {
              onSearchChange({ evolved: value === 'all' ? undefined : value });
            }}
          />
        )}
      </FilterSection>

      <FilterSection label="Base stat total">
        {() => (
          <MinBstSlider
            value={search.minBst}
            onCommit={(minBst) => {
              onSearchChange({ minBst });
            }}
          />
        )}
      </FilterSection>

      <section className="flex flex-col gap-2">
        <SectionLabel asChild>
          <label htmlFor={moveFieldId}>Learns move</label>
        </SectionLabel>
        <MoveFilter
          id={moveFieldId}
          moves={moves}
          game={game}
          value={search.move}
          onChange={(move) => {
            onSearchChange({ move });
          }}
        />
      </section>
    </div>
  );
}
