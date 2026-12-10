import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Meter } from './meter';

describe('Meter', () => {
  it('reports the remaining budget', () => {
    render(<Meter label="EVs" value={508} max={510} />);
    const meter = screen.getByRole('meter', { name: 'EVs' });

    expect(meter).toHaveAttribute('data-state', 'under');
    expect(meter).toHaveAttribute('aria-valuenow', '508');
    expect(meter).toHaveAttribute('aria-valuetext', '508 of 510, 2 left');
    expect(meter).toHaveTextContent('2 left');
  });

  it('marks a fully spent budget', () => {
    render(<Meter label="EVs" value={510} max={510} />);
    expect(screen.getByRole('meter', { name: 'EVs' })).toHaveAttribute('data-state', 'full');
  });

  it('signals over-budget in text and accessible value, not only colour', () => {
    render(<Meter label="EVs" value={520} max={510} />);
    const meter = screen.getByRole('meter', { name: 'EVs' });

    expect(meter).toHaveAttribute('data-state', 'over');
    expect(meter).toHaveTextContent('Over by 10');
    expect(meter).toHaveAttribute('aria-valuenow', '510');
    expect(meter).toHaveAttribute('aria-valuetext', '520 of 510, over by 10');
  });
});
