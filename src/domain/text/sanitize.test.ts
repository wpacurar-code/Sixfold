import { describe, expect, it } from 'vitest';

import { RESERVED_KEYS, sanitizeText, stripControlChars, truncateText } from './sanitize';

describe('stripControlChars / sanitizeText', () => {
  it('removes C0 controls, DEL and bidi overrides/isolates', () => {
    expect(stripControlChars('Z\nShiny: Yes\nA')).toBe('ZShiny: YesA');
    expect(stripControlChars('a\u0000b\u0007c\u007fd\tE\r')).toBe('abcdE');
    expect(stripControlChars('\u202eevil\u202c \u2066x\u2069')).toBe('evil x');
  });

  it('keeps ordinary text, spaces and non-Latin scripts untouched', () => {
    for (const text of ['Mr. Mime', 'Farfetch’d', 'Flabébé', 'ピカチュウ', 'Nidoran♀', ' a b ']) {
      expect(stripControlChars(text)).toBe(text);
    }
  });

  it('sanitizeText also trims', () => {
    expect(sanitizeText('  \u202eChompy\n ')).toBe('Chompy');
    expect(sanitizeText('\n\t')).toBe('');
  });
});

describe('truncateText', () => {
  it('leaves short text alone and cuts long text to the limit with an ellipsis', () => {
    expect(truncateText('short', 80)).toBe('short');
    const cut = truncateText('x'.repeat(500), 80);
    expect(cut).toHaveLength(80);
    expect(cut.endsWith('…')).toBe(true);
  });
});

describe('RESERVED_KEYS', () => {
  it('lists inherited object keys and prototype', () => {
    for (const key of ['__proto__', 'constructor', 'prototype', 'toString', 'hasOwnProperty']) {
      expect(RESERVED_KEYS.has(key)).toBe(true);
    }
    expect(RESERVED_KEYS.has('team-1')).toBe(false);
  });
});
