import type { ComponentProps } from 'react';

import { cn } from '@/lib/cn';

export type GameBadgeProps = Omit<ComponentProps<'span'>, 'children'> & {
  /** Full game name, exposed as the abbreviation's expansion. */
  name: string;
  /** Short visible name, e.g. "SV". */
  shortName: string;
  /** The version's accent colour (any CSS colour, typically hex from the game data). */
  accent: string;
};

export function GameBadge({ name, shortName, accent, className, ...props }: GameBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full border border-subtle bg-surface px-2.5 text-xs font-medium text-fg',
        className,
      )}
      {...props}
    >
      <span
        aria-hidden
        className="size-2 rounded-full"
        style={{
          backgroundColor: accent,
          boxShadow: `0 0 0 2px color-mix(in oklab, ${accent} 25%, transparent)`,
        }}
      />
      <abbr title={name} className="no-underline">
        {shortName}
      </abbr>
    </span>
  );
}
