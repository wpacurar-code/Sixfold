import '@/app/zod-config';
import '@testing-library/jest-dom/vitest';

import { cleanup } from '@testing-library/react';
import { afterAll, afterEach } from 'vitest';

/**
 * Sonner removes a dismissed toast on a 200 ms timer. If a file's last test dismisses one, that
 * timer can fire after jsdom is torn down ("window is not defined"), which Vitest reports as an
 * unhandled error and fails the run. Let pending UI timers settle before the environment goes.
 */
const UI_TIMER_GRACE_MS = 250;

afterEach(() => {
  cleanup();
});

afterAll(async () => {
  await new Promise((resolve) => setTimeout(resolve, UI_TIMER_GRACE_MS));
});
