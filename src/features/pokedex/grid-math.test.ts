import { describe, expect, it } from 'vitest';

import { columnCount, isGridNavKey, moveIndex, rowCount, rowOf, rowSlice } from './grid-math';

describe('columnCount', () => {
  it('fits as many 168px cards with 12px gaps as the width allows', () => {
    expect(columnCount(168)).toBe(1);
    expect(columnCount(347)).toBe(1);
    expect(columnCount(348)).toBe(2); // 2 × 168 + 12
    expect(columnCount(736)).toBe(4);
    expect(columnCount(1200)).toBe(6);
  });

  it('is at least one before layout and for narrow or invalid widths', () => {
    expect(columnCount(0)).toBe(1);
    expect(columnCount(100)).toBe(1);
    expect(columnCount(Number.NaN)).toBe(1);
  });
});

describe('rows', () => {
  it('counts partial rows', () => {
    expect(rowCount(0, 4)).toBe(0);
    expect(rowCount(8, 4)).toBe(2);
    expect(rowCount(9, 4)).toBe(3);
  });

  it('slices the last row short', () => {
    expect(rowSlice(0, 4, 10)).toEqual({ start: 0, end: 4 });
    expect(rowSlice(2, 4, 10)).toEqual({ start: 8, end: 10 });
    expect(rowOf(9, 4)).toBe(2);
  });
});

describe('moveIndex', () => {
  // 10 items in 4 columns:
  //  0  1  2  3
  //  4  5  6  7
  //  8  9
  const shape = { columns: 4, count: 10, pageRows: 2 };

  it('moves left and right through the list, across row ends, stopping at the edges', () => {
    expect(moveIndex(3, 'ArrowRight', shape)).toBe(4);
    expect(moveIndex(4, 'ArrowLeft', shape)).toBe(3);
    expect(moveIndex(0, 'ArrowLeft', shape)).toBe(0);
    expect(moveIndex(9, 'ArrowRight', shape)).toBe(9);
  });

  it('keeps the column moving up and down', () => {
    expect(moveIndex(1, 'ArrowDown', shape)).toBe(5);
    expect(moveIndex(5, 'ArrowUp', shape)).toBe(1);
    expect(moveIndex(1, 'ArrowUp', shape)).toBe(1);
    expect(moveIndex(9, 'ArrowDown', shape)).toBe(9);
  });

  it('lands on the last card when the row below is shorter', () => {
    expect(moveIndex(6, 'ArrowDown', shape)).toBe(9);
  });

  it('pages by whole rows, clamping to the first/last row', () => {
    expect(moveIndex(1, 'PageDown', shape)).toBe(9);
    expect(moveIndex(2, 'PageDown', { ...shape, count: 20 })).toBe(10);
    expect(moveIndex(6, 'PageUp', shape)).toBe(2);
    expect(moveIndex(9, 'PageUp', shape)).toBe(1);
  });

  it('jumps to the ends with Home and End', () => {
    expect(moveIndex(6, 'Home', shape)).toBe(0);
    expect(moveIndex(2, 'End', shape)).toBe(9);
  });

  it('handles an empty grid and out-of-range starts', () => {
    expect(moveIndex(0, 'ArrowRight', { ...shape, count: 0 })).toBe(-1);
    expect(moveIndex(42, 'ArrowLeft', shape)).toBe(8);
  });

  it('recognises navigation keys only', () => {
    expect(isGridNavKey('ArrowUp')).toBe(true);
    expect(isGridNavKey('Enter')).toBe(false);
  });
});
