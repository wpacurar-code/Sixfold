import { describe, expect, it } from 'vitest';

import { BuildSearchSchema } from './search-schema';

describe('BuildSearchSchema bounds (SEC-21)', () => {
  it('drops an oversized dex list but keeps normal ones', () => {
    expect(BuildSearchSchema.parse({ dex: ['paldea', 'kitakami'] }).dex).toEqual([
      'paldea',
      'kitakami',
    ]);
    const many = Array.from({ length: 21 }, (_, i) => `dex-${String(i)}`);
    expect(BuildSearchSchema.parse({ dex: many }).dex).toBeUndefined();
    expect(BuildSearchSchema.parse({ dex: ['x'.repeat(65)] }).dex).toBeUndefined();
  });

  it('drops an oversized edit uid but keeps a uuid', () => {
    const uid = crypto.randomUUID();
    expect(BuildSearchSchema.parse({ edit: uid }).edit).toBe(uid);
    expect(BuildSearchSchema.parse({ edit: 'x'.repeat(65) }).edit).toBeUndefined();
  });
});
