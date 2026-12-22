import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { PokemonEntry } from '@/data/schema';
import { fixtureContext, fixturePokemon, type FixtureGameSlug } from '@/test/fixtures/data';
import { setupMswServer } from '@/test/msw/server';
import { renderWithProviders } from '@/test/render';

import { PokemonDetailSheet } from './pokemon-detail-sheet';

setupMswServer();

function Harness({
  initial,
  game,
  teamFull,
  onAdd,
}: {
  initial: string;
  game: FixtureGameSlug;
  teamFull: boolean;
  onAdd: (entry: PokemonEntry) => void;
}) {
  const [id, setId] = useState<number | null>(fixturePokemon(initial).id);
  return (
    <PokemonDetailSheet
      pokemonId={id}
      ctx={fixtureContext(game)}
      onTeam={new Set([fixturePokemon('garchomp').id])}
      teamFull={teamFull}
      onOpenChange={(open) => {
        if (!open) setId(null);
      }}
      onSelect={(entry) => {
        setId(entry.id);
      }}
      onAdd={onAdd}
    />
  );
}

function setup(
  initial: string,
  {
    game = 'scarlet-violet',
    teamFull = false,
  }: { game?: FixtureGameSlug; teamFull?: boolean } = {},
) {
  const onAdd = vi.fn<(entry: PokemonEntry) => void>();
  renderWithProviders(<Harness initial={initial} game={game} teamFull={teamFull} onAdd={onAdd} />);
  return { onAdd, user: userEvent.setup() };
}

const section = (name: string) =>
  screen.getByRole('heading', { name }).closest('section') ?? document.body;

describe('PokemonDetailSheet', () => {
  it('shows identity, Pokédex text and focuses the name', async () => {
    setup('garchomp');
    const sheet = screen.getByRole('dialog', { name: 'Garchomp' });
    expect(within(sheet).getByRole('heading', { name: 'Garchomp' })).toHaveFocus();
    expect(within(sheet).getByRole('img', { name: 'Garchomp' })).toBeInTheDocument();
    expect(within(sheet).getByText('#0382')).toBeInTheDocument();
    const hero = within(sheet.querySelector('header') ?? sheet);
    expect(hero.getByText('Dragon')).toBeInTheDocument();
    expect(hero.getByText('Ground')).toBeInTheDocument();
    expect(await within(sheet).findByText('Mach Pokémon')).toBeInTheDocument();
    expect(within(sheet).getByText(/flies at speeds equal to a jet fighter/)).toBeInTheDocument();
  });

  it('lists base stats as bars with their total, and no hexagon', () => {
    setup('garchomp');
    const stats = section('Base stats');
    expect(within(stats).getAllByRole('meter')).toHaveLength(6);
    expect(within(stats).getByRole('meter', { name: 'Attack' })).toHaveAttribute(
      'aria-valuenow',
      '130',
    );
    expect(within(stats).getByText('600')).toBeInTheDocument();
    expect(within(stats).queryByRole('img')).not.toBeInTheDocument();
  });

  it('describes abilities for the game, flagging the hidden one', () => {
    setup('garchomp');
    const abilities = section('Abilities');
    expect(within(abilities).getByText('Sand Veil')).toBeInTheDocument();
    expect(within(abilities).getByText('Rough Skin')).toBeInTheDocument();
    expect(within(abilities).getByText('Hidden')).toBeInTheDocument();
  });

  it('omits abilities in games without them', () => {
    setup('gengar', { game: 'red-blue' });
    expect(screen.queryByRole('heading', { name: 'Abilities' })).not.toBeInTheDocument();
  });

  it('groups type defenses by multiplier', () => {
    setup('garchomp');
    const defenses = within(section('Type defenses'));
    const weak4 = defenses.getByText('Takes 4× damage from').closest('div');
    expect(weak4).toHaveTextContent('Ice');
    const immune = defenses.getByText('Immune to').closest('div');
    expect(immune).toHaveTextContent('Electric');
  });

  it('shows size in metric units', () => {
    setup('garchomp');
    const size = within(section('Size'));
    expect(size.getByText('1.9 m')).toBeInTheDocument();
    expect(size.getByText('95.0 kg')).toBeInTheDocument();
  });

  it('switches to another member of the evolution line', async () => {
    const { user } = setup('garchomp');
    const line = within(section('Evolution'));
    expect(line.getByText('Garchomp').closest('[aria-current]')).toBeInTheDocument();
    await user.click(line.getByRole('button', { name: 'Gible' }));
    expect(screen.getByRole('dialog', { name: 'Gible' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Gible' })).toHaveFocus();
  });

  it('toggles shiny artwork', async () => {
    const { user } = setup('garchomp');
    await user.click(screen.getByRole('button', { name: 'Show shiny colours' }));
    expect(screen.getByRole('img', { name: 'Shiny Garchomp' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show regular colours' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('adds to the team, and says when it is already there', async () => {
    const { user, onAdd } = setup('garchomp');
    expect(screen.getByText('Already on your team')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add to team' }));
    expect(onAdd).toHaveBeenCalledWith(fixturePokemon('garchomp'));
  });

  it('disables adding when the team is full', () => {
    setup('gible', { teamFull: true });
    expect(screen.getByRole('button', { name: 'Team is full' })).toBeDisabled();
  });
});
