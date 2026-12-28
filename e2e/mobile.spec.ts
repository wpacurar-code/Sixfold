import { expect, pokedexGrid, svTeam, test, THEME_STORAGE_KEY } from './fixtures';

const seeded = svTeam({ id: 'e2e-mobile', name: 'Pocket six' });

test.describe('mobile (Pixel 7) @mobile', () => {
  test.beforeEach(async ({ seedTeams }) => {
    await seedTeams([seeded]);
  });

  for (const [width, view] of [
    [390, 'analysis'],
    [768, 'build'],
    [768, 'analysis'],
  ] as const) {
    test(`the ${view} page fits a ${width}px screen`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`/teams/${seeded.id}/${view}`);
      await expect(page.getByRole('button', { name: 'Share team' })).toBeVisible();
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBeLessThanOrEqual(width);
      const name = page.getByRole('button', { name: /, rename team$/ });
      expect((await name.boundingBox())?.width).toBeGreaterThan(60);
    });
  }

  test('dock bottom bar, filters sheet and editor are usable', async ({ page }) => {
    await page.goto(`/teams/${seeded.id}/build`);
    await expect(pokedexGrid(page)).toBeVisible();

    await test.step('the desktop dock is replaced by a bottom bar', async () => {
      await expect(page.getByRole('complementary', { name: 'Filters' })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Edit Garchomp' })).toHaveCount(0);
    });

    await test.step('the filters sheet opens and applies a filter', async () => {
      await page.getByRole('button', { name: 'Filters', exact: true }).click();
      const sheet = page.getByRole('dialog', { name: 'Filters' });
      await expect(sheet).toBeVisible();
      await sheet.getByRole('button', { name: 'Dragon', exact: true }).click();
      await expect(page).toHaveURL(/types=/);
      await sheet.getByRole('button', { name: /^Show \d+ Pokémon$/ }).click();
      await expect(sheet).toBeHidden();
      await expect(pokedexGrid(page).getByRole('gridcell').first()).toHaveAccessibleName(/Dragon/);
    });

    await test.step('the dock bar opens the team sheet', async () => {
      const bar = page.getByRole('button', { name: 'Open team, 2 of 6 Pokémon' });
      await expect(bar).toBeInViewport();
      await bar.tap();
      const sheet = page.getByRole('dialog', { name: 'Your team' });
      await expect(sheet).toBeVisible();
      await expect(sheet.getByRole('button', { name: 'Edit Garchomp' })).toBeVisible();
      await sheet.getByRole('button', { name: 'Edit Garchomp' }).tap();
      await expect(sheet).toBeHidden();
    });

    await test.step('the editor works full screen', async () => {
      const editor = page.getByRole('dialog', { name: 'Garchomp' });
      await expect(editor).toBeVisible();
      const box = await editor.boundingBox();
      const viewport = page.viewportSize();
      expect(box?.width).toBeCloseTo(viewport?.width ?? 0, 0);
      const adamant = editor.getByRole('radio', { name: /^Adamant,/ });
      await adamant.scrollIntoViewIfNeeded();
      await adamant.tap();
      await expect(adamant).toHaveAttribute('aria-checked', 'true');
      const hp = editor.getByRole('spinbutton', { name: 'HP EVs', exact: true });
      await hp.fill('0');
      await expect(editor.getByRole('meter', { name: 'EVs' })).toHaveAttribute(
        'aria-valuetext',
        '504 of 510, 6 left',
      );
      await editor.getByRole('button', { name: 'Close' }).tap();
      await expect(editor).toBeHidden();
    });
  });

  test('the theme toggle persists across reload without a flash', async ({ page }) => {
    // Record the first data-theme value and whether <body> existed yet, i.e. before first paint.
    await page.addInitScript(() => {
      // <html> may not exist yet when init scripts run, so watch the whole document.
      const observer = new MutationObserver(() => {
        const theme = document.documentElement.dataset.theme;
        if (theme === undefined) return;
        (window as unknown as { __firstTheme: unknown }).__firstTheme = {
          theme,
          body: document.querySelector('body') !== null,
        };
        observer.disconnect();
      });
      observer.observe(document, { subtree: true, attributeFilter: ['data-theme'] });
    });

    const firstTheme = () =>
      page.evaluate(
        () =>
          (window as unknown as { __firstTheme?: { theme: string; body: boolean } }).__firstTheme,
      );

    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    await page.getByRole('button', { name: 'More actions' }).tap();
    await page.getByRole('menuitem', { name: 'Switch to dark theme' }).tap();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await page.evaluate((key) => localStorage.getItem(key), THEME_STORAGE_KEY)).toBe('dark');

    await page.reload({ waitUntil: 'domcontentloaded' });
    expect(await firstTheme()).toEqual({ theme: 'dark', body: false });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});
