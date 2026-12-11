import type { Page } from '@playwright/test';

import {
  expect,
  gotoBuild,
  pokedexGrid,
  readResultCount,
  resultCount,
  team,
  test,
} from './fixtures';

const filters = (page: Page) => page.getByRole('complementary', { name: 'Filters' });
const typeChip = (page: Page, name: string) =>
  filters(page).getByRole('group', { name: 'Type' }).getByRole('button', { name, exact: true });
const genChip = (page: Page, gen: number) =>
  filters(page).getByRole('button', { name: `Generation ${String(gen)}`, exact: true });

/** The build URL's search params, JSON-decoded the way the router writes them. */
function searchParam(page: Page, key: string): unknown {
  const value = new URL(page.url()).searchParams.get(key);
  return value === null ? undefined : (JSON.parse(value) as unknown);
}

const empty = team({ id: 'e2e-filters', name: 'Filter lab', game: 'scarlet-violet' });

test.describe('builder filters', () => {
  test.beforeEach(async ({ page, seedTeams }) => {
    await seedTeams([empty]);
    await gotoBuild(page, empty.id);
  });

  test('type and generation filters live in the URL and survive reload and history', async ({
    page,
  }) => {
    const all = await readResultCount(page);
    let dragonCount = 0;
    let dragonGen4Count = 0;

    await test.step('apply Dragon', async () => {
      await typeChip(page, 'Dragon').click();
      await expect(typeChip(page, 'Dragon')).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(() => searchParam(page, 'types')).toEqual(['dragon']);
      await expect.poll(() => readResultCount(page)).toBeLessThan(all);
      dragonCount = await readResultCount(page);
    });

    await test.step('apply generation 4', async () => {
      await genChip(page, 4).click();
      await expect.poll(() => searchParam(page, 'gens')).toEqual([4]);
      await expect.poll(() => readResultCount(page)).toBeLessThan(dragonCount);
      dragonGen4Count = await readResultCount(page);
      const grid = pokedexGrid(page);
      await expect(grid.getByRole('gridcell', { name: /^Garchomp,/ })).toBeVisible();
      for (const name of await grid
        .getByRole('gridcell')
        .evaluateAll((cells) => cells.map((c) => c.getAttribute('aria-label') ?? ''))) {
        expect(name).toContain('Dragon');
      }
      await expect(
        page
          .getByRole('list', { name: 'Active filters' })
          .getByRole('button', { name: /^Remove filter:/ }),
      ).toHaveCount(2);
    });

    await test.step('reload keeps both filters', async () => {
      await page.reload();
      await expect(pokedexGrid(page)).toBeVisible();
      await expect(typeChip(page, 'Dragon')).toHaveAttribute('aria-pressed', 'true');
      await expect(genChip(page, 4)).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(() => readResultCount(page)).toBe(dragonGen4Count);
    });

    await test.step('back removes the generation filter, forward restores it', async () => {
      await page.goBack();
      await expect(genChip(page, 4)).toHaveAttribute('aria-pressed', 'false');
      await expect(typeChip(page, 'Dragon')).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(() => readResultCount(page)).toBe(dragonCount);
      expect(searchParam(page, 'gens')).toBeUndefined();

      await page.goForward();
      await expect(genChip(page, 4)).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(() => readResultCount(page)).toBe(dragonGen4Count);
    });

    await test.step('Clear all resets every filter', async () => {
      await page.getByRole('button', { name: 'Clear all' }).click();
      await expect(typeChip(page, 'Dragon')).toHaveAttribute('aria-pressed', 'false');
      await expect(genChip(page, 4)).toHaveAttribute('aria-pressed', 'false');
      await expect.poll(() => readResultCount(page)).toBe(all);
      expect(searchParam(page, 'types')).toBeUndefined();
      expect(searchParam(page, 'gens')).toBeUndefined();
      await expect(page.getByRole('list', { name: 'Active filters' })).toBeHidden();
    });
  });

  test('the search query is kept in the URL', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: 'Search Pokémon by name or number' });
    await search.fill('garch');
    await expect(page).toHaveURL(/q=garch/);
    await expect(resultCount(page)).toHaveText('1 Pokémon');
    await page.reload();
    await expect(search).toHaveValue('garch');
    await expect(pokedexGrid(page).getByRole('gridcell')).toHaveCount(1);
  });

  test('a hand-edited URL with invalid filters falls back to defaults', async ({ page }) => {
    await gotoBuild(page, empty.id, '?types=%5B%22nope%22%5D&gens=%5B42%5D&sort=bogus');
    await expect(pokedexGrid(page).getByRole('gridcell').first()).toHaveAccessibleName(
      /^Sprigatito,/,
    );
    await expect(page.getByRole('list', { name: 'Active filters' })).toBeHidden();
  });

  // BUG-2: switching game keeps filters the new game cannot express. From Scarlet & Violet with
  // Kitakami + Fairy + Gen 9, switching to Red & Blue leaves `dex=["kitakami"]`, `types=["fairy"]`
  // and `gens=[9]` in the URL: the grid shows "No Pokémon match", the chip reads "kitakami Dex"
  // (raw slug) and the Fairy/Gen 9 chips have no matching control in the rail.
  // Suspected: src/features/game-select/game-switcher.tsx (no search reset on switch) and
  // src/features/pokedex/search-filters.ts (`activeFilters` should ignore/drop dexes, types and
  // gens that are not in `ctx.game`).
  test.fixme('switching game drops filters the new game does not have', async ({ page }) => {
    await gotoBuild(
      page,
      empty.id,
      '?dex=%5B%22kitakami%22%5D&types=%5B%22fairy%22%5D&gens=%5B9%5D',
    );
    await page.getByRole('button', { name: /^Game: / }).click();
    await page.getByRole('combobox', { name: 'Search games' }).fill('Red & Blue');
    await page.keyboard.press('Enter');
    await expect(page.getByText('Switched to Red & Blue')).toBeVisible();
    await expect(resultCount(page)).toHaveText(/^\d+ Pokémon$/);
    await expect(page.getByRole('button', { name: /^Remove filter: kitakami/ })).toHaveCount(0);
  });
});
