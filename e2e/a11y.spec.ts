/**
 * axe scans of every page and overlay. Fails on serious/critical violations (see
 * `expectNoA11yViolations`); dialogs and sheets are scanned on their own, since everything
 * behind a modal is inert.
 */
import type { Page } from '@playwright/test';

import {
  expect,
  expectNoA11yViolations,
  gotoBuild,
  lazyFeaturesReady,
  pokedexGrid,
  scanA11y,
  storagePayload,
  svTeam,
  TEAMS_STORAGE_KEY,
  test,
  THEME_STORAGE_KEY,
  waitForAnimations,
  type A11yOptions,
  type KnownA11yIssue,
} from './fixtures';

const DIALOG = '[role="dialog"]';
const seeded = svTeam({ id: 'e2e-a11y', name: 'Accessible six' });

/**
 * Reported violations, tolerated per node so every scan still fails on anything new. Each has a
 * strict `test.fixme` below: delete the entry and un-fixme the test once the bug is fixed.
 */
const KNOWN: readonly KnownA11yIssue[] = [
  {
    // The `--text-faint` token is ~3.5–3.95:1 in light and ~3.9–4.47:1 in dark (needs 4.5:1).
    bug: 'A11Y-1: text-faint contrast',
    rule: 'color-contrast',
    node: /foreground color: #(7d8086|767b82)/,
  },
  {
    // Item row in the team card's <dl>: the <img> sits directly in the dt/dd wrapper <div>.
    bug: 'A11Y-2: team card <dl> structure',
    rule: 'definition-list',
    node: /team-card/,
  },
  {
    // aria-labels that do not contain the visible text (WCAG 2.5.3 Label in Name).
    bug: 'A11Y-3: label in name',
    rule: 'label-content-name-mismatch',
    node: /aria-label="(Open command palette|Game: |Edit |Slot \d+ is empty|\w+: best )|role="gridcell"/,
  },
];

async function shareUrl(page: Page): Promise<string> {
  await page.goto(`/teams/${seeded.id}/build`);
  await lazyFeaturesReady(page);
  await page.getByRole('button', { name: 'Share team' }).click();
  const url = await page.getByRole('textbox', { name: 'Share link' }).inputValue();
  await page.keyboard.press('Escape');
  return url;
}

