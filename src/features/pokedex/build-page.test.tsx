import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Team } from '@/domain';
import { useTeamsStore } from '@/features/teams';
import { setupMswServer } from '@/test/msw/server';
import { memberOf, svTeam, teamOf } from '@/test/fixtures/teams';

import { BuildPage } from './build-page';
import type { BuildSearchInput } from './search-schema';
import { renderBuildRoute } from './test-harness';

setupMswServer();

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  // Sonner captures the pointer on toast press; jsdom lacks the API.
  Element.prototype.setPointerCapture = () => undefined;
});

/** The polite live region that announces the result count. */
const countAnnouncement = () =>
  screen.getAllByRole('status').find((el) => el.getAttribute('aria-live') === 'polite');

async function setup(team: Team, search: BuildSearchInput = {}) {
  const result = await renderBuildRoute((api) => <BuildPage {...api} />, { team, search });
  return { ...result, user: userEvent.setup() };
}

const members = (teamId: string) => useTeamsStore.getState().teams[teamId]?.members ?? [];

describe('BuildPage', () => {
  it('shows the filtered count and removable chips for active filters', async () => {
    const { user, currentSearch } = await setup(teamOf('scarlet-violet', []), {
      types: ['dragon'],
    });
    expect(countAnnouncement()).toHaveTextContent('3 Pokémon');
    const chips = screen.getByRole('list', { name: 'Active filters' });
    await user.click(within(chips).getByRole('button', { name: 'Remove filter: Dragon' }));
    await waitFor(() => {
      expect(currentSearch()).toEqual({});
    });
    expect(screen.queryByRole('list', { name: 'Active filters' })).not.toBeInTheDocument();
  });

  it('updates the URL shortly after typing a search', async () => {
    const { user, currentSearch } = await setup(teamOf('scarlet-violet', []));
    await user.type(screen.getByRole('searchbox', { name: /Search Pokémon/ }), 'gib');
    await waitFor(() => {
      expect(currentSearch()).toEqual({ q: 'gib' });
    });
    expect(await screen.findByRole('gridcell', { name: /^Gible,/ })).toBeInTheDocument();
    expect(countAnnouncement()).toHaveTextContent('1 Pokémon');
  });

  it('sorts from the toolbar, starting stats strongest first', async () => {
    const { user, currentSearch } = await setup(teamOf('scarlet-violet', []));
    await user.click(screen.getByRole('combobox', { name: 'Sort by' }));
    await user.click(await screen.findByRole('option', { name: 'Speed' }));
    await waitFor(() => {
      expect(currentSearch()).toEqual({ sort: 'spe' });
    });
    await user.click(screen.getByRole('button', { name: 'Sort ascending' }));
    await waitFor(() => {
      expect(currentSearch()).toEqual({ sort: 'spe', dir: 'asc' });
    });
  });

  it('adds a Pokémon and offers to edit it', async () => {
    const team = teamOf('scarlet-violet', []);
    const { user, currentSearch } = await setup(team, { q: 'garchomp' });
    await user.click(screen.getByRole('button', { name: 'Add Garchomp to team' }));

    expect(members(team.id).map((m) => m.pokemonId)).toEqual([445]);
    expect(screen.getByRole('gridcell', { name: /^Garchomp,/ })).toHaveAccessibleName(
      /on your team$/,
    );
    const toast = await screen.findByText('Garchomp joined the team');
    const toastItem = toast.closest('li') ?? document.body;
    await user.click(within(toastItem).getByRole('button', { name: 'Edit' }));
    await waitFor(() => {
      expect(currentSearch()).toEqual({ q: 'garchomp', edit: members(team.id)[0]?.uid });
    });
  });

  it('adds with Enter from the keyboard', async () => {
    const team = teamOf('scarlet-violet', []);
    const { user } = await setup(team, { q: 'gible' });
    screen.getByRole('grid', { name: 'Pokémon' }).focus();
    await user.keyboard('{Enter}');
    expect(members(team.id).map((m) => m.pokemonId)).toEqual([443]);
  });

  it('explains a full team and adds nothing', async () => {
    const team = svTeam();
    const { user } = await setup(team, { q: 'gible' });
    await user.click(screen.getByRole('button', { name: 'Add Gible to team' }));
    expect(await screen.findByText('Your team is full')).toBeInTheDocument();
    expect(screen.getByText('Remove a member to make room for Gible.')).toBeInTheDocument();
    expect(members(team.id)).toHaveLength(6);
  });

  it('shows an empty state that clears the filters', async () => {
    const team = teamOf('scarlet-violet', [memberOf('garchomp', 'scarlet-violet')]);
    const { user, currentSearch } = await setup(team, { q: 'nothing-matches', sort: 'name' });
    expect(await screen.findByText('No Pokémon match these filters')).toBeInTheDocument();
    expect(countAnnouncement()).toHaveTextContent('No Pokémon match');
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => {
      expect(currentSearch()).toEqual({ sort: 'name' });
    });
    expect(await screen.findByRole('grid', { name: 'Pokémon' })).toBeInTheDocument();
  });

  it('opens the detail sheet from a card and returns focus to the grid on close', async () => {
    const { user } = await setup(teamOf('scarlet-violet', []), { q: 'garchomp' });
    await user.click(screen.getByRole('button', { name: 'Details for Garchomp' }));
    const sheet = await screen.findByRole('dialog', { name: 'Garchomp' });
    expect(within(sheet).getByRole('heading', { name: 'Garchomp' })).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByRole('grid', { name: 'Pokémon' })).toHaveFocus();
  });
});
