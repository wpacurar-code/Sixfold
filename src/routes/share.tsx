import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/share')({
  component: SharePage,
});

function SharePage() {
  return <h1>Shared team</h1>;
}
