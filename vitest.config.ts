import { fileURLToPath, URL } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const alias = { '@': fileURLToPath(new URL('./src', import.meta.url)) };

export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: 'node',
          environment: 'node',
          include: ['src/domain/**/*.test.ts', 'src/data/**/*.test.ts', 'scripts/**/*.test.ts'],
        },
      },
      {
        plugins: [react()],
        resolve: { alias },
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: [
            'src/**/*.test.tsx',
            'src/app/**/*.test.ts',
            'src/features/**/*.test.ts',
            'src/ui/**/*.test.ts',
            'src/lib/**/*.test.ts',
          ],
          setupFiles: ['./src/test/setup.ts'],
          css: false,
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'html', 'lcov'],
      include: ['src/**/*.{ts,tsx}', 'scripts/etl/**/*.ts'],
      exclude: [
        'src/routeTree.gen.ts',
        'src/main.tsx',
        'src/test/**',
        '**/*.test.{ts,tsx}',
        '**/__fixtures__/**',
        'src/routes/_dev.*',
      ],
    },
  },
});
