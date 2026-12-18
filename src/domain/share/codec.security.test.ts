import fc from 'fast-check';
import LZString from 'lz-string';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { svTeam } from '@/test/fixtures/teams';

import {
  decodeShare,
  encodeShare,
  MAX_ERROR_DETAIL_LENGTH,
  MAX_SHARE_JSON_LENGTH,
  MAX_SHARE_PAYLOAD_LENGTH,
  type SharedTeam,
} from './codec';

const raw = (value: unknown) =>
  `v1.${LZString.compressToEncodedURIComponent(JSON.stringify(value))}`;

const base = (): SharedTeam => {
  const { name, game, members } = svTeam();
  return { name, game, members };
};

/** A wire member tuple with every field at its widest legal value. */
const wideMember = (nickname: string) => [
  10277,
  nickname,
  100,
  2,
  1,
  310,
  2280,
  24,
  [252, 252, 252, 252, 252, 252],
  [31, 31, 31, 31, 31, 31],
  [919, 918, 917, 916],
  18,
  10277,
];
const cjk = (length: number, seed: number) =>
  Array.from({ length }, (_, i) =>
    String.fromCodePoint(0x4e00 + ((seed * 7919 + i * 104729) % 20000)),
  ).join('');

const expectMalformed = (payload: string) => {
  const result = decodeShare(payload);
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.error.kind).toBe('malformed');
  return result;
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('decodeShare size caps (SEC-01)', () => {
  it('fits a maximal real team well inside the payload cap', () => {
    // Worst case for lz-string: 48-char name and six 24-char nicknames of incompressible CJK.
    const wire = [
      cjk(48, 1),
      'brilliant-diamond-shining-pearl',
      [1, 2, 3, 4, 5, 6].map((s) => wideMember(cjk(24, s))),
    ];
    const body = raw(wire).slice(3);
    expect(body.length).toBeLessThan(MAX_SHARE_PAYLOAD_LENGTH / 4);
    expect(encodeShare(base()).length).toBeLessThan(MAX_SHARE_PAYLOAD_LENGTH / 8);
  });

  it('rejects an oversized body before decompressing it', () => {
    const spy = vi.spyOn(LZString, 'decompressFromEncodedURIComponent');
    const result = expectMalformed(`v1.${'A'.repeat(MAX_SHARE_PAYLOAD_LENGTH + 1)}`);
    expect(spy).not.toHaveBeenCalled();
    if (!result.ok && result.error.kind === 'malformed') {
      expect(result.error.detail).toMatch(/too long/);
    }
  });

  it('rejects a small payload that inflates past the JSON cap', () => {
    // ~1 MB of JSON from a body of a few KB (lz-string grows quadratically on repetition).
    const bomb = raw(['a'.repeat(1_000_000), 'national', []]);
    expect(bomb.length).toBeLessThan(MAX_SHARE_PAYLOAD_LENGTH);
    const started = performance.now();
    expectMalformed(bomb);
    expect(performance.now() - started).toBeLessThan(500);
    expect(MAX_SHARE_JSON_LENGTH).toBeLessThan(1_000_000);
  });

  it('rejects more than six members, an over-long name and a non-slug game', () => {
    const six = encodeShare(base());
    expect(decodeShare(six).ok).toBe(true);
    const members = base().members.map(() => wideMember('Chompy'));
    const seven = [...members, ...members].slice(0, 7);
    expectMalformed(raw(['Team', 'scarlet-violet', seven]));
    expectMalformed(raw(['x'.repeat(49), 'scarlet-violet', []]));
    expectMalformed(raw(['Team', 'x'.repeat(65), []]));
    expectMalformed(raw(['Team', 'Scarlet <b>', []]));
  });

  it('rejects 200k members quickly', () => {
    const payload = raw(['Team', 'national', Array.from({ length: 200_000 }, () => 0)]);
    const started = performance.now();
    expectMalformed(payload);
    expect(performance.now() - started).toBeLessThan(200);
  });

  it('never throws and stays fast on arbitrary input up to 200 KB', () => {
    const body = fc.oneof(
      fc.string({ maxLength: 2_000 }),
      fc.string({
        unit: fc.constantFrom('A', 'B', 'c', '0', '9', '+', '-', '$'),
        maxLength: 200_000,
      }),
      fc.integer({ min: 0, max: 200_000 }).map((n) => 'A'.repeat(n)),
    );
    fc.assert(
      fc.property(fc.constantFrom('', 'v1.', 'v2.', 'v1'), body, (prefix, rest) => {
        const started = performance.now();
        const result = decodeShare(prefix + rest);
        expect(performance.now() - started).toBeLessThan(250);
        expect(typeof result.ok).toBe('boolean');
      }),
      { numRuns: 60 },
    );
  });
});

describe('decodeShare text hygiene (SEC-09, SEC-10)', () => {
  it('strips control characters from the team name and nicknames', () => {
    const team = base();
    const first = team.members[0];
    if (!first) throw new Error('fixture team is empty');
    const tampered: SharedTeam = {
      ...team,
      name: '\u202eTeam\n',
      members: [{ ...first, nickname: 'Z\nShiny: Yes\nA' }],
    };
    const result = decodeShare(encodeShare(tampered));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.name).toBe('Team');
      expect(result.value.members[0]?.nickname).toBe('ZShiny: YesA');
    }
  });

  it('caps echoed error details', () => {
    const team = base();
    const first = team.members[0];
    if (!first) throw new Error('fixture team is empty');
    // An invalid member field produces a Zod issue message in the detail.
    const result = expectMalformed(raw(['Team', 'national', [wideMember('x'.repeat(5_000))]]));
    if (!result.ok && result.error.kind === 'malformed') {
      expect(result.error.detail.length).toBeLessThanOrEqual(MAX_ERROR_DETAIL_LENGTH);
    }
    const version = decodeShare(`v${'9'.repeat(5_000)}.abc`);
    if (!version.ok && version.error.kind === 'unsupported-version') {
      expect(version.error.version.length).toBeLessThanOrEqual(16);
    } else {
      throw new Error('expected unsupported-version');
    }
  });
});
