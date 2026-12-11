import { act, renderHook, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '@/test/render';

import { recoveryDescription, recoveryMessage, useStorageRecoveryNotice } from './storage-recovery';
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

  it('explains read-only storage when teams come from a newer version', async () => {
    const recovery = { quarantined: 0, corrupt: false, readOnly: true };
    expect(recoveryMessage(recovery)).toBe('Your teams were saved by a newer version of Sixfold');
    expect(recoveryDescription(recovery)).toMatch(/won't be saved/);
    expect(recoveryDescription({ quarantined: 1, corrupt: false })).toMatch(/A copy is kept/);
    useTeamsStore.setState({ recovery });
    renderWithProviders(<Notice />);
    expect(
      await screen.findByText('Your teams were saved by a newer version of Sixfold'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Reload the page to use the latest version/)).toBeInTheDocument();
  });

  it('does nothing when nothing was recovered', () => {
    useTeamsStore.setState({ recovery: null });
    const { result } = renderHook(useStorageRecoveryNotice);
    act(() => undefined);
    expect(result.current).toBeUndefined();
  });
});
