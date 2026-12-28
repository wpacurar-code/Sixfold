import { dock, expect, pokedexGrid, svTeam, test } from './fixtures';

test.describe('home', () => {
  test('creates a Scarlet & Violet team and adds Garchomp', async ({ page }) => {
    await test.step('home shows the empty state', async () => {
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Build six that actually work.',
      );
      await expect(page.getByText('No teams yet')).toBeVisible();
    });

    await test.step('new team dialog: pick Scarlet & Violet', async () => {
      await page.getByRole('button', { name: 'New team', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'New team' });
      await expect(dialog).toBeVisible();
      await dialog.getByRole('radio', { name: /Scarlet & Violet/ }).click();
      await expect(dialog.getByRole('radio', { name: /Scarlet & Violet/ })).toBeChecked();
      await expect(dialog.getByLabel('Name')).toHaveValue('Scarlet & Violet team');
      await dialog.getByRole('button', { name: 'Create team' }).click();
    });

    await test.step('lands on the builder with Sprigatito first', async () => {
      await expect(page).toHaveURL(/\/teams\/[^/]+\/build$/);
      const firstCell = pokedexGrid(page).getByRole('gridcell').first();
      await expect(firstCell).toHaveAccessibleName(/^Sprigatito, Grass/);
      await expect(firstCell).toContainText('#0001');
    });

    await test.step('DLC (Spinarak) and transfer-only (Articuno) Pokémon are always listed', async () => {
      const search = page.getByRole('searchbox', { name: 'Search Pokémon by name or number' });
      for (const name of ['Spinarak', 'Articuno']) {
        await search.fill(name);
        await expect(
          pokedexGrid(page).getByRole('gridcell', { name: new RegExp(`^${name},`) }),
        ).toBeVisible();
      }
    });

    await test.step('search "garch" and add Garchomp', async () => {
      await page.getByRole('searchbox', { name: 'Search Pokémon by name or number' }).fill('garch');
      await expect(page).toHaveURL(/q=garch/);
      const cell = pokedexGrid(page).getByRole('gridcell', { name: /^Garchomp,/ });
      await expect(cell).toBeVisible();
      await cell.hover();
      await cell.getByRole('button', { name: 'Add Garchomp to team' }).click();
    });

    await test.step('the dock shows Garchomp (1/6) and a toast confirms', async () => {
      await expect(page.getByText('Garchomp joined the team')).toBeVisible();
      await expect(dock(page).getByText('1 of 6 Pokémon')).toBeAttached();
      await expect(dock(page).getByRole('button', { name: 'Edit Garchomp' })).toBeVisible();
    });

    await test.step('the team is listed on the home page', async () => {
      await page.getByRole('link', { name: 'Sixfold, your teams' }).click();
      await expect(page.getByText('1 saved in this browser')).toBeVisible();
      await expect(page.getByRole('link', { name: /Scarlet & Violet team/ })).toBeVisible();
    });
  });

  test('the new-team dialog scrolls to the oldest game', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'New team', exact: true }).click();
    const oldest = page.getByRole('radio', { name: /Red & Blue/ });
    await expect(oldest).not.toBeInViewport();
    await page.getByRole('radio', { name: /Scarlet & Violet/ }).hover();
    await page.mouse.wheel(0, 5000);
    await expect(oldest).toBeInViewport({ ratio: 1 });
  });

  test('lists seeded teams and opens one', async ({ page, seedTeams }) => {
    const seeded = svTeam();
    await seedTeams([seeded]);
    await page.goto('/');
    await expect(page.getByText('1 saved in this browser')).toBeVisible();
    await page.getByRole('link', { name: new RegExp(seeded.name) }).click();
    await expect(page).toHaveURL(new RegExp(`/teams/${seeded.id}/build`));
    await expect(dock(page).getByText('2 of 6 Pokémon')).toBeAttached();
  });
});
