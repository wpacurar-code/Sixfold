import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StatHex } from './stat-hex';

const GARCHOMP = { hp: 108, atk: 130, def: 95, spa: 80, spd: 85, spe: 102 };
const GABITE = { hp: 68, atk: 90, def: 65, spa: 50, spd: 55, spe: 82 };

describe('StatHex', () => {
  it('is a single image whose label lists every stat', () => {
    render(<StatHex values={GARCHOMP} />);
    expect(
      screen.getByRole('img', {
        name: 'Base stats: HP 108, Attack 130, Defense 95, Special Attack 80, Special Defense 85, Speed 102',
      }),
    ).toBeInTheDocument();
  });

  it('summarises the comparison polygon and nature effects', () => {
    render(
      <StatHex
        label="Garchomp"
        values={GARCHOMP}
        compare={GABITE}
        compareLabel="Gabite"
        nature={{ spe: 'up', spa: 'down' }}
      />,
    );
    const img = screen.getByRole('img');
    const label = img.getAttribute('aria-label') ?? '';

    expect(label).toContain('Garchomp: HP 108');
    expect(label).toContain('Gabite: HP 68, Attack 90');
    expect(label).toContain('Special Attack lowered by nature');
    expect(label).toContain('Speed raised by nature');
  });

  it('hides its decorative internals from assistive tech', () => {
    const { container } = render(<StatHex values={GARCHOMP} />);
    for (const text of container.querySelectorAll('text')) {
      expect(text.closest('[aria-hidden]')).not.toBeNull();
    }
  });
});
