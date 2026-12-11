import {
  dock,
  dockOrder,
  expect,
  lazyFeaturesReady,
  stubSpriteRequests,
  svTeam,
  test,
  type SeedTeam,
} from './fixtures';

const shared: SeedTeam = svTeam({ id: 'e2e-share', name: 'Shared Paldea' });

test.describe('share links', () => {
  test('copy the link, open it in a fresh browser and save a copy', async ({
    page,
    context,
    browser,
    seedTeams,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await seedTeams([shared]);
    await page.goto(`/teams/${shared.id}/build`);
    await lazyFeaturesReady(page);

    let url = '';
    await test.step('the share dialog shows and copies the link', async () => {
      await page.getByRole('button', { name: 'Share team' }).click();
      const dialog = page.getByRole('dialog', { name: `Share “${shared.name}”` });
      await expect(dialog).toBeVisible();
      const field = dialog.getByRole('textbox', { name: 'Share link' });
      url = await field.inputValue();
      expect(url).toMatch(/^http:\/\/localhost:\d+\/share\?t=v\d+\./);
      await dialog.getByRole('button', { name: 'Copy link' }).click();
      await expect(dialog.getByRole('button', { name: 'Copied' })).toBeVisible();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
    });

    await test.step('a new browser context renders the read-only card', async () => {
      const other = await browser.newContext();
      await stubSpriteRequests(other);
      const visitor = await other.newPage();
      const errors: Error[] = [];
      visitor.on('pageerror', (error) => errors.push(error));
      try {
        await visitor.goto(url);
        await expect(visitor.getByRole('heading', { level: 1, name: shared.name })).toBeVisible();
        await expect(visitor.getByText('Shared team', { exact: true })).toBeVisible();
        await expect(
          visitor.getByText(/Scarlet & Violet · Generation IX · 2 Pokémon/),
        ).toBeVisible();
        // Read-only: no builder chrome for this team.
        await expect(visitor.getByRole('navigation', { name: 'Team views' })).toHaveCount(0);

        await visitor.getByRole('button', { name: 'Save to my teams' }).click();
        await expect(visitor).toHaveURL(/\/teams\/[^/]+\/build$/);
        await expect(visitor.getByText(`Saved “${shared.name}” to your teams`)).toBeVisible();
        expect(visitor.url()).not.toContain(shared.id);
        await expect.poll(() => dockOrder(visitor)).toEqual(['Garchomp', 'Gholdengo']);
        await expect(
          dock(visitor).getByRole('button', { name: 'Edit Garchomp' }),
        ).toHaveAccessibleDescription(/Holding Choice Scarf/);
        expect(errors.map((e) => e.message)).toEqual([]);
      } finally {
        await other.close();
      }
    });
  });

  test('a malformed link shows a friendly error, not a crash', async ({ page }) => {
    await page.goto('/share?t=garbage');
    const alert = page.getByRole('alert').filter({ hasText: 'This link is incomplete' });
    await expect(alert).toBeVisible();
    await expect(alert).toContainText('Ask the sender to copy it again.');
    await alert.getByRole('link', { name: 'Go to your teams' }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('a truncated payload and an empty link are handled', async ({ page }) => {
    await page.goto('/share?t=v1.N4IgzgpgTg');
    await expect(page.getByRole('alert')).toContainText(
      'This link is incomplete or from a newer version of Sixfold',
    );
    await page.goto('/share');
    await expect(page.getByRole('alert')).toContainText('This share link has no team in it');
  });
});
