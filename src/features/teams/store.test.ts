import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TeamSchema, type TeamMember } from '@/domain';
import { fixtureContext } from '@/test/fixtures/data';
import { FIXTURE_NOW, memberOf } from '@/test/fixtures/teams';
import { toast } from '@/ui';

import {
  MAX_TEAM_NAME_LENGTH,
  SAVE_FAILED_MESSAGE,
  TEAMS_STORAGE_KEY,
  useTeamsStore,
  whenTeamsHydrated,
} from './store';

const store = () => useTeamsStore.getState();
const history = () => useTeamsStore.temporal.getState();

interface Envelope {
  state: { version: number; teams: object; order: string[] };
  version: number;
}

function persisted(): Envelope {
  const value: unknown = JSON.parse(localStorage.getItem(TEAMS_STORAGE_KEY) ?? 'null');
  return value as Envelope;
}

const member = (slug: string, uid: string): TeamMember => memberOf(slug, 'scarlet-violet', { uid });

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  useTeamsStore.setState({ teams: {}, order: [], recovery: null });
  history().clear();
  vi.useRealTimers();
});

describe('teams store', () => {
  it('creates a schema-valid team with a uuid and ISO timestamps, newest first in order', () => {
    const first = store().createTeam({ name: '  Rain   squad ', game: 'scarlet-violet' });
    const second = store().createTeam({ name: '', game: 'red-blue' });

    const team = store().teams[first]!;
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(TeamSchema.parse(team)).toEqual(team);
    expect(team.name).toBe('Rain squad');
    expect(store().teams[second]!.name).toBe('Untitled team');
    expect(store().order).toEqual([second, first]);
  });

  it('persists { version, teams, order } to sixfold:teams', () => {
    const id = store().createTeam({ name: 'Saved', game: 'red-blue' });
    const saved = persisted();
    expect(saved.version).toBe(1);
    expect(saved.state.version).toBe(1);
    expect(Object.keys(saved.state.teams)).toEqual([id]);
    expect(saved.state.order).toEqual([id]);
    expect(saved.state).not.toHaveProperty('recovery');
  });

  it('bumps updatedAt on every mutation, and skips no-op mutations entirely', () => {
    vi.useFakeTimers({ now: new Date(FIXTURE_NOW) });
    const id = store().createTeam({ name: 'Team', game: 'scarlet-violet' });
    const created = store().teams[id]!;

    vi.setSystemTime(new Date('2026-12-10T09:00:00.000Z'));
    store().renameTeam(id, 'Renamed');
    expect(store().teams[id]!.updatedAt).toBe('2026-12-10T09:00:00.000Z');
    expect(store().teams[id]!.createdAt).toBe(created.createdAt);

    const before = store().teams[id];
    const steps = history().pastStates.length;
    store().renameTeam(id, 'Renamed');
    store().renameTeam(id, '   ');
    store().setGame(id, 'scarlet-violet');
    expect(store().teams[id]).toBe(before);
    expect(history().pastStates).toHaveLength(steps);
  });

  it('clamps names to the schema limit', () => {
    const id = store().createTeam({ name: 'x'.repeat(80), game: 'red-blue' });
    expect(store().teams[id]!.name).toHaveLength(MAX_TEAM_NAME_LENGTH);
  });

  it('adds members up to six and rejects the seventh and duplicate uids', () => {
    const id = store().createTeam({ name: 'Six', game: 'scarlet-violet' });
    for (let i = 0; i < 6; i++) {
      expect(store().addMember(id, member('garchomp', `m${i}`))).toBe(true);
    }
    expect(store().addMember(id, member('garchomp', 'm6'))).toBe(false);
    expect(store().teams[id]!.members).toHaveLength(6);

    const other = store().createTeam({ name: 'Dupes', game: 'scarlet-violet' });
    store().addMember(other, member('garchomp', 'same'));
    expect(store().addMember(other, member('garchomp', 'same'))).toBe(false);
  });

  it('updates, moves, removes and replaces members', () => {
    const id = store().createTeam({ name: 'Edit', game: 'scarlet-violet' });
    store().addMember(id, member('garchomp', 'a'));
    store().addMember(id, member('garchomp', 'b'));
    store().addMember(id, member('garchomp', 'c'));

    store().updateMember(id, 'b', { nickname: 'Chompy', level: 77 });
    expect(store().teams[id]!.members[1]).toMatchObject({
      uid: 'b',
      nickname: 'Chompy',
      level: 77,
    });

    store().moveMember(id, 0, 2);
    expect(store().teams[id]!.members.map((m) => m.uid)).toEqual(['b', 'c', 'a']);
    const unchanged = store().teams[id];
    store().moveMember(id, 0, 9);
    expect(store().teams[id]).toBe(unchanged);

    expect(store().removeMember(id, 'c')?.uid).toBe('c');
    expect(store().removeMember(id, 'nope')).toBeNull();
    expect(store().teams[id]!.members.map((m) => m.uid)).toEqual(['b', 'a']);

    const seven = Array.from({ length: 7 }, (_, i) => member('garchomp', `r${i}`));
    store().replaceMembers(id, seven);
    expect(store().teams[id]!.members).toHaveLength(6);
  });

  it('deletes a team and restores it in place with its original timestamps', () => {
    const a = store().createTeam({ name: 'A', game: 'red-blue' });
    const b = store().createTeam({ name: 'B', game: 'red-blue' });
    const c = store().createTeam({ name: 'C', game: 'red-blue' });
    const original = store().teams[b]!;

    const deleted = store().deleteTeam(b);
    expect(deleted).toEqual({ team: original, index: 1 });
    expect(store().teams[b]).toBeUndefined();
    expect(store().order).toEqual([c, a]);
    expect(store().deleteTeam(b)).toBeNull();

    store().restoreTeam(deleted!);
    expect(store().order).toEqual([c, b, a]);
    expect(store().teams[b]).toEqual(original);
  });

  it('duplicates with a new id, fresh member uids and a "copy" name, right after the source', () => {
    const id = store().createTeam({ name: 'Original', game: 'scarlet-violet' });
    store().addMember(id, member('garchomp', 'a'));
    const copyId = store().duplicateTeam(id)!;

    const copy = store().teams[copyId]!;
    expect(copy.name).toBe('Original copy');
    expect(copy.members[0]!.uid).not.toBe('a');
    expect(copy.members[0]!.pokemonId).toBe(store().teams[id]!.members[0]!.pokemonId);
    expect(store().order).toEqual([id, copyId]);
    expect(store().duplicateTeam('missing')).toBeNull();
  });

  it('imports a shared team as a new team', () => {
    const id = store().importTeam({
      name: '',
      game: 'scarlet-violet',
      members: [member('garchomp', 'shared')],
    });
    const team = store().teams[id]!;
    expect(team.name).toBe('Imported team');
    expect(team.members[0]!.uid).not.toBe('shared');
    expect(TeamSchema.safeParse(team).success).toBe(true);
  });

  it('undoes and redoes team changes, limited to teams and order', () => {
    const id = store().createTeam({ name: 'Undo me', game: 'red-blue' });
    store().renameTeam(id, 'Renamed');
    store().dismissRecovery();

    history().undo();
    expect(store().teams[id]!.name).toBe('Undo me');
    history().undo();
    expect(store().teams[id]).toBeUndefined();
    expect(store().order).toEqual([]);
    history().redo();
    history().redo();
    expect(store().teams[id]!.name).toBe('Renamed');
    expect(Object.keys(history().pastStates[0] ?? {}).sort()).toEqual(['order', 'teams']);
    // Undo/redo is persisted like any other change.
    expect(persisted().state.order).toEqual([id]);
  });

  it('keeps at most 50 undo steps', () => {
    const id = store().createTeam({ name: 'Busy', game: 'red-blue' });
    for (let i = 0; i < 60; i++) store().renameTeam(id, `Name ${i}`);
    expect(history().pastStates).toHaveLength(50);
  });

  it('is hydrated on load, so loaders can await it without hanging', async () => {
    await expect(whenTeamsHydrated()).resolves.toBeUndefined();
  });

  it('normalises members to DVs when switched to a Gen 1/2 game', () => {
    const rb = fixtureContext('red-blue').game;
    const id = store().createTeam({ name: 'Switch', game: 'scarlet-violet' });
    store().addMember(id, member('garchomp', 'a')); // IVs 31
    store().setGame(id, rb);
    const team = store().teams[id]!;
    expect(team.game).toBe('red-blue');
    expect(team.members[0]!.ivs).toEqual([15, 15, 15, 15, 15, 15]);
    expect(team.members[0]!.uid).toBe('a');

    // Switching back to a modern game keeps the values; a slug alone changes only the game.
    store().setGame(id, fixtureContext('scarlet-violet').game);
    expect(store().teams[id]!.members[0]!.ivs).toEqual([15, 15, 15, 15, 15, 15]);
    const other = store().createTeam({ name: 'Slug', game: 'scarlet-violet' });
    store().addMember(other, member('garchomp', 'b'));
    store().setGame(other, 'red-blue');
    expect(store().teams[other]!.members[0]!.ivs).toEqual([31, 31, 31, 31, 31, 31]);
  });

  it('normalises an imported team for its game when given one', () => {
    const rb = fixtureContext('red-blue').game;
    const shared = { name: 'Shared', game: 'red-blue', members: [member('garchomp', 's')] };
    const id = store().importTeam(shared, rb);
    expect(store().teams[id]!.members[0]!.ivs).toEqual([15, 15, 15, 15, 15, 15]);
    const plain = store().importTeam(shared);
    expect(store().teams[plain]!.members[0]!.ivs[0]).toBe(31);
  });

  it('keeps working in memory and shows one toast when saving fails', () => {
    const error = vi.spyOn(toast, 'error').mockImplementation(() => '');
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    const id = store().createTeam({ name: 'Unsaved', game: 'red-blue' });
    store().renameTeam(id, 'Still unsaved');
    expect(store().teams[id]!.name).toBe('Still unsaved');
    expect(localStorage.getItem(TEAMS_STORAGE_KEY)).not.toContain('Unsaved');
    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith(SAVE_FAILED_MESSAGE);
  });
});
