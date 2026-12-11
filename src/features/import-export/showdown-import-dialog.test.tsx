import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { useTeamsStore } from '@/features/teams';
import { fixtureContext } from '@/test/fixtures/data';
import { svGarchomp, teamOf } from '@/test/fixtures/teams';
import { renderWithProviders } from '@/test/render';

import { ShowdownImportDialog } from './showdown-import-dialog';

const ctx = fixtureContext('scarlet-violet');

const PASTE = `Gengar @ Life Orb
Ability: Cursed Body
Tera Type: Ghost
EVs: 252 SpA / 4 SpD / 252 Spe
Timid Nature
- Shadow Ball
- Sludge Bomb

Missingno
- Water Gun

Clefable @ Leftovers
Calm Nature
- Moonblast
`;

function setup(members = [svGarchomp()]) {
  const team = teamOf('scarlet-violet', members, { id: 'team-import' });
  useTeamsStore.setState({ teams: { [team.id]: team }, order: [team.id] });
  renderWithProviders(
    <ShowdownImportDialog open onOpenChange={() => undefined} team={team} ctx={ctx} />,
  );
  return { team, user: userEvent.setup() };
}

function paste(text: string) {
  fireEvent.change(screen.getByRole('textbox', { name: 'Showdown text' }), {
    target: { value: text },
  });
}

beforeEach(() => {
  localStorage.clear();
});

describe('ShowdownImportDialog', () => {
  it('previews parsed members and lists warnings', async () => {
    setup();
    paste(PASTE);
    const preview = screen.getByRole('region', { name: 'Import preview' });
    expect(await within(preview).findByText('Gengar')).toBeInTheDocument();
    expect(within(preview).getByText('Clefable')).toBeInTheDocument();
    expect(within(preview).getByText(/Preview · 2 Pokémon/)).toBeInTheDocument();
    expect(within(preview).getByText(/Missingno/)).toBeInTheDocument();
    expect(within(preview).getByText(/1 warning/)).toBeInTheDocument();
  });

  it('adds to the team by default and offers undo', async () => {
    const { team, user } = setup();
    paste(PASTE);
    await user.click(await screen.findByRole('button', { name: 'Add 2 Pokémon' }));

    const members = useTeamsStore.getState().teams[team.id]!.members;
    expect(members.map((m) => ctx.data.pokemon.get(m.pokemonId)?.name)).toEqual([
      'Garchomp',
      'Gengar',
      'Clefable',
    ]);
    expect(members[0]).toEqual(team.members[0]);
    expect(new Set(members.map((m) => m.uid)).size).toBe(3);
    expect(members[1]!.uid).toMatch(/^[0-9a-f-]{36}$/);

    expect(await screen.findByText('Added 2 Pokémon')).toBeInTheDocument();
    // Sonner's toasts ignore pointer events in jsdom; a plain click reaches the action.
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(useTeamsStore.getState().teams[team.id]!.members).toEqual(team.members);
  });

  it('refuses to undo once the team changed after the import, keeping the edits', async () => {
    const { team, user } = setup();
    paste(PASTE);
    await user.click(await screen.findByRole('button', { name: 'Add 2 Pokémon' }));
    const imported = useTeamsStore.getState().teams[team.id]!.members;
    useTeamsStore.getState().updateMember(team.id, imported[1]!.uid, { nickname: 'Edited' });
    const edited = useTeamsStore.getState().teams[team.id]!.members;

    // Sonner keeps earlier tests' toasts for the same team id: none of them may undo now.
    for (const undo of await screen.findAllByRole('button', { name: 'Undo' })) {
      fireEvent.click(undo);
    }
    expect(useTeamsStore.getState().teams[team.id]!.members).toEqual(edited);
    expect((await screen.findAllByText("The import can't be undone")).length).toBeGreaterThan(0);
  });

  it('replaces the team in replace mode', async () => {
    const { team, user } = setup();
    await user.click(screen.getByRole('radio', { name: 'Replace team' }));
    paste(PASTE);
    await user.click(await screen.findByRole('button', { name: 'Replace with 2 Pokémon' }));
    const members = useTeamsStore.getState().teams[team.id]!.members;
    expect(members.map((m) => ctx.data.pokemon.get(m.pokemonId)?.name)).toEqual([
      'Gengar',
      'Clefable',
    ]);
    expect(members[0]!.nature).toBe('timid');
  });

  it('keeps the apply button disabled until something parses', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Import' })).toBeDisabled();
    paste('Missingno');
    expect(screen.getByRole('button', { name: 'Import' })).toBeDisabled();
  });
});
