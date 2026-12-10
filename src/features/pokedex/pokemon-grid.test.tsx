import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PokemonEntry } from '@/data/schema';
import { FULL_POOL, poolEntries, sortPokemon } from '@/domain';
import { fixtureContext, fixturePokemon } from '@/test/fixtures/data';
import { renderWithProviders } from '@/test/render';

import { PokemonGrid } from './pokemon-grid';

const ctx = fixtureContext('scarlet-violet');
const entries = sortPokemon(poolEntries(ctx, FULL_POOL), 'dex', 'asc', ctx);
const GRID_WIDTH = 736; // four 168px columns with 12px gaps

/** jsdom has no layout: report a fixed grid width and a tall window so every row renders. */
class ImmediateResizeObserver implements ResizeObserver {
  private readonly callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }
  observe(): void {
    this.callback([], this);
  }
  unobserve(): void {
    // Nothing to stop.
  }
  disconnect(): void {
    // Nothing to stop.
  }
}

let restore: (() => void) | undefined;

beforeEach(() => {
  const originalObserver = globalThis.ResizeObserver;
  const originalHeight = window.innerHeight;
  globalThis.ResizeObserver = ImmediateResizeObserver;
  window.innerHeight = 20_000;
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    DOMRect.fromRect({ x: 0, y: 0, width: GRID_WIDTH, height: 0 }),
  );
  restore = () => {
    globalThis.ResizeObserver = originalObserver;
    window.innerHeight = originalHeight;
  };
});

afterEach(() => {
  restore?.();
  vi.restoreAllMocks();
});

function setup(onTeam: ReadonlySet<number> = new Set()) {
  const onAdd = vi.fn<(entry: PokemonEntry) => void>();
  const onOpen = vi.fn<(entry: PokemonEntry) => void>();
  renderWithProviders(
    <PokemonGrid
      entries={entries}
      ctx={ctx}
      dexes="all"
      onTeam={onTeam}
      onAdd={onAdd}
      onOpen={onOpen}
    />,
  );
  const grid = screen.getByRole('grid', { name: 'Pokémon' });
  const cells = within(grid).getAllByRole('gridcell');
  const activeName = () => {
    const id = grid.getAttribute('aria-activedescendant');
    return cells
      .find((cell) => cell.id === id)
      ?.getAttribute('aria-label')
      ?.split(',')[0];
  };
  return { grid, cells, activeName, onAdd, onOpen, user: userEvent.setup() };
}

describe('PokemonGrid', () => {
  it('lays results out as rows of four, describing the full size', () => {
    const { grid, cells } = setup();
    expect(cells).toHaveLength(entries.length);
    expect(grid).toHaveAttribute('aria-colcount', '4');
    expect(grid).toHaveAttribute('aria-rowcount', String(Math.ceil(entries.length / 4)));
    expect(within(grid).getAllByRole('row')[1]).toHaveAttribute('aria-rowindex', '2');
  });

  it('is a single tab stop whose active cell starts on the first result', async () => {
    const { grid, activeName, user } = setup();
    await user.tab();
    expect(grid).toHaveFocus();
    expect(activeName()).toBe(entries[0]?.displayName);
    await user.tab();
    expect(grid).not.toHaveFocus();
  });

  it('moves with the arrow keys, Home and End', async () => {
    const { grid, activeName, user } = setup();
    grid.focus();
    await user.keyboard('{ArrowRight}');
    expect(activeName()).toBe(entries[1]?.displayName);
    await user.keyboard('{ArrowDown}');
    expect(activeName()).toBe(entries[5]?.displayName);
    await user.keyboard('{ArrowLeft}');
    expect(activeName()).toBe(entries[4]?.displayName);
    await user.keyboard('{ArrowUp}');
    expect(activeName()).toBe(entries[0]?.displayName);
    await user.keyboard('{End}');
    expect(activeName()).toBe(entries.at(-1)?.displayName);
    await user.keyboard('{Home}');
    expect(activeName()).toBe(entries[0]?.displayName);
  });

  it('adds with Enter and opens details with Space or Shift+Enter', async () => {
    const { grid, onAdd, onOpen, user } = setup();
    grid.focus();
    await user.keyboard('{ArrowRight}{Enter}');
    expect(onAdd).toHaveBeenCalledExactlyOnceWith(entries[1]);
    await user.keyboard(' ');
    expect(onOpen).toHaveBeenLastCalledWith(entries[1]);
    await user.keyboard('{Shift>}{Enter}{/Shift}');
    expect(onOpen).toHaveBeenCalledTimes(2);
    expect(onAdd).toHaveBeenCalledOnce();
  });

  it('opens details on click and adds from the card button', async () => {
    const { onAdd, onOpen, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Details for Garchomp' }));
    expect(onOpen).toHaveBeenCalledWith(fixturePokemon('garchomp'));
    await user.click(screen.getByRole('button', { name: 'Add Garchomp to team' }));
    expect(onAdd).toHaveBeenCalledWith(fixturePokemon('garchomp'));
  });

  it('marks Pokémon already on the team', () => {
    const garchomp = fixturePokemon('garchomp');
    const { cells } = setup(new Set([garchomp.id]));
    const cell = cells.find((c) => c.getAttribute('aria-label')?.startsWith('Garchomp,'));
    expect(cell).toHaveAccessibleName(/on your team$/);
    expect(within(cell ?? document.body).getByTitle('On your team')).toBeInTheDocument();
  });

  it('labels transfer-only Pokémon', () => {
    const { cells } = setup();
    const raichu = cells.find((c) => c.getAttribute('aria-label')?.startsWith('Alolan Raichu,'));
    expect(raichu).toHaveTextContent('Transfer only');
  });
});
