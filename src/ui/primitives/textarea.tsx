import type { ComponentProps } from 'react';

import { cn } from '@/lib/cn';

import { fieldBase } from './styles';

export function Textarea({ className, rows = 3, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      rows={rows}
      className={cn(fieldBase, 'field-sizing-content min-h-16 px-3 py-2', className)}
      {...props}
    />
  );
}
