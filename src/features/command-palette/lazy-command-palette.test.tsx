import { act, render, screen } from '@testing-library/react';
import { useEffect, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { COMMAND_PALETTE_EVENT, openCommandPalette } from '@/features/shell/commands';

import { LazyCommandPalette } from './lazy-command-palette';

/** Holds the palette "chunk" until released, like a slow network. */
const chunk = vi.hoisted(() => {
  const gate: { open?: () => void } = {};
  const loaded = new Promise<undefined>((resolve) => {
    gate.open = () => {
      resolve(undefined);
    };
  });
  return { loaded, release: () => gate.open?.() };
});

// A stand-in palette with the real one's contract: it opens on the shell's event.
vi.mock('./command-palette', async () => {
  await chunk.loaded;
  return {
    CommandPalette: function FakePalette() {
      const [opens, setOpens] = useState(0);
      useEffect(() => {
        const onOpen = () => {
          setOpens((count) => count + 1);
        };
        window.addEventListener(COMMAND_PALETTE_EVENT, onOpen);
        return () => {
          window.removeEventListener(COMMAND_PALETTE_EVENT, onOpen);
        };
      }, []);
      return <p>{opens > 0 ? 'palette open' : 'palette closed'}</p>;
    },
  };
});

/**
 * Render the host and let the browser go idle. jsdom has no requestIdleCallback, so the host's
 * idle fallback is a timeout: fake timers must be installed before it is scheduled.
 */
async function renderAndIdle() {
  vi.useFakeTimers();
  try {
    render(<LazyCommandPalette />);
    await act(async () => {
      await vi.runAllTimersAsync();
    });
  } finally {
    vi.useRealTimers();
  }
}

// Order matters: `lazy()` caches the module, so only the first test sees a cold chunk.
describe('LazyCommandPalette', () => {
  it('keeps an open request made while the idle-started download is in flight', async () => {
    await renderAndIdle(); // idle: the host mounts the palette and the chunk starts loading
    expect(screen.queryByText(/palette/)).not.toBeInTheDocument();

    act(() => {
      openCommandPalette(); // Ctrl+K before the chunk has arrived
    });
    await act(async () => {
      chunk.release();
      await chunk.loaded;
    });

    expect(await screen.findByText('palette open')).toBeInTheDocument();
  });

  it('opens on the first request when nothing has loaded it yet', async () => {
    render(<LazyCommandPalette />);
    expect(screen.queryByText(/palette/)).not.toBeInTheDocument();
    act(() => {
      openCommandPalette();
    });
    expect(await screen.findByText('palette open')).toBeInTheDocument();
  });

  it('mounts the palette, closed, once the browser is idle', async () => {
    await renderAndIdle();
    expect(await screen.findByText('palette closed')).toBeInTheDocument();
  });
});
