import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

import { cn } from '@/lib/cn';

import { CARD_HEIGHT, CARD_WIDTH } from './export';

/**
 * Shows a native-size (1200×630) card scaled down to the available width with a CSS transform,
 * keeping its aspect ratio. Never scales up. The card itself stays untransformed for export.
 */
export function ScaledCard({ children, className }: { children: ReactNode; className?: string }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const update = () => {
      const width = frame.getBoundingClientRect().width;
      if (width > 0) setScale(Math.min(1, width / CARD_WIDTH));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(frame);
    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div
      ref={frameRef}
      className={cn('relative w-full', className)}
      style={{ maxWidth: CARD_WIDTH, aspectRatio: `${CARD_WIDTH} / ${CARD_HEIGHT}` }}
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{ width: CARD_WIDTH, height: CARD_HEIGHT, transform: `scale(${scale})` }}
      >
        {children}
      </div>
    </div>
  );
}
