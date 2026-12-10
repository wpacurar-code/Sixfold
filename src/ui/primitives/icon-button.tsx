import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

import { Button, type ButtonProps } from './button';
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';

export type IconButtonProps = Omit<ButtonProps, 'size' | 'children' | 'aria-label' | 'asChild'> & {
  /** Accessible name, also shown as the tooltip. Required: an icon alone is not a label. */
  label: string;
  icon: ReactNode;
  size?: 'sm' | 'md';
  /** Extra tooltip content, e.g. a `<Kbd>` shortcut hint. */
  shortcut?: ReactNode;
  tooltipSide?: 'top' | 'right' | 'bottom' | 'left';
};

export function IconButton({
  label,
  icon,
  size = 'md',
  shortcut,
  tooltipSide = 'top',
  variant = 'ghost',
  className,
  ...props
}: IconButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          aria-label={label}
          variant={variant}
          size="icon"
          className={cn(size === 'sm' && 'size-8', className)}
          {...props}
        >
          {icon}
        </Button>
      </TooltipTrigger>
      <TooltipContent side={tooltipSide}>
        {label}
        {shortcut}
      </TooltipContent>
    </Tooltip>
  );
}
