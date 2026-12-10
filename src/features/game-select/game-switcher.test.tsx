import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { gamesQuery } from '@/data/queries';
import { setupMswServer } from '@/test/msw/server';
import { createTestQueryClient, renderWithProviders } from '@/test/render';

import { GameSwitcher } from './game-switcher';

setupMswServer();

async function setup(memberCount: number) {
  const queryClient = createTestQueryClient();
  await queryClient.query(gamesQuery());
  const onSwitch = vi.fn<(slug: string) => void>();
  renderWithProviders(
    <GameSwitcher gameSlug="scarlet-violet" memberCount={memberCount} onSwitch={onSwitch} />,
    { queryClient },
  );
  return { onSwitch, user: userEvent.setup() };
}

describe('GameSwitcher', () => {
  it('names the current game on its trigger', async () => {
    await setup(0);
    expect(
      screen.getByRole('button', { name: 'Game: Scarlet & Violet. Change game' }),
    ).toBeInTheDocument();
  });

  it('switches an empty team straight away, after loading the game data', async () => {
    const { onSwitch, user } = await setup(0);
    await user.click(screen.getByRole('button', { name: /Change game/ }));
    await user.type(screen.getByRole('combobox', { name: 'Search games' }), 'Red & Blue');
    await user.keyboard('{Enter}');
    await waitFor(() => {
      expect(onSwitch).toHaveBeenCalledWith('red-blue');
    });
  });

  it('asks before switching a team that has members', async () => {
    const { onSwitch, user } = await setup(3);
    await user.click(screen.getByRole('button', { name: /Change game/ }));
    await user.click(screen.getByRole('option', { name: /Sword & Shield/ }));

    const dialog = await screen.findByRole('dialog', { name: 'Switch to Sword & Shield?' });
    expect(dialog).toHaveTextContent('Members not available in Sword & Shield will be flagged');
    expect(onSwitch).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Switch game' }));
    await waitFor(() => {
      expect(onSwitch).toHaveBeenCalledWith('sword-shield');
    });
  });

  it('keeps the game when the confirmation is dismissed', async () => {
    const { onSwitch, user } = await setup(1);
    await user.click(screen.getByRole('button', { name: /Change game/ }));
    await user.click(screen.getByRole('option', { name: /Red & Blue/ }));
    await user.click(await screen.findByRole('button', { name: 'Keep SV' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(onSwitch).not.toHaveBeenCalled();
  });
});
