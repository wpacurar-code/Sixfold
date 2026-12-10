import { ChevronRightIcon, CircleAlertIcon } from 'lucide-react';

import type { Issue } from '@/domain';

import { sectionForField, type EditorSectionId } from './editor-model';

export interface ValidationSummaryProps {
  readonly issues: readonly Issue[];
  readonly onJump: (section: EditorSectionId) => void;
}

/** Errors at the top of the editor; each entry jumps to the section that fixes it. */
export function ValidationSummary({ issues, onJump }: ValidationSummaryProps) {
  const errors = issues.filter((issue) => issue.severity === 'error');
  if (errors.length === 0) return null;
  const count = errors.length === 1 ? '1 problem' : `${errors.length} problems`;

  return (
    <section
      aria-label="Problems"
      className="flex flex-col gap-2 rounded-lg border border-danger/40 bg-danger-soft p-3"
    >
      <h3 className="flex items-center gap-2 text-sm font-semibold text-danger">
        <CircleAlertIcon aria-hidden className="size-4" />
        {count} to fix
      </h3>
      <ul className="flex flex-col">
        {errors.map((issue) => (
          <li key={`${issue.code}-${String(issue.index ?? '')}`}>
            <button
              type="button"
              onClick={() => {
                onJump(sectionForField(issue.field));
              }}
              className="group flex w-full cursor-pointer items-center gap-2 rounded-sm px-1 py-1 text-left text-sm text-fg hover:bg-surface/60"
            >
              <span className="flex-1">{issue.message}</span>
              <ChevronRightIcon
                aria-hidden
                className="size-4 shrink-0 text-muted transition-transform duration-120 group-hover:translate-x-0.5"
              />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
