import { motion } from 'motion/react';
import { useId, type ReactNode } from 'react';
import { RadioGroup as RadioGroupPrimitive } from 'radix-ui';

import { cn } from '@/lib/cn';

import { layoutSpring } from '../motion';

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  /** Accessible name for the radio group. */
  'aria-label': string;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * A single-choice switcher (e.g. Build · Analyze · Card). Radio-group semantics: Tab focuses the
 * group, arrow keys move and select. The active pill glides between segments.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onValueChange,
  size = 'md',
  className,
  'aria-label': ariaLabel,
}: SegmentedControlProps<T>) {
  const indicatorId = useId();

  const handleChange = (next: string) => {
    const option = options.find((o) => o.value === next);
    if (option) onValueChange(option.value);
  };

  return (
    <RadioGroupPrimitive.Root
      aria-label={ariaLabel}
      value={value}
      onValueChange={handleChange}
      orientation="horizontal"
      loop
      className={cn(
        'inline-flex items-center gap-0.5 rounded-md border border-subtle bg-surface-2 p-0.5',
        className,
      )}
    >
      {options.map((option) => (
        <RadioGroupPrimitive.Item
          key={option.value}
          value={option.value}
          disabled={option.disabled ?? false}
          className={cn(
            'relative inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[8px] font-medium text-muted transition-colors duration-120 ease-standard hover:text-fg focus-visible:outline-offset-0 disabled:pointer-events-none disabled:opacity-50 data-[state=checked]:text-fg [&_svg]:size-4',
            size === 'sm' ? 'h-7 px-2.5 text-sm' : 'h-8 px-3.5 text-base',
          )}
        >
          {option.value === value && (
            <motion.span
              layoutId={indicatorId}
              // Measure only when the selection changes: Motion works in page coordinates, so in a
              // sticky container any other render would animate the page's scroll.
              layoutDependency={value}
              transition={layoutSpring}
              aria-hidden
              className="absolute inset-0 rounded-[8px] border border-subtle bg-surface shadow-raised"
            />
          )}
          <span className="relative inline-flex items-center gap-1.5">
            {option.icon}
            {option.label}
          </span>
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroupPrimitive.Root>
  );
}
