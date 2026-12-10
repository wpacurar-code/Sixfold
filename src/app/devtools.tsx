/**
 * Development-only tooling. Loaded with a dynamic import behind `import.meta.env.DEV` from the
 * root route, so neither devtools package reaches the production bundle.
 */
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools';

export default function Devtools() {
  return (
    <>
      <ReactQueryDevtools buttonPosition="bottom-left" />
      <TanStackRouterDevtools position="bottom-right" />
    </>
  );
}
