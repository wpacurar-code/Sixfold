import type { Locator, Page } from '@playwright/test';

import { dock, expect, gotoBuild, member, pokedexGrid, POKEMON, team, test } from './fixtures';

const editor = (page: Page, name: string) => page.getByRole('dialog', { name });
const evField = (sheet: Locator, stat: string) =>
  sheet.getByRole('spinbutton', { name: `${stat} EVs`, exact: true });

test.describe('member editor (Scarlet & Violet)', () => {
  const garchomp = member(POKEMON.garchomp, {
    uid: 'e2e-chomp',
    abilityId: 8,
    teraType: 'dragon',
  });
  const svTeam = team({
    id: 'e2e-editor-sv',
    name: 'Editor SV',
    game: 'scarlet-violet',
    members: [garchomp],
  });

  test.beforeEach(async ({ page, seedTeams }) => {
    await seedTeams([svTeam]);
    await gotoBuild(page, svTeam.id);
  });

  test('edits nature, EVs, moves, tera, ability and item', async ({ page }) => {
    const sheet = editor(page, 'Garchomp');

    await test.step('open Garchomp from the dock', async () => {
      await dock(page).getByRole('button', { name: 'Edit Garchomp' }).click();
      await expect(sheet).toBeVisible();
      await expect(page).toHaveURL(/edit=e2e-chomp/);
    });

    await test.step('pick Jolly in the 5×5 nature grid', async () => {
      const natures = sheet.getByRole('radiogroup', { name: 'Nature' });
      await expect(natures.getByRole('radio')).toHaveCount(25);
      const jolly = natures.getByRole('radio', { name: /^Jolly, raises Speed, lowers Special/ });
      await jolly.click();
      await expect(jolly).toHaveAttribute('aria-checked', 'true');
      await expect(sheet.getByText('+Spe −SpA')).toBeVisible();
    });

    const meter = sheet.getByRole('meter', { name: 'EVs' });

    await test.step('252 Atk / 252 Spe / 4 HP uses 508 of 510', async () => {
      await evField(sheet, 'Attack').fill('252');
      await evField(sheet, 'Speed').fill('252');
      await evField(sheet, 'HP').fill('4');
      await expect(meter).toHaveAttribute('aria-valuetext', '508 of 510, 2 left');
      await expect(meter).toContainText('508');
    });

    await test.step('an EV beyond the 510 budget is clamped', async () => {
      const defense = evField(sheet, 'Defense');
      await defense.fill('100');
      await expect(defense).toHaveValue('2');
      await expect(meter).toHaveAttribute('aria-valuetext', '510 of 510, full');
      await expect(sheet.getByText("Capped: EVs can't exceed 510 in total.")).toBeVisible();
      // The per-stat limit holds too.
      await evField(sheet, 'Attack').fill('300');
      await expect(evField(sheet, 'Attack')).toHaveValue('252');
    });

    await test.step('the move picker offers Earthquake but not Spore', async () => {
      await sheet.getByRole('combobox', { name: 'Move 1: empty' }).click();
      const search = page.getByRole('combobox', { name: 'Search moves for move 1' });
      await search.fill('Spore');
      await expect(page.getByText('No learnable moves match.')).toBeVisible();
      await search.fill('Earthquake');
      await page
        .getByRole('option', { name: /Earthquake/ })
        .first()
        .click();
      await expect(sheet.getByRole('combobox', { name: 'Move 1: Earthquake' })).toBeVisible();

      await sheet.getByRole('combobox', { name: 'Move 2: empty' }).click();
      await page.getByRole('combobox', { name: 'Search moves for move 2' }).fill('Outrage');
      await page
        .getByRole('option', { name: /Outrage/ })
        .first()
        .click();
      await expect(sheet.getByRole('combobox', { name: 'Move 2: Outrage' })).toBeVisible();
    });

    await test.step('the Tera picker is visible', async () => {
      const tera = sheet.getByRole('group', { name: 'Tera type' });
      await expect(tera).toBeVisible();
      await expect(tera.getByRole('radio')).toHaveCount(19);
      await expect(tera.getByRole('radio', { name: 'Dragon' })).toBeChecked();
      await tera.getByText('Steel', { exact: true }).click();
      await expect(tera.getByRole('radio', { name: 'Steel' })).toBeChecked();
    });

    await test.step('pick ability and item', async () => {
      const abilities = sheet.getByRole('group', { name: 'Ability' });
      await abilities.getByText('Rough Skin', { exact: true }).click();
      await expect(abilities.getByRole('radio', { name: /Rough Skin/ })).toBeChecked();

      await sheet.getByRole('combobox', { name: 'Item: none' }).click();
      await page.getByRole('combobox', { name: 'Search items' }).fill('Choice Scarf');
      await page
        .getByRole('option', { name: /Choice Scarf/ })
        .first()
        .click();
      await expect(sheet.getByRole('combobox', { name: 'Item: Choice Scarf' })).toBeVisible();
    });

    await test.step('close: the dock reflects the item and moves', async () => {
      await sheet.getByRole('button', { name: 'Close' }).click();
      await expect(sheet).toBeHidden();
      await expect(page).not.toHaveURL(/edit=/);
      const slot = dock(page).getByRole('button', { name: 'Edit Garchomp' });
      await expect(slot).toHaveAccessibleDescription(/Holding Choice Scarf\./);
      await expect(slot).toHaveAccessibleDescription(/Moves: Earthquake, Outrage\./);
    });

    await test.step('edits survive a reload', async () => {
      await page.reload();
      await dock(page).getByRole('button', { name: 'Edit Garchomp' }).click();
      await expect(sheet.getByRole('meter', { name: 'EVs' })).toHaveAttribute(
        'aria-valuetext',
        '510 of 510, full',
      );
      await expect(sheet.getByRole('radio', { name: /^Jolly,/ })).toHaveAttribute(
        'aria-checked',
        'true',
      );
    });
  });

  // BUG-1: opening the editor pushes `?edit=<uid>`, but closing it (X or Escape) *replaces*
  // that entry with the plain build URL (src/features/pokedex/build-page.tsx, MemberEditorSheet
  // `onOpenChange` → `onSearchChange({ edit: undefined }, { replace: true })`). History is left
  // with two identical /build entries, so the first Back press after closing does nothing.
  test.fixme('Back after closing the editor returns to the previous page', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: /Editor SV/ }).click();
    await expect(page).toHaveURL(/\/build$/);
    await dock(page).getByRole('button', { name: 'Edit Garchomp' }).click();
    const sheet = editor(page, 'Garchomp');
    await expect(sheet).toBeVisible();
    await sheet.getByRole('button', { name: 'Close' }).click();
    await expect(sheet).toBeHidden();
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
  });

  test('Back closes an open editor', async ({ page }) => {
    await dock(page).getByRole('button', { name: 'Edit Garchomp' }).click();
    await expect(editor(page, 'Garchomp')).toBeVisible();
    await page.goBack();
    await expect(editor(page, 'Garchomp')).toBeHidden();
    await expect(page).not.toHaveURL(/edit=/);
  });

  test('an unknown ?edit uid closes the editor instead of crashing', async ({ page }) => {
    await gotoBuild(page, svTeam.id, '?edit=does-not-exist');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page).not.toHaveURL(/edit=/);
  });
});

