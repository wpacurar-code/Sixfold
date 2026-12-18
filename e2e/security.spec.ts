/**
 * Content-Security-Policy and security headers, end to end.
 *
 * The preview server sends no security headers, so every document response gets the production
 * header set from `public/_headers` (the `/*` rule) added via `page.route`: the header CSP then
 * applies on top of the `<meta>` CSP in index.html, exactly as on a real host. Each test walks a
 * part of the app and fails on any `securitypolicyviolation` event or console error.
 *
 * Sprite requests are stubbed (see fixtures.ts). CSP is enforced by the browser before a request
 * reaches the route handler, so the stub doesn't weaken `img-src` / `connect-src`.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import type { Page } from '@playwright/test';

import {
  expect,
  gotoBuild,
  lazyFeaturesReady,
  pokedexGrid,
  svTeam,
  test as base,
} from './fixtures';

/** Headers of the `/*` rule in public/_headers. */
function productionHeaders(): Record<string, string> {
  const file = readFileSync(path.join(import.meta.dirname, '..', 'public', '_headers'), 'utf8');
  const block = /^\/\*\r?\n((?:[ \t]+\S.*\r?\n?)+)/m.exec(file)?.[1] ?? '';
  const headers: Record<string, string> = {};
  for (const line of block.split('\n')) {
    const match = /^\s+([\w-]+):\s*(.+?)\s*$/.exec(line);
    if (match?.[1] && match[2]) headers[match[1].toLowerCase()] = match[2];
  }
  return headers;
}

const HEADERS = productionHeaders();

interface Violation {
  directive: string;
  blockedURI: string;
  sourceFile: string;
  sample: string;
}

const test = base.extend<{ security: { violations: Violation[]; consoleErrors: string[] } }>({
  security: [
    async ({ page }, use) => {
      const violations: Violation[] = [];
      const consoleErrors: string[] = [];

      await page.route('**/*', async (route) => {
        if (route.request().resourceType() !== 'document') return route.fallback();
        const response = await route.fetch();
        return route.fulfill({ response, headers: { ...response.headers(), ...HEADERS } });
      });
      await page.exposeFunction('__reportCspViolation', (violation: Violation) => {
        violations.push(violation);
      });
      await page.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (event) => {
          const report = (window as unknown as Record<string, (v: unknown) => void>)
            .__reportCspViolation;
          report?.({
            directive: event.effectiveDirective,
            blockedURI: event.blockedURI,
            sourceFile: event.sourceFile,
            sample: event.sample,
          });
        });
      });
      page.on('console', (message) => {
        if (message.type() === 'error') consoleErrors.push(message.text());
      });

      await use({ violations, consoleErrors });

      expect(violations, 'CSP violations').toEqual([]);
      expect(consoleErrors, 'console errors').toEqual([]);
    },
    { auto: true },
  ],
});

const seeded = svTeam({ id: 'e2e-security', name: 'Locked down' });

async function shareUrl(page: Page): Promise<string> {
  await gotoBuild(page, seeded.id);
  await lazyFeaturesReady(page);
  await page.getByRole('button', { name: 'Share team' }).click();
  const dialog = page.getByRole('dialog', { name: `Share “${seeded.name}”` });
  await dialog.getByRole('button', { name: 'Copy link' }).click();
  await expect(dialog.getByRole('button', { name: 'Copied' })).toBeVisible();
  const url = await dialog.getByRole('textbox', { name: 'Share link' }).inputValue();
  await page.keyboard.press('Escape');
  return url;
}

test.describe('content security policy', () => {
  test.beforeEach(async ({ seedTeams, context }) => {
    await seedTeams([seeded]);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  });

  test('documents carry the production header set', async ({ page }) => {
    const response = await page.goto('/');
    const headers = response?.headers() ?? {};
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    // The theme script is allowed by its hash under both the meta and the header policy.
    await expect(page.locator('html')).toHaveAttribute('data-theme', /^(light|dark)$/);
  });

  test('home and the new-team dialog', async ({ page }) => {
    await page.goto('/');
    await lazyFeaturesReady(page);
    await page.getByRole('button', { name: 'New team', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'New team' })).toBeVisible();
  });

  test('build: grid, detail sheet, editor and command palette', async ({ page }) => {
    await gotoBuild(page, seeded.id, '?q=garchomp');
    await lazyFeaturesReady(page);
    await pokedexGrid(page).getByRole('button', { name: 'Details for Garchomp' }).click();
    const sheet = page.getByRole('dialog', { name: /Garchomp/ });
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();

    await page.goto(`/teams/${seeded.id}/build?edit=${seeded.members[0]?.uid ?? ''}`);
    await expect(page.getByRole('dialog', { name: 'Garchomp' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();

    await lazyFeaturesReady(page);
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog', { name: 'Command palette' })).toBeVisible();
  });

  test('analysis', async ({ page }) => {
    await page.goto(`/teams/${seeded.id}/analysis`);
    await expect(page.getByRole('heading', { level: 1, name: seeded.name })).toBeVisible();
    await lazyFeaturesReady(page);
  });

  test('card: Download PNG', async ({ page }) => {
    await page.goto(`/teams/${seeded.id}/card`);
    const download = page.waitForEvent('download');
    await page
      .getByRole('toolbar', { name: 'Card actions' })
      .getByRole('button', { name: 'Download PNG' })
      .click();
    await download;
    await expect(page.getByText(/^Saved .*\.png$/)).toBeVisible();
  });

  test('share link: copy and open', async ({ page }) => {
    await page.goto(await shareUrl(page));
    await expect(page.getByRole('heading', { level: 1, name: seeded.name })).toBeVisible();
    await lazyFeaturesReady(page);
  });

  test('404 page', async ({ page }) => {
    await page.goto('/this/does/not/exist');
    await expect(page.getByText("There's nothing at this address")).toBeVisible();
  });
});
