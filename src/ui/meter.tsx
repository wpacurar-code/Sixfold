import type { ComponentProps } from 'react';

import { cn } from '@/lib/cn';

type MeterState = 'under' | 'full' | 'over';

function meterState(value: number, max: number): MeterState {
  if (value > max) return 'over';
  return value === max ? 'full' : 'under';
}

export type MeterProps = Omit<ComponentProps<'div'>, 'children'> & {
  value: number;
  max: number;
  /** Visible and accessible name, e.g. "EVs". */
  label: string;
};

/**
 * Budget meter (e.g. EVs 508 / 510). Over budget is signalled by colour, an "Over by n" note and
 * the accessible value text, never by colour alone.
 */
export function Meter({ value, max, label, className, ...props }: MeterProps) {
  const state = meterState(value, max);
  const ratio = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
  const status =
    state === 'over' ? `Over by ${value - max}` : state === 'full' ? 'Full' : `${max - value} left`;

  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(Math.max(value, 0), max)}
      aria-valuetext={`${value} of ${max}, ${status.toLowerCase()}`}
      data-state={state}
      className={cn('group flex flex-col gap-1.5', className)}
      {...props}
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="section-label">{label}</span>
        <span className="flex items-baseline gap-2 text-sm">
          <span className="text-xs text-muted group-data-[state=over]:font-medium group-data-[state=over]:text-danger">
            {status}
          </span>
          <span className="numeric text-fg group-data-[state=over]:text-danger">
            {value}
            <span className="text-faint"> / {max}</span>
          </span>
        </span>
      </div>
      <span className="h-1.5 overflow-hidden rounded-full bg-surface-3">
        <span
          className="block h-full origin-left rounded-full bg-fg transition-[transform,background-color] duration-200 ease-standard group-data-[state=full]:bg-success group-data-[state=over]:bg-danger"
          style={{ transform: `scaleX(${ratio})` }}
        />
      </span>
    </div>
  );
}
