import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fixtureContext } from '@/test/fixtures/data';
import { teamOf } from '@/test/fixtures/teams';

import { FilterRail } from './filter-rail';
import type { BuildSearchInput } from './search-schema';
import { renderBuildRoute } from './test-harness';

async function setup(
  search: BuildSearchInput = {},
  game: 'scarlet-violet' | 'red-blue' = 'scarlet-violet',
) {
  const ctx = fixtureContext(game);
  const result = await renderBuildRoute(
    ({ search: current, onSearchChange }) => (
      <FilterRail search={current} ctx={ctx} onSearchChange={onSearchChange} />
    ),
    { team: teamOf(game, []), search },
  );
  return { ...result, user: userEvent.setup() };
}

const typeGroup = () => screen.getByRole('group', { name: 'Type' });
const typeChip = (name: string) => within(typeGroup()).getByRole('button', { name });

describe('FilterRail', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  });

  it('toggles types in the URL, keeping at most two', async () => {
    const { user, currentSearch } = await setup();
    await user.click(typeChip('Fire'));
    await waitFor(() => {
      expect(currentSearch()).toEqual({ types: ['fire'] });
    });
    expect(typeChip('Fire')).toHaveAttribute('aria-pressed', 'true');

    await user.click(typeChip('Water'));
    await user.click(typeChip('Grass'));
    await waitFor(() => {
      expect(currentSearch()).toEqual({ types: ['water', 'grass'] });
    });
    expect(typeChip('Fire')).toHaveAttribute('aria-pressed', 'false');

    await user.click(typeChip('Water'));
    await user.click(typeChip('Grass'));
    await waitFor(() => {
      expect(currentSearch()).toEqual({});
    });
  });

  it('only offers types that exist in the game generation', async () => {
    await setup({}, 'red-blue');
    expect(within(typeGroup()).getAllByRole('button')).toHaveLength(15);
    expect(within(typeGroup()).queryByRole('button', { name: 'Fairy' })).not.toBeInTheDocument();
  });

  it('toggles generations up to the game generation', async () => {
    const { user, currentSearch } = await setup();
    const gens = screen.getByRole('group', { name: 'Generation' });
    expect(within(gens).getAllByRole('button')).toHaveLength(9);
    await user.click(within(gens).getByRole('button', { name: 'Generation 4' }));
    await user.click(within(gens).getByRole('button', { name: 'Generation 1' }));
    await waitFor(() => {
      expect(currentSearch()).toEqual({ gens: [1, 4] });
    });
  });

  it('sets the legendary, mythical and evolution choices', async () => {
    const { user, currentSearch } = await setup();
    await user.click(
      within(screen.getByRole('radiogroup', { name: 'Legendary' })).getByRole('radio', {
        name: 'Hide',
      }),
    );
    await user.click(
      within(screen.getByRole('radiogroup', { name: 'Mythical' })).getByRole('radio', {
        name: 'Only',
      }),
    );
    await user.click(
      within(screen.getByRole('radiogroup', { name: 'Evolution' })).getByRole('radio', {
        name: 'Fully evolved',
      }),
    );
    await waitFor(() => {
      expect(currentSearch()).toEqual({ legendary: 'hide', mythical: 'only', evolved: 'final' });
    });
    await user.click(
      within(screen.getByRole('radiogroup', { name: 'Legendary' })).getByRole('radio', {
        name: 'All',
      }),
    );
    await waitFor(() => {
      expect(currentSearch()).toEqual({ mythical: 'only', evolved: 'final' });
    });
  });

  it('commits the minimum BST when the slider is released', async () => {
    const { user, currentSearch } = await setup();
    const thumb = screen.getByRole('slider', { name: 'Minimum base stat total' });
    thumb.focus();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    await waitFor(() => {
      expect(currentSearch()).toEqual({ minBst: 20 });
    });
    expect(screen.getByText('20')).toBeInTheDocument();
  });

  it('filters by a learnable move', async () => {
    const { user, currentSearch } = await setup();
    await user.click(screen.getByRole('combobox', { name: 'Learns move' }));
    await user.click(await screen.findByRole('option', { name: /Earthquake/ }));
    await waitFor(() => {
      expect(currentSearch()).toHaveProperty('move');
    });
    expect(screen.getByRole('combobox', { name: 'Learns move' })).toHaveTextContent('Earthquake');
    await user.click(screen.getByRole('button', { name: 'Clear move filter' }));
    await waitFor(() => {
      expect(currentSearch()).toEqual({});
    });
  });

  it('toggles dexes and transfer-only Pokémon', async () => {
    const { user, currentSearch } = await setup();
    await user.click(screen.getByRole('button', { name: /Kitakami/ }));
    await user.click(screen.getByRole('switch', { name: 'Transfer only' }));
    await waitFor(() => {
      expect(currentSearch()).toEqual({ dex: ['kitakami'], transfers: false });
    });
  });

  it('hides the dex section for a game with a single dex and no transfers', async () => {
    await setup({}, 'red-blue');
    expect(screen.queryByRole('switch', { name: 'Transfer only' })).not.toBeInTheDocument();
  });

  it('resets every filter but keeps the sort', async () => {
    const { user, currentSearch } = await setup({
      types: ['fire'],
      gens: [1],
      minBst: 300,
      sort: 'bst',
    });
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    await waitFor(() => {
      expect(currentSearch()).toEqual({ sort: 'bst' });
    });
    expect(screen.getByRole('button', { name: 'Reset' })).toBeDisabled();
  });
});
