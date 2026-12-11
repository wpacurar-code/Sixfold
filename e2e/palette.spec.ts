import type { Page } from '@playwright/test';

import { dockOrder, expect, gotoBuild, lazyFeaturesReady, team, test } from './fixtures';

const palette = (page: Page) => page.getByRole('dialog', { name: 'Command palette' });

/** The lazily loaded palette chunk (see src/features/command-palette/lazy-command-palette.tsx). */
const PALETTE_CHUNK = /\/assets\/command-palette-[\w-]+\.js$/;

const empty = team({ id: 'e2e-palette', name: 'Palette team', game: 'scarlet-violet' });

test.describe('command palette', () => {
  test.beforeEach(async ({ seedTeams }) => {
    await seedTeams([empty]);
  });

  test('Ctrl+K, "garch", Enter adds Garchomp to the open team', async ({ page }) => {
    await gotoBuild(page, empty.id);
    await lazyFeaturesReady(page);
    await page.keyboard.press('Control+k');
    await expect(palette(page)).toBeVisible();
    const input = palette(page).getByRole('combobox');
    await expect(input).toBeFocused();
    await input.fill('garch');
    await expect(
      palette(page)
        .getByRole('option', { name: /Garchomp/ })
        .first(),
    ).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Enter');

    await expect(palette(page)).toBeHidden();
    await expect(page.getByText('Garchomp joined Palette team')).toBeVisible();
    await expect.poll(() => dockOrder(page)).toEqual(['Garchomp']);
  });

  test('runs commands: New team… from the home page', async ({ page }) => {
    await page.goto('/');
    await lazyFeaturesReady(page);
    await page.getByRole('button', { name: 'Open command palette' }).click();
    await expect(palette(page)).toBeVisible();
    await palette(page).getByRole('combobox').fill('new team');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: 'New team' })).toBeVisible();
  });

  test('Escape closes the palette and returns focus', async ({ page }) => {
    await page.goto('/');
    await lazyFeaturesReady(page);
    const trigger = page.getByRole('button', { name: 'Open command palette' });
    await trigger.click();
    await expect(palette(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(palette(page)).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  // BUG-3 (fixed): an open request made while the palette chunk is loading used to be dropped,
  // because the lazy host stopped listening as soon as idle time mounted the palette, before the
  // real <CommandPalette> had subscribed. The host now listens until the palette signals it is
  // ready and replays the request. Made deterministic here by holding the chunk request.
  test('an open request during the palette chunk download is not lost', async ({ page }) => {
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(PALETTE_CHUNK, async (route) => {
      await held;
      await route.continue();
    });
    const requested = page.waitForRequest(PALETTE_CHUNK);
    await page.goto('/');
    await requested; // the idle preload has started; the palette has not subscribed yet
    await page.getByRole('button', { name: 'Open command palette' }).click();
    release();
    await expect(palette(page)).toBeVisible();
  });
});
