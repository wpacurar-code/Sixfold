import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/teams/$teamId/analysis')({
  component: Placeholder,
});

function Placeholder() {
  return <h2>analysis</h2>;
}
