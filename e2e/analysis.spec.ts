import type { Locator, Page } from '@playwright/test';

import { expect, member, POKEMON, team, test } from './fixtures';

/** Four members weak to Ground (two of them 4×): Steel/Ghost, Fire/Steel, Electric/Steel, Electric. */
const groundWeak = team({
  id: 'e2e-analysis',
  name: 'Grounded',
  game: 'scarlet-violet',
  members: [
    member(POKEMON.gholdengo, { abilityId: 283, teraType: 'steel' }),
    member(POKEMON.heatran, { abilityId: 18, teraType: 'fire' }),
    member(POKEMON.magnezone, { abilityId: 42, teraType: 'electric' }),
    member(POKEMON.pikachu, { abilityId: 9, teraType: 'electric' }),
  ],
});

const heatmap = (page: Page) => page.getByRole('region', { name: 'Weakness heatmap' });
const attackRow = (page: Page, type: string): Locator =>
  heatmap(page)
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: new RegExp(`^${type}\\b`) }) });

/** The Weak / Resist / Immune totals at the end of an attack row. */
async function totals(row: Locator) {
  const cells = row.getByRole('cell');
  const text = async (i: number) => (await cells.nth(i).textContent()) ?? '';
  const count = await cells.count();
  return {
    weak: parseInt(await text(count - 3), 10),
    resist: parseInt(await text(count - 2), 10),
    immune: parseInt(await text(count - 1), 10),
  };
}

test.describe('analysis', () => {
  test.beforeEach(async ({ page, seedTeams }) => {
    await seedTeams([groundWeak]);
    await page.goto(`/teams/${groundWeak.id}/analysis`);
    await expect(page.getByRole('heading', { level: 1, name: 'Grounded' })).toBeVisible();
  });

  test('the heatmap shows the shared Ground weakness with printed multipliers', async ({
    page,
  }) => {
    await expect(heatmap(page)).toContainText(/Shared weaknesses: .*Ground/);
    const ground = attackRow(page, 'Ground');
    await expect(ground).toHaveCount(1);
    await expect(ground.getByRole('rowheader')).toContainText('(shared weakness)');
    // Every member is hit super-effectively; the Steel duals take 4×.
    await expect(ground.getByRole('cell').filter({ hasText: /^4×/ })).toHaveCount(2);
    await expect(ground.getByRole('cell').filter({ hasText: /^2×/ })).toHaveCount(2);
    expect((await totals(ground)).weak).toBe(4);
    // Screen readers get words, not just glyphs.
    await expect(ground.getByRole('cell').first()).toContainText(/Gholdengo: .*weak/i);
  });

  test('adding the top suggestion grows the team and covers Ground', async ({ page }) => {
    await expect(page.getByText(/· 4\/6 Pokémon/)).toBeVisible();
    const before = await totals(attackRow(page, 'Ground'));

    const suggestions = page.getByRole('region', { name: 'Good fits for this team' });
    const add = suggestions.getByRole('button', { name: /^Add .* to the team$/ }).first();
    const label = (await add.getAttribute('aria-label')) ?? '';
    const name = label.replace(/^Add (.*) to the team$/, '$1');
    await add.click();

    await expect(page.getByText(`Added ${name}`)).toBeVisible();
    await expect(page.getByText(/· 5\/6 Pokémon/)).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Members' }).getByRole('link')).toHaveCount(
      5,
    );
    const after = await totals(attackRow(page, 'Ground'));
    // The pick must not add to the weakness, and should resist or ignore Ground.
    expect(after.weak).toBe(before.weak);
    expect(after.resist + after.immune).toBeGreaterThan(before.resist + before.immune);
  });
});
