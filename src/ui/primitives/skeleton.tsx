import type { ComponentProps } from 'react';

import { cn } from '@/lib/cn';

/** Loading placeholder. Hidden from assistive tech: announce loading on the container instead. */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      aria-hidden
      className={cn(
        'animate-shimmer rounded-md bg-[linear-gradient(90deg,var(--surface-2)_25%,var(--surface-3)_50%,var(--surface-2)_75%)] bg-size-[200%_100%]',
        className,
      )}
      {...props}
    />
  );
}
