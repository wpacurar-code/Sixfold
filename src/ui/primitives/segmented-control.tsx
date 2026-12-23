import { useReducedMotion } from 'motion/react';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { RadioGroup as RadioGroupPrimitive } from 'radix-ui';

import { cn } from '@/lib/cn';

import { duration, easing } from '../motion';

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
 * Slides the pill from the previously selected segment to the new one. A native transform
 * animation runs off the main thread, so it stays smooth while the page updates, and offsets
 * within the control never pick up the page's scroll.
 */
function useGlide(value: string) {
  const pillRef = useRef<HTMLSpanElement>(null);
  const previous = useRef<HTMLElement | null>(null);
  const reduceMotion = useReducedMotion();
  useLayoutEffect(() => {
    const pill = pillRef.current;
    const from = previous.current;
    const to = pill?.parentElement ?? null;
    if (from === to) return;
    previous.current = to;
    if (!pill || !from || !to?.offsetWidth || reduceMotion) return;
    const x = from.offsetLeft - to.offsetLeft;
    const scale = from.offsetWidth / to.offsetWidth;
    pill.animate(
      { transform: [`translateX(${x}px) scaleX(${scale})`, 'none'] },
      { duration: duration.base * 1000, easing: `cubic-bezier(${easing.join()})` },
    );
  }, [value, reduceMotion]);
  return pillRef;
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
  const pillRef = useGlide(value);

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
            'relative inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[8px] font-medium text-muted hover:text-fg focus-visible:outline-offset-0 disabled:pointer-events-none disabled:opacity-50 data-[state=checked]:text-fg [&_svg]:size-4',
            size === 'sm' ? 'h-7 px-2.5 text-sm' : 'h-8 px-3.5 text-base',
          )}
        >
          {option.value === value && (
            <span
              ref={pillRef}
              aria-hidden
              className="absolute inset-0 origin-left rounded-[8px] border border-subtle bg-surface shadow-raised"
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
