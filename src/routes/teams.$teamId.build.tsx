import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/teams/$teamId/build')({
  component: Placeholder,
});

function Placeholder() {
  return <h2>build</h2>;
}
