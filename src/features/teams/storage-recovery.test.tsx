import { act, renderHook, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/test/render';

import { recoveryMessage, useStorageRecoveryNotice } from './storage-recovery';
import { useTeamsStore } from './store';

function Notice() {
  useStorageRecoveryNotice();
  return null;
}

describe('storage recovery notice', () => {
  it('words the message for one, many and unreadable saves', () => {
    expect(recoveryMessage({ quarantined: 1, corrupt: false })).toBe(
      "1 saved team couldn't be read and was set aside",
    );
    expect(recoveryMessage({ quarantined: 3, corrupt: false })).toBe(
      "3 saved teams couldn't be read and were set aside",
    );
    expect(recoveryMessage({ quarantined: 0, corrupt: true })).toMatch(/couldn't be read/);
  });

  it('shows a toast once and then clears the recovery flag', async () => {
    useTeamsStore.setState({ recovery: { quarantined: 1, corrupt: false } });
    renderWithProviders(<Notice />);
    expect(
      await screen.findByText("1 saved team couldn't be read and was set aside"),
    ).toBeInTheDocument();
    expect(useTeamsStore.getState().recovery).toBeNull();
  });

  it('does nothing when nothing was recovered', () => {
    useTeamsStore.setState({ recovery: null });
    const { result } = renderHook(useStorageRecoveryNotice);
    act(() => undefined);
    expect(result.current).toBeUndefined();
  });
});
