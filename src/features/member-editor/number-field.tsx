import { useState, type ComponentProps } from 'react';

import { cn } from '@/lib/cn';
import { Input } from '@/ui';

export type NumberFieldProps = Omit<
  ComponentProps<'input'>,
  'value' | 'defaultValue' | 'onChange' | 'type' | 'min' | 'max' | 'step'
> & {
  value: number;
  min: number;
  max: number;
  step?: number;
  /**
   * Store a typed value and return what was actually stored (after clamping). The field shows
   * the stored value as soon as it differs from what was typed.
   */
  onCommit: (value: number) => number;
};

/**
 * Integer input that commits on every valid keystroke (so dependent numbers update live) while
 * letting the user clear the field mid-edit. On blur it snaps back to the stored value.
 */
export function NumberField({
  value,
  min,
  max,
  step = 1,
  onCommit,
  onBlur,
  className,
  ...props
}: NumberFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <Input
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      step={step}
      value={draft ?? String(value)}
      onChange={(event) => {
        const text = event.target.value;
        setDraft(text);
        const parsed = Number(text);
        if (text.trim() === '' || !Number.isFinite(parsed)) return;
        const stored = onCommit(parsed);
        if (stored !== parsed) setDraft(String(stored));
      }}
      onBlur={(event) => {
        setDraft(null);
        onBlur?.(event);
      }}
      className={cn(
        'h-8 [appearance:textfield] px-2 text-right numeric text-sm [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
        className,
      )}
      {...props}
    />
  );
}
