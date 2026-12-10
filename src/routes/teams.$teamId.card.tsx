import { createFileRoute } from '@tanstack/react-router';

import { CardPage } from '@/features/team-card';

export const Route = createFileRoute('/teams/$teamId/card')({
  component: CardPage,
});
