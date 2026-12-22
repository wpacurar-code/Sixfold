import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderBuildHarness, storedTeam } from '@/features/member-editor/test-utils';
import { fixturePokemon } from '@/test/fixtures/data';
import { svTeam, teamOf, memberOf } from '@/test/fixtures/teams';

const SV = 'team-sv';
const uids = () => storedTeam(SV).members.map((m) => m.uid);

/**
 * jsdom has no layout. dnd-kit's keyboard sensor moves between droppables by their rects, so
 * give each slot (`data-slot-index`) a stacked 80px rect.
 */
function stubSlotLayout() {
  return vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const index = Number(this.closest('[data-slot-index]')?.getAttribute('data-slot-index'));
    const top = Number.isNaN(index) ? 0 : index * 80;
    const height = Number.isNaN(index) ? 0 : 72;
    return {
      x: 0,
      y: top,
      top,
      left: 0,
      width: 320,
      height,
      right: 320,
      bottom: top + height,
      toJSON: () => ({}),
    } satisfies DOMRect;
  });
}

beforeAll(() => {
  // Sonner captures the pointer when a toast button is pressed; jsdom lacks the API.
  Element.prototype.setPointerCapture = () => undefined;
});

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('TeamDock', () => {
  it('lists the team with names, types, a count and the live summary', async () => {
    await renderBuildHarness(svTeam());
    expect(screen.getByRole('heading', { name: 'Team' })).toBeInTheDocument();
    expect(screen.getByText('6 of 6 Pokémon')).toBeInTheDocument();
    const slots = screen.getByRole('list', { name: 'Team slots' });
    expect(within(slots).getAllByRole('listitem')).toHaveLength(6);
    const chompy = screen.getByRole('button', { name: 'Edit Chompy (Garchomp)' });
    expect(chompy).toHaveAccessibleDescription(/Dragon and Ground type\. Holding Choice Scarf\./);
    expect(
      within(screen.getByRole('list', { name: 'Team summary' })).getByText('3 weak to Grass'),
    ).toBeInTheDocument();
  });

  it('shows empty slots that lead to the Pokédex search', async () => {
    const search = document.createElement('input');
    search.id = 'pokedex-search';
    document.body.append(search);
    const { user } = await renderBuildHarness(
      teamOf('scarlet-violet', [memberOf('gengar', 'scarlet-violet', { uid: 'gengar' })], {
        id: SV,
      }),
    );
    expect(screen.getByText('1 of 6 Pokémon')).toBeInTheDocument();
    const empty = screen.getAllByRole('button', { name: /is empty\. Add from the Pokédex/ });
    expect(empty).toHaveLength(5);
    await user.click(empty[0]!);
    expect(search).toHaveFocus();
    search.remove();
  });

  it('opens the editor for a slot through the URL', async () => {
    const { user, router } = await renderBuildHarness(svTeam());
    await user.click(screen.getByRole('button', { name: 'Edit Chompy (Garchomp)' }));
    await waitFor(() => {
      expect(router.state.location.search).toEqual({ edit: 'garchomp' });
    });
    expect(await screen.findByRole('dialog', { name: 'Chompy' })).toBeInTheDocument();
  });

  it('shows the chosen battle form in the slot artwork', async () => {
    const { user } = await renderBuildHarness(
      teamOf('sword-shield', [memberOf('charizard', 'sword-shield', { uid: 'zard' })]),
    );
    const slot = screen.getByRole('button', { name: 'Edit Charizard' });
    const artwork = () => within(slot).getByRole('img', { hidden: true });
    const { id: baseId } = fixturePokemon('charizard');
    const { id: gmaxId } = fixturePokemon('charizard-gmax');
    expect(artwork().getAttribute('src')).toContain(`/${String(baseId)}.png`);

    await user.click(slot);
    const dialog = await screen.findByRole('dialog', { name: 'Charizard' });
    const forms = within(dialog).getByRole('group', { name: 'Battle form' });
    await user.click(within(forms).getByRole('radio', { name: /Gigantamax/ }));

    await waitFor(() => {
      expect(artwork().getAttribute('src')).toContain(`/${String(gmaxId)}.png`);
    });
  });

  it('reorders with the keyboard and announces it by name', async () => {
    stubSlotLayout();
    const { user } = await renderBuildHarness(svTeam());
    expect(uids().slice(0, 2)).toEqual(['garchomp', 'gengar']);

    const handle = screen.getByRole('button', { name: 'Reorder Chompy (Garchomp)' });
    expect(handle).toHaveAttribute('aria-roledescription', 'sortable');
    handle.focus();
    await user.keyboard('[Space]');
    expect(
      await screen.findByText('Picked up Chompy (Garchomp), slot 1 of 6.'),
    ).toBeInTheDocument();
    await user.keyboard('[ArrowDown]');
    await user.keyboard('[Space]');

    await waitFor(() => {
      expect(uids().slice(0, 2)).toEqual(['gengar', 'garchomp']);
    });
    expect(screen.getByText(/Chompy \(Garchomp\) dropped in slot 2 of 6\./)).toBeInTheDocument();
  });

  it('moves a member down from the slot menu', async () => {
    const { user } = await renderBuildHarness(svTeam());
    await user.click(screen.getByRole('button', { name: 'Actions for Chompy (Garchomp)' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Move down' }));
    expect(uids().slice(0, 2)).toEqual(['gengar', 'garchomp']);
  });

  it('removes a member and puts it back in the same slot on Undo', async () => {
    const { user } = await renderBuildHarness(svTeam());
    await user.click(screen.getByRole('button', { name: /^Actions for Gengar/ }));
    await user.click(await screen.findByRole('menuitem', { name: 'Remove' }));

    expect(uids()).not.toContain('gengar');
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /^Edit Gengar/ })).not.toBeInTheDocument();
    });
    const toast = await screen.findByText('Gengar removed');
    const undo = within(toast.closest('li') ?? document.body).getByRole('button', {
      name: 'Undo',
    });
    await user.click(undo);

    expect(uids()[1]).toBe('gengar');
    expect(uids()).toHaveLength(6);
    expect(await screen.findByRole('button', { name: /^Edit Gengar/ })).toBeInTheDocument();
  });

  it('duplicates a member right after it when there is room', async () => {
    const team = svTeam();
    team.members = team.members.slice(0, 3);
    const { user } = await renderBuildHarness(team);
    await user.click(screen.getByRole('button', { name: 'Actions for Chompy (Garchomp)' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Duplicate' }));
    const stored = storedTeam(SV).members;
    expect(stored).toHaveLength(4);
    expect(stored[1]?.pokemonId).toBe(stored[0]?.pokemonId);
    expect(stored[1]?.uid).not.toBe('garchomp');
  });

  it('cannot duplicate into a full team', async () => {
    const { user } = await renderBuildHarness(svTeam());
    await user.click(screen.getByRole('button', { name: 'Actions for Chompy (Garchomp)' }));
    expect(await screen.findByRole('menuitem', { name: 'Duplicate' })).toHaveAttribute(
      'data-disabled',
    );
  });

  it('clears the team after confirming, with Undo', async () => {
    const { user } = await renderBuildHarness(svTeam());
    await user.click(screen.getByRole('button', { name: 'Clear team' }));
    const dialog = await screen.findByRole('dialog', { name: 'Clear the team?' });
    await user.click(within(dialog).getByRole('button', { name: 'Clear team' }));
    expect(uids()).toEqual([]);

    const toast = await screen.findByText('Team cleared');
    await user.click(
      within(toast.closest('li') ?? document.body).getByRole('button', { name: 'Undo' }),
    );
    expect(uids()).toHaveLength(6);
  });
});

describe('TeamDock on small screens', () => {
  it('shows a bottom bar that opens the slots in a sheet', async () => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }),
    });
    const { user } = await renderBuildHarness(svTeam());
    expect(screen.queryByRole('list', { name: 'Team slots' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Open team, 6 of 6 Pokémon' }));
    const sheet = await screen.findByRole('dialog', { name: 'Your team' });
    expect(within(sheet).getAllByRole('button', { name: /^Edit / })).toHaveLength(6);

    await user.click(within(sheet).getByRole('button', { name: 'Edit Chompy (Garchomp)' }));
    expect(await screen.findByRole('dialog', { name: 'Chompy' })).toBeInTheDocument();
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.queryByRole('dialog', { name: 'Your team' })).not.toBeInTheDocument();
    Reflect.deleteProperty(window, 'matchMedia');
  });
});
