import fc from 'fast-check';
import LZString from 'lz-string';
import { describe, expect, it } from 'vitest';

import { memberArb } from '@/test/fixtures/arbitraries';
import { rbTeam, svTeam } from '@/test/fixtures/teams';

import type { Team } from '@/domain/team/model';

import { decodeShare, encodeShare, type SharedTeam } from './codec';

const shared = (team: Team): SharedTeam => ({
  name: team.name,
  game: team.game,
  members: team.members,
});
const withPositionalUids = (team: SharedTeam): SharedTeam => ({
  ...team,
  members: team.members.map((m, i) => ({ ...m, uid: `m${i}` })),
});
const raw = (value: unknown) =>
  `v1.${LZString.compressToEncodedURIComponent(JSON.stringify(value))}`;

describe('encodeShare / decodeShare', () => {
  it('round-trips fixture teams, regenerating uids', () => {
    for (const team of [svTeam(), rbTeam()]) {
      const encoded = encodeShare(shared(team));
      expect(encoded.startsWith('v1.')).toBe(true);
      expect(encoded).toMatch(/^[A-Za-z0-9+\-$.]+$/);
      expect(decodeShare(encoded)).toEqual({ ok: true, value: withPositionalUids(shared(team)) });
    }
  });

  it('is deterministic and compact', () => {
    const team = shared(svTeam());
    expect(encodeShare(team)).toBe(encodeShare(team));
    expect(encodeShare(team).length).toBeLessThan(600);
  });

  it('round-trips arbitrary teams', () => {
    const teamArb = fc.record({
      name: fc.string({ minLength: 1, maxLength: 48 }),
      game: fc.constantFrom('scarlet-violet', 'red-blue'),
      members: fc.array(memberArb('scarlet-violet'), { maxLength: 6 }),
    });
    fc.assert(
      fc.property(teamArb, (team) => {
        expect(decodeShare(encodeShare(team))).toEqual({
          ok: true,
          value: withPositionalUids(team),
        });
      }),
      { numRuns: 100 },
    );
  });

  it('encodes optional fields compactly', () => {
    const [member] = svTeam().members;
    if (!member) throw new Error('fixture');
    const plain = {
      ...member,
      nickname: null,
      gender: null,
      nature: null,
      teraType: null,
      itemId: null,
      abilityId: null,
    };
    const decoded = decodeShare(
      encodeShare({
        name: 'X',
        game: 'scarlet-violet',
        members: [plain, { ...plain, gender: 'M', teraType: 'stellar', battleFormId: 10034 }],
      }),
    );
    expect(
      decoded.ok && decoded.value.members.map((m) => [m.gender, m.teraType, m.battleFormId]),
    ).toEqual([
      [null, null, null],
      ['M', 'stellar', 10034],
    ]);
  });
});

describe('decodeShare errors', () => {
  it.each([
    ['', 'Missing version prefix.'],
    ['hello', 'Missing version prefix.'],
    ['v1.', 'Could not decompress the payload.'],
    ['v1.!!!!', 'Could not decompress the payload.'],
    [raw({ not: 'a team' }), 'Unexpected payload shape.'],
    [raw(['Team', 'scarlet-violet', [[445]]]), 'Unexpected payload shape.'],
    [
      `v1.${LZString.compressToEncodedURIComponent('{not json')}`,
      'Could not decompress the payload.',
    ],
  ])('%j → malformed', (payload, detail) => {
    expect(decodeShare(payload)).toEqual({ ok: false, error: { kind: 'malformed', detail } });
  });

  it('rejects other versions', () => {
    expect(decodeShare('v2.abc')).toEqual({
      ok: false,
      error: { kind: 'unsupported-version', version: 'v2' },
    });
  });

  it('validates the decoded team against the model', () => {
    const member = [
      445,
      0,
      101,
      0,
      0,
      0,
      0,
      -1,
      [0, 0, 0, 0, 0, 0],
      [31, 31, 31, 31, 31, 31],
      [0, 0, 0, 0],
      -1,
      0,
    ];
    const result = decodeShare(raw(['Team', 'scarlet-violet', [member]]));
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toMatchObject({
      kind: 'malformed',
      detail: expect.stringContaining('members.0.level'),
    });
    const sevenValid = decodeShare(
      raw([
        'Team',
        'scarlet-violet',
        Array.from({ length: 7 }, () => member.map((v, i) => (i === 2 ? 50 : v))),
      ]),
    );
    expect(!sevenValid.ok && sevenValid.error.kind).toBe('malformed');
    expect(decodeShare(raw(['', 'scarlet-violet', []]))).toMatchObject({ ok: false });
  });

  it('never throws on arbitrary input', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.string(),
          fc.string().map((s) => `v1.${s}`),
        ),
        (payload) => {
          expect(() => decodeShare(payload)).not.toThrow();
        },
      ),
      { numRuns: 500 },
    );
    fc.assert(
      fc.property(fc.jsonValue(), (value) => {
        expect(decodeShare(raw(value)).ok).toBe(false);
      }),
    );
  });
});
