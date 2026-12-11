// Callbacks passed to page.evaluate()/addInitScript() run in the browser and need DOM types;
// the node tsconfig project that includes e2e/ has no DOM lib of its own.
/// <reference lib="dom" />
/**
 * Shared e2e fixtures.
 *
 * - `seedTeams(teams)` / `seedStorage(raw)`: write `sixfold:teams` before the app boots, once per
 *   tab (a sessionStorage flag keeps reloads from re-seeding, so persistence can be tested).
 * - Sprites from raw.githubusercontent.com are stubbed with a 1×1 transparent PNG (CORS-enabled,
 *   so PNG export still works) for speed and determinism. Opt out with
 *   `test.use({ stubSprites: false })`.
 * - `pageErrors`: uncaught page errors, asserted empty after every test.
 * - `expectNoA11yViolations(page, opts)`: axe scan that fails on serious/critical violations.
 */
import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';

export { expect };

// ---------------------------------------------------------------------------------------------
// Data builders (mirror src/domain/team/model.ts; e2e stays independent of app imports)
// ---------------------------------------------------------------------------------------------

export const TEAMS_STORAGE_KEY = 'sixfold:teams';
export const THEME_STORAGE_KEY = 'sixfold:theme';

type StatTuple = [number, number, number, number, number, number];
type MoveSlots = [number | null, number | null, number | null, number | null];

export interface SeedMember {
  uid: string;
  pokemonId: number;
  nickname: string | null;
  level: number;
  gender: 'M' | 'F' | null;
  shiny: boolean;
  abilityId: number | null;
  itemId: number | null;
  nature: string | null;
  evs: StatTuple;
  ivs: StatTuple;
  moves: MoveSlots;
  teraType: string | null;
  battleFormId: number | null;
}

export interface SeedTeam {
  id: string;
  name: string;
  game: string;
  members: SeedMember[];
  createdAt: string;
  updatedAt: string;
}

/** Ids from public/data (PokeAPI ids). */
export const POKEMON = {
  clefairy: 35,
  gengar: 94,
  garchomp: 445,
  rotom: 479,
  sprigatito: 906,
  gholdengo: 1000,
  kingambit: 983,
  ironHands: 992,
  greatTusk: 984,
  dragonite: 149,
  heatran: 485,
  toxapex: 748,
  pikachu: 25,
  raichu: 26,
  magnezone: 462,
  arcanine: 59,
  charizard: 6,
  rhydon: 112,
} as const;

export const MOVES = {
  earthquake: 89,
  outrage: 200,
  swordsDance: 14,
  stealthRock: 446,
  fireFang: 424,
  scaleShot: 799,
  thunderbolt: 85,
  voltSwitch: 521,
  flashCannon: 430,
  shadowBall: 247,
  makeItRain: 874,
  nastyPlot: 417,
  flamethrower: 53,
  protect: 182,
  thunderWave: 86,
} as const;

export const ITEMS = {
  choiceScarf: 264,
  leftovers: 211,
  lifeOrb: 247,
  choiceSpecs: 274,
  focusSash: 252,
} as const;

export const ABILITIES = { roughSkin: 24, goodAsGold: 283, static: 9, levitate: 26 } as const;

let uidCounter = 0;

/** A team member with sensible SV defaults (level 50, 31 IVs, no EVs). */
export function member(pokemonId: number, overrides: Partial<SeedMember> = {}): SeedMember {
  uidCounter += 1;
  return {
    uid: `e2e-member-${String(uidCounter)}`,
    pokemonId,
    nickname: null,
    level: 50,
    gender: null,
    shiny: false,
    abilityId: null,
    itemId: null,
    nature: null,
    evs: [0, 0, 0, 0, 0, 0],
    ivs: [31, 31, 31, 31, 31, 31],
    moves: [null, null, null, null],
    teraType: null,
    battleFormId: null,
    ...overrides,
  };
}

const SEED_TIME = '2026-11-01T12:00:00.000Z';

export function team(
  input: Pick<SeedTeam, 'name' | 'game'> & Partial<Omit<SeedTeam, 'name' | 'game'>>,
): SeedTeam {
  return {
    id: input.id ?? `e2e-team-${input.game}-${input.name.toLowerCase().replace(/\W+/g, '-')}`,
    members: [],
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME,
    ...input,
  };
}

/** The persisted zustand envelope, exactly as the store writes it (v1). */
export function storagePayload(teams: readonly SeedTeam[]): string {
  return JSON.stringify({
    state: {
      version: 1,
      teams: Object.fromEntries(teams.map((t) => [t.id, t])),
      order: teams.map((t) => t.id),
    },
    version: 1,
  });
}

