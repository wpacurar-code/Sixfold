import { fileURLToPath, URL } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/**
 * The CSP `<meta>` in index.html is written for the production build. The dev server injects an
 * inline React Refresh preamble that its script hash cannot allow, so drop the meta tag in dev
 * only. `vite build` and `vite preview` (and so the e2e suite) keep it.
 */
function devWithoutCspMeta(): Plugin {
  return {
    name: 'sixfold:dev-without-csp-meta',
    apply: 'serve',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replace(/<meta\s+http-equiv="Content-Security-Policy"[^>]*>\s*/i, ''),
    },
  };
}

export default defineConfig({
  plugins: [
    devWithoutCspMeta(),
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
    // Maps are still written (for local debugging and error triage) but the bundles carry no
    // `sourceMappingURL`, and CI keeps `*.map` out of the uploaded artifact. Don't deploy them.
    sourcemap: 'hidden',
    rolldownOptions: {
      treeshake: {
        // Our own modules have no import-time side effects (only `main.tsx` does, and CSS
        // imports, which this rule doesn't match). Saying so lets the bundler skip the modules a
        // barrel (`@/ui`, `@/domain`, `@/features/*`) re-exports but the importer doesn't use,
        // so a barrel import no longer drags a whole feature into the entry chunk.
        // `src/app/zod-config.ts` is the exception: it exists for its side effect (global Zod
        // config, which keeps Zod's `new Function` probe from tripping the CSP) and would be
        // dropped as an unused import otherwise.
        moduleSideEffects: [
          {
            test: /[\\/]src[\\/](app|data|domain|features|lib|ui)[\\/](?!zod-config\.ts$).*\.tsx?$/,
            sideEffects: false,
          },
        ],
      },
    },
  },
});
