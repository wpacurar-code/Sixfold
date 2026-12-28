import { cn } from '@/lib/cn';

/** Pointy-top hexagon, radius 10, centred in a 24px box. */
const VERTICES = [
  [12, 2],
  [20.66, 7],
  [20.66, 17],
  [12, 22],
  [3.34, 17],
  [3.34, 7],
] as const;

/** Facet opacities, clockwise from the top-right facet (which carries the accent). */
const SHADES = [1, 0.78, 0.56, 0.38, 0.56, 0.78] as const;

const facets = VERTICES.map((from, i) => {
  const to = VERTICES[(i + 1) % VERTICES.length] ?? from;
  return `M12 12 L${from[0]} ${from[1]} L${to[0]} ${to[1]} Z`;
});

/** The Sixfold mark: a hexagon of six facets, one per team slot, the first in signal red. */
export function SixfoldMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn('size-6 shrink-0', className)}>
      {facets.map((d, i) => (
        <path
          key={d}
          d={d}
          className={cn('stroke-bg', i === 0 ? 'fill-accent' : 'fill-fg')}
          fillOpacity={i === 0 ? 1 : (SHADES[i] ?? 1) * 0.9}
          strokeWidth={1.1}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

/** Mark plus logotype; the logotype is visually hidden on narrow screens. */
export function Wordmark({ className }: { className?: string | undefined }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <SixfoldMark />
      <span className="text-md font-semibold tracking-[-0.03em] text-fg max-sm:sr-only">
        Sixfold
      </span>
    </span>
  );
}
