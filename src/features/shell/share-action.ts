/**
 * The Share button lives in the shell, but sharing is implemented by the team-card feature.
 * That feature registers a handler here; until one is registered, Share opens the Card view.
 */
import { useEffect, useSyncExternalStore } from 'react';

export type ShareHandler = (teamId: string) => void;

let handler: ShareHandler | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

/** Install the share handler; returns a function that removes it again. */
export function registerShareHandler(next: ShareHandler): () => void {
  handler = next;
  emit();
  return () => {
    if (handler === next) {
      handler = null;
      emit();
    }
  };
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

const getSnapshot = () => handler;

export function useShareHandler(): ShareHandler | null {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** For the team-card feature: register `handler` while the calling component is mounted. */
export function useRegisterShareHandler(next: ShareHandler): void {
  useEffect(() => registerShareHandler(next), [next]);
}
