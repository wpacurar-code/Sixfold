import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { CurrentTeamProvider, useTeam, useTeamsStore } from '@/features/teams';
import { fixtureContext } from '@/test/fixtures/data';
import { svTeam } from '@/test/fixtures/teams';
import { renderWithProviders } from '@/test/render';

import { Suggestions } from './suggestions';

const ctx = fixtureContext('scarlet-violet');

function LiveSuggestions({ teamId }: { teamId: string }) {
  const team = useTeam(teamId);
  if (!team) return null;
  return (
    <CurrentTeamProvider team={team} ctx={ctx}>
      <Suggestions />
    </CurrentTeamProvider>
  );
}

function seed(memberCount: number, from = 0) {
  const full = svTeam();
  const team = { ...full, members: full.members.slice(from, from + memberCount) };
  useTeamsStore.setState({ teams: { [team.id]: team }, order: [team.id] });
  return team;
}

beforeEach(() => {
  localStorage.clear();
});

describe('Suggestions', () => {
  it('adds a suggested Pokémon to the team, with undo', async () => {
    const team = seed(2);
    const user = userEvent.setup();
    renderWithProviders(<LiveSuggestions teamId={team.id} />);

    const list = screen.getByRole('region', { name: 'Good fits for this team' });
    const addButtons = within(list).getAllByRole('button', { name: /^Add .+ to the team$/ });
    expect(addButtons.length).toBeGreaterThan(0);
    expect(addButtons.length).toBeLessThanOrEqual(6);
    const first = addButtons[0]!;
    const name = /^Add (.+) to the team$/.exec(first.getAttribute('aria-label') ?? '')?.[1];

    await user.click(first);

    const members = useTeamsStore.getState().teams[team.id]!.members;
    expect(members).toHaveLength(3);
    expect(ctx.data.pokemon.get(members[2]!.pokemonId)?.displayName).toBe(name);
    expect(await screen.findByText(`Added ${name}`)).toBeInTheDocument();

    // Sonner's toasts ignore pointer events in jsdom; a plain click reaches the action.
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(useTeamsStore.getState().teams[team.id]!.members).toHaveLength(2);
  });

  it('shows reasons and hides legendaries unless asked', async () => {
    // Rotom-Wash alone: Ting-Lu's types fill five of its coverage gaps.
    const team = seed(1, 4);
    const user = userEvent.setup();
    renderWithProviders(<LiveSuggestions teamId={team.id} />);
    expect(screen.getAllByRole('list', { name: 'Why' })[0]?.textContent).toMatch(
      /Resists|Immune to|Covers|BST/,
    );
    expect(screen.queryByText('Ting-Lu')).not.toBeInTheDocument();

    await user.click(screen.getByRole('switch', { name: 'Exclude legendaries' }));
    await waitFor(() => {
      expect(screen.getByText('Ting-Lu')).toBeInTheDocument();
    });
  });

  it('disables adding when the team is full and says why', () => {
    const team = seed(6);
    renderWithProviders(<LiveSuggestions teamId={team.id} />);
    expect(screen.getByText(/Your team is full/)).toBeInTheDocument();
    for (const button of screen.getAllByRole('button', { name: /to the team$/ })) {
      expect(button).toBeDisabled();
    }
  });
});
