import type { ComponentProps } from 'react';
import { ToggleGroup as ToggleGroupPrimitive } from 'radix-ui';

import { cn } from '@/lib/cn';

export function ToggleGroup({
  className,
  ...props
}: ComponentProps<typeof ToggleGroupPrimitive.Root>) {
  return (
    <ToggleGroupPrimitive.Root
      className={cn('inline-flex flex-wrap items-center gap-1', className)}
      {...props}
    />
  );
}

export function ToggleGroupItem({
  className,
  ...props
}: ComponentProps<typeof ToggleGroupPrimitive.Item>) {
  return (
    <ToggleGroupPrimitive.Item
      className={cn(
        'inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-transparent px-2.5 text-sm font-medium text-muted transition-colors duration-120 ease-standard hover:bg-surface-2 hover:text-fg disabled:pointer-events-none disabled:opacity-50 data-[state=on]:border-strong data-[state=on]:bg-surface data-[state=on]:text-fg data-[state=on]:shadow-raised [&_svg]:size-4',
        className,
      )}
      {...props}
    />
  );
}
