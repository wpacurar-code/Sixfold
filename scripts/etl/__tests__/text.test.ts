import { describe, expect, it } from 'vitest';

import { cleanProse, normalizeWhitespace, toSlug } from '../text.ts';

describe('normalizeWhitespace', () => {
  it('collapses newlines, form feeds and runs of spaces', () => {
    expect(normalizeWhitespace('  When several\nof these\fgather,   storms. ')).toBe(
      'When several of these gather, storms.',
    );
  });

  it('joins words split by a soft hyphen at a line break', () => {
    expect(normalizeWhitespace('adds to its sun­\nlight strength')).toBe(
      'adds to its sunlight strength',
    );
  });
});

describe('cleanProse', () => {
  it('returns an empty string for missing prose', () => {
    expect(cleanProse(null)).toBe('');
  });

  it('substitutes $effect_chance', () => {
    expect(cleanProse('Has a $effect_chance% chance to burn.', 10)).toBe(
      'Has a 10% chance to burn.',
    );
  });

  it('leaves $effect_chance untouched when the move has no chance', () => {
    expect(cleanProse('Has a $effect_chance% chance.')).toBe('Has a $effect_chance% chance.');
  });

  it('strips link markup, using the label or the title-cased target', () => {
    expect(
      cleanProse('Summons [rain]{mechanic:rain}; hits []{type:fire} and []{move:hidden-power}.'),
    ).toBe('Summons rain; hits Fire and Hidden Power.');
  });
});

describe('toSlug', () => {
  it('collapses double hyphens used as variant separators', () => {
    expect(toSlug('breakneck-blitz--physical')).toBe('breakneck-blitz-physical');
    expect(toSlug('plain-slug')).toBe('plain-slug');
  });
});
