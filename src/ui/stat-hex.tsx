import { motion, useReducedMotion } from 'motion/react';
import type { ComponentProps } from 'react';

import { STAT_KEYS, type StatKey } from '@/data/schema';
import { cn } from '@/lib/cn';

import { duration, easing } from './motion';
import { natureEffectText, STAT_LABELS, STAT_SHORT_LABELS, type NatureEffect } from './stats';

export type StatValues = Readonly<Record<StatKey, number>>;

/** Clockwise from the top, matching the in-game summary hexagon. */
const AXES: readonly StatKey[] = ['hp', 'atk', 'def', 'spe', 'spd', 'spa'];
const RADIUS = 72;
const LABEL_RADIUS = 92;
const RINGS = [0.25, 0.5, 0.75, 1];

function point(index: number, radius: number): readonly [number, number] {
  const angle = ((-90 + index * 60) * Math.PI) / 180;
  return [radius * Math.cos(angle), radius * Math.sin(angle)];
}

const fixed = (n: number) => n.toFixed(2);

function polygonPath(values: StatValues, max: number): string {
  const vertices = AXES.map((stat, i) => {
    const [x, y] = point(i, RADIUS * Math.min(Math.max(values[stat] / max, 0), 1));
    return `${fixed(x)} ${fixed(y)}`;
  });
  return `M${vertices.join('L')}Z`;
}

function ringPath(scale: number): string {
  return `M${AXES.map((_, i) =>
    point(i, RADIUS * scale)
      .map(fixed)
      .join(' '),
  ).join('L')}Z`;
}

function describe(values: StatValues): string {
  return STAT_KEYS.map((stat) => `${STAT_LABELS[stat]} ${values[stat]}`).join(', ');
}

export type StatHexProps = Omit<ComponentProps<'svg'>, 'children' | 'values'> & {
  values: StatValues;
  /** Optional second polygon (e.g. the previous form or the team average), drawn dashed. */
  compare?: StatValues;
  /** Value that reaches the outer ring (default 255). */
  max?: number;
  /** Rendered width and height in px. */
  size?: number;
  /** Nature markers shown next to the axis labels. */
  nature?: Partial<Record<StatKey, NatureEffect>>;
  /** Prefix for the accessible summary. */
  label?: string;
  compareLabel?: string;
};

/** Six-stat radar chart. Announced as one image with every value in its label. */
export function StatHex({
  values,
  compare,
  max = 255,
  size = 280,
  nature = {},
  label = 'Base stats',
  compareLabel = 'compared with',
  className,
  ...props
}: StatHexProps) {
  const reduceMotion = useReducedMotion();
  const transition = reduceMotion ? { duration: 0 } : { duration: duration.slow, ease: easing };

  const natureSummary = STAT_KEYS.flatMap((stat) => {
    const effect = nature[stat];
    return effect ? [`${STAT_LABELS[stat]} ${natureEffectText(effect)}`] : [];
  });
  const ariaLabel = [
    `${label}: ${describe(values)}`,
    ...(compare ? [`${compareLabel}: ${describe(compare)}`] : []),
    ...natureSummary,
  ].join('. ');

  const path = polygonPath(values, max);

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox="-140 -112 280 224"
      width={size}
      height={(size * 224) / 280}
      className={cn('overflow-visible', className)}
      {...props}
    >
      <g aria-hidden className="text-subtle">
        {RINGS.map((scale) => (
          <path
            key={scale}
            d={ringPath(scale)}
            fill={scale === 1 ? 'var(--surface-2)' : 'none'}
            stroke="currentColor"
            strokeWidth={scale === 1 ? 1.25 : 1}
          />
        ))}
        {AXES.map((stat, i) => {
          const [x, y] = point(i, RADIUS);
          return <line key={stat} x1={0} y1={0} x2={x} y2={y} stroke="currentColor" />;
        })}
      </g>

      {compare && (
        <motion.path
          aria-hidden
          initial={false}
          animate={{ d: polygonPath(compare, max) }}
          transition={transition}
          fill="none"
          stroke="var(--text-muted)"
          strokeWidth={1.25}
          strokeDasharray="3 3"
          strokeLinejoin="round"
        />
      )}
      <motion.path
        aria-hidden
        initial={{ d: polygonPath({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, max) }}
        animate={{ d: path }}
        transition={transition}
        fill="color-mix(in oklab, var(--accent) 22%, transparent)"
        stroke="var(--accent)"
        strokeWidth={1.75}
        strokeLinejoin="round"
      />

      <g aria-hidden>
        {AXES.map((stat, i) => {
          const [x, y] = point(i, LABEL_RADIUS);
          const effect = nature[stat];
          return (
            <text
              key={stat}
              x={x}
              y={y}
              textAnchor={Math.abs(x) < 1 ? 'middle' : x > 0 ? 'start' : 'end'}
              dominantBaseline="middle"
              className="fill-muted text-2xs font-medium"
            >
              {STAT_SHORT_LABELS[stat]}
              {effect && (
                <tspan
                  className={
                    effect === 'up' ? 'fill-accent-text' : 'fill-eff-quarter dark:fill-eff-0'
                  }
                >
                  {effect === 'up' ? '+' : '−'}
                </tspan>
              )}
              <tspan dx={4} className="fill-fg numeric">
                {values[stat]}
              </tspan>
            </text>
          );
        })}
      </g>
    </svg>
  );
}
