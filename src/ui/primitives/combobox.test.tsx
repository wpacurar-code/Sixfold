import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { installDomShims, renderWithUi } from '../test-utils';
import { Combobox } from './combobox';

interface Mon {
  id: number;
  name: string;
}

const MONS: readonly Mon[] = [
  { id: 1, name: 'Bulbasaur' },
  { id: 4, name: 'Charmander' },
  { id: 6, name: 'Charizard' },
  { id: 7, name: 'Squirtle' },
];

function Harness({ onChange }: { onChange: (mon: Mon) => void }) {
  const [value, setValue] = useState<Mon | null>(null);
  return (
    <Combobox
      aria-label="Pokémon"
      items={MONS}
      value={value}
      onValueChange={(mon) => {
        setValue(mon);
        onChange(mon);
      }}
      getKey={(mon) => String(mon.id)}
      getLabel={(mon) => mon.name}
      placeholder="Choose a Pokémon"
      emptyMessage="No Pokémon found."
    />
  );
}

beforeAll(installDomShims);

describe('Combobox', () => {
  it('opens a searchable list from the trigger', async () => {
    const user = userEvent.setup();
    renderWithUi(<Harness onChange={vi.fn()} />);

    const trigger = screen.getByRole('combobox', { name: 'Pokémon' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveTextContent('Choose a Pokémon');

    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(within(screen.getByRole('listbox')).getAllByRole('option')).toHaveLength(4);
  });

  it('filters as you type, moves with arrows and selects with Enter', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithUi(<Harness onChange={onChange} />);

    const trigger = screen.getByRole('combobox', { name: 'Pokémon' });
    await user.click(trigger);
    await user.keyboard('char');

    const options = within(screen.getByRole('listbox')).getAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual(['Charmander', 'Charizard']);

    await user.keyboard('{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenCalledWith({ id: 6, name: 'Charizard' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(trigger).toHaveTextContent('Charizard');
    expect(trigger).toHaveFocus();
  });

  it('shows the empty state when nothing matches', async () => {
    const user = userEvent.setup();
    renderWithUi(<Harness onChange={vi.fn()} />);

    await user.click(screen.getByRole('combobox', { name: 'Pokémon' }));
    await user.keyboard('zzz');
    expect(screen.getByText('No Pokémon found.')).toBeInTheDocument();
    expect(screen.queryAllByRole('option')).toHaveLength(0);
  });

  it('closes on Escape without changing the value and returns focus to the trigger', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithUi(<Harness onChange={onChange} />);

    const trigger = screen.getByRole('combobox', { name: 'Pokémon' });
    await user.click(trigger);
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
  });
});