test.describe('member editor is game-aware', () => {
  test('Red & Blue: no ability, nature or item; Clefairy is Normal', async ({
    page,
    seedTeams,
  }) => {
    const rb = team({
      id: 'e2e-editor-rb',
      name: 'Kanto classic',
      game: 'red-blue',
      members: [
        member(POKEMON.clefairy, {
          uid: 'e2e-clefairy',
          level: 100,
          evs: [252, 252, 252, 252, 252, 252],
          ivs: [15, 15, 15, 15, 15, 15],
        }),
      ],
    });
    await seedTeams([rb]);
    await gotoBuild(page, rb.id, '?q=clefairy');

    await test.step('Clefairy is Normal type in the grid', async () => {
      const cell = pokedexGrid(page).getByRole('gridcell', { name: /^Clefairy,/ });
      await expect(cell).toHaveAccessibleName(/^Clefairy, Normal, /);
      await expect(cell).not.toContainText(/fairy type/i);
    });

    await test.step('the editor hides abilities, natures and items', async () => {
      await dock(page).getByRole('button', { name: 'Edit Clefairy' }).click();
      const sheet = editor(page, 'Clefairy');
      await expect(sheet).toBeVisible();
      await expect(
        sheet.getByText('Red & Blue has no abilities, natures or held items.'),
      ).toBeVisible();
      await expect(sheet.getByRole('group', { name: 'Ability' })).toHaveCount(0);
      await expect(sheet.getByRole('radiogroup', { name: 'Nature' })).toHaveCount(0);
      await expect(sheet.getByRole('combobox', { name: /^Item:/ })).toHaveCount(0);
      await expect(sheet.getByRole('group', { name: 'Tera type' })).toHaveCount(0);
      // Gen 1 uses DVs and stat experience, not a 510 EV budget.
      await expect(sheet.getByRole('meter', { name: 'EVs' })).toHaveCount(0);
      await expect(sheet.getByText(/Red & Blue uses DVs/)).toBeVisible();
      // The type badge in the hero shows Normal as well.
      await expect(sheet.getByText('Normal', { exact: true }).first()).toBeVisible();
    });
  });

  test('Legends: Arceus: no ability or item fields', async ({ page, seedTeams }) => {
    const la = team({
      id: 'e2e-editor-la',
      name: 'Hisui squad',
      game: 'legends-arceus',
      members: [member(POKEMON.garchomp, { uid: 'e2e-la-chomp' })],
    });
    await seedTeams([la]);
    // The modal editor hides the rest of the page from the accessibility tree, so wait for it.
    await page.goto(`/teams/${la.id}/build?edit=e2e-la-chomp`);
    const sheet = editor(page, 'Garchomp');
    await expect(sheet).toBeVisible();
    await expect(sheet.getByText('Legends: Arceus has no abilities or held items.')).toBeVisible();
    await expect(sheet.getByRole('group', { name: 'Ability' })).toHaveCount(0);
    await expect(sheet.getByRole('combobox', { name: /^Item:/ })).toHaveCount(0);
    // Natures exist in Legends: Arceus.
    await expect(sheet.getByRole('radiogroup', { name: 'Nature' })).toBeVisible();
  });
});
