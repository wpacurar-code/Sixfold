import { describe, expect, it } from 'vitest';

import { STAT_KEYS, TYPE_SLUGS, TypesSchema, ManifestSchema } from './schema';

describe('data schema vocabularies', () => {
  it('lists each of the 18 battle types exactly once', () => {
    expect(new Set(TYPE_SLUGS).size).toBe(18);
  });

  it('orders stats hp → spe', () => {
    expect(STAT_KEYS).toEqual(['hp', 'atk', 'def', 'spa', 'spd', 'spe']);
  });

  it('accepts one or two types only', () => {
    expect(TypesSchema.safeParse(['fire']).success).toBe(true);
    expect(TypesSchema.safeParse(['fire', 'flying']).success).toBe(true);
    expect(TypesSchema.safeParse([]).success).toBe(false);
    expect(TypesSchema.safeParse(['fire', 'flying', 'dragon']).success).toBe(false);
  });

  it('rejects a manifest with an unknown schema version', () => {
    const result = ManifestSchema.safeParse({ schemaVersion: 999 });
    expect(result.success).toBe(false);
  });
});
