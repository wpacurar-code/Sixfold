import {
  CircleAlertIcon,
  CircleCheckIcon,
  InfoIcon,
  LoaderIcon,
  TriangleAlertIcon,
} from 'lucide-react';
import type { ComponentProps } from 'react';
import { Toaster as Sonner } from 'sonner';

import { useTheme } from '../theme';

const icons = {
  success: <CircleCheckIcon aria-hidden className="size-4 text-success" />,
  error: <CircleAlertIcon aria-hidden className="size-4 text-danger" />,
  warning: <TriangleAlertIcon aria-hidden className="size-4 text-warning" />,
  info: <InfoIcon aria-hidden className="size-4 text-muted" />,
  loading: <LoaderIcon aria-hidden className="size-4 animate-spin text-muted" />,
};

/** Sonner, styled with Field Lab tokens. Mounted once by `UiProvider`; call `toast()` anywhere. */
export function Toaster(props: ComponentProps<typeof Sonner>) {
  const theme = useTheme();
  return (
    <Sonner
      theme={theme}
      position="bottom-right"
      gap={8}
      icons={icons}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'flex w-(--width) items-start gap-3 rounded-lg border border-subtle bg-overlay p-4 text-base text-fg shadow-overlay',
          icon: 'mt-0.5 shrink-0',
          content: 'flex min-w-0 flex-1 flex-col gap-0.5',
          title: 'font-medium',
          description: 'text-sm text-muted',
          actionButton:
            'h-7 shrink-0 cursor-pointer rounded-md bg-accent px-2.5 text-sm font-medium text-accent-fg',
          cancelButton:
            'h-7 shrink-0 cursor-pointer rounded-md bg-surface-2 px-2.5 text-sm font-medium text-fg',
          closeButton: 'border border-subtle bg-overlay text-muted hover:text-fg',
        },
      }}
      {...props}
    />
  );
}
