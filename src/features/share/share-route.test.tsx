import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('html-to-image', () => ({
  toPng: vi.fn(() => Promise.resolve('data:image/png;base64,AAAA')),
  toBlob: vi.fn(() => Promise.resolve(new Blob())),
}));

import { encodeShare } from '@/domain';
import { useTeamsStore } from '@/features/teams';
import { routeTree } from '@/routeTree.gen';
import { svTeam } from '@/test/fixtures/teams';
import { setupMswServer } from '@/test/msw/server';
import { createTestQueryClient } from '@/test/render';

setupMswServer();

beforeEach(() => {
  localStorage.clear();
  useTeamsStore.setState({ teams: {}, order: [] });
});

async function openAt(url: string) {
  const queryClient = createTestQueryClient();
  const router = createRouter({
    routeTree,
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await router.load();
  return { router, user: userEvent.setup() };
}

const team = svTeam();
const payload = encodeShare({ name: team.name, game: team.game, members: team.members });

describe('/share', () => {
  it('renders the read-only card for an encoded team and saves a copy', async () => {
    const { router, user } = await openAt(`/share?t=${encodeURIComponent(payload)}`);

    const card = await screen.findByRole('article', { name: 'Paldea Squad: team card' });
    const members = within(card).getByRole('list', { name: 'Members' });
    expect(within(members).getByRole('heading', { name: 'Chompy' })).toBeInTheDocument();
    expect(within(members).getByRole('heading', { name: 'Clefable' })).toBeInTheDocument();
    expect(within(card).getByText('Choice Scarf')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Paldea Squad' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save to my teams' }));
    const saved = Object.values(useTeamsStore.getState().teams);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ name: 'Paldea Squad', game: 'scarlet-violet' });
    expect(saved[0]!.members).toHaveLength(6);
    await waitFor(() => {
      expect(router.state.location.pathname).toBe(`/teams/${saved[0]!.id}/build`);
    });
  });

  it('accepts a link whose + signs were decoded as spaces', async () => {
    await openAt(`/share?t=${payload.replace(/\+/g, '%20')}`);
    expect(
      await screen.findByRole('article', { name: 'Paldea Squad: team card' }),
    ).toBeInTheDocument();
  });

  it('shows a friendly error for garbage instead of crashing', async () => {
    await openAt('/share?t=garbage');
    expect(
      await screen.findByText('This link is incomplete or from a newer version of Sixfold'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to your teams' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });

  it('explains links from a newer version and links without a team', async () => {
    await openAt('/share?t=v9.abc');
    expect(await screen.findByText(/link version v9/)).toBeInTheDocument();
  });

  it('handles an unknown game', async () => {
    const unknown = encodeShare({ name: 'Future', game: 'pokemon-z', members: [] });
    await openAt(`/share?t=${encodeURIComponent(unknown)}`);
    expect(
      await screen.findByText('This team is from a game Sixfold doesn’t know'),
    ).toBeInTheDocument();
  });

  it('handles a missing payload', async () => {
    await openAt('/share');
    expect(await screen.findByText('This share link has no team in it')).toBeInTheDocument();
  });
});
