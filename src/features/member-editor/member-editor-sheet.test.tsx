import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fixtureItem, fixtureMove, fixturePokemon } from '@/test/fixtures/data';
import { memberOf, rbTeam, svGarchomp, svTeam, teamOf } from '@/test/fixtures/teams';
import { CurrentTeamProvider } from '@/features/teams';
import { fixtureContext } from '@/test/fixtures/data';
import { renderWithProviders } from '@/test/render';

import { MemberEditorSheet } from './member-editor-sheet';
import { renderBuildHarness, seedTeam, storedMember } from './test-utils';

const SV = 'team-sv';
const RB = 'team-rb';

beforeEach(() => {
  localStorage.clear();
});

async function openEditor(team = svTeam(), uid = 'garchomp') {
  const harness = await renderBuildHarness(team, { edit: uid, dock: false });
  const dialog = await screen.findByRole('dialog');
  return { ...harness, dialog };
}

describe('MemberEditorSheet: gen-aware fields', () => {
  it('shows ability, item, nature and tera controls in Scarlet & Violet', async () => {
    const { dialog } = await openEditor();
    expect(within(dialog).getByRole('heading', { name: 'Chompy' })).toBeInTheDocument();
    expect(within(dialog).getByRole('group', { name: 'Ability' })).toBeInTheDocument();
    expect(
      within(dialog).getByRole('combobox', { name: 'Item: Choice Scarf' }),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('radiogroup', { name: 'Nature' })).toBeInTheDocument();
    expect(within(dialog).getByRole('group', { name: 'Tera type' })).toBeInTheDocument();
    expect(within(dialog).getByRole('radio', { name: 'Steel' })).toBeChecked();
    expect(within(dialog).getByRole('meter', { name: 'EVs' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Details' })).toBeInTheDocument();
    expect(within(dialog).queryByText(/has no abilities/)).not.toBeInTheDocument();
  });

  it('hides what Red & Blue lacks and says why', async () => {
    const { dialog } = await openEditor(rbTeam(), 'snorlax');
    expect(
      within(dialog).getByText('Red & Blue has no abilities, natures or held items.'),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole('group', { name: 'Ability' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('combobox', { name: /^Item/ })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('radiogroup', { name: 'Nature' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('group', { name: 'Tera type' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Details' })).not.toBeInTheDocument();
    // Gen 1/2: DVs and uncapped stat experience; the HP DV is derived and read-only.
    expect(within(dialog).queryByRole('meter', { name: 'EVs' })).not.toBeInTheDocument();
    expect(
      within(dialog).getByRole('img', { name: /^HP DV: 15\. The HP DV is derived/ }),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('spinbutton', { name: 'Special DV' })).toHaveValue(15);
    expect(within(dialog).getByRole('spinbutton', { name: 'Attack stat experience' })).toHaveValue(
      252,
    );
  });

  it('closes when the uid matches no member', async () => {
    seedTeam(svTeam());
    const onOpenChange = vi.fn<(open: boolean) => void>();
    const ctx = fixtureContext('scarlet-violet');
    renderWithProviders(
      <CurrentTeamProvider team={svTeam()} ctx={ctx}>
        <MemberEditorSheet uid="nobody" onOpenChange={onOpenChange} />
      </CurrentTeamProvider>,
    );
    await waitFor(() => {
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes via the close button and edits the nickname', async () => {
    const { dialog, user, router } = await openEditor();
    const nickname = within(dialog).getByRole('textbox', { name: 'Nickname' });
    await user.clear(nickname);
    await user.type(nickname, 'Landshark');
    expect(storedMember(SV, 'garchomp').nickname).toBe('Landshark');
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => {
      expect(router.state.location.search).toEqual({});
    });
  });
});

describe('MemberEditorSheet: stat views', () => {
  // A fresh Charmander: level 50, IV 31, EV 0, no nature. Base stats 39/52/43/60/50/65.
  const charmanderTeam = () =>
    teamOf('national', [memberOf('charmander', 'national', { uid: 'charmander' })]);
  const BASE = 'HP 39, Attack 52, Defense 43, Special Attack 60, Special Defense 50, Speed 65';
  const LEVEL_50 = 'HP 114, Attack 72, Defense 63, Special Attack 80, Special Defense 70, Speed 85';
  const footerTotal = (dialog: HTMLElement) =>
    within(dialog).getByText(
      (_, node) => node?.tagName === 'SPAN' && /^Total \d+$/.test(node.textContent),
    );

  it('shows base stats in the hero by default and level stats on request', async () => {
    const { dialog, user } = await openEditor(charmanderTeam(), 'charmander');
    const view = within(dialog).getByRole('radiogroup', { name: 'Show stats' });
    expect(within(view).getByRole('radio', { name: 'Base' })).toBeChecked();
    expect(within(dialog).getByRole('img', { name: `Base stats: ${BASE}` })).toBeInTheDocument();
    expect(within(dialog).queryByText('Untrained')).not.toBeInTheDocument();
    expect(footerTotal(dialog)).toHaveTextContent('Total 309');

    await user.click(within(view).getByRole('radio', { name: 'Level 50' }));
    expect(within(view).getByRole('radio', { name: 'Level 50' })).toBeChecked();
    expect(
      within(dialog).getByRole('img', {
        name: new RegExp(`^Final stats at level 50: ${LEVEL_50}`),
      }),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole('img', { name: /^Base stats/ })).not.toBeInTheDocument();
    expect(within(dialog).getByText('Untrained')).toBeInTheDocument();
    expect(footerTotal(dialog)).toHaveTextContent('Total 484');
  });

  it('heads the hero with the BST only, never the level, in either view', async () => {
    const { dialog, user } = await openEditor(charmanderTeam(), 'charmander');
    const header = () =>
      within(dialog).getByText(
        (_, node) =>
          node?.tagName === 'SPAN' &&
          node.textContent.includes('BST') &&
          node.children.length === 1,
      );
    expect(header()).toHaveTextContent(/^BST 309$/);
    await user.click(within(dialog).getByRole('radio', { name: 'Level 50' }));
    expect(header()).toHaveTextContent(/^BST 309$/);
  });

  it("labels the stat table's calculated column with the member's level", async () => {
    const { dialog } = await openEditor(charmanderTeam(), 'charmander');
    const table = within(dialog).getByRole('table', { name: 'Stats' });
    expect(within(table).getByRole('columnheader', { name: 'Base' })).toBeInTheDocument();
    expect(within(table).getByRole('columnheader', { name: 'Level 50' })).toHaveTextContent(
      'Lv. 50',
    );
    expect(within(table).queryByRole('columnheader', { name: 'Final' })).not.toBeInTheDocument();
    expect(within(table).getByRole('cell', { name: '65' })).toBeInTheDocument();
    expect(within(table).getByRole('cell', { name: /^Level 50 Speed 85/ })).toBeInTheDocument();
  });
});

describe('MemberEditorSheet: EV budget', () => {
  it('clamps an over-budget EV to what the 510 budget leaves and flags it', async () => {
    const { dialog, user } = await openEditor();
    expect(within(dialog).getByRole('meter', { name: 'EVs' })).toHaveAttribute(
      'aria-valuetext',
      '508 of 510, 2 left',
    );
    const hp = within(dialog).getByRole('spinbutton', { name: 'HP EVs' });
    await user.clear(hp);
    await user.type(hp, '252');

    expect(storedMember(SV, 'garchomp').evs).toEqual([6, 252, 0, 0, 0, 252]);
    expect(hp).toHaveValue(6);
    expect(within(dialog).getByRole('meter', { name: 'EVs' })).toHaveAttribute(
      'aria-valuetext',
      '510 of 510, full',
    );
    expect(within(dialog).getByRole('status')).toHaveTextContent(
      "Capped: EVs can't exceed 510 in total.",
    );
  });

  it('caps a single stat at 252 and applies presets', async () => {
    const { dialog, user } = await openEditor();
    await user.click(within(dialog).getByRole('button', { name: 'Reset' }));
    expect(storedMember(SV, 'garchomp').evs).toEqual([0, 0, 0, 0, 0, 0]);
    const def = within(dialog).getByRole('spinbutton', { name: 'Defense EVs' });
    await user.type(def, '999');
    expect(storedMember(SV, 'garchomp').evs[2]).toBe(252);
    await user.click(within(dialog).getByRole('button', { name: 'Max SpA/Spe' }));
    expect(storedMember(SV, 'garchomp').evs).toEqual([4, 0, 0, 252, 0, 252]);
    expect(within(dialog).getByRole('button', { name: 'Max SpA/Spe' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});

describe('MemberEditorSheet: nature grid', () => {
  it('moves and selects in two dimensions with the arrow keys', async () => {
    const { dialog, user } = await openEditor();
    const grid = within(dialog).getByRole('radiogroup', { name: 'Nature' });
    const jolly = within(grid).getByRole('radio', { name: /^Jolly/ });
    expect(jolly).toHaveAttribute('aria-checked', 'true');
    expect(jolly).toHaveAccessibleName('Jolly, raises Speed, lowers Special Attack');
    // Only the selected cell is in the tab order.
    expect(
      within(grid)
        .getAllByRole('radio')
        .filter((r) => r.tabIndex === 0),
    ).toEqual([jolly]);

    jolly.focus();
    await user.keyboard('{ArrowUp}');
    expect(storedMember(SV, 'garchomp').nature).toBe('careful');
    expect(within(grid).getByRole('radio', { name: /^Careful/ })).toHaveFocus();

    await user.keyboard('{ArrowLeft}');
    expect(storedMember(SV, 'garchomp').nature).toBe('gentle');

    await user.keyboard('{Home}');
    expect(storedMember(SV, 'garchomp').nature).toBe('calm');

    await user.keyboard('{ArrowLeft}');
    expect(storedMember(SV, 'garchomp').nature).toBe('sassy');

    // Sassy is in the last column: down to Serious, then wrap to the top row (Brave).
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(storedMember(SV, 'garchomp').nature).toBe('brave');
    expect(within(grid).getByRole('radio', { name: /^Brave/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('previews a hovered nature on the stat table without saving it', async () => {
    const { dialog, user } = await openEditor();
    const grid = within(dialog).getByRole('radiogroup', { name: 'Nature' });
    await user.hover(within(grid).getByRole('radio', { name: /^Modest/ }));
    expect(within(dialog).getByText('(preview)')).toBeInTheDocument();
    expect(storedMember(SV, 'garchomp').nature).toBe('jolly');
  });
});

describe('MemberEditorSheet: moves', () => {
  it('offers only learnable moves and disables ones already in another slot', async () => {
    const { dialog, user } = await openEditor();
    await user.click(within(dialog).getByRole('combobox', { name: 'Move 1: Earthquake' }));
    const listbox = await screen.findByRole('listbox');
    const names = within(listbox)
      .getAllByRole('option')
      .map((o) => o.textContent);
    expect(names.some((n) => n.includes('Bulldoze'))).toBe(true);
    expect(names.some((n) => n.includes('Spore'))).toBe(false);
    expect(names.some((n) => n.includes('Moonblast'))).toBe(false);

    const dragonClaw = within(listbox).getByRole('option', { name: /Dragon Claw/ });
    expect(dragonClaw).toHaveAttribute('aria-disabled', 'true');
    expect(dragonClaw).toHaveTextContent('via Gible');

    await user.click(within(listbox).getByRole('option', { name: /Bulldoze/ }));
    expect(storedMember(SV, 'garchomp').moves[0]).toBe(fixtureMove('bulldoze').id);
    expect(within(dialog).getByRole('combobox', { name: 'Move 1: Bulldoze' })).toBeInTheDocument();
  });

  it('searches by name and clears a slot', async () => {
    const { dialog, user } = await openEditor();
    await user.click(within(dialog).getByRole('combobox', { name: 'Move 4: Swords Dance' }));
    await user.type(screen.getByRole('combobox', { name: 'Search moves for move 4' }), 'outr');
    const listbox = screen.getByRole('listbox');
    expect(
      within(listbox)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual([expect.stringContaining('Outrage')]);
    await user.keyboard('{Escape}');
    await user.click(within(dialog).getByRole('button', { name: 'Clear move 4' }));
    expect(storedMember(SV, 'garchomp').moves[3]).toBeNull();
    expect(within(dialog).getByText(/1 empty move slot/)).toBeInTheDocument();
  });
});

describe('MemberEditorSheet: items, abilities and validation', () => {
  it('sets and clears the held item', async () => {
    const { dialog, user } = await openEditor();
    await user.click(within(dialog).getByRole('combobox', { name: 'Item: Choice Scarf' }));
    await user.type(screen.getByRole('combobox', { name: 'Search items' }), 'left');
    await user.click(screen.getByRole('option', { name: /Leftovers/ }));
    expect(storedMember(SV, 'garchomp').itemId).toBe(fixtureItem('leftovers').id);
    await user.click(within(dialog).getByRole('button', { name: 'Remove item' }));
    expect(storedMember(SV, 'garchomp').itemId).toBeNull();
    expect(within(dialog).getByRole('combobox', { name: 'Item: none' })).toBeInTheDocument();
  });

  it('picks an ability from radio cards', async () => {
    const { dialog, user } = await openEditor();
    const group = within(dialog).getByRole('group', { name: 'Ability' });
    const radios = within(group).getAllByRole('radio');
    expect(radios.length).toBeGreaterThan(1);
    const other = radios.find((radio) => !(radio as HTMLInputElement).checked);
    if (!other) throw new Error('expected a second ability');
    await user.click(other);
    expect(storedMember(SV, 'garchomp').abilityId).toBe(Number((other as HTMLInputElement).value));
  });

  it('summarises errors at the top and jumps to the section that fixes them', async () => {
    const team = svTeam();
    team.members[0] = svGarchomp({ moveSlugs: ['spore'] });
    const { dialog, user } = await openEditor(team);
    const summary = within(dialog).getByRole('region', { name: 'Problems' });
    const entry = within(summary).getByRole('button', { name: /can't learn Spore/ });
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
    await user.click(entry);
    expect(scroll).toHaveBeenCalled();
    expect(within(dialog).getByRole('heading', { name: /Moves/ })).toHaveFocus();
    scroll.mockRestore();
  });

  it('auto-equips the stone when choosing a Mega Evolution', async () => {
    const charizard = memberOf('charizard', 'national', { uid: 'zard' });
    const { dialog, user } = await openEditor(teamOf('national', [charizard]), 'zard');
    const group = within(dialog).getByRole('group', { name: 'Battle form' });
    await user.click(within(group).getByRole('radio', { name: /Mega Charizard Y/ }));
    const stored = storedMember('team-national', 'zard');
    expect(stored.battleFormId).toBe(fixturePokemon('charizard-mega-y').id);
    expect(stored.itemId).toBe(fixtureItem('charizardite-y').id);
  });
});

describe('MemberEditorSheet: Red & Blue spread', () => {
  it('mirrors the Special DV and has no EV total cap', async () => {
    const { dialog, user } = await openEditor(rbTeam(), 'snorlax');
    const special = within(dialog).getByRole('spinbutton', { name: 'Special DV' });
    await user.clear(special);
    await user.type(special, '8');
    const stored = storedMember(RB, 'snorlax');
    expect(stored.ivs[3]).toBe(8);
    expect(stored.ivs[4]).toBe(8);
    expect(stored.evs).toEqual([252, 252, 252, 252, 252, 252]);
  });
});
