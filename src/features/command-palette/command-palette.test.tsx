import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { gameContextQuery, gamesQuery } from '@/data/queries';
import type { Team } from '@/domain';
import { openCommandPalette } from '@/features/shell';
import { useTeamsStore } from '@/features/teams';
import { fixturePokemon } from '@/test/fixtures/data';
import { memberOf, svTeam, teamOf } from '@/test/fixtures/teams';
import { setupMswServer } from '@/test/msw/server';
import { createTestQueryClient, renderWithProviders } from '@/test/render';

import { CommandPalette } from './command-palette';
import { EXPORT_SHOWDOWN_EVENT, IMPORT_SHOWDOWN_EVENT } from './events';
import { RECENTS_STORAGE_KEY } from './recents';

setupMswServer();

const current = teamOf('scarlet-violet', [memberOf('pikachu', 'scarlet-violet')], {
  id: 'sv',
  name: 'Paldea run',
});
const other = teamOf('red-blue', [], { id: 'rb', name: 'Kanto classics' });

function seed(...teams: Team[]) {
  useTeamsStore.setState({
    teams: Object.fromEntries(teams.map((team) => [team.id, team])),
    order: teams.map((team) => team.id),
  });
  useTeamsStore.temporal.getState().clear();
}

beforeEach(() => {
  // jsdom has no scrolling; the router restores scroll on every navigation.
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  localStorage.clear();
  seed(current, other);
});

