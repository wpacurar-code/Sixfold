import { useState } from 'react';

import type { Item } from '@/data/schema';
import { cn } from '@/lib/cn';
import { itemSpriteUrl } from '@/ui';

export interface ItemSpriteProps {
  readonly item: Pick<Item, 'slug' | 'name'>;
  /** Rendered square size in px (the source is 30×30 pixel art). */
  readonly size?: number;
  /** Decorative when the item's name is printed next to it. */
  readonly decorative?: boolean;
  readonly className?: string;
}

/** Bag icon of a held item; collapses to a neutral dot when the sprite is missing. */
export function ItemSprite({ item, size = 24, decorative = false, className }: ItemSpriteProps) {
  const [failedSlug, setFailedSlug] = useState<string | null>(null);
  if (failedSlug === item.slug) {
    return (
      <span
        {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': item.name })}
        style={{ width: size, height: size }}
        className={cn('inline-grid shrink-0 place-items-center', className)}
      >
        <span className="size-1/3 rounded-full bg-faint" />
      </span>
    );
  }
  return (
    <img
      src={itemSpriteUrl(item.slug)}
      alt={decorative ? '' : item.name}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      crossOrigin="anonymous"
      draggable={false}
      onError={() => {
        setFailedSlug(item.slug);
      }}
      className={cn('shrink-0 object-contain [image-rendering:pixelated]', className)}
    />
  );
}