for (const theme of ['light', 'dark'] as const) {
  test.describe(`accessibility (${theme} theme)`, () => {
    test.use({ colorScheme: theme, reducedMotion: 'reduce' });

    test.beforeEach(async ({ seedStorage }) => {
      await seedStorage({
        [TEAMS_STORAGE_KEY]: storagePayload([seeded]),
        [THEME_STORAGE_KEY]: theme,
      });
    });

    test('home', async ({ page }) => {
      await page.goto('/');
      await expect(page.getByText('1 saved in this browser')).toBeVisible();
      await expectNoA11yViolations(page, { known: KNOWN });
    });

    test('new-team dialog', async ({ page }) => {
      await page.goto('/');
      await page.getByRole('button', { name: 'New team', exact: true }).click();
      await expect(page.getByRole('dialog', { name: 'New team' })).toBeVisible();
      await expectNoA11yViolations(page, { include: [DIALOG], known: KNOWN });
    });

    test('build page', async ({ page }) => {
      await gotoBuild(page, seeded.id);
      await expectNoA11yViolations(page, { known: KNOWN });
    });

    test('member editor sheet', async ({ page }) => {
      await page.goto(`/teams/${seeded.id}/build?edit=${seeded.members[0]?.uid ?? ''}`);
      await expect(page.getByRole('dialog', { name: 'Garchomp' })).toBeVisible();
      await expectNoA11yViolations(page, { include: [DIALOG], known: KNOWN });
    });

    test('Pokédex detail sheet', async ({ page }) => {
      await gotoBuild(page, seeded.id, '?q=garchomp');
      await pokedexGrid(page).getByRole('button', { name: 'Details for Garchomp' }).click();
      const sheet = page.getByRole('dialog', { name: /Garchomp/ });
      await expect(sheet).toBeVisible();
      await expectNoA11yViolations(page, { include: [DIALOG], known: KNOWN });
    });

    test('analysis page', async ({ page }) => {
      await page.goto(`/teams/${seeded.id}/analysis`);
      await expect(page.getByRole('region', { name: 'Weakness heatmap' })).toBeVisible();
      await expectNoA11yViolations(page, { known: KNOWN });
    });

    test('card page', async ({ page }) => {
      await page.goto(`/teams/${seeded.id}/card`);
      await expect(page.getByRole('button', { name: 'Download PNG' })).toBeVisible();
      await expectNoA11yViolations(page, { known: KNOWN });
    });

    test('share page', async ({ page }) => {
      await page.goto(await shareUrl(page));
      await expect(page.getByRole('button', { name: 'Save to my teams' })).toBeVisible();
      await expectNoA11yViolations(page, { known: KNOWN });
    });

    test('share page error state', async ({ page }) => {
      await page.goto('/share?t=garbage');
      await expect(page.getByRole('alert')).toBeVisible();
      await expectNoA11yViolations(page, { known: KNOWN });
    });

    test('command palette', async ({ page }) => {
      await gotoBuild(page, seeded.id);
      await lazyFeaturesReady(page);
      await page.keyboard.press('Control+k');
      const palette = page.getByRole('dialog', { name: 'Command palette' });
      await expect(palette).toBeVisible();
      await palette.getByRole('combobox').fill('gar');
      await expect(palette.getByRole('option').first()).toBeVisible();
      await expectNoA11yViolations(page, { include: [DIALOG], known: KNOWN });
    });

    test('404 page', async ({ page }) => {
      await page.goto('/this/does/not/exist');
      await expect(page.getByText("There's nothing at this address")).toBeVisible();
      await expectNoA11yViolations(page, { known: KNOWN });
    });
  });
}

/** Strict versions of the known issues above; each fails until its bug is fixed. */
test.describe('known accessibility bugs', () => {
  test.use({ reducedMotion: 'reduce' });

  test.beforeEach(async ({ seedTeams }) => {
    await seedTeams([seeded]);
  });

  async function expectRuleClean(page: Page, rule: string, options: A11yOptions = {}) {
    await waitForAnimations(page);
    const violations = (await scanA11y(page, options)).filter((v) => v.id === rule);
    expect(violations.flatMap((v) => v.nodes.map((n) => n.target.join(' ')))).toEqual([]);
  }

  // A11Y-1: `--text-faint` (src/styles/tokens.css) fails 4.5:1 on surface/bg in both themes
  // (BST label and "Up to 2" on build, "Any move", dex numbers in analysis suggestions and the
  // palette, the heatmap legend's neutral "1×", share-error "Details:").
  test.fixme('A11Y-1: text-faint meets 4.5:1 contrast on the build page', async ({ page }) => {
    await gotoBuild(page, seeded.id);
    await expectRuleClean(page, 'color-contrast');
  });

  // A11Y-2: src/features/team-card/team-card.tsx, item row of the member <dl>: <img> is a
  // direct child of the <div> group; move it inside the <dd>.
  test.fixme('A11Y-2: the team card definition lists are well formed', async ({ page }) => {
    await page.goto(`/teams/${seeded.id}/card`);
    await expect(page.getByRole('button', { name: 'Download PNG' })).toBeVisible();
    await expectRuleClean(page, 'definition-list');
  });

  // A11Y-3: accessible names that drop the visible text (top-bar "Search ⌘K" button named
  // "Open command palette", the game pill, coverage-grid cells, dock slot buttons, grid cells).
  test.fixme('A11Y-3: accessible names include the visible label', async ({ page }) => {
    await gotoBuild(page, seeded.id);
    await expectRuleClean(page, 'label-content-name-mismatch');
  });
});
