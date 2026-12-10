import { useCallback, useSyncExternalStore } from 'react';

/**
 * Live `matchMedia` result. Environments without `matchMedia` (jsdom, SSR) get `fallback`, so
 * tests render the desktop layout unless they stub it.
 */
export function useMediaQuery(query: string, fallback: boolean): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window.matchMedia !== 'function') return () => undefined;
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => {
        list.removeEventListener('change', onChange);
      };
    },
    [query],
  );
  const getSnapshot = () =>
    typeof window.matchMedia === 'function' ? window.matchMedia(query).matches : fallback;
  return useSyncExternalStore(subscribe, getSnapshot, () => fallback);
}

/** The dock's desktop breakpoint (Tailwind `lg`). */
export const DESKTOP_QUERY = '(min-width: 1024px)';
