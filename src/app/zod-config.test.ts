import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import './zod-config';

describe('zod config (SEC-14)', () => {
  it('runs Zod without its eval-based JIT (no `new Function` probe under a strict CSP)', () => {
    expect(z.config().jitless).toBe(true);
    const schema = z.object({ a: z.string(), b: z.object({ c: z.int() }) });
    expect(schema.parse({ a: 'x', b: { c: 1 } })).toEqual({ a: 'x', b: { c: 1 } });
  });
});
