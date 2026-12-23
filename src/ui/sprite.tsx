import { useState, type ComponentProps } from 'react';

import { cn } from '@/lib/cn';

import { spriteChain } from './sprites';

export type SpriteProps = Omit<
  ComponentProps<'img'>,
  'src' | 'width' | 'height' | 'alt' | 'onError' | 'crossOrigin' | 'children'
> & {
  /** National dex / PokeAPI Pokémon id. */
  pokemonId: number;
  alt: string;
  /** Rendered square size in px (reserves layout space before load). */
  size: number;
  shiny?: boolean;
};

/**
 * Pokémon image with a fallback chain: official artwork → HOME render → front sprite →
 * silhouette placeholder. CORS-enabled so cards containing it can be exported to PNG.
 */
export function Sprite({ pokemonId, alt, size, shiny = false, className, ...props }: SpriteProps) {
  const chain = spriteChain(pokemonId, shiny);
  const chainKey = chain[0];
  // Failures are tracked per source chain so that a new Pokémon starts from the best image.
  const [failure, setFailure] = useState({ chainKey, count: 0 });
  const failedCount = failure.chainKey === chainKey ? failure.count : 0;
  const src = chain[failedCount];

  if (src === undefined) {
    return (
      <span
        role="img"
        aria-label={alt}
        data-fallback="silhouette"
        style={{ width: size, height: size }}
        className={cn('inline-grid shrink-0 place-items-center text-surface-3', className)}
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-3/5" fill="currentColor">
          <path d="M12 2a10 10 0 0 0-9.95 9h5.1a5 5 0 0 1 9.7 0h5.1A10 10 0 0 0 12 2Zm0 20a10 10 0 0 0 9.95-9h-5.1a5 5 0 0 1-9.7 0h-5.1A10 10 0 0 0 12 22Zm0-13a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
        </svg>
      </span>
    );
  }

  return (
    <img
      key={src}
      src={src}
      alt={alt}
      width={size}
      height={size}
      // The base `height: auto` ignores the attribute, and every load would lay out the page again.
      style={{ width: size, height: size }}
      loading="lazy"
      decoding="async"
      crossOrigin="anonymous"
      draggable={false}
      onError={() => {
        setFailure({ chainKey, count: failedCount + 1 });
      }}
      className={cn(
        'shrink-0 object-contain select-none',
        // The last source is 96px pixel art: keep it crisp when scaled up.
        failedCount === chain.length - 1 && '[image-rendering:pixelated]',
        className,
      )}
      {...props}
    />
  );
}
