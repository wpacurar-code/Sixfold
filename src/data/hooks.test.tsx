import { renderHook, waitFor } from '@testing-library/react';
import { Suspense, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { QueryClientProvider } from '@tanstack/react-query';

import { setupMswServer } from '@/test/msw/server';
import { createTestQueryClient } from '@/test/render';

import { useGame, useGameContext, useGames, useSpeciesText } from './hooks';

setupMswServer();

function wrapper() {
  const client = createTestQueryClient();
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <Suspense fallback={null}>{children}</Suspense>
    </QueryClientProvider>
  );
}

describe('data hooks', () => {
  it('returns the same GameContext to every consumer and across renders', async () => {
    const { result, rerender } = renderHook(
      () => ({ a: useGameContext('scarlet-violet'), b: useGameContext('scarlet-violet') }),
      { wrapper: wrapper() },
    );
    await waitFor(() => {
      expect(result.current.a.game.slug).toBe('scarlet-violet');
    });
    const first = result.current.a;
    rerender();
    expect(result.current.a).toBe(first);
    expect(result.current.b).toBe(first);
  });

  it('lists games and finds one by slug', async () => {
    const { result } = renderHook(() => ({ games: useGames(), sv: useGame('scarlet-violet') }), {
      wrapper: wrapper(),
    });
    await waitFor(() => {
      expect(result.current.games.length).toBeGreaterThan(0);
    });
    expect(result.current.sv?.shortName).toBe('SV');
  });

  it('loads species text lazily, without suspending', async () => {
    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => useSpeciesText({ enabled }),
      { wrapper: wrapper(), initialProps: { enabled: false } },
    );
    expect(result.current.fetchStatus).toBe('idle');
    rerender({ enabled: true });
    await waitFor(() => {
      expect(result.current.data?.['445']?.genus).toBe('Mach Pokémon');
    });
  });
});
