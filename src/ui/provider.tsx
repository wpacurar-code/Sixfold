import { MotionConfig } from 'motion/react';
import type { ReactNode } from 'react';

import { tween } from './motion';
import { Toaster } from './primitives/toaster';
import { TooltipProvider } from './primitives/tooltip';

/**
 * App-wide UI context. Mount once near the root: honours the OS reduced-motion setting for all
 * motion components, shares tooltip delays, and renders the toast viewport.
 */
export function UiProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={tween}>
      <TooltipProvider>
        {children}
        <Toaster />
      </TooltipProvider>
    </MotionConfig>
  );
}
