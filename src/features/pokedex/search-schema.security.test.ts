import { describe, expect, it } from 'vitest';

import { BuildSearchSchema } from './search-schema';

describe('BuildSearchSchema bounds (SEC-21)', () => {
  it('drops an oversized edit uid but keeps a uuid', () => {
    const uid = crypto.randomUUID();
    expect(BuildSearchSchema.parse({ edit: uid }).edit).toBe(uid);
    expect(BuildSearchSchema.parse({ edit: 'x'.repeat(65) }).edit).toBeUndefined();
  });
});
