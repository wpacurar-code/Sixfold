import { CheckIcon } from 'lucide-react';
import { useId, useRef, type KeyboardEvent } from 'react';

import {
  NATURE_GRID_STATS,
  NATURES,
  type BattleStat,
  type Nature,
  type NatureSlug,
} from '@/domain';
import { cn } from '@/lib/cn';
import { STAT_LABELS, STAT_SHORT_LABELS } from '@/ui';

const SIZE = NATURE_GRID_STATS.length;

export interface NatureGridProps {
  readonly value: NatureSlug | null;
  readonly onChange: (nature: NatureSlug) => void;
  /** Called with the hovered nature, and `null` when the pointer leaves the grid. */
  readonly onPreview?: (nature: NatureSlug | null) => void;
  readonly 'aria-describedby'?: string | undefined;
}

function accessibleName(nature: Nature): string {
  if (nature.plus === null || nature.minus === null) return `${nature.name}, neutral`;
  return `${nature.name}, raises ${STAT_LABELS[nature.plus]}, lowers ${STAT_LABELS[nature.minus]}`;
}

const cellIndex = (slug: NatureSlug | null): number =>
  slug === null ? -1 : NATURES.findIndex((n) => n.slug === slug);

const NEXT: Readonly<Record<string, (row: number, col: number) => readonly [number, number]>> = {
  ArrowUp: (r, c) => [(r - 1 + SIZE) % SIZE, c],
  ArrowDown: (r, c) => [(r + 1) % SIZE, c],
  ArrowLeft: (r, c) => [r, (c - 1 + SIZE) % SIZE],
  ArrowRight: (r, c) => [r, (c + 1) % SIZE],
  Home: (r) => [r, 0],
  End: (r) => [r, SIZE - 1],
};

/**
 * The 25 natures as a 5×5 grid: rows are the raised stat, columns the lowered stat, neutral
 * natures on the diagonal. A single radio group: Tab enters at the selected nature, arrow keys
 * move in two dimensions (wrapping) and select, as in any radio group.
 */
export function NatureGrid({
  value,
  onChange,
  onPreview,
  'aria-describedby': describedBy,
}: NatureGridProps) {
  const labelId = useId();
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = cellIndex(value);
  const tabStop = selected === -1 ? 0 : selected;

  const choose = (index: number) => {
    const nature = NATURES[index];
    if (!nature) return;
    onChange(nature.slug);
    cells.current[index]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const move = NEXT[event.key];
    if (!move) return;
    event.preventDefault();
    const [row, col] = move(Math.floor(index / SIZE), index % SIZE);
    choose(row * SIZE + col);
  };

  return (
    <div className="flex flex-col gap-2">
      <div id={labelId} className="section-label">
        Nature
      </div>
      <div className="overflow-x-auto pb-1">
        <div
          className="grid min-w-[30rem] grid-cols-[2.75rem_repeat(5,minmax(0,1fr))] gap-1"
          onPointerLeave={() => onPreview?.(null)}
        >
          {/* Column axis: the lowered stat. */}
          <div aria-hidden className="flex items-end justify-center pb-1 text-2xs text-faint">
            <span className="leading-none">+ \ −</span>
          </div>
          {NATURE_GRID_STATS.map((stat) => (
            <AxisLabel key={stat} stat={stat} sign="−" />
          ))}

          <div
            role="radiogroup"
            aria-labelledby={labelId}
            aria-describedby={describedBy}
            className="col-span-6 grid grid-cols-subgrid gap-1"
          >
            {NATURE_GRID_STATS.map((rowStat, row) => (
              <div key={rowStat} role="presentation" className="col-span-6 grid grid-cols-subgrid">
                <AxisLabel stat={rowStat} sign="+" />
                {NATURES.slice(row * SIZE, row * SIZE + SIZE).map((nature, col) => {
                  const index = row * SIZE + col;
                  const checked = index === selected;
                  const neutral = row === col;
                  return (
                    <button
                      key={nature.slug}
                      ref={(node) => {
                        cells.current[index] = node;
                      }}
                      type="button"
                      role="radio"
                      aria-checked={checked}
                      aria-label={accessibleName(nature)}
                      tabIndex={index === tabStop ? 0 : -1}
                      onClick={() => {
                        choose(index);
                      }}
                      onKeyDown={(event) => {
                        onKeyDown(event, index);
                      }}
                      onPointerEnter={() => onPreview?.(nature.slug)}
                      className={cn(
                        'relative flex h-10 cursor-pointer items-center justify-center rounded-md border text-sm transition-[background-color,border-color,color] duration-120 ease-standard focus-visible:z-10',
                        neutral
                          ? 'border-dashed border-subtle bg-transparent text-muted hover:border-strong hover:text-fg'
                          : 'border-subtle bg-surface text-fg hover:border-strong hover:bg-surface-2',
                        checked &&
                          'border-accent bg-accent font-semibold text-accent-fg hover:border-accent hover:bg-accent',
                      )}
                    >
                      {checked && <CheckIcon aria-hidden className="mr-1 size-3.5 shrink-0" />}
                      {nature.name}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function AxisLabel({ stat, sign }: { stat: BattleStat; sign: '+' | '−' }) {
  return (
    <div
      aria-hidden
      className={cn(
        'flex items-center text-2xs font-semibold tracking-label uppercase',
        sign === '+' ? 'justify-start text-accent-text' : 'justify-center pb-1 text-muted',
      )}
    >
      {sign}
      {STAT_SHORT_LABELS[stat]}
    </div>
  );
}
