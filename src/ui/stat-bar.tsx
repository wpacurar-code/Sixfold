import type { ComponentProps } from 'react';

import type { StatKey } from '@/data/schema';
import { cn } from '@/lib/cn';

import {
  natureEffectText,
  STAT_BG_CLASS,
  STAT_LABELS,
  STAT_SHORT_LABELS,
  type NatureEffect,
} from './stats';

export type StatBarProps = Omit<ComponentProps<'div'>, 'children'> & {
  stat: StatKey;
  value: number;
  /** Value that fills the bar (default 255, the highest base stat). */
  max?: number;
  /** Visible label; defaults to the short stat name (e.g. "SpA"). */
  label?: string;
  nature?: NatureEffect | null;
};

/** One stat row: label, tabular number, and a bar in the stat's colour. */
export function StatBar({
  stat,
  value,
  max = 255,
  label = STAT_SHORT_LABELS[stat],
  nature = null,
  className,
  ...props
}: StatBarProps) {
  const ratio = Math.min(Math.max(value / max, 0), 1);
  const valueText = nature ? `${value}, ${natureEffectText(nature)}` : String(value);

  return (
    <div
      role="meter"
      aria-label={STAT_LABELS[stat]}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      aria-valuetext={valueText}
      className={cn('grid grid-cols-[3.25rem_2.5rem_1fr] items-center gap-2', className)}
      {...props}
    >
      <span className="flex items-center gap-1 text-sm text-muted">
        {label}
        {nature && (
          <span
            aria-hidden
            className={cn(
              'numeric text-xs font-semibold',
              nature === 'up' ? 'text-accent-text' : 'text-eff-quarter dark:text-eff-0',
            )}
          >
            {nature === 'up' ? '+' : '−'}
          </span>
        )}
      </span>
      <span className="text-right numeric text-sm text-fg">{value}</span>
      <span className="h-1.5 overflow-hidden rounded-full bg-surface-3">
        <span
          className={cn(
            'block h-full origin-left rounded-full transition-transform duration-300 ease-standard',
            STAT_BG_CLASS[stat],
          )}
          style={{ transform: `scaleX(${ratio})` }}
        />
      </span>
    </div>
  );
}
