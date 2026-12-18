import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import type { Team } from '@/domain';
import { FIXTURE_NOW, memberOf } from '@/test/fixtures/teams';

import { useTeam } from './hooks';
import { getTeam, migrateTeamsState, sanitizeTeamsState } from './migrations';
import { loadTeam, normalizeTeamName, TEAMS_STORAGE_KEY, useTeamsStore } from './store';

const team = (id: string, overrides: Partial<Team> = {}): Team => ({
  id,
  name: `Team ${id}`,
  game: 'scarlet-violet',
  members: [memberOf('garchomp', 'scarlet-violet', { uid: `${id}-m` })],
  createdAt: FIXTURE_NOW,
  updatedAt: FIXTURE_NOW,
  ...overrides,
});

const INHERITED = ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf'];

beforeEach(() => {
  localStorage.clear();
  useTeamsStore.setState({ teams: {}, order: [], recovery: null });
  useTeamsStore.temporal.getState().clear();
});

describe('team lookups ignore inherited keys (SEC-08)', () => {
  it.each(INHERITED)('getTeam(%s) is undefined', (id) => {
    expect(getTeam({ a: team('a') }, id)).toBeUndefined();
  });

  it('useTeam and loadTeam (the route loader) find no team named after a prototype key', async () => {
    useTeamsStore.setState({ teams: { a: team('a') }, order: ['a'] });
    for (const id of INHERITED) {
      expect(renderHook(() => useTeam(id)).result.current).toBeUndefined();
      await expect(loadTeam(id)).resolves.toBeUndefined();
    }
    await expect(loadTeam('a')).resolves.toMatchObject({ id: 'a' });
  });

  it('actions on an inherited key are no-ops', () => {
    useTeamsStore.setState({ teams: { a: team('a') }, order: ['a'] });
    const before = useTeamsStore.getState().teams;
    const actions = useTeamsStore.getState();
    actions.renameTeam('constructor', 'X');
    expect(actions.deleteTeam('constructor')).toBeNull();
    expect(actions.duplicateTeam('toString')).toBeNull();
    expect(actions.removeMember('constructor', 'x')).toBeNull();
    expect(useTeamsStore.getState().teams).toBe(before);
  });

  it('sanitize drops order entries that only exist on the prototype', () => {
    const { state } = sanitizeTeamsState({
      version: 1,
      teams: { a: team('a') },
      order: ['constructor', 'toString', '__proto__', 'a', 'missing'],
    });
    expect(state.order).toEqual(['a']);
  });

  it('sanitize quarantines teams with reserved ids and never touches the prototype', () => {
    // JSON.parse creates `__proto__` as an own property, exactly like tampered storage.
    const input: unknown = JSON.parse(
      JSON.stringify({
        version: 1,
        teams: { a: team('a'), constructor: team('constructor') },
        order: ['a', 'constructor', '__proto__'],
      }).replace(
        '"constructor":{',
        `"__proto__":${JSON.stringify(team('__proto__'))},"constructor":{`,
      ),
    );
    const { state, rejected } = sanitizeTeamsState(input);
    expect(Object.keys(state.teams)).toEqual(['a']);
    expect(state.order).toEqual(['a']);
    expect(Object.getPrototypeOf(state.teams)).toBe(Object.prototype);
    expect(rejected.map((r) => r.key).sort()).toEqual(['__proto__', 'constructor']);
  });

  it('v0 migration keeps a __proto__ team as data (quarantined later), not as the prototype', () => {
    const result = migrateTeamsState({ teams: [team('a'), team('__proto__')] }, 0);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const migrated = result.state as { teams: Record<string, unknown> };
    expect(Object.getPrototypeOf(migrated.teams)).toBe(Object.prototype);
    expect(Object.hasOwn(migrated.teams, '__proto__')).toBe(true);
    const { state, rejected } = sanitizeTeamsState(migrated);
    expect(Object.keys(state.teams)).toEqual(['a']);
    expect(rejected).toHaveLength(1);
  });

  it('hydration from tampered storage keeps only real teams', async () => {
    const raw = `{"state":{"version":1,"teams":{"a":${JSON.stringify(team('a'))},"__proto__":${JSON.stringify(team('__proto__'))}},"order":["constructor","a"]},"version":1}`;
    localStorage.setItem(TEAMS_STORAGE_KEY, raw);
    await useTeamsStore.persist.rehydrate();
    const { teams, order } = useTeamsStore.getState();
    expect(Object.keys(teams)).toEqual(['a']);
    expect(order).toEqual(['a']);
    expect(Object.getPrototypeOf(teams)).toBe(Object.prototype);
  });
});

describe('store write paths strip control characters (SEC-10)', () => {
  it('team names', () => {
    expect(normalizeTeamName('Rain\nShiny: Yes\u202e')).toBe('Rain Shiny: Yes');
    expect(normalizeTeamName('  Sun   Team ')).toBe('Sun Team');
    const id = useTeamsStore.getState().createTeam({ name: 'A\u0000B', game: 'scarlet-violet' });
    expect(useTeamsStore.getState().teams[id]?.name).toBe('AB');
    useTeamsStore.getState().renameTeam(id, '\u2066Rain\u2069');
    expect(useTeamsStore.getState().teams[id]?.name).toBe('Rain');
  });

  it('nicknames, without trimming what is being typed', () => {
    const t = team('a');
    useTeamsStore.setState({ teams: { a: t }, order: ['a'] });
    const uid = t.members[0]?.uid ?? '';
    useTeamsStore.getState().updateMember('a', uid, { nickname: 'Z\nShiny: Yes\nA' });
    expect(useTeamsStore.getState().teams.a?.members[0]?.nickname).toBe('ZShiny: YesA');
    useTeamsStore.getState().updateMember('a', uid, { nickname: 'Mr ' });
    expect(useTeamsStore.getState().teams.a?.members[0]?.nickname).toBe('Mr ');
    const dirty = { ...memberOf('pikachu', 'scarlet-violet', { uid: 'p' }), nickname: '\u202eP' };
    useTeamsStore.getState().replaceMembers('a', [dirty]);
    expect(useTeamsStore.getState().teams.a?.members[0]?.nickname).toBe('P');
  });
});
