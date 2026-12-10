import type { ComponentProps } from 'react';
import { Slot } from 'radix-ui';

import { cn } from '@/lib/cn';

export type SectionLabelProps = ComponentProps<'div'> & {
  /** Render the child element (e.g. an `<h2>`) with the label style. */
  asChild?: boolean;
};

/** 11px uppercase label with wide tracking, used above sections and field groups. */
export function SectionLabel({ asChild = false, className, ...props }: SectionLabelProps) {
  const Comp = asChild ? Slot.Root : 'div';
  return <Comp className={cn('section-label', className)} {...props} />;
}
