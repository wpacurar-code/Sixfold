import { Link } from '@tanstack/react-router';
import { CompassIcon } from 'lucide-react';

import { Button, EmptyState } from '@/ui';

export function NotFoundPanel() {
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-16">
      <EmptyState
        icon={<CompassIcon aria-hidden />}
        title="There's nothing at this address"
        description="The link may be mistyped, or the page has moved. Your teams are one click away."
        action={
          <Button asChild variant="primary">
            <Link to="/">Go to your teams</Link>
          </Button>
        }
      />
    </div>
  );
}
