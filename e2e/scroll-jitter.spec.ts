/// <reference lib="dom" />
/**
 * Applying a filter or switching game changes the page's scroll position. The filter toggles, the
 * team dock and the top bar are pinned to the viewport, so that must not move them: they used to
 * be thrown down by the scrolled distance and spring back.
 */
import type { Page } from '@playwright/test';

import { dock, expect, gotoBuild, member, POKEMON, svTeam, test } from './fixtures';

const seeded = svTeam({
  id: 'e2e-scroll-jitter',
  members: [...svTeam().members, member(POKEMON.dragonite), member(POKEMON.heatran)],
});

const SCROLL_DISTANCE = 3000;
/** Largest movement (px) that still counts as standing still. */
const TOLERANCE = 2;
/** Consecutive painted frames without movement after which everything has settled. */
const SETTLED_FRAMES = 15;

interface Recording {
  /** Largest vertical distance (px) of each tracked element from where it started. */
  readonly displacement: Record<string, number>;
  /** Painted frames since any tracked element last moved. */
  stillFrames: number;
}

declare global {
  interface Window {
    __jitter?: Recording;
  }
}

/** Track the vertical position of every visible pill and dock slot, frame by frame. */
async function recordMovement(page: Page): Promise<void> {
  await page.evaluate(() => {
    const recording: Recording = { displacement: {}, stillFrames: 0 };
    window.__jitter = recording;
    const start = new Map<string, number>();
    const last = new Map<string, number>();

    const track = (name: string, element: Element | null) => {
      if (!element || element.getClientRects().length === 0) return false;
      const { top } = element.getBoundingClientRect();
      const from = start.get(name) ?? top;
      start.set(name, from);
      recording.displacement[name] = Math.max(
        recording.displacement[name] ?? 0,
        Math.round(Math.abs(top - from)),
      );
      const moved = Math.abs(top - (last.get(name) ?? top)) > 0.1;
      last.set(name, top);
      return moved;
    };

    const sample = () => {
      const moved = [
        track('nav pill', document.querySelector('[aria-current=page] > [aria-hidden]')),
        ...Array.from(document.querySelectorAll('[role=radiogroup]'), (group) =>
          track(
            `${group.getAttribute('aria-label') ?? ''} pill`,
            group.querySelector('[data-state=checked] > [aria-hidden]'),
          ),
        ),
        ...Array.from(document.querySelectorAll('[aria-label="Team slots"] > li'), (slot, index) =>
          track(`dock slot ${String(index + 1)}`, slot),
        ),
      ];
      recording.stillFrames = moved.includes(true) ? 0 : recording.stillFrames + 1;
    };

    // Resize observers run after every animation-frame callback and just before paint, so
    // sampling there sees what the user sees, never a half-updated frame.
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;width:1px;height:1px';
    document.body.append(probe);
    new ResizeObserver(sample).observe(probe);
    const nextFrame = () => {
      probe.style.width = probe.style.width === '1px' ? '2px' : '1px';
      requestAnimationFrame(nextFrame);
    };
    requestAnimationFrame(nextFrame);
  });
}

async function scrollDown(page: Page): Promise<void> {
  await page.mouse.move(700, 600); // over the results, not a sidebar
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, SCROLL_DISTANCE / 6);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(SCROLL_DISTANCE);
}

/** Largest movement of each tracked element, once everything has settled. */
async function settledDisplacement(page: Page): Promise<Record<string, number>> {
  await page.evaluate(() => {
    if (window.__jitter) window.__jitter.stillFrames = 0;
  });
  await page.waitForFunction(
    (frames) => (window.__jitter?.stillFrames ?? 0) >= frames,
    SETTLED_FRAMES,
  );
  return page.evaluate(() => window.__jitter?.displacement ?? {});
}

/** Run `applyFilter` on the scrolled page and expect the pills and the dock to stay put. */
async function expectNoMovement(page: Page, applyFilter: () => Promise<void>): Promise<void> {
  await recordMovement(page);
  await applyFilter();
  await expect.poll(() => page.evaluate(() => window.scrollY), 'back to the top').toBe(0);

  const displacement = await settledDisplacement(page);
  expect(Object.keys(displacement).sort(), 'tracked elements').toEqual([
    'Evolution pill',
    'Legendary pill',
    'Mythical pill',
    ...Array.from({ length: 6 }, (_, i) => `dock slot ${String(i + 1)}`),
    'nav pill',
  ]);
  const moved = Object.entries(displacement).filter(([, distance]) => distance > TOLERANCE);
  expect(Object.fromEntries(moved), 'elements that moved, in px').toEqual({});
}

const legendary = (page: Page, option: string) =>
  page
    .getByRole('radiogroup', { name: 'Legendary' })
    .getByRole('radio', { name: option, exact: true });

test.describe('a scrolled Pokédex keeps the pinned controls still', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test.beforeEach(async ({ seedTeams }) => {
    await seedTeams([seeded]);
  });

  test('applying a filter', async ({ page }) => {
    await gotoBuild(page, seeded.id);
    await expect(dock(page).getByRole('button', { name: /^Reorder / })).toHaveCount(4);
    await scrollDown(page);
    await expectNoMovement(page, () => legendary(page, 'Only').click());
  });

  test('removing a filter', async ({ page }) => {
    await gotoBuild(page, seeded.id, '?legendary=only');
    await expect(dock(page).getByRole('button', { name: /^Reorder / })).toHaveCount(4);
    await scrollDown(page);
    await expectNoMovement(page, () => legendary(page, 'All').click());
  });

  test('switching to a game with fewer Pokémon', async ({ page }) => {
    await gotoBuild(page, seeded.id);
    // Deeper than the new game's list is long, so the browser has to pull the scroll back.
    await page.evaluate(() => {
      window.scrollTo(0, 20_000);
    });
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(20_000);
    await page.getByRole('button', { name: /^Game: / }).click();
    await page.getByRole('combobox', { name: 'Search games' }).fill('Red & Blue');
    await page.keyboard.press('Enter');
    await recordMovement(page);
    await page.getByRole('button', { name: 'Switch game' }).click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(20_000);
    expect((await settledDisplacement(page))['nav pill']).toBeLessThanOrEqual(TOLERANCE);
  });

  test.describe('below 1280px', () => {
    test.use({ viewport: { width: 1100, height: 900 } });

    test('applying a filter in the filters sheet', async ({ page }) => {
      await gotoBuild(page, seeded.id);
      await expect(dock(page).getByRole('button', { name: /^Reorder / })).toHaveCount(4);
      await scrollDown(page);
      await page.getByRole('button', { name: 'Filters', exact: true }).click();
      // Let the sheet finish sliding in: Playwright retries a click on a moving target, and its
      // retries scroll the sheet's list.
      await page
        .getByRole('dialog', { name: 'Filters' })
        .evaluate((sheet) => Promise.all(sheet.getAnimations().map((a) => a.finished)));
      await expectNoMovement(page, () => legendary(page, 'Only').click());
    });
  });
});
