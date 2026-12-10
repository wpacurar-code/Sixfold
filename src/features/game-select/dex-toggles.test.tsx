import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { GameDex } from '@/data/schema';
import { renderWithProviders } from '@/test/render';

import { DexToggles } from './dex-toggles';

const DEXES: GameDex[] = [
  { slug: 'paldea', name: 'Paldea', dlc: null },
  { slug: 'kitakami', name: 'Kitakami', dlc: 'The Teal Mask' },
  { slug: 'blueberry', name: 'Blueberry', dlc: 'The Indigo Disk' },
];

function setup(value: string[] = ['paldea'], includeTransfers = false) {
  const onChange = vi.fn<(value: string[]) => void>();
  const onIncludeTransfersChange = vi.fn<(value: boolean) => void>();
  renderWithProviders(
    <DexToggles
      dexes={DEXES}
      value={value}
      onChange={onChange}
      includeTransfers={includeTransfers}
      onIncludeTransfersChange={onIncludeTransfersChange}
    />,
  );
  return { onChange, onIncludeTransfersChange, user: userEvent.setup() };
}

describe('DexToggles', () => {
  it('renders one pressed-state chip per dex, with DLC names', () => {
    setup();
    expect(screen.getByRole('toolbar', { name: 'Pokédex' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Paldea/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Kitakami/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByText('The Teal Mask')).toBeInTheDocument();
  });

  it('reports the next selection when a chip is toggled', async () => {
    const { onChange, user } = setup();
    await user.click(screen.getByRole('button', { name: /Kitakami/ }));
    expect(onChange).toHaveBeenLastCalledWith(['paldea', 'kitakami']);
    await user.click(screen.getByRole('button', { name: /Paldea/ }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it('exposes the transfer-only switch with a label and description', async () => {
    const { onIncludeTransfersChange, user } = setup();
    const toggle = screen.getByRole('switch', { name: 'Transfer only' });
    expect(toggle).toHaveAccessibleDescription(/another game/);
    await user.click(toggle);
    expect(onIncludeTransfersChange).toHaveBeenCalledWith(true);
  });

  it('omits the dex chips for games without a dex mapping', () => {
    renderWithProviders(
      <DexToggles
        dexes={[]}
        value={[]}
        onChange={vi.fn()}
        includeTransfers
        onIncludeTransfersChange={vi.fn()}
      />,
    );
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
    expect(screen.getByRole('switch')).toBeChecked();
  });
});
