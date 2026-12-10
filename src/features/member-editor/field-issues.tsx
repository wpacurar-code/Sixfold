import { CircleAlertIcon, TriangleAlertIcon } from 'lucide-react';

import type { Issue } from '@/domain';
import { cn } from '@/lib/cn';

export interface FieldIssuesProps {
  readonly issues: readonly Issue[];
  /** Referenced by the field's `aria-describedby`. */
  readonly id?: string;
  readonly className?: string;
}

/** Inline validation messages under a field: an icon and wording, never colour alone. */
export function FieldIssues({ issues, id, className }: FieldIssuesProps) {
  if (issues.length === 0) return null;
  return (
    <ul id={id} className={cn('flex flex-col gap-1', className)}>
      {issues.map((issue) => {
        const Icon = issue.severity === 'error' ? CircleAlertIcon : TriangleAlertIcon;
        return (
          <li
            key={`${issue.code}-${String(issue.index ?? '')}`}
            className={cn(
              'flex items-start gap-1.5 text-xs',
              issue.severity === 'error' ? 'text-danger' : 'text-warning',
            )}
          >
            <Icon aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            <span>
              <span className="sr-only">
                {issue.severity === 'error' ? 'Error: ' : 'Warning: '}
              </span>
              {issue.message}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
