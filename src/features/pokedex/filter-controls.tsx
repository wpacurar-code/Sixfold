/**
 * The individual controls of the filter rail. Each is URL-agnostic: value in, change out, and
 * memoised, so that using one never renders the others.
 */
import { XIcon } from 'lucide-react';
import { memo, useId, useState, type ReactNode } from 'react';

import type { Game, Move, TypeSlug } from '@/data/schema';
import { resolveMove } from '@/domain';
import { cn } from '@/lib/cn';
import {
  Combobox,
  IconButton,
  SectionLabel,
  SegmentedControl,
  Slider,
  TypeDot,
  typeLabel,
  type SegmentedOption,
} from '@/ui';

import { BST_STEP, MAX_BST } from './search-schema';

export function FilterSection({
  label,
  children,
  aside,
}: {
  label: string;
  children: (labelId: string) => ReactNode;
  aside?: ReactNode;
}) {
  const labelId = useId();
  return (
    <section aria-labelledby={labelId} className="flex flex-col gap-2">
      <div className="flex min-h-5 items-center justify-between gap-2">
        <SectionLabel asChild>
          <h3 id={labelId}>{label}</h3>
        </SectionLabel>
        {aside}
      </div>
      {children(labelId)}
    </section>
  );
}

// No colour transitions: they would repaint the rail for several frames on every click.
const chipBase =
  'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-sm border text-xs font-medium';

export const TypeChips = memo(function TypeChips({
  types,
  selected,
  onToggle,
  labelledBy,
}: {
  types: readonly TypeSlug[];
  selected: readonly TypeSlug[];
  onToggle: (type: TypeSlug) => void;
  labelledBy: string;
}) {
  return (
    <div role="group" aria-labelledby={labelledBy} className="grid grid-cols-3 gap-1">
      {types.map((type) => {
        const pressed = selected.includes(type);
        return (
          <button
            key={type}
            type="button"
            data-type={type}
            aria-pressed={pressed}
            onClick={() => {
              onToggle(type);
            }}
            className={cn(
              chipBase,
              'justify-center px-1 text-2xs font-semibold tracking-[0.06em] uppercase',
              pressed
                ? 'border-type bg-type text-type-fg shadow-raised'
                : 'border-transparent bg-type-soft text-type-ink hover:border-type',
            )}
          >
            {typeLabel(type)}
          </button>
        );
      })}
    </div>
  );
});

export const GenerationChips = memo(function GenerationChips({
  maxGeneration,
  selected,
  onToggle,
  labelledBy,
}: {
  maxGeneration: number;
  selected: readonly number[];
  onToggle: (gen: number) => void;
  labelledBy: string;
}) {
  return (
    <div role="group" aria-labelledby={labelledBy} className="grid grid-cols-9 gap-1">
      {Array.from({ length: maxGeneration }, (_, i) => i + 1).map((gen) => {
        const pressed = selected.includes(gen);
        return (
          <button
            key={gen}
            type="button"
            aria-pressed={pressed}
            aria-label={`Generation ${gen}`}
            onClick={() => {
              onToggle(gen);
            }}
            className={cn(
              chipBase,
              'justify-center numeric',
              pressed
                ? 'border-strong bg-surface text-fg shadow-raised'
                : 'border-transparent bg-surface-2 text-muted hover:bg-surface-3 hover:text-fg',
            )}
          >
            {gen}
          </button>
        );
      })}
    </div>
  );
});

interface ChoiceFilterProps<T extends string> {
  label: string;
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
}

export const ChoiceFilter = memo(function ChoiceFilter<T extends string>({
  label,
  value,
  options,
  onChange,
}: ChoiceFilterProps<T>) {
  return (
    <SegmentedControl
      aria-label={label}
      size="sm"
      value={value}
      onValueChange={onChange}
      options={options}
      className="flex w-full [&>*]:flex-auto [&>*]:px-2 [&>*]:whitespace-nowrap"
    />
  );
}) as <T extends string>(props: ChoiceFilterProps<T>) => ReactNode;

/** Minimum BST. Dragging updates locally; the URL changes once, on release. */
export const MinBstSlider = memo(function MinBstSlider({
  value,
  onCommit,
}: {
  value: number | undefined;
  onCommit: (value: number | undefined) => void;
}) {
  const [draft, setDraft] = useState<number | null>(null);
  const shown = draft ?? value ?? 0;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-muted">At least</span>
        <span className="numeric text-fg">{shown === 0 ? 'Any' : shown}</span>
      </div>
      <Slider
        label="Minimum base stat total"
        min={0}
        max={MAX_BST}
        step={BST_STEP}
        value={[shown]}
        onValueChange={([next]) => {
          setDraft(next ?? 0);
        }}
        onValueCommit={([next]) => {
          setDraft(null);
          onCommit(next === undefined || next === 0 ? undefined : next);
        }}
      />
    </div>
  );
});

export const MoveFilter = memo(function MoveFilter({
  id,
  moves,
  game,
  value,
  onChange,
}: {
  id: string;
  moves: readonly Move[];
  game: Game;
  value: number | undefined;
  onChange: (moveId: number | undefined) => void;
}) {
  const selected = value === undefined ? null : (moves.find((m) => m.id === value) ?? null);
  const typeOf = (move: Move) => resolveMove(move, game).type;
  return (
    <div className="flex items-center gap-1">
      <Combobox
        id={id}
        items={moves}
        value={selected}
        onValueChange={(move) => {
          onChange(move.id);
        }}
        getKey={(move) => String(move.id)}
        getLabel={(move) => move.name}
        getKeywords={(move) => [typeOf(move)]}
        renderItem={(move) => (
          <span className="flex min-w-0 items-center gap-2">
            <TypeDot type={typeOf(move)} decorative />
            <span className="truncate">{move.name}</span>
          </span>
        )}
        placeholder="Any move"
        searchPlaceholder="Search moves…"
        emptyMessage="No move matches."
        contentClassName="min-w-64"
      />
      {selected && (
        <IconButton
          label="Clear move filter"
          icon={<XIcon />}
          size="sm"
          onClick={() => {
            onChange(undefined);
          }}
        />
      )}
    </div>
  );
});
