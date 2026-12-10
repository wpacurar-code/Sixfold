import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/teams/$teamId/card')({
  component: Placeholder,
});

function Placeholder() {
  return <h2>card</h2>;
}
