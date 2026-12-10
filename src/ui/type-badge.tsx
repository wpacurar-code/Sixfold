import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';

import type { TypeSlug } from '@/data/schema';
import { cn } from '@/lib/cn';

import { typeLabel } from './type-colors';

const typeBadgeVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-sm font-semibold tracking-[0.06em] whitespace-nowrap uppercase',
  {
    variants: {
      variant: {
        soft: 'bg-type-soft text-type-ink',
        solid: 'bg-type text-type-fg',
      },
      size: {
        sm: 'h-5 min-w-14 px-1.5 text-2xs',
        md: 'h-6 min-w-[4.5rem] px-2 text-xs',
      },
    },
    defaultVariants: { variant: 'soft', size: 'md' },
  },
);

export type TypeBadgeProps = Omit<ComponentProps<'span'>, 'children'> &
  VariantProps<typeof typeBadgeVariants> & {
    type: TypeSlug;
  };

/** A type chip: the type's hue carries the colour, the label carries the meaning. */
export function TypeBadge({ type, variant, size, className, ...props }: TypeBadgeProps) {
  return (
    <span
      data-type={type}
      className={cn(typeBadgeVariants({ variant, size }), className)}
      {...props}
    >
      {variant !== 'solid' && size !== 'sm' && (
        <span aria-hidden className="size-1.5 rounded-full bg-type" />
      )}
      {typeLabel(type)}
    </span>
  );
}

export type TypeDotProps = Omit<ComponentProps<'span'>, 'children'> & {
  type: TypeSlug;
  /** Hide from assistive tech when a visible label sits next to the dot. */
  decorative?: boolean;
};

/** A small type-coloured dot; announced as the type name unless `decorative`. */
export function TypeDot({ type, decorative = false, className, ...props }: TypeDotProps) {
  const label = typeLabel(type);
  return (
    <span
      data-type={type}
      {...(decorative
        ? { 'aria-hidden': true }
        : { role: 'img', 'aria-label': label, title: label })}
      className={cn('inline-block size-2.5 shrink-0 rounded-full bg-type', className)}
      {...props}
    />
  );
}
