import { describe, expect, it } from 'vitest';

import type { ParsedMember } from '@/domain';
import { svTeam } from '@/test/fixtures/teams';

import { planImport, roomFor } from './merge';

const team = svTeam().members;
const parsed: ParsedMember[] = team.map(({ uid: _uid, ...rest }) => rest);
let counter = 0;
const uid = () => `new-${++counter}`;

describe('planImport', () => {
  it('replaces the team with fresh uids', () => {
    counter = 0;
    const plan = planImport(team.slice(0, 2), parsed.slice(0, 3), 'replace', uid);
    expect(plan.members.map((m) => m.uid)).toEqual(['new-1', 'new-2', 'new-3']);
    expect(plan.members[0]?.pokemonId).toBe(team[0]?.pokemonId);
    expect(plan).toMatchObject({ imported: 3, dropped: 0 });
  });

  it('adds while there is room and reports what did not fit', () => {
    counter = 0;
    const plan = planImport(team.slice(0, 4), parsed, 'add', uid);
    expect(plan.members).toHaveLength(6);
    expect(plan.members.slice(0, 4)).toEqual(team.slice(0, 4));
    expect(plan).toMatchObject({ imported: 2, dropped: 4 });
  });

  it('imports nothing into a full team in add mode', () => {
    const plan = planImport(team, parsed.slice(0, 1), 'add', uid);
    expect(plan.members).toEqual(team);
    expect(plan).toMatchObject({ imported: 0, dropped: 1 });
  });

  it('defaults to random UUIDs', () => {
    const plan = planImport([], parsed.slice(0, 2), 'replace');
    const [a, b] = plan.members;
    expect(a?.uid).toMatch(/^[0-9a-f-]{36}$/);
    expect(a?.uid).not.toBe(b?.uid);
  });
});

describe('roomFor', () => {
  it('counts free slots', () => {
    expect(roomFor([])).toBe(6);
    expect(roomFor(team.slice(0, 4))).toBe(2);
    expect(roomFor(team)).toBe(0);
  });
});
