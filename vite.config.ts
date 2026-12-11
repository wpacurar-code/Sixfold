import { fileURLToPath, URL } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    // Must run before the React plugin so generated routes are transformed.
    tanstackRouter({
      target: 'react',
      autoCodeSplitting: true,
      codeSplittingOptions: {
        // Split `pendingComponent` too, so route skeletons (and what they import) stay out of
        // the entry. The router loads a split pending component alongside the route and only
        // shows pending UI once it has arrived. The small secondary components share one chunk
        // per route rather than one each.
        defaultBehavior: [
          ['component'],
          ['pendingComponent', 'errorComponent', 'notFoundComponent'],
        ],
      },
    }),
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2023',
    sourcemap: true,
    rolldownOptions: {
      treeshake: {
        // Our own modules have no import-time side effects (only `main.tsx` does, and CSS
        // imports, which this rule doesn't match). Saying so lets the bundler skip the modules a
        // barrel (`@/ui`, `@/domain`, `@/features/*`) re-exports but the importer doesn't use,
        // so a barrel import no longer drags a whole feature into the entry chunk.
        moduleSideEffects: [
          {
            test: /[\\/]src[\\/](app|data|domain|features|lib|ui)[\\/].*\.tsx?$/,
            sideEffects: false,
          },
        ],
      },
    },
  },
});
