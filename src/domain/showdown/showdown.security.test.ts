import { describe, expect, it } from 'vitest';

import { fixtureContext, fixtureMove } from '@/test/fixtures/data';
import { memberOf } from '@/test/fixtures/teams';

import { MAX_PASTE_LENGTH, parseShowdown, serializeShowdown } from './showdown';

const sv = fixtureContext('scarlet-violet');

const timed = <T>(run: () => T): { value: T; ms: number } => {
  const started = performance.now();
  const value = run();
  return { value, ms: performance.now() - started };
};

/** Six sets with every line Showdown can write, a 24-char nickname and the longest names. */
const FULL_SET = `Abcdefghijklmnopqrstuvwx (Garchomp) (F) @ Choice Scarf
Ability: Rough Skin
Level: 50
Shiny: Yes
Tera Type: Steel
EVs: 252 HP / 252 Atk / 252 Def / 252 SpA / 252 SpD / 252 Spe
Jolly Nature
IVs: 0 HP / 0 Atk / 0 Def / 0 SpA / 0 SpD / 0 Spe
- Earthquake
- Outrage
- Hidden Power [Fire]
- Swords Dance`;

describe('parseShowdown input bounds (SEC-02)', () => {
  it('parses unbalanced brackets in linear time', () => {
    const { ms } = timed(() => parseShowdown(`Garchomp\n- ${'['.repeat(100_000)}`, sv));
    expect(ms).toBeLessThan(100);
    const capped = timed(() => parseShowdown(`Garchomp\n- ${'['.repeat(MAX_PASTE_LENGTH)}`, sv));
    expect(capped.ms).toBeLessThan(100);
  });

  it('keeps reading bracketed move types', () => {
    const { members } = parseShowdown('Garchomp\n- Hidden Power [Fire]\n- Earthquake', sv);
    expect(members[0]?.moves.filter((m) => m !== null)).toHaveLength(2);
  });

  it('fits six full sets with ample headroom', () => {
    const six = Array.from({ length: 6 }, () => FULL_SET).join('\n\n');
    expect(six.length * 5).toBeLessThan(MAX_PASTE_LENGTH);
    const { members, warnings } = parseShowdown(six, sv);
    expect(members).toHaveLength(6);
    expect(warnings.some((w) => w.includes('characters; the rest was ignored'))).toBe(false);
  });

  it('ignores text past the cap and says so', () => {
    const filler = `${'x'.repeat(MAX_PASTE_LENGTH)}\n\n`;
    const { members, warnings } = parseShowdown(`${filler}Garchomp\n- Earthquake`, sv);
    expect(members).toHaveLength(0);
    expect(warnings[0]).toMatch(/longer than 20,000 characters; the rest was ignored/);
    const kept = parseShowdown(`Garchomp\n- Earthquake\n\n${filler}`, sv);
    expect(kept.members).toHaveLength(1);
  });
});

describe('Showdown nickname hygiene (SEC-10)', () => {
  it('strips control and bidi characters from imported nicknames', () => {
    const { members } = parseShowdown('\u202eChomp\u0007y (Garchomp)\n- Earthquake', sv);
    expect(members[0]?.nickname).toBe('Chompy');
  });

  it('never lets a stored nickname inject export lines', () => {
    const member = {
      ...memberOf('garchomp', 'scarlet-violet', { uid: 'a' }),
      nickname: 'Z\nShiny: Yes\nA',
      moves: [fixtureMove('earthquake').id, null, null, null] as [number, null, null, null],
    };
    const text = serializeShowdown([member], sv.data, sv);
    expect(text.split('\n')[0]).toBe('ZShiny: YesA (Garchomp)');
    expect(text).not.toMatch(/^Shiny: Yes$/m);
  });
});
