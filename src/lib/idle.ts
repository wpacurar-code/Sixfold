/**
 * Run `callback` when the browser is idle: `requestIdleCallback` where available (not Safari),
 * otherwise a short timeout. Returns a function that cancels it. Used to preload lazily loaded
 * modules after start-up so the first interaction doesn't wait for the network.
 */
export function whenIdle(callback: () => void, timeout = 3000): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const handle = window.requestIdleCallback(callback, { timeout });
    return () => {
      window.cancelIdleCallback(handle);
    };
  }
  const handle = setTimeout(callback, Math.min(timeout, 1500));
  return () => {
    clearTimeout(handle);
  };
}
