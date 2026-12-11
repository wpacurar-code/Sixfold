import { beforeEach, describe, expect, it } from 'vitest';

import type { Team } from '@/domain';
import { FIXTURE_NOW, memberOf } from '@/test/fixtures/teams';

import { migrateTeamsState, sanitizeTeamsState } from './migrations';
import { TEAMS_QUARANTINE_KEY, TEAMS_STORAGE_KEY, useTeamsStore } from './store';

const team = (id: string, overrides: Partial<Team> = {}): Team => ({
  id,
  name: `Team ${id}`,
  game: 'scarlet-violet',
  members: [memberOf('garchomp', 'scarlet-violet', { uid: `${id}-m` })],
  createdAt: FIXTURE_NOW,
  updatedAt: FIXTURE_NOW,
  ...overrides,
});

interface QuarantineEntry {
  at: string;
  reason: string;
  data: unknown;
}

function quarantined(): QuarantineEntry[] {
  const value: unknown = JSON.parse(localStorage.getItem(TEAMS_QUARANTINE_KEY) ?? '[]');
  return value as QuarantineEntry[];
}

async function hydrateFrom(raw: string) {
  localStorage.setItem(TEAMS_STORAGE_KEY, raw);
  await useTeamsStore.persist.rehydrate();
  return useTeamsStore.getState();
}

beforeEach(() => {
  localStorage.clear();
  useTeamsStore.setState({ teams: {}, order: [], recovery: null });
});

describe('migrateTeamsState', () => {
  it('migrates v0 (array of teams) to v1, keeping order and backfilling createdAt', () => {
    const { createdAt: _drop, ...legacy } = team('b', { updatedAt: '2026-01-02T00:00:00.000Z' });
    const result = migrateTeamsState({ teams: [team('a'), legacy] }, 0);
    expect(result.ok).toBe(true);
    const { state } = sanitizeTeamsState(result.ok ? result.state : null);
    expect(state.order).toEqual(['a', 'b']);
    expect(state.teams.b?.createdAt).toBe('2026-01-02T00:00:00.000Z');
  });

  it('refuses data from a newer version instead of guessing', () => {
    expect(migrateTeamsState({}, 2)).toMatchObject({ ok: false, newerVersion: true });
    expect(migrateTeamsState({}, -1)).toMatchObject({ ok: false, newerVersion: false });
  });
});

describe('sanitizeTeamsState', () => {
  it('repairs order: drops unknown and duplicate ids, appends unlisted teams by recency', () => {
    const older = team('old', { updatedAt: '2026-01-01T00:00:00.000Z' });
    const newer = team('new', { updatedAt: '2026-06-01T00:00:00.000Z' });
    const listed = team('listed');
    const { state } = sanitizeTeamsState({
      version: 1,
      teams: { old: older, new: newer, listed },
      order: ['ghost', 'listed', 'listed', 42],
    });
    expect(state.order).toEqual(['listed', 'new', 'old']);
  });
});

