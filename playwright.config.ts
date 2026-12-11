import { defineConfig, devices } from '@playwright/test';

/**
 * E2E runs against a production build served by `vite preview`.
 *
 * The build goes to its own `dist-e2e/` directory (not `dist/`) on its own port, so e2e runs
 * never race with a concurrent `npm run build` / `npm run preview`. `--bypass-lock` is needed
 * because Vite refuses to start while another build of the same project is running, even
 * into a different outDir. Set `E2E_SKIP_BUILD=1` to serve an existing `dist-e2e/` as is.
 */
const PORT = Number(process.env.E2E_PORT ?? 4174);
const OUT_DIR = 'dist-e2e';
const isCI = Boolean(process.env.CI);
const skipBuild = Boolean(process.env.E2E_SKIP_BUILD);

const build = `npx vite build --outDir ${OUT_DIR} --emptyOutDir --bypass-lock --logLevel warn`;
const preview = `npx vite preview --outDir ${OUT_DIR} --port ${String(PORT)} --strictPort`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  ...(isCI ? { workers: 2 } : {}),
  reporter: isCI
    ? [['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${String(PORT)}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, grepInvert: /@visual|@mobile/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, grep: /@mobile/ },
  ],
  webServer: {
    command: skipBuild ? preview : `${build} && ${preview}`,
    url: `http://localhost:${String(PORT)}`,
    reuseExistingServer: !isCI,
    timeout: 180_000,
  },
});
