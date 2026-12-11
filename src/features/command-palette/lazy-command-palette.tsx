import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';

import { COMMAND_PALETTE_EVENT, openCommandPalette } from '@/features/shell/commands';
import { whenIdle } from '@/lib/idle';

/**
 * The palette (cmdk, search, the command registry) is the heaviest thing on every page, yet it
 * is closed until Ctrl+K. The root layout mounts this tiny host instead: it loads and mounts the
 * real palette when the browser is idle after start-up, or at once on the first open request,
 * whichever comes first.
 *
 * Until the real palette has subscribed to `COMMAND_PALETTE_EVENT`, the host keeps listening
 * itself: an open request that arrives while the chunk is still downloading (whether the load
 * was started by idle time or by an earlier request) is remembered and replayed once the palette
 * is ready, so no Ctrl+K or Search click is lost.
 */
const CommandPalette = lazy(() =>
  import('./command-palette').then((module) => ({ default: module.CommandPalette })),
);

export function LazyCommandPalette() {
  const [mounted, setMounted] = useState(false);
  const [ready, setReady] = useState(false);
  /** The real palette is subscribed: the host stops handling open requests. */
  const readyRef = useRef(false);
  /** An open request arrived before the palette was ready: replay it once it is. */
  const pendingOpenRef = useRef(false);

  useEffect(() => {
    if (ready) return;
    const onOpen = () => {
      if (readyRef.current) return;
      pendingOpenRef.current = true;
      setMounted(true);
    };
    window.addEventListener(COMMAND_PALETTE_EVENT, onOpen);
    return () => {
      window.removeEventListener(COMMAND_PALETTE_EVENT, onOpen);
    };
  }, [ready]);

  useEffect(() => {
    if (mounted) return;
    return whenIdle(() => {
      setMounted(true);
    });
  }, [mounted]);

  const onReady = useCallback(() => {
    // Hand over before replaying, so the replayed event isn't caught by the host again.
    readyRef.current = true;
    setReady(true);
    if (pendingOpenRef.current) {
      pendingOpenRef.current = false;
      openCommandPalette();
    }
  }, []);

  if (!mounted) return null;
  return (
    <Suspense fallback={null}>
      <CommandPalette />
      <ReadySignal onReady={onReady} />
    </Suspense>
  );
}

/**
 * Rendered after `<CommandPalette />` in the same Suspense boundary: it commits together with the
 * palette, and its effect runs after the palette's, i.e. once the palette listens for the event.
 */
function ReadySignal({ onReady }: { onReady: () => void }) {
  useEffect(() => {
    onReady();
  }, [onReady]);
  return null;
}