describe('rehydration', () => {
  it('loads a v0 save and writes it back as v1', async () => {
    const state = await hydrateFrom(JSON.stringify({ state: { teams: [team('a')] }, version: 0 }));
    expect(state.order).toEqual(['a']);
    expect(state.recovery).toBeNull();
    expect(JSON.parse(localStorage.getItem(TEAMS_STORAGE_KEY)!)).toMatchObject({
      version: 1,
      state: { version: 1, order: ['a'] },
    });
  });

  it('quarantines invalid teams, keeps the valid ones and reports the count', async () => {
    const broken = { ...team('bad'), members: 'nope' };
    const state = await hydrateFrom(
      JSON.stringify({
        state: { version: 1, teams: { good: team('good'), bad: broken }, order: ['bad', 'good'] },
        version: 1,
      }),
    );
    expect(Object.keys(state.teams)).toEqual(['good']);
    expect(state.order).toEqual(['good']);
    expect(state.recovery).toEqual({ quarantined: 1, corrupt: false });

    const entries = quarantined();
    expect(entries).toHaveLength(1);
    expect(entries[0]!.reason).toMatch(/team "bad"/);
    expect(entries[0]!.data).toEqual(broken);
    expect(entries[0]!.at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('recovers from unparseable JSON with an empty store, keeping the raw text aside', async () => {
    const state = await hydrateFrom('{"state": {"teams": [oops');
    expect(state.teams).toEqual({});
    expect(state.order).toEqual([]);
    expect(state.recovery).toEqual({ quarantined: 0, corrupt: true });
    expect(quarantined()[0]!.data).toBe('{"state": {"teams": [oops');
    expect(localStorage.getItem(TEAMS_STORAGE_KEY)).toBeNull();
    expect(useTeamsStore.persist.hasHydrated()).toBe(true);
  });

  it('treats valid JSON of the wrong shape as corrupt, not as a crash', async () => {
    for (const raw of ['"hello"', '[1,2,3]', 'null', '{"state": 7, "version": 1}']) {
      const state = await hydrateFrom(raw);
      expect(state.teams).toEqual({});
      expect(useTeamsStore.persist.hasHydrated()).toBe(true);
    }
  });

  it('never overwrites data saved by a newer version (old tab, newer build)', async () => {
    // This (older) tab has a team in memory; a newer build saved storage v9 meanwhile.
    useTeamsStore.setState({ teams: { mine: team('mine') }, order: ['mine'] });
    const newer = JSON.stringify({ state: { teams: { x: { future: true } } }, version: 9 });
    const state = await hydrateFrom(newer);

    expect(state.recovery).toEqual({ quarantined: 0, corrupt: false, readOnly: true });
    expect(state.order).toEqual(['mine']);
    expect(localStorage.getItem(TEAMS_STORAGE_KEY)).toBe(newer);
    expect(quarantined()).toEqual([]);

    // Writes are refused for as long as storage holds the newer data.
    useTeamsStore.getState().renameTeam('mine', 'Renamed');
    useTeamsStore.getState().createTeam({ name: 'New', game: 'red-blue' });
    expect(localStorage.getItem(TEAMS_STORAGE_KEY)).toBe(newer);

    // Once storage is readable again (e.g. cleared), saving resumes.
    localStorage.clear();
    await useTeamsStore.persist.rehydrate();
    useTeamsStore.getState().createTeam({ name: 'Saved', game: 'red-blue' });
    expect(localStorage.getItem(TEAMS_STORAGE_KEY)).toContain('"Saved"');
  });

  it('still quarantines and replaces data from an unknown older version', async () => {
    const state = await hydrateFrom(JSON.stringify({ state: { teams: {} }, version: -3 }));
    expect(state.recovery).toEqual({ quarantined: 0, corrupt: true });
    expect(quarantined()[0]!.reason).toMatch(/unknown storage version/);
  });

  it('saves the sanitised state, so an invalid team is quarantined only once', async () => {
    const broken = { ...team('bad'), members: 'nope' };
    const raw = JSON.stringify({
      state: { version: 1, teams: { good: team('good'), bad: broken }, order: ['bad', 'good'] },
      version: 1,
    });
    await hydrateFrom(raw);
    const saved = JSON.parse(localStorage.getItem(TEAMS_STORAGE_KEY)!) as {
      state: { teams: object; order: string[] };
    };
    expect(Object.keys(saved.state.teams)).toEqual(['good']);
    expect(saved.state.order).toEqual(['good']);

    // Reloading reads the cleaned save: no new quarantine entry, no new notice.
    await useTeamsStore.persist.rehydrate();
    expect(useTeamsStore.getState().recovery).toBeNull();
    expect(quarantined()).toHaveLength(1);
  });

  it('keeps one quarantine entry per distinct content', async () => {
    for (let i = 0; i < 3; i++) await hydrateFrom('nope');
    await hydrateFrom('nope again');
    expect(quarantined().map((entry) => entry.data)).toEqual(['nope', 'nope again']);
  });

  it('caps the quarantine and survives a corrupt quarantine', async () => {
    localStorage.setItem(TEAMS_QUARANTINE_KEY, 'not json');
    for (let i = 0; i < 25; i++) await hydrateFrom(`nope ${i}`);
    expect(quarantined()).toHaveLength(20);
    expect(quarantined().at(-1)?.data).toBe('nope 24');
  });
});
