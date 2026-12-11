import { QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { act, render, renderHook, screen } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { EXPORT_SHOWDOWN_EVENT, IMPORT_SHOWDOWN_EVENT } from '@/features/command-palette';
import { useShareHandler } from '@/features/shell';
import { useTeamsStore } from '@/features/teams';
import { svTeam } from '@/test/fixtures/teams';
import { setupMswServer } from '@/test/msw/server';
import { createTestQueryClient } from '@/test/render';
import { UiProvider } from '@/ui';

import { TeamDialogs } from './team-dialogs';
import { closeTeamDialog } from './team-dialogs-store';

setupMswServer();

/** The dialogs load lazily; the first open also loads game data. Allow for both under load. */
const DIALOG_TIMEOUT = { timeout: 5000 };

// Load the lazy dialog module up front so the tests measure behaviour, not module transform time.
beforeAll(async () => {
  await import('./team-dialog-view');
});

const team = svTeam();

beforeEach(() => {
  localStorage.clear();
  useTeamsStore.setState({ teams: { [team.id]: team }, order: [team.id] });
  closeTeamDialog();
});

async function mountAtTeam() {
  const root = createRootRoute();
  const page = createRoute({
    getParentRoute: () => root,
    path: '/teams/$teamId',
    component: () => (
      <>
        <TeamDialogs />
        {/* A second host must stay inert. */}
        <TeamDialogs />
      </>
    ),
  });
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: [`/teams/${team.id}`] }),
  });
  const queryClient = createTestQueryClient();
  render(
    <QueryClientProvider client={queryClient}>
      <UiProvider>
        <RouterProvider router={router} />
      </UiProvider>
    </QueryClientProvider>,
  );
  await router.load();
}

describe('TeamDialogs', () => {
  it('opens the import dialog on the command palette event', async () => {
    await mountAtTeam();
    act(() => {
      window.dispatchEvent(new CustomEvent(IMPORT_SHOWDOWN_EVENT));
    });
    expect(
      await screen.findAllByRole('dialog', { name: 'Import from Showdown' }, DIALOG_TIMEOUT),
    ).toHaveLength(1);
  });

  it('opens the export dialog with the team as Showdown text', async () => {
    await mountAtTeam();
    act(() => {
      window.dispatchEvent(new CustomEvent(EXPORT_SHOWDOWN_EVENT));
    });
    await screen.findByRole('dialog', { name: 'Export to Showdown' }, DIALOG_TIMEOUT);
    const text = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Paldea Squad' });
    expect(text.value).toMatch(/^Chompy \(Garchomp\) \(F\) @ Choice Scarf/);
  });

  it('registers the top bar share handler, which opens the share dialog', async () => {
    await mountAtTeam();
    const { result } = renderHook(() => useShareHandler());
    expect(result.current).not.toBeNull();
    act(() => {
      result.current?.(team.id);
    });
    await screen.findByRole('dialog', { name: /Share “Paldea Squad”/ }, DIALOG_TIMEOUT);
    expect(screen.getByLabelText<HTMLInputElement>('Share link').value).toMatch(/\/share\?t=v1\./);
  });
});
