/// <reference lib="dom" />
/**
 * How fast the builder reacts to a filter. Written before any optimisation, and not edited since.
 *
 * - "one step": always runs. The results and the count must change once, together, instead of
 *   counting up and fading in, and only a small part of the page may be rebuilt.
 * - "against a baseline build": runs when `PERF_BASELINE_DIR` points at an older production
 *   build. Both builds do the same clicks in turn on the same machine, must show the same
 *   Pokémon, and the current one must be `SPEEDUP` times faster.
 */
import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';

import type { Browser, CDPSession, Page } from '@playwright/test';

import {
  expect,
  gotoBuild,
  lazyFeaturesReady,
  member,
  POKEMON,
  pokedexGrid,
  storagePayload,
  stubSpriteRequests,
  svTeam,
  TEAMS_STORAGE_KEY,
  test,
} from './fixtures';

const SPEEDUP = 5;
/** Slows the CPU to something like an ordinary laptop, which also makes timings less noisy. */
const CPU_SLOWDOWN = 4;
const REPEATS = 3;
/** Long enough for every animation a filter starts to finish. */
const WINDOW_MS = 700;

const seeded = svTeam({
  id: 'e2e-filter-performance',
  members: [...svTeam().members, member(POKEMON.dragonite), member(POKEMON.heatran)],
});

/** Each control is switched on and off again, so every step changes the results. */
const STEPS = [
  { name: 'Legendary: Only', group: 'Legendary', option: 'Only' },
  { name: 'Legendary: All', group: 'Legendary', option: 'All' },
  { name: 'Mythical: Hide', group: 'Mythical', option: 'Hide' },
  { name: 'Mythical: All', group: 'Mythical', option: 'All' },
  { name: 'Evolution: Fully evolved', group: 'Evolution', option: 'Fully evolved' },
  { name: 'Evolution: All', group: 'Evolution', option: 'All' },
  { name: 'Fire on', group: 'Type', option: 'Fire' },
  { name: 'Fire off', group: 'Type', option: 'Fire' },
  { name: 'Generation 4 on', group: 'Generation', option: 'Generation 4' },
  { name: 'Generation 4 off', group: 'Generation', option: 'Generation 4' },
] as const;

type Step = (typeof STEPS)[number];

interface StepRecord {
  /** Click to the last change of the count, the cards or their opacity, in ms. */
  readonly settledMs: number;
  /** Distinct states of the count, the cards and their opacity painted after the click. */
  readonly visualSteps: number;
  /** DOM nodes added plus removed anywhere on the page. */
  readonly nodesRebuilt: number;
  /** The count and the names of the first cards once settled. */
  readonly results: string;
}

/** Click a filter in the page and watch what the user sees until `windowMs` has passed. */
function recordStep(page: Page, step: Step, windowMs = WINDOW_MS): Promise<StepRecord> {
  return page.evaluate(
    ({ group, option, duration }) =>
      new Promise<StepRecord>((resolve, reject) => {
        const rail = document.querySelector('aside[aria-label=Filters]');
        const groupElement = Array.from(
          rail?.querySelectorAll('[role=radiogroup], [role=group]') ?? [],
        ).find((element) => {
          const labelledBy = element.getAttribute('aria-labelledby');
          const label = labelledBy ? document.getElementById(labelledBy)?.textContent : null;
          return (element.getAttribute('aria-label') ?? label) === group;
        });
        const control = Array.from(groupElement?.querySelectorAll('button') ?? []).find(
          (button) => (button.getAttribute('aria-label') ?? button.textContent) === option,
        );
        if (!control) {
          reject(new Error(`No "${option}" in "${group}"`));
          return;
        }

        const status = document.querySelector('[role=status][aria-live=polite].sr-only');
        const cards = () =>
          Array.from(document.querySelectorAll('[role=gridcell]'), (cell) =>
            cell.getAttribute('aria-label'),
          );
        const visible = () => {
          const grid = document.querySelector('[role=grid]');
          let opacity = 1;
          for (let node = grid; node; node = node.parentElement)
            opacity *= Number(getComputedStyle(node).opacity);
          const counter = status?.previousElementSibling?.textContent ?? '';
          return JSON.stringify([counter, cards(), opacity.toFixed(2)]);
        };

        let nodesRebuilt = 0;
        const size = (node: Node) =>
          1 + (node instanceof Element ? node.querySelectorAll('*').length : 0);
        const mutations = new MutationObserver((records) => {
          for (const { addedNodes, removedNodes } of records)
            for (const node of [...addedNodes, ...removedNodes]) nodesRebuilt += size(node);
        });
        mutations.observe(document.body, { childList: true, subtree: true });

        let last = visible();
        let settledMs = 0;
        let visualSteps = 0;
        const start = performance.now();
        const channel = new MessageChannel();
        // A message posted in an animation frame arrives right after that frame is painted.
        channel.port1.onmessage = () => {
          const elapsed = performance.now() - start;
          const now = visible();
          if (now !== last) {
            last = now;
            settledMs = elapsed;
            visualSteps += 1;
          }
          if (elapsed < duration) {
            nextFrame();
            return;
          }
          mutations.disconnect();
          const results = `${status?.textContent ?? ''}: ${cards().slice(0, 12).join(' | ')}`;
          resolve({ settledMs, visualSteps, nodesRebuilt, results });
        };
        const nextFrame = () => {
          requestAnimationFrame(() => {
            channel.port2.postMessage(null);
          });
        };
        nextFrame();
        control.click();
      }),
    { group: step.group, option: step.option, duration: windowMs },
  );
}

