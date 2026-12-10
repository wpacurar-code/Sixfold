import { createFileRoute } from '@tanstack/react-router';

import { AnalysisPage } from '@/features/analysis';

export const Route = createFileRoute('/teams/$teamId/analysis')({
  component: AnalysisPage,
});
