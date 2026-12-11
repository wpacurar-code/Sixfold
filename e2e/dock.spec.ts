import {
  dock,
  dockOrder,
  expect,
  gotoBuild,
  member,
  POKEMON,
  readPersistedTeams,
  svTeam,
  test,
} from './fixtures';

const seeded = svTeam({
  id: 'e2e-dock',
  name: 'Dock order',
  members: [
    ...svTeam().members,
    member(POKEMON.dragonite, { nickname: 'Nite', teraType: 'normal' }),
  ],
});

test.describe('team dock', () => {
  test.beforeEach(async ({ page, seedTeams }) => {
    await seedTeams([seeded]);
    await gotoBuild(page, seeded.id);
    await expect.poll(() => dockOrder(page)).toEqual(['Garchomp', 'Gholdengo', 'Nite (Dragonite)']);
  });

  test('keyboard drag reorders and the order persists across reload', async ({ page }) => {
    await test.step('Space, ArrowDown, Space on the grip handle', async () => {
      const handle = dock(page).getByRole('button', { name: 'Reorder Garchomp' });
      await handle.focus();
      await page.keyboard.press('Space');
      // dnd-kit announces the pickup in its live region.
      await expect(page.getByText('Picked up Garchomp, slot 1 of 3.')).toBeAttached();
      await page.keyboard.press('ArrowDown');
      await expect(page.getByText('Garchomp moved to slot 2 of 3.')).toBeAttached();
      await page.keyboard.press('Space');
      await expect(page.getByText('Garchomp dropped in slot 2 of 3.')).toBeAttached();
      await expect
        .poll(() => dockOrder(page))
        .toEqual(['Gholdengo', 'Garchomp', 'Nite (Dragonite)']);
    });

    await test.step('reload keeps the new order', async () => {
      await page.reload();
      await expect
        .poll(() => dockOrder(page))
        .toEqual(['Gholdengo', 'Garchomp', 'Nite (Dragonite)']);
      const saved = await readPersistedTeams(page);
      const members = saved.state.teams[seeded.id]?.members ?? [];
      expect(members.map((m) => m.pokemonId)).toEqual([
        POKEMON.gholdengo,
        POKEMON.garchomp,
        POKEMON.dragonite,
      ]);
    });
  });

  test('mouse drag reorders', async ({ page }) => {
    const from = dock(page).getByRole('button', { name: 'Reorder Nite (Dragonite)' });
    const to = dock(page).getByRole('button', { name: 'Reorder Garchomp' });
    const a = await from.boundingBox();
    const b = await to.boundingBox();
    expect(a && b).toBeTruthy();
    if (!a || !b) return;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    // Past the 6px activation distance, then onto the first slot in small steps.
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2 - 10, { steps: 4 });
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 - 4, { steps: 12 });
    await page.mouse.up();
    await expect.poll(() => dockOrder(page)).toEqual(['Nite (Dragonite)', 'Garchomp', 'Gholdengo']);
  });

  test('remove, then Undo restores the member in place', async ({ page }) => {
    await dock(page).getByRole('button', { name: 'Actions for Gholdengo' }).click();
    await page.getByRole('menuitem', { name: 'Remove' }).click();
    await expect.poll(() => dockOrder(page)).toEqual(['Garchomp', 'Nite (Dragonite)']);
    await expect(dock(page).getByText('2 of 6 Pokémon')).toBeAttached();

    const toast = page.getByRole('listitem').filter({ hasText: 'Gholdengo removed' });
    await expect(toast).toBeVisible();
    await toast.getByRole('button', { name: 'Undo' }).click();
    await expect.poll(() => dockOrder(page)).toEqual(['Garchomp', 'Gholdengo', 'Nite (Dragonite)']);
    await expect(dock(page).getByText('3 of 6 Pokémon')).toBeAttached();
  });

  test('the slot menu moves members up and down', async ({ page }) => {
    await dock(page).getByRole('button', { name: 'Actions for Garchomp' }).click();
    await expect(page.getByRole('menuitem', { name: 'Move up' })).toBeDisabled();
    await page.getByRole('menuitem', { name: 'Move down' }).click();
    await expect.poll(() => dockOrder(page)).toEqual(['Gholdengo', 'Garchomp', 'Nite (Dragonite)']);
  });
});
