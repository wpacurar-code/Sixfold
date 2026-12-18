/**
 * Global Zod settings. Imported first by `main.tsx`, before any module creates a schema.
 *
 * `jitless`: Zod 4 otherwise probes `new Function('')` to decide whether to compile object
 * parsers. Under a strict CSP (no `'unsafe-eval'`) that probe is reported as a violation, and the
 * JIT gains little for our small payloads.
 */
import { z } from 'zod';

z.config({ jitless: true });