/** A realistic Scarlet & Violet team: Garchomp (Choice Scarf) and Gholdengo. */
export function svTeam(overrides: Partial<SeedTeam> = {}): SeedTeam {
  return team({
    name: 'Paldea Offense',
    game: 'scarlet-violet',
    members: [
      member(POKEMON.garchomp, {
        abilityId: ABILITIES.roughSkin,
        itemId: ITEMS.choiceScarf,
        nature: 'jolly',
        evs: [4, 252, 0, 0, 0, 252],
        moves: [MOVES.earthquake, MOVES.outrage, MOVES.fireFang, MOVES.stealthRock],
        teraType: 'ground',
      }),
      member(POKEMON.gholdengo, {
        abilityId: ABILITIES.goodAsGold,
        itemId: ITEMS.choiceSpecs,
        nature: 'timid',
        evs: [0, 0, 0, 252, 4, 252],
        moves: [MOVES.makeItRain, MOVES.shadowBall, MOVES.nastyPlot, MOVES.protect],
        teraType: 'steel',
      }),
    ],
    ...overrides,
  });
}

// ---------------------------------------------------------------------------------------------
// Sprite stubbing
// ---------------------------------------------------------------------------------------------

/** 1×1 transparent PNG. */
export const TRANSPARENT_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

export async function stubSpriteRequests(context: BrowserContext): Promise<void> {
  await context.route('https://raw.githubusercontent.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/png',
      // The app loads sprites with crossOrigin="anonymous" for canvas export.
      headers: { 'access-control-allow-origin': '*', 'cache-control': 'max-age=3600' },
      body: TRANSPARENT_PNG,
    }),
  );
}

// ---------------------------------------------------------------------------------------------
// Seeding
// ---------------------------------------------------------------------------------------------

const SEEDED_FLAG = 'sixfold:e2e-seeded';

/**
 * Write `raw` to localStorage[key] before any app script runs, once per tab: later reloads keep
 * whatever the app persisted.
 */
async function seedOnce(page: Page, entries: Record<string, string>): Promise<void> {
  await page.addInitScript(
    ({ entries: values, flag }) => {
      if (sessionStorage.getItem(flag) !== null) return;
      for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
      sessionStorage.setItem(flag, '1');
    },
    { entries, flag: SEEDED_FLAG },
  );
}

// ---------------------------------------------------------------------------------------------
// Accessibility
// ---------------------------------------------------------------------------------------------

export interface A11yOptions {
  /** Restrict the scan to these selectors (e.g. an open dialog). */
  include?: string[];
  /** Selectors to skip; every use must be justified at the call site. */
  exclude?: string[];
  /**
   * Known, reported violations to tolerate (matched per node), so the scan still catches new
   * ones. Each entry must reference a reported bug.
   */
  known?: readonly KnownA11yIssue[];
}

export interface KnownA11yIssue {
  /** Bug reference, e.g. "A11Y-1: text-faint contrast". */
  readonly bug: string;
  readonly rule: string;
  /** Matched against the node's HTML, target selector and failure summary. */
  readonly node: RegExp;
}

export interface A11yViolationSummary {
  id: string;
  impact: string | null | undefined;
  help: string;
  targets: string[];
}

export async function scanA11y(page: Page, options: A11yOptions = {}) {
  let builder = new AxeBuilder({ page }).withTags([
    'wcag2a',
    'wcag2aa',
    'wcag21a',
    'wcag21aa',
    'wcag22aa',
    'best-practice',
  ]);
  for (const selector of options.include ?? []) builder = builder.include(selector);
  for (const selector of options.exclude ?? []) builder = builder.exclude(selector);
  const results = await builder.analyze();
  return results.violations;
}

/** Resolves once every finite animation/transition has finished (dialogs fading in, etc.). */
export async function waitForAnimations(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (animation) =>
          animation.playState !== 'running' ||
          animation.effect?.getComputedTiming().iterations === Infinity,
      ),
  );
}

/**
 * Fails on serious or critical axe violations, minus `known` ones; everything else is attached
 * to the report as an annotation.
 */
