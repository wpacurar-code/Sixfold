import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { gamesQuery } from '@/data/queries';
import { setupMswServer } from '@/test/msw/server';
import { createTestQueryClient, renderWithRouter } from '@/test/render';

import { NewTeamDialog } from './new-team-dialog';
import { useTeamsStore } from './store';

setupMswServer();

beforeEach(() => {
  localStorage.clear();
  useTeamsStore.setState({ teams: {}, order: [] });
});

async function setup() {
  const queryClient = createTestQueryClient();
  await queryClient.query(gamesQuery());
  const view = await renderWithRouter(<NewTeamDialog open onOpenChange={() => undefined} />, {
    queryClient,
  });
  return { ...view, user: userEvent.setup() };
}

describe('NewTeamDialog', () => {
  it('suggests a name from the default game and lists games by generation', async () => {
    await setup();
    const dialog = await screen.findByRole('dialog', { name: 'New team' });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Scarlet & Violet team');
    expect(screen.getByRole('radio', { name: /Scarlet & Violet/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /Every Pokémon/ })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Generation I' })).toBeInTheDocument();
  });

  it('follows the chosen game until the name is edited', async () => {
    const { user } = await setup();
    await user.click(await screen.findByRole('radio', { name: /Red & Blue/ }));
    const name = screen.getByRole('textbox', { name: 'Name' });
    expect(name).toHaveValue('Red & Blue team');

    await user.clear(name);
    await user.type(name, 'Kanto classics');
    await user.click(screen.getByRole('radio', { name: /Sword & Shield/ }));
    expect(name).toHaveValue('Kanto classics');
  });

  it('creates the team and opens its builder', async () => {
    const { user, router } = await setup();
    await user.click(await screen.findByRole('radio', { name: /Red & Blue/ }));
    await user.click(screen.getByRole('button', { name: 'Create team' }));

    const [team] = Object.values(useTeamsStore.getState().teams);
    expect(team).toMatchObject({ name: 'Red & Blue team', game: 'red-blue', members: [] });
    await waitFor(() => {
      expect(router.state.location.pathname).toBe(`/teams/${team!.id}/build`);
    });
  });
});
