/**
 * Geometry and keyboard movement for the virtualised Pokémon grid. Pure, so the layout and
 * roving-focus rules are unit-tested without a browser.
 */

/** Cards never get narrower than this; extra width is shared between the columns. */
export const CARD_MIN_WIDTH = 168;
export const GRID_GAP = 12;
/** Fixed card height, so every row has a known size and the virtualiser never re-measures. */
export const CARD_HEIGHT = 232;
export const ROW_HEIGHT = CARD_HEIGHT + GRID_GAP;

/** How many cards fit in `width` px. At least one, even before layout (width 0). */
export function columnCount(width: number, minWidth = CARD_MIN_WIDTH, gap = GRID_GAP): number {
  if (!Number.isFinite(width) || width <= 0) return 1;
  return Math.max(1, Math.floor((width + gap) / (minWidth + gap)));
}

export function rowCount(itemCount: number, columns: number): number {
  return Math.ceil(itemCount / Math.max(1, columns));
}

/** Item indexes `[start, end)` shown in `row`. */
export function rowSlice(
  row: number,
  columns: number,
  itemCount: number,
): { start: number; end: number } {
  const start = row * columns;
  return { start, end: Math.min(start + columns, itemCount) };
}

export function rowOf(index: number, columns: number): number {
  return Math.floor(index / Math.max(1, columns));
}

export type GridNavKey =
  'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'Home' | 'End' | 'PageUp' | 'PageDown';

const NAV_KEYS: ReadonlySet<string> = new Set<GridNavKey>([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'PageUp',
  'PageDown',
]);

export function isGridNavKey(key: string): key is GridNavKey {
  return NAV_KEYS.has(key);
}

export interface GridShape {
  readonly columns: number;
  readonly count: number;
  /** Rows moved by PageUp/PageDown. */
  readonly pageRows: number;
}

const clamp = (n: number, max: number) => Math.min(Math.max(n, 0), max);

/**
 * The index focus moves to from `index` on `key`. The rows are a layout of one ordered list,
 * so Left/Right continue across row ends, Up/Down keep the column (landing on the last card
 * when the row below is shorter), and Home/End jump to the first/last Pokémon.
 */
export function moveIndex(index: number, key: GridNavKey, shape: GridShape): number {
  const { columns, count, pageRows } = shape;
  if (count === 0) return -1;
  const last = count - 1;
  const from = clamp(index, last);
  switch (key) {
    case 'ArrowLeft':
      return clamp(from - 1, last);
    case 'ArrowRight':
      return clamp(from + 1, last);
    case 'ArrowUp':
      return from - columns >= 0 ? from - columns : from;
    case 'ArrowDown':
      return rowOf(from, columns) < rowOf(last, columns) ? Math.min(from + columns, last) : from;
    case 'PageUp': {
      const target = from - columns * Math.max(1, pageRows);
      return target >= 0 ? target : from % columns;
    }
    case 'PageDown': {
      const target = from + columns * Math.max(1, pageRows);
      return target <= last
        ? target
        : Math.min(rowOf(last, columns) * columns + (from % columns), last);
    }
    case 'Home':
      return 0;
    case 'End':
      return last;
  }
}
