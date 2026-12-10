import { useEffect } from 'react';

import { toast } from '@/ui';

import { useTeamsStore, type StorageRecovery } from './store';

export function recoveryMessage({ quarantined, corrupt }: StorageRecovery): string {
  if (corrupt && quarantined === 0) {
    return "Your saved teams couldn't be read, so they were set aside";
  }
  return quarantined === 1
    ? "1 saved team couldn't be read and was set aside"
    : `${quarantined} saved teams couldn't be read and were set aside`;
}

/**
 * Tell the user, once, when rehydration had to quarantine saved data. Mount once, inside the
 * UI provider.
 */
export function useStorageRecoveryNotice(): void {
  const recovery = useTeamsStore((state) => state.recovery);
  useEffect(() => {
    if (!recovery) return;
    // Deferred one task so the toaster (mounted in the same commit) is subscribed first.
    const timer = setTimeout(() => {
      toast.warning(recoveryMessage(recovery), {
        description: 'Everything else loaded normally. A copy is kept in this browser.',
        duration: 10_000,
      });
      useTeamsStore.getState().dismissRecovery();
    }, 0);
    return () => {
      clearTimeout(timer);
    };
  }, [recovery]);
}
