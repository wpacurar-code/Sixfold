/**
 * Opening and closing the member editor (`?edit=<uid>` on the build route) as one symmetric pair
 * of history operations: an editor opened by a push from the build page closes with Back, so
 * closing it never leaves a duplicate `/build` entry behind. A deep link (or an editor opened
 * from another page) has nothing of ours to pop, so it closes by replacing the entry instead.
 */
import { getRouteApi, useRouter } from '@tanstack/react-router';
import { useCallback, useRef } from 'react';

declare module '@tanstack/history' {
  interface HistoryState {
    /** Set on the entry pushed when the build page opens the member editor in place. */
    memberEditorPush?: true;
  }
}

const buildRoute = getRouteApi('/teams/$teamId/build');

/** Opens the editor for `uid` with a history push marked as ours. */
export function useOpenMemberEditor(): (uid: string) => void {
  const navigate = buildRoute.useNavigate();
  return useCallback(
    (uid: string) => {
      void navigate({
        search: (prev) => ({ ...prev, edit: uid }),
        state: { memberEditorPush: true },
        resetScroll: false,
      });
    },
    [navigate],
  );
}

/** Closes the editor: Back when we pushed its entry, otherwise a replace without `edit`. */
export function useCloseMemberEditor(): () => void {
  const router = useRouter();
  const navigate = buildRoute.useNavigate();
  /** Key of the entry we already went Back from, so a repeated close never pops twice. */
  const poppedKey = useRef<string | undefined>(undefined);
  return useCallback(() => {
    const { state } = router.state.location;
    const key = state.__TSR_key ?? state.key;
    if (state.memberEditorPush === true && router.history.canGoBack()) {
      if (key !== undefined && poppedKey.current === key) return;
      poppedKey.current = key;
      router.history.back();
      return;
    }
    void navigate({
      search: (prev) => ({ ...prev, edit: undefined }),
      replace: true,
      resetScroll: false,
    });
  }, [navigate, router]);
}
