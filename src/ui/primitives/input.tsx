import type { ComponentProps } from 'react';

import { cn } from '@/lib/cn';

import { fieldBase } from './styles';

export function Input({ className, type = 'text', ...props }: ComponentProps<'input'>) {
  return (
    <input
      type={type}
      className={cn(
        fieldBase,
        'h-9 px-3 file:border-0 file:bg-transparent file:text-sm file:font-medium',
        className,
      )}
      {...props}
    />
  );
}
