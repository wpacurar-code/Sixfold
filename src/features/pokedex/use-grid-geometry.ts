import { useEffect, useState, type RefObject } from 'react';

export interface GridGeometry {
  /** Content width of the element in px; 0 until measured. */
  readonly width: number;
  /** Distance from the top of the document, for window virtualisation (`scrollMargin`). */
  readonly offsetTop: number;
}

const INITIAL: GridGeometry = { width: 0, offsetTop: 0 };

/**
 * Tracks an element's width and document offset. The element's own resize changes the width;
 * anything above it growing or shrinking (filter chips wrapping) resizes the document, so the
 * document element is observed too.
 */
export function useGridGeometry(ref: RefObject<HTMLElement | null>): GridGeometry {
  const [geometry, setGeometry] = useState(INITIAL);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      const next = {
        width: Math.round(rect.width),
        offsetTop: Math.round(rect.top + window.scrollY),
      };
      setGeometry((prev) =>
        prev.width === next.width && prev.offsetTop === next.offsetTop ? prev : next,
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(document.documentElement);
    return () => {
      observer.disconnect();
    };
  }, [ref]);

  return geometry;
}