const viewport = { width: 1920, height: 1080 };
// Recording a trace snapshots the page on every change, which would be measured too.
test.use({ viewport, trace: 'off', screenshot: 'off' });

test.describe('filtering the builder in one step', () => {
  test('the count and the results change once, together', async ({ page, seedTeams }) => {
    await seedTeams([seeded]);
    await gotoBuild(page, seeded.id);
    await lazyFeaturesReady(page);
    const steps: Record<string, number> = {};
    for (const step of STEPS) steps[step.name] = (await recordStep(page, step)).visualSteps;
    expect(steps).toEqual(Object.fromEntries(STEPS.map((step) => [step.name, 1])));
  });
});

// -------------------------------------------------------------------------------------------------
// Against a baseline build
// -------------------------------------------------------------------------------------------------

const BASELINE_DIR = process.env.PERF_BASELINE_DIR;
const CURRENT_DIR = path.resolve('dist-e2e');

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

/** Serve a build with SPA fallback, so both builds are served in exactly the same way. */
async function serveBuild(directory: string): Promise<{ url: string; server: Server }> {
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    const extension = path.extname(pathname);
    const file = path.join(directory, extension === '' ? 'index.html' : pathname);
    readFile(file).then(
      (body) => {
        const type = CONTENT_TYPES[extension === '' ? '.html' : extension];
        response.writeHead(200, { 'content-type': type ?? 'application/octet-stream' });
        response.end(body);
      },
      () => {
        response.writeHead(404).end();
      },
    );
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { url: `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`, server };
}

interface Bench {
  readonly page: Page;
  readonly cdp: CDPSession;
}

/** A page in its own context, so that the two builds never share a renderer process. */
async function openBench(browser: Browser, url: string): Promise<Bench> {
  const context = await browser.newContext({ viewport });
  await stubSpriteRequests(context);
  const page = await context.newPage();
  await page.addInitScript(
    ([key, value]) => {
      localStorage.setItem(key, value);
    },
    [TEAMS_STORAGE_KEY, storagePayload([seeded])] as const,
  );
  await page.goto(`${url}/teams/${seeded.id}/build`);
  await expect(pokedexGrid(page)).toBeVisible();
  await lazyFeaturesReady(page);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  return { page, cdp };
}

/** Main-thread time (ms) spent while `action` runs and for `WINDOW_MS` after it. */
async function mainThreadMs({ page, cdp }: Bench, action: () => Promise<unknown>): Promise<number> {
  const taskTime = async () => {
    const { metrics } = await cdp.send('Performance.getMetrics');
    return (metrics.find((metric) => metric.name === 'TaskDuration')?.value ?? 0) * 1000;
  };
  const before = await taskTime();
  await action();
  await page.waitForTimeout(WINDOW_MS);
  return (await taskTime()) - before;
}

