import { CheckIcon, PlusIcon } from 'lucide-react';
import { memo } from 'react';

import type { PokemonEntry, TypeSlug } from '@/data/schema';
import { cn } from '@/lib/cn';
import { Button, formatDexNumber, SectionLabel, Sprite, TypeBadge } from '@/ui';

import { cardLabel, type PokemonCardData } from './card-data';

import { CARD_HEIGHT } from './grid-math';
import { MAX_BST } from './search-schema';

export interface PokemonCardProps {
  readonly data: PokemonCardData;
  readonly id: string;
  readonly colIndex: number;
  readonly active: boolean;
  readonly onTeam: boolean;
  readonly onOpen: (entry: PokemonEntry) => void;
  readonly onAdd: (entry: PokemonEntry) => void;
}

/**
 * One Pokédex card (a grid cell). Clicking opens details; the Add button appears on hover and is
 * always shown on touch screens. Keyboard interaction lives on the grid (single tab stop), so
 * the inner buttons are out of the tab order.
 */
export const PokemonCard = memo(function PokemonCard({
  data,
  id,
  colIndex,
  active,
  onTeam,
  onOpen,
  onAdd,
}: PokemonCardProps) {
  const { entry, types, bst } = data;
  const addLabel = `Add ${entry.displayName} to team`;
  const primary = types[0];
  return (
    <div
      role="gridcell"
      id={id}
      aria-colindex={colIndex}
      aria-label={cardLabel(data, onTeam)}
      data-active={active}
      style={{ height: CARD_HEIGHT }}
      className={cn(
        'group/card relative rounded-lg border border-subtle bg-surface shadow-raised contain-layout',
        'transition-[translate,box-shadow,border-color] duration-200 ease-standard',
        'hover:-translate-y-0.5 hover:border-strong hover:shadow-overlay',
        'group-focus-visible/grid:data-[active=true]:-translate-y-0.5 group-focus-visible/grid:data-[active=true]:outline-2 group-focus-visible/grid:data-[active=true]:outline-offset-2 group-focus-visible/grid:data-[active=true]:outline-focus',
      )}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={`Details for ${entry.displayName}`}
        onClick={() => {
          onOpen(entry);
        }}
        className="absolute inset-0 z-0 cursor-pointer rounded-lg"
      />
      <div className="pointer-events-none relative flex h-full flex-col p-3">
        <div className="flex h-5 items-center justify-between gap-2">
          <span className="flex min-w-0 items-baseline gap-1.5">
            <span className="numeric text-xs text-muted">{formatDexNumber(data.dexNumber)}</span>
            {data.dexLabel !== null && (
              <span className="truncate text-2xs text-faint">{data.dexLabel}</span>
            )}
            {data.transferOnly && (
              <span className="truncate text-2xs text-faint">Transfer only</span>
            )}
          </span>
          {onTeam && (
            <span
              title="On your team"
              className="grid size-5 shrink-0 place-items-center rounded-full bg-success-soft text-success"
            >
              <CheckIcon aria-hidden className="size-3" strokeWidth={3} />
            </span>
          )}
        </div>
        <div
          data-type={primary}
          className="relative mx-auto mt-1 grid size-[104px] place-items-center rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--type)_30%,transparent),transparent)]"
        >
          <Sprite
            pokemonId={entry.id}
            alt=""
            size={96}
            className="transition-transform duration-200 ease-standard group-hover/card:scale-[1.04]"
          />
        </div>
        <p className="mt-2 truncate text-base font-medium text-fg">{entry.displayName}</p>
        <div className="mt-1 flex gap-1">
          {types.map((type) => (
            <TypeBadge key={type} type={type} size="sm" />
          ))}
        </div>
        <BstMeter value={bst} type={primary} />
      </div>
      {/* A native tooltip: a floating one per card is a large part of the cost of a new result. */}
      <Button
        aria-label={addLabel}
        title={addLabel}
        variant="primary"
        size="icon"
        tabIndex={-1}
        onClick={() => {
          onAdd(entry);
        }}
        className="absolute top-[88px] right-3 z-10 size-8 rounded-full opacity-0 shadow-overlay transition-[opacity,translate] duration-120 group-hover/card:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
      >
        <PlusIcon />
      </Button>
    </div>
  );
});

function BstMeter({ value, type }: { value: number; type: TypeSlug | undefined }) {
  return (
    <div className="mt-auto flex items-center gap-2" aria-hidden>
      <SectionLabel className="text-faint">BST</SectionLabel>
      <span className="h-1 flex-1 overflow-hidden rounded-full bg-surface-3">
        <span
          data-type={type}
          className="block h-full origin-left rounded-full bg-type"
          style={{ transform: `scaleX(${Math.min(value / MAX_BST, 1)})` }}
        />
      </span>
      <span className="numeric text-xs text-muted">{value}</span>
    </div>
  );
}
