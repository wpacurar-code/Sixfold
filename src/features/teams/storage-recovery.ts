import { useEffect } from 'react';

import { toast } from '@/ui';

import { useTeamsStore, type StorageRecovery } from './store';

export function recoveryMessage({ quarantined, corrupt, readOnly }: StorageRecovery): string {
  if (readOnly === true) return 'Your teams were saved by a newer version of Sixfold';
  if (corrupt && quarantined === 0) {
    return "Your saved teams couldn't be read, so they were set aside";
  }
  return quarantined === 1
    ? "1 saved team couldn't be read and was set aside"
    : `${quarantined} saved teams couldn't be read and were set aside`;
}

/** Second line of the notice: what happened to the data and what to do next. */
export function recoveryDescription({ readOnly }: StorageRecovery): string {
  return readOnly === true
    ? "They're untouched, but changes made in this tab won't be saved. Reload the page to use the latest version."
    : 'Everything else loaded normally. A copy is kept in this browser.';
}

/**
 * Tell the user, once, when rehydration had to quarantine saved data or found data from a newer
 * version (storage is then read-only). Mount once, inside the UI provider.
 */
export function useStorageRecoveryNotice(): void {
  const recovery = useTeamsStore((state) => state.recovery);
  useEffect(() => {
    if (!recovery) return;
    // Deferred one task so the toaster (mounted in the same commit) is subscribed first.
    const timer = setTimeout(() => {
      toast.warning(recoveryMessage(recovery), {
        description: recoveryDescription(recovery),
        duration: 10_000,
      });
      useTeamsStore.getState().dismissRecovery();
    }, 0);
    return () => {
      clearTimeout(timer);
    };
  }, [recovery]);
}