export async function expectNoA11yViolations(page: Page, options: A11yOptions = {}) {
  // Colour contrast is meaningless mid-fade, so let enter animations finish first.
  await waitForAnimations(page);
  const violations = await scanA11y(page, options);
  const known = options.known ?? [];
  const isKnown = (
    rule: string,
    node: { html: string; target: unknown[]; failureSummary?: string },
  ) =>
    known.some(
      (issue) =>
        issue.rule === rule &&
        issue.node.test(`${node.html}\n${node.target.join(' ')}\n${node.failureSummary ?? ''}`),
    );
  const summary: A11yViolationSummary[] = violations
    .map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      targets: v.nodes.filter((n) => !isKnown(v.id, n)).map((n) => n.target.join(' ')),
    }))
    .filter((v) => v.targets.length > 0);
  const blocking = summary.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  const minor = summary.filter((v) => !blocking.includes(v));
  if (minor.length > 0) {
    test.info().annotations.push({ type: 'a11y (minor)', description: JSON.stringify(minor) });
  }
  expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
}

// ---------------------------------------------------------------------------------------------
// Test
// ---------------------------------------------------------------------------------------------

interface Fixtures {
  /** Stub sprite requests (default true). */
  stubSprites: boolean;
  /** Seed saved teams before the app loads (call before the first `goto`). */
  seedTeams: (teams: readonly SeedTeam[]) => Promise<void>;
  /** Seed raw localStorage values before the app loads (call before the first `goto`). */
  seedStorage: (entries: Record<string, string>) => Promise<void>;
  /** Uncaught errors thrown in the page; asserted empty after each test. */
  pageErrors: Error[];
}

export const test = base.extend<Fixtures>({
  stubSprites: [true, { option: true }],

  context: async ({ context, stubSprites }, use) => {
    if (stubSprites) await stubSpriteRequests(context);
    await use(context);
  },

  pageErrors: [
    async ({ page }, use) => {
      const errors: Error[] = [];
      page.on('pageerror', (error) => errors.push(error));
      await use(errors);
      expect(
        errors.map((e) => e.message),
        'uncaught page errors',
      ).toEqual([]);
    },
    { auto: true },
  ],

  seedTeams: async ({ page }, use) => {
    await use((teams) => seedOnce(page, { [TEAMS_STORAGE_KEY]: storagePayload(teams) }));
  },

  seedStorage: async ({ page }, use) => {
    await use((entries) => seedOnce(page, entries));
  },
});

// ---------------------------------------------------------------------------------------------
// Page helpers
// ---------------------------------------------------------------------------------------------

/** The Pokédex results grid on the build page. */
export const pokedexGrid = (page: Page) => page.getByRole('grid', { name: 'Pokémon' });

/** The desktop team dock (≥1024px). */
export const dock = (page: Page) => page.getByRole('complementary', { name: 'Your team' });

/** The live "N Pokémon" result count announced by the toolbar. */
export const resultCount = (page: Page) =>
  page.getByRole('status').filter({ hasText: /Pokémon match|^\d+ Pokémon$/ });

/** Reads the number out of the result-count status. */
export async function readResultCount(page: Page): Promise<number> {
  const text = (await resultCount(page).textContent()) ?? '';
  const match = /(\d+) Pokémon/.exec(text);
  return match ? Number(match[1]) : 0;
}

/**
 * Wait until the app's lazily loaded features have settled (they mount or preload on idle after
 * start-up). Before that, an early Ctrl+K can be dropped (BUG-3, see palette.spec.ts) and the
 * top bar's Share button falls back to opening the Card view, so tests that are not about those
 * start-up windows wait here first.
 */
export async function lazyFeaturesReady(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
}

/** Open a seeded team's builder and wait for the grid. */
export async function gotoBuild(page: Page, teamId: string, search = ''): Promise<void> {
  await page.goto(`/teams/${teamId}/build${search}`);
  await expect(pokedexGrid(page)).toBeVisible();
}

/** Names of the filled dock slots, top to bottom ("Reorder <name>" handles). */
export async function dockOrder(page: Page): Promise<string[]> {
  const handles = dock(page).getByRole('button', { name: /^Reorder / });
  const labels = await handles.evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute('aria-label') ?? ''),
  );
  return labels.map((label) => label.replace(/^Reorder /, ''));
}

/** Read `sixfold:teams` as the app persisted it. */
export async function readPersistedTeams(page: Page): Promise<{
  version: number;
  state: { version: number; teams: Record<string, SeedTeam>; order: string[] };
}> {
  const raw = await page.evaluate((key) => localStorage.getItem(key), TEAMS_STORAGE_KEY);
  expect(raw, 'persisted teams').not.toBeNull();
  return JSON.parse(raw ?? '{}') as Awaited<ReturnType<typeof readPersistedTeams>>;
}
