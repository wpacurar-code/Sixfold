import { describe, expect, it } from 'vitest';

import {
  describeMultiplier,
  formatMultiplier,
  multiplierTone,
  romanGeneration,
  TONE_CLASS,
} from './format';

describe('formatMultiplier', () => {
  it.each([
    [4, '4×'],
    [2, '2×'],
    [1, ''],
    [0.5, '½'],
    [0.25, '¼'],
    [0.125, '⅛'],
    [0, '0'],
    [1.25, '1.25×'],
    [2.5, '2.5×'],
    [0.625, '0.63×'],
  ])('%s → %j', (x, text) => {
    expect(formatMultiplier(x)).toBe(text);
  });
});

describe('multiplierTone', () => {
  it.each([
    [0, 'immune'],
    [0.125, 'quarter'],
    [0.25, 'quarter'],
    [0.5, 'half'],
    [1, 'neutral'],
    [1.25, 'weak'],
    [2, 'weak'],
    [2.5, 'weak'],
    [4, 'double'],
    [5, 'double'],
  ] as const)('%s → %s', (x, tone) => {
    expect(multiplierTone(x)).toBe(tone);
  });

  it('maps every tone to eff-* token utilities', () => {
    for (const className of Object.values(TONE_CLASS)) {
      expect(className).toMatch(/^bg-eff-[a-z0-9]+ text-eff-[a-z0-9]+-fg$/);
    }
  });
});

describe('describeMultiplier', () => {
  it('spells out the multiplier and its meaning', () => {
    expect(describeMultiplier(4)).toBe('4× damage (double weak)');
    expect(describeMultiplier(0.5)).toBe('0.5× damage (resists)');
    expect(describeMultiplier(1)).toBe('1× damage (neutral)');
    expect(describeMultiplier(0)).toBe('immune (no damage)');
  });
});

describe('romanGeneration', () => {
  it('converts generations and falls back to digits', () => {
    expect(romanGeneration(1)).toBe('I');
    expect(romanGeneration(9)).toBe('IX');
    expect(romanGeneration(12)).toBe('12');
  });
});
