import {
  createRootRouteWithContext,
  Outlet,
  useRouterState,
  type ErrorComponentProps,
} from '@tanstack/react-router';
import { lazy, Suspense, useEffect } from 'react';

import { ErrorPanel } from '@/app/error-panel';
import { NotFoundPanel } from '@/app/not-found';
import type { RouterContext } from '@/app/router';
import { LazyCommandPalette } from '@/features/command-palette/lazy-command-palette';
import { AppShell } from '@/features/shell';
import { syncTeamsAcrossTabs, useStorageRecoveryNotice } from '@/features/teams';
import { UiProvider } from '@/ui';

// `import.meta.env.DEV` is statically false in production builds, so the import is dropped.
const Devtools = import.meta.env.DEV ? lazy(() => import('@/app/devtools')) : null;

/** Routes that render their own chrome (the design-system gallery). */
const BARE_ROUTES = new Set<string>(['/dev/ui']);

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  errorComponent: RootError,
  notFoundComponent: NotFoundPanel,
});

function RootLayout() {
  useStorageRecoveryNotice();
  useEffect(() => syncTeamsAcrossTabs(), []);
  const bare = useRouterState({
    select: (state) => state.matches.some((match) => BARE_ROUTES.has(match.routeId)),
  });

  return (
    <UiProvider>
      {bare ? (
        <Outlet />
      ) : (
        <AppShell>
          <Outlet />
        </AppShell>
      )}
      {/* Loads the palette on idle or on the first Ctrl+K; nothing heavy on the entry path. */}
      <LazyCommandPalette />
      {Devtools && (
        <Suspense fallback={null}>
          <Devtools />
        </Suspense>
      )}
    </UiProvider>
  );
}

/** Only reached when the root layout itself fails, so it brings its own providers. */
function RootError(props: ErrorComponentProps) {
  return (
    <UiProvider>
      <main className="flex min-h-dvh items-center">
        <ErrorPanel {...props} />
      </main>
    </UiProvider>
  );
}
