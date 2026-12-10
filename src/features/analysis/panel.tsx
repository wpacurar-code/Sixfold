import { useId, type ReactNode } from 'react';

import { cn } from '@/lib/cn';
import { SectionLabel } from '@/ui';

export interface PanelProps {
  /** Small uppercase label above the title. */
  label: string;
  title: ReactNode;
  description?: ReactNode;
  /** Controls aligned to the header's right edge. */
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** A titled analysis section on a raised surface; labelled by its heading. */
export function Panel({ label, title, description, actions, children, className }: PanelProps) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'flex min-w-0 flex-col gap-4 rounded-lg border border-subtle bg-surface p-4 shadow-raised md:p-5',
        className,
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <SectionLabel>{label}</SectionLabel>
          <h2 id={headingId} className="mt-0.5 text-md font-semibold text-fg">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      {children}
    </section>
  );
}
