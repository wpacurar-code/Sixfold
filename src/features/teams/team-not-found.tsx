import { Link } from '@tanstack/react-router';
import { SearchXIcon } from 'lucide-react';

import { Button, EmptyState } from '@/ui';

/** Shown when `/teams/$teamId` names a team this browser doesn't have. */
export function TeamNotFound() {
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-16">
      <EmptyState
        icon={<SearchXIcon aria-hidden />}
        title="This team isn't saved here"
        description="It may have been deleted, or the link came from another browser. Teams live in the browser they were made in; use a share link to move one."
        action={
          <Button asChild variant="primary">
            <Link to="/">Back to your teams</Link>
          </Button>
        }
      />
    </div>
  );
}
