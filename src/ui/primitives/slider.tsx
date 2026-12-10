import type { ComponentProps } from 'react';
import { Slider as SliderPrimitive } from 'radix-ui';

import { cn } from '@/lib/cn';

export type SliderProps = ComponentProps<typeof SliderPrimitive.Root> & {
  /**
   * Accessible name for each thumb (the thumbs, not the root, carry `role="slider"`). Pass an
   * array for range sliders, e.g. `['Minimum', 'Maximum']`.
   */
  label: string | readonly string[];
  /** Classes for the filled range, e.g. `bg-stat-atk` for an EV slider. */
  rangeClassName?: string;
};

export function Slider({
  className,
  label,
  rangeClassName,
  value,
  defaultValue,
  min = 0,
  ...props
}: SliderProps) {
  const thumbs = (value ?? defaultValue ?? [min]).length;
  const labelFor = (index: number) => (typeof label === 'string' ? label : label[index]);

  return (
    <SliderPrimitive.Root
      min={min}
      {...(value === undefined ? {} : { value })}
      {...(defaultValue === undefined ? {} : { defaultValue })}
      className={cn(
        'relative flex h-5 w-full cursor-pointer touch-none items-center select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50',
        className,
      )}
      {...props}
    >
      <SliderPrimitive.Track className="relative h-1.5 grow overflow-hidden rounded-full bg-surface-3">
        <SliderPrimitive.Range className={cn('absolute h-full bg-accent', rangeClassName)} />
      </SliderPrimitive.Track>
      {Array.from({ length: thumbs }, (_, index) => (
        <SliderPrimitive.Thumb
          key={index}
          aria-label={labelFor(index)}
          className="block size-4 rounded-full border border-strong bg-surface shadow-raised transition-transform duration-120 ease-standard hover:scale-110"
        />
      ))}
    </SliderPrimitive.Root>
  );
}
