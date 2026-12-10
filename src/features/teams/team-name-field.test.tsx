import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithProviders } from '@/test/render';

import { TeamNameField } from './team-name-field';

function setup() {
  const onRename = vi.fn<(name: string) => void>();
  renderWithProviders(<TeamNameField name="Rain squad" onRename={onRename} />);
  return { onRename, user: userEvent.setup() };
}

describe('TeamNameField', () => {
  it('edits on click and saves on Enter', async () => {
    const { onRename, user } = setup();
    await user.click(screen.getByRole('button', { name: /Rain squad/ }));
    const input = screen.getByRole('textbox', { name: 'Team name' });
    expect(input).toHaveFocus();
    await user.keyboard('Sun squad{Enter}');
    expect(onRename).toHaveBeenCalledWith('Sun squad');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('cancels on Escape', async () => {
    const { onRename, user } = setup();
    await user.click(screen.getByRole('button', { name: /Rain squad/ }));
    await user.keyboard('Nope{Escape}');
    expect(onRename).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Rain squad/ })).toBeInTheDocument();
  });

  it('saves on blur, but not when nothing changed', async () => {
    const { onRename, user } = setup();
    await user.click(screen.getByRole('button', { name: /Rain squad/ }));
    await user.tab();
    expect(onRename).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: /Rain squad/ }));
    await user.keyboard('Hail');
    await user.tab();
    expect(onRename).toHaveBeenCalledWith('Hail');
  });
});
