import { createFileRoute, notFound } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';

/**
 * `/dev/ui`: the design-system gallery, development only. `import.meta.env.DEV` is statically
 * false in production builds, so the gallery module is never bundled and the route is a 404.
 */
const UiGallery = import.meta.env.DEV ? lazy(() => import('@/app/ui-gallery')) : null;

export const Route = createFileRoute('/dev/ui')({
  beforeLoad: () => {
    // Router control flow: `notFound()` is designed to be thrown.
    // eslint-disable-next-line @typescript-eslint/only-throw-error
    if (!import.meta.env.DEV) throw notFound();
  },
  component: DevUiPage,
});

function DevUiPage() {
  if (!UiGallery) return null;
  return (
    <Suspense fallback={null}>
      <UiGallery />
    </Suspense>
  );
}