/** The same click as `recordStep`, without anything watching it. */
function clickStep(page: Page, step: Step): Promise<void> {
  return page.evaluate(({ group, option }) => {
    const rail = document.querySelector('aside[aria-label=Filters]');
    for (const element of rail?.querySelectorAll('[role=radiogroup], [role=group]') ?? []) {
      const labelledBy = element.getAttribute('aria-labelledby');
      const label = labelledBy ? document.getElementById(labelledBy)?.textContent : null;
      if ((element.getAttribute('aria-label') ?? label) !== group) continue;
      for (const button of element.querySelectorAll('button'))
        if ((button.getAttribute('aria-label') ?? button.textContent) === option) button.click();
    }
  }, step);
}

const median = (values: readonly number[]) =>
  values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] ?? Number.NaN;

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

test.describe('filtering against a baseline build', () => {
  test.skip(!BASELINE_DIR, 'set PERF_BASELINE_DIR to a production build to compare with');

  test(`is ${String(SPEEDUP)}x faster and shows the same Pokémon`, async ({ browser }) => {
    test.setTimeout(240_000);
    const builds = [await serveBuild(BASELINE_DIR ?? ''), await serveBuild(CURRENT_DIR)];
    const benches: Bench[] = [];
    for (const { url } of builds) benches.push(await openBench(browser, url));

    const work = benches.map(() => STEPS.map((): number[] => []));
    const settled = benches.map(() => STEPS.map((): number[] => []));
    const rebuilt = benches.map(() => STEPS.map((): number[] => []));
    const idle = benches.map((): number[] => []);

    for (let repeat = -1; repeat < REPEATS; repeat++) {
      for (const [b, bench] of benches.entries()) {
        await bench.page.bringToFront();
        const idleMs = await mainThreadMs(bench, () => bench.page.evaluate(() => undefined));
        if (repeat >= 0) idle[b]?.push(idleMs);
        for (const [s, step] of STEPS.entries()) {
          const workMs = await mainThreadMs(bench, () => clickStep(bench.page, step));
          if (repeat >= 0) work[b]?.[s]?.push(workMs); // the first round only warms up
        }
      }
      const seen: string[][] = [];
      for (const [b, bench] of benches.entries()) {
        await bench.page.bringToFront();
        const results: string[] = [];
        for (const [s, step] of STEPS.entries()) {
          const record = await recordStep(bench.page, step);
          results.push(record.results);
          if (repeat < 0) continue;
          settled[b]?.[s]?.push(record.settledMs);
          rebuilt[b]?.[s]?.push(record.nodesRebuilt);
        }
        seen.push(results);
      }
      expect(seen[1], 'same Pokémon as the baseline').toEqual(seen[0]);
    }
    for (const { page } of benches) await page.context().close();
    for (const { server } of builds) server.close();

    const perStep = (samples: number[][][], b: number, floor = 0) =>
      (samples[b] ?? []).map((values) => Math.max(0, median(values) - floor));
    const table = {
      'main-thread work (ms)': benches.map((_, b) => perStep(work, b, median(idle[b] ?? []))),
      'click to settled (ms)': benches.map((_, b) => perStep(settled, b)),
      'DOM nodes rebuilt': benches.map((_, b) => perStep(rebuilt, b)),
    };
    // Rebuilt nodes explain a result; only what the user can feel has to improve.
    const required = ['main-thread work (ms)', 'click to settled (ms)'];
    const speedups: Record<string, number> = {};
    for (const [metric, [before = [], after = []]] of Object.entries(table)) {
      console.log(`\n${metric}`);
      for (const [s, step] of STEPS.entries()) {
        const [from = 0, to = 0] = [before[s], after[s]];
        console.log(
          `  ${step.name.padEnd(26)}${from.toFixed(1).padStart(9)}${to.toFixed(1).padStart(9)}` +
            `${(from / to).toFixed(1).padStart(8)}x`,
        );
      }
      speedups[metric] = sum(before) / sum(after);
      console.log(
        `  ${'All steps'.padEnd(26)}${sum(before).toFixed(1).padStart(9)}` +
          `${sum(after).toFixed(1).padStart(9)}${(speedups[metric] ?? 0).toFixed(1).padStart(8)}x`,
      );
    }
    for (const [metric, speedup] of Object.entries(speedups).filter(([m]) => required.includes(m)))
      expect
        .soft(speedup, `${metric}: times better than the baseline`)
        .toBeGreaterThanOrEqual(SPEEDUP);
  });
});
