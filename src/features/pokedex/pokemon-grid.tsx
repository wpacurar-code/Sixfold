import { useWindowVirtualizer } from '@tanstack/react-virtual';
import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
} from 'react';

import type { PokemonEntry } from '@/data/schema';
import type { GameContext } from '@/domain';
import { cn } from '@/lib/cn';

import {
  CARD_HEIGHT,
  columnCount,
  GRID_GAP,
  isGridNavKey,
  moveIndex,
  ROW_HEIGHT,
  rowCount,
  rowOf,
  rowSlice,
} from './grid-math';
import { cardData } from './card-data';
import { PokemonCard } from './pokemon-card';
import { useGridGeometry } from './use-grid-geometry';

/** Imperative handle: lets the page return focus to the grid when a sheet closes. */
export interface PokemonGridHandle {
  focus: () => void;
}

export interface PokemonGridProps {
  readonly entries: readonly PokemonEntry[];
  readonly ctx: GameContext;
  readonly onTeam: ReadonlySet<number>;
  readonly onAdd: (entry: PokemonEntry) => void;
  readonly onOpen: (entry: PokemonEntry) => void;
  /**
   * Viewport y (px) where unobstructed content starts, below sticky bars. Read when the keyboard
   * scrolls the active row into view.
   */
  readonly getStickyInset?: () => number;
  readonly ref?: Ref<PokemonGridHandle>;
  readonly className?: string;
}

/** Rows kept ready beyond the window: few for fresh results, more once the user scrolls. */
const OVERSCAN_ROWS = { fresh: 1, scrolled: 3 } as const;
const noInset = () => 0;

/** Scrolls the window the minimum needed to show `row` between the sticky bars and the bottom. */
function scrollRowIntoView(row: number, gridTop: number, inset: number) {
  const top = gridTop + row * ROW_HEIGHT;
  const bottom = top + CARD_HEIGHT;
  const visibleTop = window.scrollY + inset + GRID_GAP;
  const visibleBottom = window.scrollY + window.innerHeight - GRID_GAP;
  if (top < visibleTop) {
    window.scrollTo({ top: top - inset - GRID_GAP });
  } else if (bottom > visibleBottom) {
    window.scrollTo({ top: bottom - window.innerHeight + GRID_GAP });
  }
}

/**
 * The results grid: window-virtualised rows over a responsive column count.
 *
 * ARIA: `role="grid"` with `row`s and `gridcell`s (`aria-rowcount`/`aria-rowindex` describe the
 * full, virtualised size). The grid is the single tab stop and tracks the active cell with
 * `aria-activedescendant`, which keeps working when the active card scrolls out of the
 * rendered window (a roving `tabIndex` would lose its tab stop there).
 *
 * Keys: arrows move (Left/Right continue across rows), Page Up/Down move a screenful,
 * Home/End jump to the first/last Pokémon, Enter adds to the team, Space or Shift+Enter
 * opens details.
 */
