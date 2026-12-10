import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { Dialog as SheetPrimitive } from 'radix-ui';

import { cn } from '@/lib/cn';

import { DialogOverlay, OverlayCloseButton } from './dialog';

export const Sheet = SheetPrimitive.Root;
export const SheetTrigger = SheetPrimitive.Trigger;
export const SheetClose = SheetPrimitive.Close;

const sheetVariants = cva(
  'fixed z-50 flex flex-col gap-4 bg-overlay text-fg shadow-modal outline-none data-[state=closed]:animate-fx-out data-[state=open]:animate-fx-in data-[state=open]:[animation-duration:320ms]',
  {
    variants: {
      side: {
        left: 'inset-y-0 left-0 h-full w-[min(24rem,calc(100%-3rem))] border-r border-subtle p-6 [--fx-x:-16px]',
        right:
          'inset-y-0 right-0 h-full w-[min(24rem,calc(100%-3rem))] border-l border-subtle p-6 [--fx-x:16px]',
        bottom:
          'inset-x-0 bottom-0 max-h-[85dvh] rounded-t-xl border-t border-subtle px-6 pt-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] [--fx-y:16px] before:absolute before:top-2.5 before:left-1/2 before:h-1 before:w-10 before:-translate-x-1/2 before:rounded-full before:bg-surface-3',
      },
    },
    defaultVariants: { side: 'right' },
  },
);

export type SheetContentProps = ComponentProps<typeof SheetPrimitive.Content> &
  VariantProps<typeof sheetVariants> & { showClose?: boolean };

export function SheetContent({
  className,
  children,
  side,
  showClose = true,
  ...props
}: SheetContentProps) {
  return (
    <SheetPrimitive.Portal>
      <DialogOverlay />
      <SheetPrimitive.Content className={cn(sheetVariants({ side }), className)} {...props}>
        {children}
        {showClose && <OverlayCloseButton />}
      </SheetPrimitive.Content>
    </SheetPrimitive.Portal>
  );
}

export function SheetHeader({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('flex flex-col gap-1 pr-8', className)} {...props} />;
}

export function SheetFooter({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('mt-auto flex flex-col gap-2', className)} {...props} />;
}

export function SheetTitle({ className, ...props }: ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title className={cn('text-lg font-semibold text-fg', className)} {...props} />
  );
}

export function SheetDescription({
  className,
  ...props
}: ComponentProps<typeof SheetPrimitive.Description>) {
  return (
    <SheetPrimitive.Description className={cn('text-base text-muted', className)} {...props} />
  );
}
