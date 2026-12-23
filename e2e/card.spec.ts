import { readFile } from 'node:fs/promises';

import { expect, svTeam, test } from './fixtures';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const cardTeam = svTeam({ id: 'e2e-card', name: 'Card Export' });

test.describe('team card', () => {
  test.beforeEach(async ({ seedTeams }) => {
    await seedTeams([cardTeam]);
  });

  test('Download PNG produces a valid, non-trivial PNG', async ({ page }) => {
    await page.goto(`/teams/${cardTeam.id}/card`);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Your team, ready to post' }),
    ).toBeVisible();

    const downloadPromise = page.waitForEvent('download');
    await page
      .getByRole('toolbar', { name: 'Card actions' })
      .getByRole('button', { name: 'Download PNG' })
      .click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toBe('card-export-sixfold.png');
    const file = await readFile(await download.path());
    expect(file.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true);
    expect(file.byteLength).toBeGreaterThan(50 * 1024);
    // IHDR: 2400 × 1260 (the 1200 × 630 card at 2×).
    expect(file.readUInt32BE(16)).toBe(2400);
    expect(file.readUInt32BE(20)).toBe(1260);
    await expect(page.getByText('Saved card-export-sixfold.png')).toBeVisible();
  });

  test('the card follows the light and dark theme', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(`/teams/${cardTeam.id}/card`);
    const card = page.getByRole('article', { name: 'Card Export: team card' });
    const pageColor = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await expect(card).toHaveCSS('background-color', await pageColor());
    const light = await pageColor();

    await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    await expect.poll(pageColor).not.toBe(light);
    await expect(card).toHaveCSS('background-color', await pageColor());
  });

  test('Copy link puts the share URL on the clipboard', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(`/teams/${cardTeam.id}/card`);
    await page.getByRole('button', { name: 'Copy link' }).click();
    await expect(page.getByText('Share link copied')).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toMatch(/\/share\?t=v\d+\./);
  });
});
