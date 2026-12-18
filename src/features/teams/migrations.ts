/**
 * Persisted shape of the teams store and its migrations.
 *
 * The store is saved under `sixfold:teams` as zustand's envelope `{ state, version }`. Every
 * version bump adds a step here; `migrateTeamsState` walks old data forward one version at a
 * time, and `sanitizeTeamsState` then validates the result team by team, so one bad record never
 * costs the user the rest of their teams.
 *
 * History
 * - v0 (pre-release builds): `{ teams: Team[] }`. List order was the array order, and teams saved
 *   before timestamps were split only carried `updatedAt`.
 * - v1 (current): `{ version: 1, teams: Record<id, Team>, order: id[] }`.
 */
import { TeamSchema, type Team } from '@/domain';

export const TEAMS_STORE_VERSION = 1;

export interface PersistedTeams {
  version: typeof TEAMS_STORE_VERSION;
  teams: Record<string, Team>;
  order: string[];
}

export const emptyTeamsState = (): PersistedTeams => ({
  version: TEAMS_STORE_VERSION,
  teams: {},
  order: [],
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * The team stored under `id`, ignoring inherited properties: `teams['constructor']` or
 * `teams['__proto__']` must never resolve to something that is not a saved team.
 */
export function getTeam(teams: Readonly<Record<string, Team>>, id: string): Team | undefined {
  return Object.hasOwn(teams, id) ? teams[id] : undefined;
}

/** Assigns an own, enumerable property, even for keys like `__proto__` (no prototype change). */
function setOwn(target: Record<string, unknown>, key: string, value: unknown): void {
  Object.defineProperty(target, key, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  });
}

export type MigrationResult =
  | { readonly ok: true; readonly state: unknown }
  | {
      readonly ok: false;
      readonly reason: string;
      /** Saved by a newer build: the data is fine, this build just cannot read it. */
      readonly newerVersion: boolean;
    };

/** v0 → v1: array to id-keyed record plus explicit order; backfill `createdAt`. */
function v0ToV1(state: unknown): unknown {
  if (!isRecord(state) || !Array.isArray(state.teams)) return state;
  const teams: Record<string, unknown> = {};
  const order: string[] = [];
  for (const team of state.teams as unknown[]) {
    if (!isRecord(team) || typeof team.id !== 'string') {
      // Keep it under a synthetic key so sanitising quarantines it instead of dropping it.
      setOwn(teams, `v0-invalid-${order.length}-${Object.keys(teams).length}`, team);
      continue;
    }
    setOwn(teams, team.id, { ...team, createdAt: team.createdAt ?? team.updatedAt });
    order.push(team.id);
  }
  return { version: 1, teams, order };
}

const STEPS: Readonly<Record<number, (state: unknown) => unknown>> = {
  0: v0ToV1,
};

/**
 * Bring persisted state from `fromVersion` to the current version. The result is not validated
 * yet: pass it to `sanitizeTeamsState`. Never throws.
 */
export function migrateTeamsState(persisted: unknown, fromVersion: number): MigrationResult {
  if (!Number.isInteger(fromVersion) || fromVersion < 0) {
    return {
      ok: false,
      reason: `unknown storage version ${String(fromVersion)}`,
      newerVersion: false,
    };
  }
  if (fromVersion > TEAMS_STORE_VERSION) {
    return {
      ok: false,
      reason: `saved by a newer version of Sixfold (storage v${fromVersion}, this build reads v${TEAMS_STORE_VERSION})`,
      newerVersion: true,
    };
  }
  let state = persisted;
  try {
    for (let version = fromVersion; version < TEAMS_STORE_VERSION; version++) {
      const step = STEPS[version];
      if (!step) {
        return { ok: false, reason: `no migration from storage v${version}`, newerVersion: false };
      }
      state = step(state);
    }
  } catch (error) {
    return { ok: false, reason: `migration failed: ${String(error)}`, newerVersion: false };
  }
  return { ok: true, state };
}

export interface RejectedTeam {
  /** The record's key, when there was one. */
  readonly key: string | null;
  readonly reason: string;
  readonly data: unknown;
}

export interface SanitizeResult {
  readonly state: PersistedTeams;
  readonly rejected: readonly RejectedTeam[];
}

/**
 * Validate current-version state team by team. Invalid teams are returned in `rejected` (for
 * quarantine); `order` is repaired to list every valid team exactly once. Never throws.
 */
export function sanitizeTeamsState(input: unknown): SanitizeResult {
  if (input === undefined || input === null) return { state: emptyTeamsState(), rejected: [] };
  if (!isRecord(input) || !isRecord(input.teams)) {
    return {
      state: emptyTeamsState(),
      rejected: [{ key: null, reason: 'saved data has no readable teams', data: input }],
    };
  }

  const teams: Record<string, Team> = {};
  const rejected: RejectedTeam[] = [];
  for (const [key, value] of Object.entries(input.teams)) {
    const parsed = TeamSchema.safeParse(value);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const where = issue && issue.path.length > 0 ? ` at ${issue.path.join('.')}` : '';
      rejected.push({ key, reason: `${issue?.message ?? 'invalid team'}${where}`, data: value });
      continue;
    }
    teams[parsed.data.id] = parsed.data;
  }

  const seen = new Set<string>();
  const order: string[] = [];
  const savedOrder: unknown[] = Array.isArray(input.order) ? input.order : [];
  for (const id of savedOrder) {
    if (typeof id === 'string' && Object.hasOwn(teams, id) && !seen.has(id)) {
      seen.add(id);
      order.push(id);
    }
  }
  const unlisted = Object.values(teams)
    .filter((team) => !seen.has(team.id))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  for (const team of unlisted) order.push(team.id);

  return { state: { version: TEAMS_STORE_VERSION, teams, order }, rejected };
}
