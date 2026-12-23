import type { Page } from '@playwright/test';

import { dock, dockOrder, expect, gotoBuild, team, test } from './fixtures';

/** A realistic SV OU-style paste: nicknames, items, abilities, EVs, IVs, natures and Tera. */
export const SV_PASTE = `Chompy (Garchomp) @ Choice Scarf
Ability: Rough Skin
Tera Type: Ground
EVs: 252 Atk / 4 SpD / 252 Spe
Jolly Nature
- Earthquake
- Outrage
- Stone Edge
- Fire Fang

Gholdengo @ Choice Specs
Ability: Good as Gold
Tera Type: Steel
EVs: 252 SpA / 4 SpD / 252 Spe
Timid Nature
IVs: 0 Atk
- Make It Rain
- Shadow Ball
- Focus Blast
- Trick

Fists (Iron Hands) @ Booster Energy
Ability: Quark Drive
Tera Type: Fighting
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Drain Punch
- Wild Charge
- Ice Punch
- Swords Dance

Great Tusk @ Leftovers
Ability: Protosynthesis
Tera Type: Steel
EVs: 252 HP / 4 Atk / 252 Spe
Jolly Nature
- Headlong Rush
- Ice Spinner
- Rapid Spin
- Knock Off

Kingambit @ Leftovers
Ability: Supreme Overlord
Tera Type: Dark
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Swords Dance
- Kowtow Cleave
- Sucker Punch
- Iron Head

Dragonite @ Heavy-Duty Boots
Ability: Multiscale
Tera Type: Normal
EVs: 252 Atk / 4 SpD / 252 Spe
Adamant Nature
- Dragon Dance
- Extreme Speed
- Earthquake
- Roost
`;

const importDialog = (page: Page) => page.getByRole('dialog', { name: 'Import from Showdown' });
const exportDialog = (page: Page) => page.getByRole('dialog', { name: 'Export to Showdown' });

async function openShowdownMenu(page: Page, item: 'Import from text…' | 'Export as text…') {
  await page.getByRole('button', { name: 'Showdown' }).click();
  await expect(page.getByRole('menuitem')).toHaveText(['Import from text…', 'Export as text…']);
  await page.getByRole('menuitem', { name: item }).click();
}

async function importPaste(page: Page, text: string, expected: number) {
  await openShowdownMenu(page, 'Import from text…');
  const dialog = importDialog(page);
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Showdown text').fill(text);
  const preview = dialog.getByRole('region', { name: 'Import preview' });
  await expect(preview).toContainText(`Preview · ${String(expected)} Pokémon`);
  // The first list holds the parsed Pokémon (a second one lists warnings).
  await expect(preview.getByRole('list').first().getByRole('listitem')).toHaveCount(expected);
  return dialog;
}

async function readExport(page: Page): Promise<string> {
  await openShowdownMenu(page, 'Export as text…');
  const dialog = exportDialog(page);
  await expect(dialog).toBeVisible();
  const text = await dialog.getByRole('textbox').inputValue();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();
  return text;
}

const blank = team({ id: 'e2e-showdown', name: 'Imported OU', game: 'scarlet-violet' });

test.describe('Showdown import/export', () => {
  test.beforeEach(async ({ seedTeams }) => {
    await seedTeams([blank]);
  });

  test('imports a six-Pokémon paste and round-trips the export', async ({ page }) => {
    // The card page hosts the Showdown menu next to the export actions.
    await page.goto(`/teams/${blank.id}/card`);

    await test.step('paste six sets; the preview shows six', async () => {
      const dialog = await importPaste(page, SV_PASTE, 6);
      const preview = dialog.getByRole('region', { name: 'Import preview' });
      await expect(preview.getByRole('listitem').first()).toContainText('Chompy');
      await expect(preview.getByRole('listitem').first()).toContainText('Choice Scarf');
      await expect(preview).not.toContainText('warning');
      await dialog.getByRole('button', { name: 'Replace with 6 Pokémon' }).click();
      await expect(dialog).toBeHidden();
      await expect(page.getByText('Team replaced with 6 Pokémon')).toBeVisible();
    });

    let first = '';
    await test.step('export is the canonical Showdown text', async () => {
      first = await readExport(page);
      expect(first).toContain('Chompy (Garchomp) @ Choice Scarf');
      expect(first).toContain('Tera Type: Ground');
      expect(first).toContain('EVs: 252 Atk / 4 SpD / 252 Spe');
      expect(first).toContain('IVs: 0 Atk');
      expect(first).toContain('Fists (Iron Hands) @ Booster Energy');
      expect(first).toContain('- Kowtow Cleave');
      expect(first.split(/\n\s*\n/).filter((block) => block.trim() !== '')).toHaveLength(6);
    });

    await test.step('re-importing the export gives the same export', async () => {
      const dialog = await importPaste(page, first, 6);
      await dialog.getByRole('button', { name: 'Replace with 6 Pokémon' }).click();
      await expect(dialog).toBeHidden();
      expect(await readExport(page)).toBe(first);
    });

    await test.step('the builder dock shows all six', async () => {
      await gotoBuild(page, blank.id);
      await expect(dock(page).getByText('6 of 6 Pokémon')).toBeAttached();
      await expect
        .poll(() => dockOrder(page))
        .toEqual([
          'Chompy (Garchomp)',
          'Gholdengo',
          'Fists (Iron Hands)',
          'Great Tusk',
          'Kingambit',
          'Dragonite',
        ]);
      await expect(
        dock(page).getByRole('button', { name: 'Edit Chompy (Garchomp)' }),
      ).toHaveAccessibleDescription(/Holding Choice Scarf\. Moves: Earthquake, Outrage/);
    });
  });

  test('a partial paste with junk lists what it could not read', async ({ page }) => {
    await page.goto(`/teams/${blank.id}/card`);
    const dialog = await importPaste(
      page,
      'Garchomp @ Choice Scarf\nAbility: Rough Skin\n- Earthquake\n- Definitely Not A Move\n',
      1,
    );
    await expect(dialog.getByText('1 warning', { exact: true })).toBeVisible();
    await expect(
      dialog
        .getByRole('listitem')
        .filter({ hasText: 'Garchomp: unknown move "Definitely Not A Move".' }),
    ).toBeVisible();
  });
});
