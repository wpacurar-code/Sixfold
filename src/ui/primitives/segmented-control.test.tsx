import { screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithUi } from '../test-utils';
import { SegmentedControl } from './segmented-control';

type View = 'build' | 'analyze' | 'card';

const OPTIONS = [
  { value: 'build', label: 'Build' },
  { value: 'analyze', label: 'Analyze' },
  { value: 'card', label: 'Card' },
] as const;

function Harness({ onChange }: { onChange: (view: View) => void }) {
  const [view, setView] = useState<View>('build');
  return (
    <>
      <button type="button">Before</button>
      <SegmentedControl
        aria-label="View"
        options={OPTIONS}
        value={view}
        onValueChange={(next) => {
          setView(next);
          onChange(next);
        }}
      />
    </>
  );
}

/**
 * Radix moves focus on a timer and only selects the newly focused radio while the arrow key is
 * still down (as in a real browser), so hold the key across that tick.
 */
async function pressArrow(user: UserEvent, key: 'ArrowLeft' | 'ArrowRight') {
  await user.keyboard(`{${key}>}`);
  await user.keyboard(`{/${key}}`);
}

describe('SegmentedControl', () => {
  it('exposes radio-group semantics with the current value checked', () => {
    renderWithUi(<Harness onChange={vi.fn()} />);

    expect(screen.getByRole('radiogroup', { name: 'View' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('radio', { name: 'Build' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Analyze' })).not.toBeChecked();
  });

  it('is reachable with Tab and selects with arrow keys, wrapping around', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithUi(<Harness onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: 'Before' }));
    await user.tab();
    expect(screen.getByRole('radio', { name: 'Build' })).toHaveFocus();

    await pressArrow(user, 'ArrowRight');
    expect(screen.getByRole('radio', { name: 'Analyze' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'Analyze' })).toBeChecked();
    expect(onChange).toHaveBeenLastCalledWith('analyze');

    await pressArrow(user, 'ArrowLeft');
    await pressArrow(user, 'ArrowLeft');
    expect(screen.getByRole('radio', { name: 'Card' })).toBeChecked();
    expect(onChange).toHaveBeenLastCalledWith('card');
  });

  it('selects on click', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithUi(<Harness onChange={onChange} />);

    await user.click(screen.getByRole('radio', { name: 'Card' }));
    expect(onChange).toHaveBeenCalledWith('card');
    expect(screen.getByRole('radio', { name: 'Card' })).toBeChecked();
  });
});
