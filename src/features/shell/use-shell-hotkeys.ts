import { useEffect } from 'react';

import { useTeamsStore } from '@/features/teams';

import { isTypingTarget, openCommandPalette } from './commands';

/**
 * Global shortcuts:
 * - Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z or Ctrl+Y redo (skipped while typing, so text fields keep
 *   their own undo).
 * - Ctrl/Cmd+K opens the command palette from anywhere.
 */
export function useShellHotkeys(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || !(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      if (key === 'k') {
        event.preventDefault();
        openCommandPalette();
        return;
      }
      if (isTypingTarget(event.target)) return;
      const history = useTeamsStore.temporal.getState();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        history.undo();
      } else if ((key === 'z' && event.shiftKey) || (key === 'y' && !event.shiftKey)) {
        event.preventDefault();
        history.redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);
}
