import { createFileRoute, redirect } from '@tanstack/react-router';

/** `/teams/$teamId` opens the builder. */
export const Route = createFileRoute('/teams/$teamId/')({
  beforeLoad: ({ params }) => {
    // Router control flow: `redirect()` is designed to be thrown.
    // eslint-disable-next-line @typescript-eslint/only-throw-error
    throw redirect({ to: '/teams/$teamId/build', params, replace: true });
  },
});
