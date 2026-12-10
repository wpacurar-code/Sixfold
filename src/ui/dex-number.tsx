import type { ComponentProps } from 'react';

import { cn } from '@/lib/cn';

import { formatDexNumber } from './format';

export type DexNumberProps = Omit<ComponentProps<'span'>, 'children'> & { value: number };

export function DexNumber({ value, className, ...props }: DexNumberProps) {
  return (
    <span className={cn('numeric text-xs text-faint', className)} {...props}>
      {formatDexNumber(value)}
    </span>
  );
}