export function PokemonGrid({
  entries,
  ctx,
  onTeam,
  onAdd,
  onOpen,
  getStickyInset = noInset,
  ref,
  className,
}: PokemonGridProps) {
  const gridId = useId();
  const helpId = `${gridId}-help`;
  const gridRef = useRef<HTMLDivElement>(null);
  const { width, offsetTop } = useGridGeometry(gridRef);
  const columns = columnCount(width);
  const rows = rowCount(entries.length, columns);

  // The active cell resets to the first result whenever the results change.
  const [active, setActive] = useState({ entries, index: 0 });
  const activeIndex = active.entries === entries ? Math.min(active.index, entries.length - 1) : 0;
  const setActiveIndex = useCallback(
    (index: number) => {
      setActive({ entries, index });
    },
    [entries],
  );

  useImperativeHandle(ref, () => ({ focus: () => gridRef.current?.focus() }), []);

  const [scrolledEntries, setScrolledEntries] = useState<typeof entries | null>(null);
  const virtualizer = useWindowVirtualizer({
    count: rows,
    estimateSize: () => ROW_HEIGHT,
    overscan: scrolledEntries === entries ? OVERSCAN_ROWS.scrolled : OVERSCAN_ROWS.fresh,
    scrollMargin: offsetTop,
    onChange: ({ isScrolling }) => {
      if (isScrolling) setScrolledEntries(entries);
    },
  });
  const virtualRows = virtualizer.getVirtualItems();
  const activeRow = rowOf(activeIndex, columns);
  const activeRendered = virtualRows.some((row) => row.index === activeRow);
  const cellId = (index: number) => `${gridId}-cell-${index}`;

  const revealRow = (row: number) => {
    const grid = gridRef.current;
    if (!grid) return;
    scrollRowIntoView(row, grid.getBoundingClientRect().top + window.scrollY, getStickyInset());
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || entries.length === 0) return;
    const current = entries[activeIndex];
    if (isGridNavKey(event.key)) {
      event.preventDefault();
      const pageRows = Math.max(
        1,
        Math.floor((window.innerHeight - getStickyInset()) / ROW_HEIGHT) - 1,
      );
      const next = moveIndex(activeIndex, event.key, { columns, count: entries.length, pageRows });
      setActiveIndex(next);
      revealRow(rowOf(next, columns));
      return;
    }
    if (!current) return;
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      onAdd(current);
    } else if (event.key === ' ' || (event.key === 'Enter' && event.shiftKey)) {
      event.preventDefault();
      onOpen(current);
    }
  };

  // Tabbing back into a grid whose active card scrolled away activates the first visible row
  // instead of jumping the page back.
  const handleFocus = () => {
    const grid = gridRef.current;
    if (activeRendered || !grid || rows === 0) return;
    const hidden = getStickyInset() - grid.getBoundingClientRect().top;
    const firstVisibleRow = Math.min(Math.max(Math.ceil(hidden / ROW_HEIGHT), 0), rows - 1);
    setActiveIndex(firstVisibleRow * columns);
  };

  // Stable across results, so that a card still showing the same Pokémon skips rendering.
  const latestEntries = useRef(entries);
  useEffect(() => {
    latestEntries.current = entries;
  }, [entries]);
  const openCard = useCallback(
    (entry: PokemonEntry) => {
      const index = latestEntries.current.indexOf(entry);
      if (index !== -1) setActive({ entries: latestEntries.current, index });
      onOpen(entry);
    },
    [onOpen],
  );

  return (
    <>
      <p id={helpId} className="sr-only">
        Arrow keys move between Pokémon. Enter adds the Pokémon to your team; Space opens its
        details.
      </p>
      <div
        ref={gridRef}
        role="grid"
        aria-label="Pokémon"
        aria-describedby={helpId}
        aria-rowcount={rows}
        aria-colcount={columns}
        aria-activedescendant={activeRendered ? cellId(activeIndex) : undefined}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onFocus={handleFocus}
        className={cn('group/grid relative outline-none', className)}
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualRows.map((virtualRow) => {
          const { start, end } = rowSlice(virtualRow.index, columns, entries.length);
          return (
            <div
              key={virtualRow.key}
              role="row"
              aria-rowindex={virtualRow.index + 1}
              className="absolute inset-x-0 top-0 grid contain-layout"
              style={{
                height: CARD_HEIGHT,
                gap: GRID_GAP,
                gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                transform: `translateY(${virtualRow.start - virtualizer.options.scrollMargin}px)`,
              }}
            >
              {entries.slice(start, end).map((entry, offset) => {
                const index = start + offset;
                return (
                  <PokemonCard
                    // By position: new results update the cards in place instead of rebuilding them.
                    key={offset}
                    id={cellId(index)}
                    colIndex={offset + 1}
                    data={cardData(entry, ctx)}
                    active={index === activeIndex}
                    onTeam={onTeam.has(entry.id)}
                    onAdd={onAdd}
                    onOpen={openCard}
                  />
                );
              })}
            </div>
          );
        })}
      </div>
    </>
  );
}
