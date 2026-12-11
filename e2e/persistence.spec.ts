import {
  dock,
  dockOrder,
  expect,
  gotoBuild,
  member,
  pokedexGrid,
  POKEMON,
  readPersistedTeams,
  svTeam,
  team,
  TEAMS_STORAGE_KEY,
  test,
} from './fixtures';

test.describe('persistence and migration', () => {
  test('a v0 payload (array of teams, no createdAt) is migrated to v1', async ({
    page,
    seedStorage,
  }) => {
    const legacy = svTeam({ id: 'legacy-team', name: 'From the beta' });
    const { createdAt: _dropped, ...withoutCreatedAt } = legacy;
    const older = team({
      id: 'legacy-older',
      name: 'Older beta team',
      game: 'red-blue',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    const { createdAt: _dropped2, ...olderWithoutCreatedAt } = older;
    await seedStorage({
      [TEAMS_STORAGE_KEY]: JSON.stringify({
        state: { teams: [withoutCreatedAt, olderWithoutCreatedAt] },
        version: 0,
      }),
    });

    await page.goto('/');
    await expect(page.getByText('2 saved in this browser')).toBeVisible();
    const links = page.getByRole('link', { name: /From the beta|Older beta team/ });
    // v0 array order becomes the v1 order.
    await expect(links.first()).toHaveAccessibleName(/From the beta/);
    await expect(page.getByText(/couldn.t be read/)).toHaveCount(0);

    await links.first().click();
    await expect(pokedexGrid(page)).toBeVisible();
    await expect.poll(() => dockOrder(page)).toEqual(['Garchomp', 'Gholdengo']);

    await test.step('storage is rewritten as v1 after a change', async () => {
      await dock(page).getByRole('button', { name: 'Actions for Gholdengo' }).click();
      await page.getByRole('menuitem', { name: 'Remove' }).click();
      const saved = await readPersistedTeams(page);
      expect(saved.version).toBe(1);
      expect(saved.state.order).toEqual(['legacy-team', 'legacy-older']);
      expect(saved.state.teams['legacy-team']?.createdAt).toBe(legacy.updatedAt);
      expect(saved.state.teams['legacy-team']?.members).toHaveLength(1);
    });
  });

  test('corrupt JSON loads an empty app and explains what happened', async ({
    page,
    seedStorage,
  }) => {
    await seedStorage({ [TEAMS_STORAGE_KEY]: '{"state": {"teams": [oops' });
    await page.goto('/');
    await expect(
      page.getByText("Your saved teams couldn't be read, so they were set aside"),
    ).toBeVisible();
    await expect(page.getByText('No teams yet')).toBeVisible();
    const quarantine = await page.evaluate(() => localStorage.getItem('sixfold:teams:quarantine'));
    expect(quarantine).toContain('oops');
  });

  test('one invalid team is set aside, the others load', async ({ page, seedStorage }) => {
    const good = svTeam({ id: 'good-team', name: 'Still fine' });
    const bad = { ...svTeam({ id: 'bad-team', name: 'Broken' }), members: 'nope' };
    await seedStorage({
      [TEAMS_STORAGE_KEY]: JSON.stringify({
        state: {
          version: 1,
          teams: { 'good-team': good, 'bad-team': bad },
          order: ['bad-team', 'good-team'],
        },
        version: 1,
      }),
    });
    await page.goto('/');
    await expect(page.getByText("1 saved team couldn't be read and was set aside")).toBeVisible();
    await expect(page.getByText('1 saved in this browser')).toBeVisible();
    await expect(page.getByRole('link', { name: /Still fine/ })).toBeVisible();
  });

  test('a stale team URL shows the not-found state', async ({ page }) => {
    await page.goto('/teams/does-not-exist/build');
    await expect(page.getByText("This team isn't saved here")).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to your teams' })).toBeVisible();
    await expect(pokedexGrid(page)).toHaveCount(0);
  });

  test('undo and redo with Ctrl+Z / Ctrl+Shift+Z after adding a member', async ({
    page,
    seedTeams,
  }) => {
    const t = team({
      id: 'e2e-undo',
      name: 'Time travel',
      game: 'scarlet-violet',
      members: [member(POKEMON.gholdengo, { teraType: 'steel' })],
    });
    await seedTeams([t]);
    await gotoBuild(page, t.id, '?q=garchomp');

    const cell = pokedexGrid(page).getByRole('gridcell', { name: /^Garchomp,/ });
    await cell.hover();
    await cell.getByRole('button', { name: 'Add Garchomp to team' }).click();
    await expect.poll(() => dockOrder(page)).toEqual(['Gholdengo', 'Garchomp']);

    // Shortcuts are ignored while typing, so make sure focus is not in the search field.
    await page.getByRole('heading', { name: 'Team', exact: true }).click();
    await page.keyboard.press('Control+z');
    await expect.poll(() => dockOrder(page)).toEqual(['Gholdengo']);
    await expect(page.getByRole('button', { name: 'Redo', exact: true })).toBeEnabled();

    await page.keyboard.press('Control+Shift+z');
    await expect.poll(() => dockOrder(page)).toEqual(['Gholdengo', 'Garchomp']);

    // The top-bar buttons do the same.
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect.poll(() => dockOrder(page)).toEqual(['Gholdengo']);
    await page.getByRole('button', { name: 'Redo', exact: true }).click();
    await expect.poll(() => dockOrder(page)).toEqual(['Gholdengo', 'Garchomp']);

    // The redone state is what gets persisted.
    await page.reload();
    await expect.poll(() => dockOrder(page)).toEqual(['Gholdengo', 'Garchomp']);
  });
});
