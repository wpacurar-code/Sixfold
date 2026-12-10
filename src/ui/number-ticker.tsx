import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type HTMLMotionProps,
} from 'motion/react';
import { useEffect } from 'react';

import { cn } from '@/lib/cn';

import { duration, easing } from './motion';

export type NumberTickerProps = Omit<HTMLMotionProps<'span'>, 'children'> & {
  value: number;
  /** Formats the (rounded) displayed number; defaults to `String`. */
  format?: (n: number) => string;
};

/**
 * A number that counts to its new value. Jumps immediately when the user prefers reduced motion.
 * Uses tabular figures so the width does not jitter while counting.
 */
export function NumberTicker({ value, format = String, className, ...props }: NumberTickerProps) {
  const reduceMotion = useReducedMotion();
  const current = useMotionValue(value);
  const display = useTransform(current, (n) => format(Math.round(n)));

  useEffect(() => {
    if (reduceMotion) {
      current.jump(value);
      return;
    }
    const controls = animate(current, value, { duration: duration.slow, ease: easing });
    return () => {
      controls.stop();
    };
  }, [current, value, reduceMotion]);

  return (
    <motion.span className={cn('numeric', className)} {...props}>
      {display}
    </motion.span>
  );
}
