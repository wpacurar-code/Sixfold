import type { ComponentProps } from 'react';

import type { MoveCategory } from '@/data/schema';
import { cn } from '@/lib/cn';

const LABELS: Readonly<Record<MoveCategory, string>> = {
  physical: 'Physical',
  special: 'Special',
  status: 'Status',
};

const COLOR_CLASS: Readonly<Record<MoveCategory, string>> = {
  physical: 'text-category-physical',
  special: 'text-category-special',
  status: 'text-category-status',
};

/** Burst for physical, concentric rings for special, split circle for status. */
function Glyph({ category }: { category: MoveCategory }) {
  switch (category) {
    case 'physical':
      return (
        <path
          fill="currentColor"
          d="M8 .8l1.6 3.4 3.5-1.4-1.4 3.6L15.2 8l-3.5 1.6 1.4 3.6-3.5-1.4L8 15.2l-1.6-3.4-3.5 1.4 1.4-3.6L.8 8l3.5-1.6-1.4-3.6 3.5 1.4z"
        />
      );
    case 'special':
      return (
        <g fill="none" stroke="currentColor" strokeWidth="1.75">
          <circle cx="8" cy="8" r="6.25" />
          <circle cx="8" cy="8" r="2.75" fill="currentColor" stroke="none" />
        </g>
      );
    case 'status':
      return (
        <g>
          <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.75" />
          <path fill="currentColor" d="M8 1.75a6.25 6.25 0 0 1 0 12.5z" />
        </g>
      );
  }
}

export type CategoryIconProps = Omit<ComponentProps<'svg'>, 'children'> & {
  category: MoveCategory;
  /** Pixel size (square). */
  size?: number;
};

/** Move category glyph with an accessible name (Physical / Special / Status). */
export function CategoryIcon({ category, size = 16, className, ...props }: CategoryIconProps) {
  const label = LABELS[category];
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="0 0 16 16"
      width={size}
      height={size}
      className={cn('shrink-0', COLOR_CLASS[category], className)}
      {...props}
    >
      <title>{label}</title>
      <Glyph category={category} />
    </svg>
  );
}
