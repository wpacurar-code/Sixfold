import { cn } from '@/lib/cn';

/** Pointy-top hexagon, radius 10, centred in a 24px box (the Sixfold mark's geometry). */
const VERTICES = [
  [12, 2],
  [20.66, 7],
  [20.66, 17],
  [12, 22],
  [3.34, 17],
  [3.34, 7],
] as const;
const SHADES = [1, 0.78, 0.56, 0.38, 0.56, 0.78] as const;

const facets = VERTICES.map((from, i) => {
  const to = VERTICES[(i + 1) % VERTICES.length] ?? from;
  return `M12 12 L${from[0]} ${from[1]} L${to[0]} ${to[1]} Z`;
});

/**
 * The Sixfold mark for the card. `html-to-image` drops class-based styles on SVG children, so
 * colour comes from HTML wrappers (whose computed `color` is exported) through `currentColor`.
 */
export function CardMark({ className, muted = false }: { className?: string; muted?: boolean }) {
  const layer = (indexes: readonly number[]) => (
    <svg viewBox="0 0 24 24" className="absolute inset-0 size-full">
      {indexes.map((i) => (
        <path
          key={i}
          d={facets[i]}
          fill="currentColor"
          fillOpacity={i === 0 && !muted ? 1 : (SHADES[i] ?? 1) * 0.9}
        />
      ))}
    </svg>
  );
  return (
    <span aria-hidden className={cn('relative inline-block size-6 shrink-0', className)}>
      <span className={cn('absolute inset-0', muted ? 'text-fg' : 'text-accent')}>
        {layer([0])}
      </span>
      <span className="absolute inset-0 text-fg">{layer([1, 2, 3, 4, 5])}</span>
    </span>
  );
}
