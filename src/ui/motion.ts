/**
 * Motion presets. One easing curve and three durations keep every animation in the app related.
 *
 * Guidance
 * - `fast` (120 ms): hover/press feedback, exits, small colour changes.
 * - `base` (200 ms): popovers, menus, tooltips, toggles, overlay enters.
 * - `slow` (320 ms): large surfaces (sheets), number tickers, chart morphs.
 * - Layout changes (slots reflowing, `layoutId` hand-offs) use `layoutSpring`, never a tween.
 * - Exits are faster than enters: the user has already decided.
 * - Animate transform and opacity only; never animate layout-affecting properties by hand.
 * - Reduced motion: `UiProvider` sets `<MotionConfig reducedMotion="user">`, which disables
 *   transform and layout animations for users who ask. Value animations (tickers, SVG morphs)
 *   must check `useReducedMotion()` themselves and jump to the end state.
 * - Radix overlays animate with the CSS keyframes `fx-in`/`fx-out` (globals.css), which mirror
 *   `overlayVariants` so closing works without `forceMount`.
 */
import type { Transition, Variants } from 'motion/react';

export const duration = { fast: 0.12, base: 0.2, slow: 0.32 } as const;

/** Standard easing: quick start, long gentle settle. Same curve as CSS `--ease-standard`. */
export const easing = [0.2, 0, 0, 1] as const;

export const tween: Transition = { duration: duration.base, ease: easing };

export const layoutSpring: Transition = { type: 'spring', stiffness: 420, damping: 34 };

/** Distance overlays travel on enter and exit. */
export const OVERLAY_OFFSET = 16;

/** Fade + 16px slide up: dialogs, toasts, popover-like panels. */
export const overlayVariants: Variants = {
  hidden: { opacity: 0, y: OVERLAY_OFFSET },
  visible: { opacity: 1, y: 0, transition: { duration: duration.base, ease: easing } },
  exit: {
    opacity: 0,
    y: OVERLAY_OFFSET / 2,
    transition: { duration: duration.fast, ease: easing },
  },
};

export type SheetSide = 'left' | 'right' | 'bottom';

/** Fade + 16px slide from the sheet's edge. */
export function sheetVariants(side: SheetSide): Variants {
  const offset = side === 'left' ? -OVERLAY_OFFSET : OVERLAY_OFFSET;
  const away = side === 'bottom' ? { y: offset } : { x: offset };
  const home = side === 'bottom' ? { y: 0 } : { x: 0 };
  return {
    hidden: { opacity: 0, ...away },
    visible: { opacity: 1, ...home, transition: { duration: duration.slow, ease: easing } },
    exit: { opacity: 0, ...away, transition: { duration: duration.base, ease: easing } },
  };
}
