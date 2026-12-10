import type { ComponentProps } from 'react';
import { Tooltip as TooltipPrimitive } from 'radix-ui';

import { cn } from '@/lib/cn';

import { floatingMotion } from './styles';

/** Shares open delays between tooltips. Mounted once by `UiProvider`. */
export function TooltipProvider({
  delayDuration = 400,
  skipDelayDuration = 250,
  ...props
}: ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      delayDuration={delayDuration}
      skipDelayDuration={skipDelayDuration}
      {...props}
    />
  );
}

export const Tooltip = TooltipPrimitive.Root;
export const TooltipTrigger = TooltipPrimitive.Trigger;

export function TooltipContent({
  className,
  sideOffset = 6,
  ...props
}: ComponentProps<typeof TooltipPrimitive.Content>) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        sideOffset={sideOffset}
        className={cn(
          'z-50 flex max-w-64 items-center gap-2 rounded-sm bg-fg px-2 py-1 text-xs font-medium text-bg shadow-overlay',
          floatingMotion,
          className,
        )}
        {...props}
      />
    </TooltipPrimitive.Portal>
  );
}