/** The palette at the root of a memory router shaped like the app's team routes. */
async function setup(path: string, { nameField = false } = {}) {
  const queryClient = createTestQueryClient();
  await Promise.all([
    queryClient.query(gamesQuery()),
    queryClient.query(gameContextQuery('scarlet-violet')),
  ]);
  const rootRoute = createRootRoute({
    component: () => (
      <>
        <header>
          <button type="button" onClick={openCommandPalette}>
            Open palette
          </button>
          {nameField && <input id="team-name-field" aria-label="Team name" />}
        </header>
        <Outlet />
        <CommandPalette />
      </>
    ),
  });
  const page = (title: string) => () => <h1>{title}</h1>;
  const home = createRoute({ getParentRoute: () => rootRoute, path: '/', component: page('Home') });
  const team = createRoute({ getParentRoute: () => rootRoute, path: '/teams/$teamId' });
  const views = ['build', 'analysis', 'card'].map((view) =>
    createRoute({ getParentRoute: () => team, path: view, component: page(view) }),
  );
  const router = createRouter({
    routeTree: rootRoute.addChildren([home, team.addChildren(views)]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  renderWithProviders(<RouterProvider router={router} />, { queryClient });
  await router.load();
  await screen.findByRole('button', { name: 'Open palette' });
  return { router, user: userEvent.setup() };
}

async function open() {
  act(() => {
    openCommandPalette();
  });
  return screen.findByRole('dialog', { name: 'Command palette' });
}

const input = () => screen.getByRole('combobox');
const optionNames = () => screen.queryAllByRole('option').map((o) => o.textContent);

describe('CommandPalette', () => {
  it('opens on the shell event with a titled dialog and closes on Escape', async () => {
    const { user } = await setup('/');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const dialog = await open();
    expect(input()).toHaveFocus();
    expect(within(dialog).getByText('navigate')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('returns focus to the trigger on close', async () => {
    const { user } = await setup('/');
    const trigger = screen.getByRole('button', { name: 'Open palette' });
    await user.click(trigger);
    await screen.findByRole('dialog', { name: 'Command palette' });

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(trigger).toHaveFocus();
    });
  });

  it('filters commands as you type', async () => {
    const { user } = await setup('/');
    await open();
    expect(optionNames()).toContain('Switch team…');

    await user.type(input(), 'dark');
    expect(optionNames()).toEqual(['Switch to dark theme', 'Use system theme']);

    await user.clear(input());
    await user.type(input(), 'qqqq');
    expect(screen.getByText('No commands match “qqqq”')).toBeInTheDocument();
  });

  it('shows team commands and Pokémon only inside a team', async () => {
    const { user } = await setup('/');
    await open();
    await user.type(input(), 'garch');
    expect(screen.queryByRole('group', { name: 'Pokémon' })).not.toBeInTheDocument();
    expect(optionNames()).not.toContain('Undo');
  });

  it('navigates to another view of the team', async () => {
    const { user, router } = await setup('/teams/sv/build');
    await open();
    expect(optionNames()).not.toContain('Build');

    await user.type(input(), 'analy');
    await user.keyboard('{Enter}');
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/teams/sv/analysis');
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('switches to another saved team from its sub-page', async () => {
    const { user, router } = await setup('/teams/sv/build');
    await open();
    await user.type(input(), 'switch team');
    await user.keyboard('{Enter}');

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(optionNames()).toEqual([expect.stringContaining('Kanto classics')]);
    await user.keyboard('{Enter}');
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/teams/rb/build');
    });
  });

  it('adds a Pokémon to the current team and confirms with a toast', async () => {
    const { user } = await setup('/teams/sv/build');
    await open();
    await user.type(input(), 'garch');

    const group = screen.getByRole('group', { name: /Pokémon/ });
    const [first] = within(group).getAllByRole('option');
    expect(first).toHaveTextContent('Garchomp');
    expect(first).toHaveAttribute('aria-selected', 'true');
    expect(first).toHaveTextContent('#0382');

    await user.keyboard('{Enter}');
    const members = useTeamsStore.getState().teams.sv?.members ?? [];
    expect(members.map((m) => m.pokemonId)).toEqual([
      fixturePokemon('pikachu').id,
      fixturePokemon('garchomp').id,
    ]);
    expect(await screen.findByText('Garchomp joined Paldea run')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('explains instead of adding when the team is full', async () => {
    seed({ ...svTeam(), id: 'sv', name: 'Full house' });
    const { user } = await setup('/teams/sv/build');
    await open();
    expect(screen.queryByText('Team full')).not.toBeInTheDocument();
    await user.type(input(), 'gible');
    expect(screen.getByText('Team full')).toBeInTheDocument();

    await user.keyboard('{Enter}');
    expect(await screen.findByText('Your team is full')).toBeInTheDocument();
    expect(useTeamsStore.getState().teams.sv?.members).toHaveLength(6);
  });

  it('opens the builder search with Shift+Enter', async () => {
    const { user, router } = await setup('/teams/sv/analysis');
    await open();
    await user.type(input(), 'garch');
    await user.keyboard('{Shift>}{Enter}{/Shift}');

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/teams/sv/build');
    });
    expect(router.state.location.search).toEqual({ q: 'Garchomp' });
    expect(useTeamsStore.getState().teams.sv?.members).toHaveLength(1);
  });

  it('names the game when no Pokémon matches', async () => {
    const { user } = await setup('/teams/sv/build');
    await open();
    await user.type(input(), 'xyzzy');
    expect(screen.getByText('No Pokémon named “xyzzy” in Scarlet & Violet')).toBeInTheDocument();
  });

  it('remembers recent Pokémon and commands', async () => {
    const { user } = await setup('/teams/sv/build');
    await open();
    expect(screen.queryByRole('group', { name: 'Recent' })).not.toBeInTheDocument();
    await user.type(input(), 'garch');
    await user.keyboard('{Enter}');

    await open();
    await user.type(input(), 'system theme');
    await user.keyboard('{Enter}');

    await open();
    const recent = screen.getByRole('group', { name: 'Recent' });
    const rows = within(recent).getAllByRole('option');
    expect(rows.map((row) => row.textContent)).toEqual([
      'Use system theme',
      expect.stringContaining('Garchomp'),
    ]);
    expect(JSON.parse(localStorage.getItem(RECENTS_STORAGE_KEY) ?? '')).toMatchObject({
      version: 1,
      items: [{ kind: 'command', id: 'pref.system-theme' }, { kind: 'pokemon' }],
    });
  });

  it('dispatches the Showdown events for other features', async () => {
    const onImport = vi.fn();
    const onExport = vi.fn();
    window.addEventListener(IMPORT_SHOWDOWN_EVENT, onImport);
    window.addEventListener(EXPORT_SHOWDOWN_EVENT, onExport);
    try {
      const { user } = await setup('/teams/sv/build');
      await open();
      await user.type(input(), 'import from showdown');
      await user.keyboard('{Enter}');
      expect(onImport).toHaveBeenCalledOnce();

      await open();
      await user.type(input(), 'export to showdown');
      await user.keyboard('{Enter}');
      expect(onExport).toHaveBeenCalledOnce();
    } finally {
      window.removeEventListener(IMPORT_SHOWDOWN_EVENT, onImport);
      window.removeEventListener(EXPORT_SHOWDOWN_EVENT, onExport);
    }
  });

  it('runs undo from the Team group', async () => {
    const { user } = await setup('/teams/sv/build');
    useTeamsStore.getState().renameTeam('sv', 'Renamed');
    await open();
    await user.type(input(), 'undo');
    await user.keyboard('{Enter}');
    expect(useTeamsStore.getState().teams.sv?.name).toBe('Paldea run');
  });

  it('focuses the team name field for rename', async () => {
    const { user } = await setup('/teams/sv/build', { nameField: true });
    await open();
    await user.type(input(), 'rename');
    await user.keyboard('{Enter}');
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: 'Team name' })).toHaveFocus();
    });
  });
});
